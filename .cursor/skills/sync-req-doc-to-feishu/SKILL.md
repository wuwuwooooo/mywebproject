---
name: sync-req-doc-to-feishu
description: >-
  将 Cursor 生成的需求文档 Markdown 自动或手动同步到飞书云文档。使用 lark-cli
  docs +create / +update。当用户编写或更新 docs/ 下的需求说明书、PRD，或提到
  同步飞书、写入飞书文档、lark-cli 需求文档时使用。
metadata:
  requires:
    bins: ["lark-cli", "python3"]
---

# 需求文档 → 飞书云文档同步

将 `docs/` 目录下的 Markdown 需求文档，通过 `lark-cli` 写入飞书云文档。

## 前置条件

1. 安装 [lark-cli](https://github.com/larksuite/cli) 并加入 `PATH`
2. 首次使用执行：`lark-cli auth login`
3. 配置 `.cursor/feishu-docs.json`（可选 `defaultParentToken` 指定飞书文件夹）

## 自动同步（Hook）

项目已配置 Cursor `afterFileEdit` Hook：

- 当 Agent 编辑 `docs/**/*需求*.md` 或 `docs/**/*PRD*.md` 时，后台自动调用同步脚本
- 排除 `docs/PRD模板.md`
- 日志：`.cursor/feishu-sync.log`
- 映射表：`.cursor/feishu-docs.mapping.json`（本地路径 → 飞书 docToken / URL）

## 手动同步

```bash
# 同步单个文件
.cursor/scripts/sync-req-doc-to-feishu.sh docs/流水线YAML编排AI智能助手需求说明书.md

# 或 npm script
npm run sync-feishu -- docs/插件中心AI智能生成插件需求说明书.md

# 预览命令（不实际调用 API）
.cursor/scripts/sync-req-doc-to-feishu.sh --dry-run docs/AI智能排错需求说明书.md

# 强制新建文档（不复用已有 mapping）
.cursor/scripts/sync-req-doc-to-feishu.sh --force-create docs/xxx.md
```

## Agent 工作流

编写或更新需求文档后：

1. 将 Markdown 保存到 `docs/`（文件名含「需求」或「PRD」）
2. Hook 会自动触发同步；若需立即确认，手动执行上述命令
3. 同步成功后，将飞书 URL 告知用户（从 mapping 或命令输出读取）

## 配置说明

`.cursor/feishu-docs.json`：

| 字段 | 说明 |
|------|------|
| `enabled` | 总开关 |
| `autoSyncOnSave` | Hook 自动同步开关 |
| `defaultParentToken` | 新建文档的父文件夹 token |
| `docPatterns` | 匹配 glob 列表 |
| `excludePatterns` | 排除 glob 列表 |
| `updateCommand` | 更新已有文档时用 `overwrite`（默认） |

## lark-cli 命令参考

```bash
# 新建（Markdown 导入）
lark-cli docs +create --as user \
  --doc-format markdown --title "文档标题" \
  --content @docs/xxx.md

# 覆盖更新
lark-cli docs +update --as user \
  --doc "docToken或URL" \
  --command overwrite \
  --doc-format markdown \
  --content @docs/xxx.md
```

## 故障排查

- `lark-cli: command not found` → 安装 CLI 并 `export PATH`
- 认证失败 → `lark-cli auth login`
- 权限不足 → 确认飞书账号对目标文件夹有编辑权限
- 查看日志 → `.cursor/feishu-sync.log`

## 相关文件

- 配置：`.cursor/feishu-docs.json`
- 映射示例：`.cursor/feishu-docs.mapping.json.example`
- 同步脚本：`.cursor/scripts/sync-req-doc-to-feishu.py`
- Hook：`.cursor/hooks/sync-req-doc-to-feishu.sh`
