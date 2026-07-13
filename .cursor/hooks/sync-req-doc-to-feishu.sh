#!/usr/bin/env bash
# Cursor afterFileEdit hook：需求文档保存后自动同步到飞书
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
SYNC_SCRIPT="$PROJECT_ROOT/.cursor/scripts/sync-req-doc-to-feishu.sh"
CONFIG="$PROJECT_ROOT/.cursor/feishu-docs.json"
PYTHON="${PYTHON:-python3}"

input="$(cat)"

if [[ ! -f "$CONFIG" ]]; then
  exit 0
fi

auto_sync="$(echo "$input" | "$PYTHON" -c "
import json, sys
from pathlib import Path
cfg = json.loads(Path('$CONFIG').read_text(encoding='utf-8'))
print('true' if cfg.get('enabled', True) and cfg.get('autoSyncOnSave', True) else 'false')
")"

if [[ "$auto_sync" != "true" ]]; then
  exit 0
fi

file_path="$(echo "$input" | "$PYTHON" -c "
import json, sys
try:
    data = json.load(sys.stdin)
except Exception:
    sys.exit(0)
for key in ('file_path', 'path', 'filePath', 'file'):
    value = data.get(key)
    if isinstance(value, str) and value.strip():
        print(value.strip())
        break
")"

if [[ -z "${file_path:-}" ]]; then
  exit 0
fi

if [[ "$file_path" == "$PROJECT_ROOT"* ]]; then
  rel_path="${file_path#"$PROJECT_ROOT"/}"
else
  rel_path="$file_path"
fi

nohup "$SYNC_SCRIPT" "$rel_path" >> "$PROJECT_ROOT/.cursor/feishu-sync.log" 2>&1 &

exit 0
