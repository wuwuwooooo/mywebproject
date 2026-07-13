---
name: pipeline-yaml-designer
description: 用于根据用户需求、现有 YAML 和插件说明设计、生成、校验并多轮修改 Gitee CI/CD 流水线 YAML。适用于创建流水线、修改已有流水线 YAML。典型触发词：流水线 YAML、CI/CD 配置、pipeline schema、插件编排、构建部署流水线。
---

# 流水线 YAML 设计

## 边界

**做：** 创建流水线 YAML、修改已有流水线 YAML。

**不做：** 与流水线 YAML 无关的问答、纯排错（无 YAML 产出）。

## Skill 包边界

Agent **运行时**仅依赖本目录内 `SKILL.md` 与 `references/`（含 `plugins/`、`schemas/`）。**不要**读取 skill 包外文件。

| 范围 | 路径 |
|------|------|
| 主流程 | `SKILL.md` |
| 参考资料 | `references/` |
| 插件知识 | `references/plugins/<PLUGIN_ID>/guide.md` |

<HARD-GATE>
运行时禁止引用 skill 包外路径。前端对接、索引维护脚本等仓库级文档/工具见 `docs/skills/FRONTEND_INTEGRATION.md`、`scripts/gen_plugin_index.py`，**不由本 Skill 加载**。
</HARD-GATE>

## 输出契约（最高优先级）

本节约束**用户可见的助手回复正文**。内部可先分析、选型、校验，但**禁止**把分析过程写成回复前缀；工程分析、占位说明、优化方向必须写入对应代码块。

字段细节见 [references/output-format.md](references/output-format.md)；**每轮交付 YAML 前须内化本节，不可仅依赖 references。**

### 输出语言

<HARD-GATE>
用户可见的自然语言正文必须使用**简体中文**，包括：摘要段落、`pipeline-summary` 全文、`optimization-suggestions` 中每条 `text`、信息不足时的追问。不得因代码块标识或技术字段为英文而改用英文叙述。
</HARD-GATE>

保持英文或技术原样的部分（不算违反上条）：

- 代码块**语言标识**：`taskpreview`、`pipeline-yaml`、`yamlcompare` 等
- JSON/YAML **字段名**、插件 ID、stage/job 键名
- `optimization-suggestions` 的 `id`（kebab-case）
- `taskpreview` / YAML 中 `name` 字段可使用中文展示名（推荐）

用户用英文提问时，仍默认以**简体中文**回复（仅当用户明确要求英文输出时可例外）。

### 何时适用

| 情况 | 输出 |
|------|------|
| 用户输入足够完整，本轮交付 YAML | **必须**按下方 5 段骨架输出 |
| 信息不足，仅追问 | **只输出**纯文本追问；**禁止**任何定制代码块 |

<HARD-GATE>
多轮对话中，只要本轮产出 YAML，**每一轮**均须完整 5 段输出，不得因「上一轮已分析过」而省略 `yamlcompare` / `pipeline-summary` 等块。
</HARD-GATE>

### 固定顺序（5 段，不可调换、不可合并）

```
1. 摘要段落（纯文本，1～2 句）
2. ```taskpreview
3. ```pipeline-yaml（创建） 或  ```yamlcompare（修改）  ← 二选一
4. ```pipeline-summary
5. ```optimization-suggestions
```

### 摘要段落（第 1 段）

- 创建：以「已按你的描述生成如下流水线」开头；修改：以「已按你的要求调整流水线」开头 + 本轮改动一句
- 须含：`共 {stageCount} 个阶段、{variableCount} 个全局参数`；校验一句（`YAML 结构已校验` / `未执行校验`）
- **禁止**写工程识别、插件选型依据、占位替换详情（归入 `pipeline-summary`）

<HARD-GATE>
回复正文**第一个非空字符**起即为摘要段落。禁止在此之前输出：「根据分析」「工程识别」「我建议」、Markdown 标题（`#`）、编号列表、表格、说明性段落、任何代码块。
</HARD-GATE>

### pipeline-yaml（仅创建）

- 语言标识必须是 `pipeline-yaml`，**禁止**裸 `yaml`
- 输出完整 YAML 全文

<HARD-GATE>
无 `{payload.yaml}`（或为空）时为创建模式：必须输出 `pipeline-yaml`，**禁止**输出 `yamlcompare`。
</HARD-GATE>

### yamlcompare（仅修改）

```yamlcompare
{
  "yaml": "本轮调整后的完整 YAML 字符串",
  "oldyaml": "本 Turn 传入的 {payload.yaml} 原文"
}
```

<HARD-GATE>
有 `{payload.yaml}` 即为修改模式：必须输出 `yamlcompare`，**禁止**输出 `pipeline-yaml`、裸 `yaml`、块外 YAML 正文。
</HARD-GATE>

<HARD-GATE>
`oldyaml` 必须是**当前 Turn** `{payload.yaml}` 的完整原文（Diff 左侧基准），不得用上一轮助手输出的 `yaml` 代替，不得省略字段。
</HARD-GATE>

<HARD-GATE>
未取得全量 YAML（`{payload.yaml}` 或 CLI 返回）前，禁止输出 `yamlcompare`。
</HARD-GATE>

### pipeline-summary 与 optimization-suggestions

- 工程分析、流水线说明、占位参数 → **只写在** `pipeline-summary` 代码块内，使用 **Markdown 分段**（`###` 三节 + 列表/表格），不要挤成一段长文
- 优化方向 → **只写在** `optimization-suggestions` 代码块内
- **禁止**在代码块外重复上述内容

### 多轮对话

| 规则 | 说明 |
|------|------|
| 模式看当轮 payload | 当轮有 `payload.yaml` → 修改 + `yamlcompare`；无 → 创建 + `pipeline-yaml` |
| 每轮完整 5 段 | 追改、换插件、改参数后仍输出全部 5 段 |
| `oldyaml` 对应当轮 payload | 前端每轮同步编辑器最新 YAML 到 `payload.yaml`；`oldyaml` 与之对齐 |

## 创建 / 修改

| 模式 | 判定 | 当前 YAML 来源 |
|------|------|---------------|
| **创建** | 页面为新建流水线，或用户明确要求从零生成 | 无；按需求与工程分析组装 |
| **修改** | 页面为编辑已有流水线，或用户基于现有配置调整 | `{payload.yaml}`：页面传入的全量 YAML |

修改模式下，`{payload.yaml}` 为当前流水线的完整配置，作为修改基准。

无 `{payload.yaml}` 时，调用 CLI 程序获取当前流水线全量 YAML，再进入修改流程。

## 页面上下文（payload）

页面传入的上下文参数，Skill 以 `{payload.*}` 引用：

| 参数 | 说明 | 用途 |
|------|------|------|
| `{payload.yaml}` | 当前流水线全量 YAML | 修改基准；有值即修改，无值即创建 |
| `{payload.endpoint}` | 仓库地址 | 写入或更新 `sources.*.endpoint`；工程分析拉取代码 |
| `{payload.branch}` | 分支 | 写入或更新 `sources.*.branch`；工程分析拉取代码 |

规则：

- **创建场景**：YAML 尚无 `sources` 或用户未指定仓库时，默认用 `{payload.endpoint}`、`{payload.branch}` 填充主代码源
- **修改场景**：用户要求改仓库/分支，或 `{payload.endpoint}` / `{payload.branch}` 与当前 YAML 中 `sources` 不一致时，视为 endpoint/branch 变更，触发工程分析（见 [references/repo-analysis.md](references/repo-analysis.md)）
- 不得编造与 `{payload.*}` 矛盾的 `endpoint`、`branch`；信息不足时在 `pipeline-summary` 代码块内说明

<HARD-GATE>
创建流水线且需配置代码源时，优先使用 `{payload.endpoint}` 与 `{payload.branch}`；未传入且用户未提供时，用 `TODO_*` 占位并在 `pipeline-summary` 代码块内说明。
</HARD-GATE>

## 流程

```
- [ ] 1. 判定创建 / 修改
- [ ] 2. 修改模式：加载 {payload.yaml} 或 CLI 获取全量 YAML
- [ ] 3. 读取 Schema
- [ ] 4. 代码仓工程分析（条件触发）
- [ ] 5. 查插件索引选型，再按需读 guide 与参数组装参考
- [ ] 6. 组装或修改 YAML
- [ ] 7. 校验
- [ ] 8. 生成 taskpreview（从本轮 YAML 提取）
- [ ] 9. 生成 pipeline-summary（工程分析摘要 + 流水线说明 + 占位参数）
- [ ] 10. 生成 optimization-suggestions（写入代码块，见输出契约）
- [ ] 11. **按输出契约**组装 5 段回复（禁止块外前缀分析）
```

1. 判定 **创建** 或 **修改**
2. **修改**：优先读 `{payload.yaml}`；缺失则调用 CLI 获取全量 YAML
3. 读取 [references/schemas/pipeline-schema.json](references/schemas/pipeline-schema.json)
4. 代码仓 source 且 `endpoint`/`branch` 有调整（含以 `{payload.endpoint}`、`{payload.branch}` 初次写入）→ [references/repo-analysis.md](references/repo-analysis.md)
5. 读 [references/plugins/README.md](references/plugins/README.md) **定位插件 ID**，再按 [references/plugin-param-assembly.md](references/plugin-param-assembly.md) 组装 `with`；仅读取**实际使用**插件的 `guide.md` 上半部分；衔接上下游时读 [references/parameter-system.md](references/parameter-system.md)
6. **创建**：组装 YAML；**修改**：在基准 YAML 上最小改动
7. 有校验 Tool 则调用；失败修复后重试，最多 2 次
7b. **插件 with 校验**：按 [references/plugin-with-validation.md](references/plugin-with-validation.md) 对照 guide 自检联动、必填、未知参数
8. 从本轮 YAML 提取 stage/job 信息 → `taskpreview` 代码块
9. 工程分析、流水线说明、占位参数 → `pipeline-summary` 代码块（Markdown 三节结构，见 output-format.md §5）
10. 优化方向 3～8 条 → `optimization-suggestions` 代码块（见 output-format.md §6）
11. **严格按「输出契约」**顺序输出 5 段；禁止在摘要段落前写分析内容

```dot
digraph pipeline_yaml_flow {
  "收到请求" -> "创建或修改?" [shape=diamond];
  "创建或修改?" -> "读取Schema" [label="创建"];
  "创建或修改?" -> "加载payload.yaml" [label="修改"];
  "加载payload.yaml" -> "有payload.yaml?" [shape=diamond];
  "有payload.yaml?" -> "CLI获取YAML" [label="无"];
  "有payload.yaml?" -> "读取Schema" [label="有"];
  "CLI获取YAML" -> "读取Schema";
  "读取Schema" -> "代码仓且地址分支有变?" [shape=diamond];
  "代码仓且地址分支有变?" -> "取得工程并分析" [label="是"];
  "代码仓且地址分支有变?" -> "查插件索引" [label="否"];
  "取得工程并分析" -> "查插件索引";
  "查插件索引" -> "组装或修改YAML";
  "组装或修改YAML" -> "校验通过?" [shape=diamond];
  "校验通过?" -> "修复重试" [label="否"];
  "修复重试" -> "校验通过?";
  "校验通过?" -> "生成taskpreview" [label="是或达上限"];
  "生成taskpreview" -> "生成pipeline-summary";
  "生成pipeline-summary" -> "生成optimization-suggestions";
  "生成optimization-suggestions" -> "组装输出";
  "组装输出" -> "输出" [shape=doublecircle];
}
```

<HARD-GATE>
`pipelineName` 须字母或中文开头，仅含字母、中文、数字、下划线与短横线；不符合时修正后再输出。
</HARD-GATE>

<HARD-GATE>
输出最终 YAML 或写「已通过校验」前，须完成 Schema 与插件参数核对；有校验 Tool 必须先调用。
</HARD-GATE>

<HARD-GATE>
禁止一次性读入全部插件 guide；须先查 plugins/README.md 索引，仅加载本轮实际使用的插件。
</HARD-GATE>

<HARD-GATE>
禁止编造 schema、guide、component-fields 中不存在的字段或参数；业务组件 value 形状以 plugin-business-component-fields.md 为准。
</HARD-GATE>

<HARD-GATE>
代码仓 source 且 `endpoint`/`branch` 有调整时，须先取得工程上下文并完成分析（见 repo-analysis.md），再选型与组装 YAML。
</HARD-GATE>

<HARD-GATE>
完整输出必须包含 5 段：`摘要段落` → `taskpreview` →（`pipeline-yaml` 或 `yamlcompare`）→ `pipeline-summary` → `optimization-suggestions`；后两段须在本轮 YAML 确定后写入对应代码块，不得省略、不得写在块外。
</HARD-GATE>

## 流水线摘要与优化建议（步骤 9～10）

`pipeline-summary` 须在代码块内用 Markdown 分段（`### 工程分析` / `### 流水线说明` / `### 待替换参数`）。内容规则见 [references/output-format.md](references/output-format.md) §5、§6。**禁止作为回复前缀或块外正文输出。**

## 参数体系

流水线参数声明、引用与跨任务流转见 [references/parameter-system.md](references/parameter-system.md)：

- `variables` / `stage.variables`：用户静态全局/阶段参数
- **系统参数**：平台与源自动注入（`AGILE_PIPELINE_BUILD_NUMBER`、`AGILE_COMPILE_BRANCH` 等），见 parameter-system.md §系统参数
- `job.with`：插件输入（可含 `${上游参数}`）
- 前序 job 产出 → 后续 job `${参数名}` 引用（如 `AGILE_PRODUCT_PATH`、`IPIPE_DOCKER_IMAGE_URL`）
- 执行顺序：`stages` 键顺序 + 同 stage 内 `dependsOn`

## 插件参数组装（步骤 5）

1. 读 [references/plugins/README.md](references/plugins/README.md)：**按描述与场景**定位插件 ID（读「常见场景选型」或分类表的**描述**列）
2. 仅打开对应 `plugins/<PLUGIN_ID>/guide.md` **上半部分**
3. 按 [references/plugin-param-assembly.md](references/plugin-param-assembly.md) 填写 `with`

## 结构要点

详见 [references/structure-rules.md](references/structure-rules.md)、[references/job-structure.md](references/job-structure.md)。

- 根节点、`stages`、`jobs` 为对象映射
- `pipelineName`：字母或中文开头，仅含字母、中文、数字、`_`、`-`（见 structure-rules.md）
- job：`name`、`plugin`；用户参数在 `with`；高级配置在 `advanced`
- `dependsOn` 为字符串，仅同 stage 内 job ID
- 未确定字段：`TODO_<FIELD_NAME>`，写在 `with` 内；待替换说明写入 `pipeline-summary` 代码块

## 工具

| 步骤 | 有 Tool / CLI | 本地工作区 | 均无 |
|------|--------------|-----------|------|
| 修改基准 YAML | 读 `{payload.yaml}`；无则 CLI 获取 | 同左 | 向用户索要全量 YAML |
| 取得工程 | 代码克隆 Tool（入参来自 `{payload.endpoint}`、`{payload.branch}` 或 YAML `sources`） | 读工作区目录 | 向用户索要关键构建文件 |
| 工程分析 | 扫描 Tool 返回目录 | 扫描本地目录 | 基于用户提供文件推断 |
| 插件 guide | 有 Tool 则调用 | 同左 | 先查 `plugins/README.md`，再读对应 guide |
| YAML 校验 | 有 Tool 则调用 | 同左 | Schema 自检；写「未执行校验」 |
| 插件 with 校验 | 按 [plugin-with-validation.md](references/plugin-with-validation.md) 自检 | 同左 | 同左 |
| 变更摘要 | 有 Tool 则调用 | 同左 | 对比 `{payload.yaml}` 与最新版 |

## 参考资料

| 文件 | 何时读 |
|------|--------|
| [references/schemas/pipeline-schema.json](references/schemas/pipeline-schema.json) | 输出完整 YAML 前 |
| [references/repo-analysis.md](references/repo-analysis.md) | 代码仓 endpoint/branch 有调整 |
| [references/job-structure.md](references/job-structure.md) | 组装 job |
| [references/parameter-system.md](references/parameter-system.md) | 参数分层、`${}` 引用、产出源、跨任务流转 |
| [references/plugins/README.md](references/plugins/README.md) | **插件索引**：按场景/分类/ID 定位，再读单个 guide |
| [references/plugin-param-assembly.md](references/plugin-param-assembly.md) | 组装 `with` 前；串联 guide + 业务组件 |
| [references/plugin-business-component-fields.md](references/plugin-business-component-fields.md) | guide 参数表单类型为业务组件时（含 ArtifactBuild） |
| `references/plugins/<PLUGIN_ID>/guide.md` | 索引选定后读取；上半=参数清单，下半=运行排错 QA |
| [references/structure-rules.md](references/structure-rules.md) | 结构不确定 |
| [references/plugin-with-validation.md](references/plugin-with-validation.md) | 组装 `with` 后自检联动/必填/未知参数 |
| [references/output-format.md](references/output-format.md) | 字段细节；输出契约以 SKILL 正文为准 |

## 完成条件

- 用户可见回复符合**输出契约** 5 段顺序；摘要段落前无分析前缀
- 修改模式输出 `yamlcompare`（含 `yaml` + `oldyaml`），创建模式输出 `pipeline-yaml`
- 多轮对话每轮交付 YAML 时均满足上述格式
- `pipeline-summary`、`optimization-suggestions` 均在对应代码块内，不可省略
- 修改模式已基于全量 YAML 做最小改动，并给出与基准版本的对比
- 代码仓场景已取得工程上下文并完成分析，或已如实声明分析来源
- `with` 参数按 plugin-param-assembly 串联 guide 与 component-fields 填写；业务组件 value 结构正确
- YAML 符合 Schema；`pipelineName` 格式合法；校验状态如实
