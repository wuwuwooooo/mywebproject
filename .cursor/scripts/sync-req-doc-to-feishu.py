#!/usr/bin/env python3
"""Sync local Markdown requirement docs to Feishu via lark-cli."""

from __future__ import annotations

import argparse
import fnmatch
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath


def log(message: str, log_file: Path | None = None) -> None:
    line = f"[{datetime.now(timezone.utc).isoformat()}] {message}"
    print(line, flush=True)
    if log_file:
        log_file.parent.mkdir(parents=True, exist_ok=True)
        with log_file.open("a", encoding="utf-8") as handle:
            handle.write(line + "\n")


def load_json(path: Path, default: dict | list) -> dict | list:
    if not path.exists():
        return default
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def save_json(path: Path, data: dict | list) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, indent=2)
        handle.write("\n")


def extract_title(markdown_path: Path) -> str:
    with markdown_path.open(encoding="utf-8") as handle:
        for line in handle:
            match = re.match(r"^#\s+(.+?)\s*$", line.strip())
            if match:
                return match.group(1).strip()
    return markdown_path.stem


def matches_any(path: str, patterns: list[str]) -> bool:
    posix = PurePosixPath(path)
    for pattern in patterns:
        if posix.match(pattern):
            return True
        simplified = pattern.replace("**/", "").replace("**", "*")
        if fnmatch.fnmatch(path, simplified):
            return True
    return False


def run_lark_cli(
    lark_cli: str,
    args: list[str],
    as_user: bool,
    dry_run: bool,
) -> subprocess.CompletedProcess[str] | None:
    command = [lark_cli, *args]
    if as_user:
        command.append("--as")
        command.append("user")

    if dry_run:
        print("DRY RUN:", " ".join(command))
        return None

    return subprocess.run(
        command,
        check=False,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )


def parse_lark_response(stdout: str) -> dict:
    try:
        return json.loads(stdout)
    except json.JSONDecodeError:
        return {}


def sync_doc(
    project_root: Path,
    file_arg: str,
    *,
    dry_run: bool = False,
    force_create: bool = False,
) -> int:
    config_path = project_root / ".cursor" / "feishu-docs.json"
    mapping_path = project_root / ".cursor" / "feishu-docs.mapping.json"
    config = load_json(config_path, {})
    mapping = load_json(mapping_path, {})

    if not config.get("enabled", True):
        log("飞书同步已禁用（.cursor/feishu-docs.json enabled=false）")
        return 0

    target = Path(file_arg)
    if not target.is_absolute():
        target = (project_root / target).resolve()
    if not target.exists():
        log(f"文件不存在: {target}")
        return 1

    rel_path = str(target.relative_to(project_root)).replace("\\", "/")
    patterns = config.get("docPatterns", ["docs/**/*需求*.md", "docs/**/*PRD*.md"])
    excludes = config.get("excludePatterns", ["docs/PRD模板.md"])

    if excludes and matches_any(rel_path, excludes):
        log(f"跳过排除文件: {rel_path}")
        return 0
    if patterns and not matches_any(rel_path, patterns):
        log(f"跳过不匹配的文件: {rel_path}")
        return 0

    lark_cli = config.get("larkCli", "lark-cli")
    as_user = bool(config.get("asUser", True))
    parent_token = config.get("defaultParentToken") or ""
    update_command = config.get("updateCommand", "overwrite")
    log_file = project_root / config.get("logFile", ".cursor/feishu-sync.log")

    title = extract_title(target)
    content_ref = f"@{rel_path}"

    existing = mapping.get(rel_path) if isinstance(mapping, dict) else None
    doc_token = existing.get("docToken") if isinstance(existing, dict) else None

    if force_create:
        doc_token = None

    log(f"开始同步: {rel_path} → 飞书", log_file)

    if doc_token:
        result = run_lark_cli(
            lark_cli,
            [
                "docs",
                "+update",
                "--doc",
                doc_token,
                "--command",
                update_command,
                "--doc-format",
                "markdown",
                "--content",
                content_ref,
            ],
            as_user,
            dry_run,
        )
        action = "update"
    else:
        create_args = [
            "docs",
            "+create",
            "--doc-format",
            "markdown",
            "--title",
            title,
            "--content",
            content_ref,
        ]
        if parent_token:
            create_args.extend(["--parent-token", parent_token])
        result = run_lark_cli(lark_cli, create_args, as_user, dry_run)
        action = "create"

    if dry_run:
        return 0

    if result is None:
        return 0

    if result.returncode != 0:
        log(f"lark-cli 失败 ({action}):\n{result.stderr or result.stdout}", log_file)
        return result.returncode

    payload = parse_lark_response(result.stdout)
    document = payload.get("data", {}).get("document", {})
    new_token = document.get("document_id") or doc_token
    new_url = document.get("url") or (existing or {}).get("url")

    if not isinstance(mapping, dict):
        mapping = {}

    mapping[rel_path] = {
        "docToken": new_token,
        "url": new_url,
        "title": title,
        "syncedAt": datetime.now(timezone.utc).isoformat(),
    }
    save_json(mapping_path, mapping)

    log(f"同步成功 ({action}): {title}", log_file)
    if new_url:
        log(f"飞书文档: {new_url}", log_file)
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync requirement markdown to Feishu")
    parser.add_argument("file", help="Markdown file path (relative or absolute)")
    parser.add_argument(
        "--project-root",
        default=str(Path(__file__).resolve().parents[2]),
        help="Project root directory",
    )
    parser.add_argument("--dry-run", action="store_true", help="Print lark-cli command only")
    parser.add_argument("--force-create", action="store_true", help="Create a new doc instead of updating")
    args = parser.parse_args()

    return sync_doc(
        Path(args.project_root).resolve(),
        args.file,
        dry_run=args.dry_run,
        force_create=args.force_create,
    )


if __name__ == "__main__":
    sys.exit(main())
