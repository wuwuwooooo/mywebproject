#!/usr/bin/env bash
# 将 Cursor 生成的需求文档 Markdown 同步到飞书云文档（lark-cli）
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
PYTHON="${PYTHON:-python3}"

exec "$PYTHON" "$SCRIPT_DIR/sync-req-doc-to-feishu.py" --project-root "$PROJECT_ROOT" "$@"
