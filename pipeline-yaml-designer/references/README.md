# 参考资料索引

本目录按需加载，不要在未使用时一次性全部读入上下文。路径均相对于 **pipeline-yaml-designer** skill 包。

| 路径 | 用途 |
|------|------|
| `schemas/pipeline-schema.json` | 流水线根结构 Schema |
| `parameter-system.md` | **参数体系**：声明位置、作用域、`${}` 引用、产出源、跨任务流转 |
| `plugin-param-assembly.md` | **组装 with**：串联 guide 表单类型 → 业务组件 value |
| `plugin-with-validation.md` | **with 自校验**：联动、必填、未知参数（对照 guide） |
| `plugin-business-component-fields.md` | guide 参数为业务组件时：value 数据结构（含 ArtifactBuild） |
| `repo-analysis.md` | 代码仓 endpoint/branch（含 `{payload.endpoint}` / `{payload.branch}`）变更与工程分析 |
| `job-structure.md` | 任务级结构：`name` / `plugin` / `with` / `advanced` / `dependsOn` |
| `structure-rules.md` | 流水线整体结构约束与骨架示例 |
| `output-format.md` | 输出块字段细节；**执行优先级以 SKILL.md「输出契约」为准** |
| `plugins/README.md` | **插件索引**（86 个）：快速选型、按分类/ID 查 guide 路径 |
| `plugins/<PLUGIN_ID>/guide.md` | 索引选定后读取；上半=参数清单，下半=运行排错 QA |

## 使用顺序

1. 读 `pipeline-schema.json` 确定根结构。
2. 需理解参数声明、引用、上下游衔接 → 读 `parameter-system.md`。
3. 代码仓且 endpoint/branch 有调整（含 `{payload.endpoint}` / `{payload.branch}`）→ 读 `repo-analysis.md`
4. 组装 job 时读 `job-structure.md`，确认参数写在 `with`、高级配置写在 `advanced`。
5. 读 `plugins/README.md` 定位插件，再读 `plugin-param-assembly.md` 与对应 `guide.md` 上半部分；业务组件查 `plugin-business-component-fields.md`。
6. 填写 `with` 后按 `plugin-with-validation.md` 自检。
7. 衔接上下游参数时对照 `parameter-system.md` 与上游 guide「输出参数说明」。
8. 运行排错时再读对应 `guide.md` **下半部分**（`---` 后 QA）。
9. 结构或格式不确定时，再读 `structure-rules.md` 或 `output-format.md`。

## 仓库级文档（不在 skill 包内）

| 文档 / 工具 | 说明 |
|-------------|------|
| [../FRONTEND_INTEGRATION.md](../FRONTEND_INTEGRATION.md) | 前端对接：payload、Markdown 解析、UI 映射（**非 Agent 运行时**） |
| 仓库 `scripts/gen_plugin_index.py` | 维护插件索引 `plugins/README.md`（**非 Agent 运行时**） |
