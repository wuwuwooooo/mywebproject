# Gitee Pipe — Pipe AI 模块需求总纲

| 属性 | 内容 |
|------|------|
| 产品 | Gitee Pipe 持续集成与持续交付（CI/CD） |
| 模块 | Pipe AI（智能创建 / 运行 / 诊断 / 修复 / 知识治理） |
| 版本 | **V1.0** |
| 状态 | 总纲（索引 + 跨模块约束），详细需求见各子文档 |
| 覆盖范围 | 5 个能力域 + 1 个工程层；AI 模型配置、知识库版本记录**不在本期范围** |

---

## 一、背景

### 1.1 愿景

围绕 CI/CD 全生命周期构建 AI 能力闭环，让工程师用自然语言完成「创建配置 → 触发运行 → 观测进度 → 失败诊断 → 自动修复 → 知识沉淀」，把排错从小时级压到分钟级，把流水线搭建从熟悉语法压到一句话描述。

### 1.2 目标

| 编号 | 目标 | 度量 |
|------|------|------|
| G-01 | 一句话生成 ≥80% 可用配置骨架 | 创建后无需重写顶层结构 |
| G-02 | 运行、排错、修复可在会话内闭环 | 失败后无需跳出即可完成诊断与修复 |
| G-03 | 知识可自我进化 | 用户反馈与未命中自动发现经审核后回流知识库 |
| G-04 | 生成引擎可替换 | 规则引擎 → LLM 时 UI 与契约不变 |
| G-05 | 多端体验一致 | Gitee One Chat / Cursor / Pipe AI 共用同一套契约 |

### 1.3 核心术语

| 术语 | 说明 |
|------|------|
| **Blueprint** | UI 与生成引擎的唯一交接结构，分 `AiPipelineBlueprint` / `AiPluginBlueprint` |
| **PipelineRunConfig** | 单次运行的源与参数快照，触发 API 只认确认后的快照 |
| **AiTroubleshootAnalysis** | 排错分析契约，是排错展示与修复判定的共同输入 |
| **FixPlan** | 修复计划契约，含变更点、前后值、Diff |
| **知识条目** | 最小排错知识单元（场景、类型/插件、问题描述、根因、解决方案） |
| **SME** | Subject Matter Expert，领域专家，负责知识审核与维护 |
| **Skill** | 供 LLM / Agent 加载的系统指令，与产品能力语义等价 |
| **会话 kind** | 三端 UI 壳层可不同，但消息类型契约必须一致 |

### 1.4 能力地图

```
                        ┌───────────────────────────┐
                        │      用户自然语言输入       │
                        └─────────────┬─────────────┘
                                      ↓
        ┌─────────────────────────────────────────────────────┐
        │  D1 创建流水线   D2 创建插件   D3 触发运行            │
        │       ↓（配置落地）    ↓（流水线就绪）                │
        │  D4 智能排错 → 可修判定 → 自动修复 → 重跑             │
        │       ↓（未命中 / 用户贡献）                          │
        │  D5 流水线知识库（审核 → 已发布 → 回流匹配）           │
        └─────────────────────────────────────────────────────┘
                                      ↓
        ┌─────────────────────────────────────────────────────┐
        │  E Agent 工程层：意图路由 → Flow → Skill              │
        └─────────────────────────────────────────────────────┘
```

---

## 二、模块总览

> **总纲定位**：本文件只做索引、能力地图、跨模块契约与冲突处置。各能力域的**用户故事 / 流程 / 功能详细设计 / 方案边界**四要素在各自子文档中维护，总纲不重复承载。

| 域 ID | 能力域 | 权威文档 | 版本 / 模块 | 原型落地 |
|-------|--------|---------|------------|---------|
| **D1** | AI 创建流水线 | `docs/流水线YAML编排AI智能助手需求说明书.md` | V2.5 | ✅ 全页助手 |
| **D2** | AI 创建插件 | `docs/插件中心AI智能生成插件需求说明书.md` | V2.2 | ✅ Markdown 预览 |
| **D1+D2** | 统一说明（契约与 Skill 规范） | `docs/GiteePipe-AI创建流水线与插件统一需求说明书.md` | V2.1（**滞后，待回填**） | — |
| **D3** | AI 触发运行 | `docs/AI手动触发流水线Skill需求说明书.md` | M1–M7 | ✅ `PipeProductAiAssistantPage` |
| **D4** | AI 智能排错与自动修复 | `docs/流水线知识库产品需求说明书.md` M1–M2<br>`docs/AI智能排错需求说明书.md`<br>`docs/【申万贯标】AI智能排错需求说明书.md`<br>`docs/AI流水线失败诊断与自动修复Skill需求说明书.md` | V1.1 / M1–M6 | ✅ Devtool + `AiFixRemediationPage` |
| **D5** | 流水线知识库治理 | `docs/流水线知识库产品需求说明书.md` M3–M8<br>`docs/流水线知识库与智能排错方案.md` | M3–M8 | ✅ `AiKnowledgeAuditPage` |
| **E** | Agent 工程层 | `gitee-pipe-ai-flows/` | 架构 + System Prompt + 15 Flow | 部分 |

**本期不在范围：** AI 模型配置（飞书 1.1.2）、知识库版本记录（R1–R4）。

**建议测试优先级：** D3/M1 → D3/M3 → D3/M4 → D4 排错 → D5/M8 → D4 修复 → D1 → D2。

---

## 三、能力域摘要

### D1 · AI 创建流水线

| 项 | 内容 |
|----|------|
| **入口** | 流水线列表「AI 创建流水线」（与「新建流水线」并列）；编排页 YAML 模式「AI 助手」 |
| **形态** | **全页双视图**（`view=config` 工作台 / `view=assistant` 助手），V2.3 起废弃弹窗与侧边栏方案 |
| **创建** | 可选代码库工程 + 必选分支；或纯 Prompt（trim ≥8 字，最大 500 字）。6～7 步进度，成功即 `onYamlChange`，无独立确认步骤 |
| **修改** | 以编排页 YAML 内存为基准，Prompt ≥4 字；**发送即应用**，无「应用」按钮；行级 Diff（绿=新增、黄=修改）+「本次变更」列表 |
| **引擎** | `aiPipelinePromptAnalyzer` → `aiPipelineTaskPlanner` → `aiPipelineGenerator` → `pipelineYamlValidator`；选工程时前置 `codeProjectPipelinePlanner` |
| **场景** | 12 种 `PipelineScenario`，阶段按 扫描 → 构建 → 测试 → 镜像 → 部署 排序 |
| **兜底** | 无白名单插件 → `HOST_SCRIPT`，统计 `fallbackTaskCount`，suggestions 提示替换 resourceId |
| **YAML 约束** | `dependsOn` 仅同阶段内；`sources` 不支持 `${变量}`；`stages` 至少一阶段，每阶段至少一 job |
| **持久化** | 生成即写入内存 YAML，顶栏「保存」才持久化；清空会话不回滚 |
| **互斥** | 图形可视化编排无 AI 入口；助手与插件任务面板互斥 |

**工程类型 → 默认场景：** Maven/Gradle → `full_cicd`；NPM → `npm_full_cicd`；Docker/Go/Python → `docker_cicd`。

### D2 · AI 创建插件

| 项 | 内容 |
|----|------|
| **入口** | 插件列表「AI 创建插件」→ 开发页助手视图（无弹窗）；开发页顶栏「AI 助手」 |
| **创建** | 自动建草稿「AI 新插件」v1.0.0；Prompt ≥8 字（最大 500 字）；6 步进度 |
| **标识确认** | 显式标识（`标识为` / `identifier:`）合法且唯一 → 跳过确认直接预览；否则弹 `create-identifier-confirm`，确认前禁止新 Prompt、禁止全量重生成 |
| **预览** | Markdown 完整预览（`PluginAiMarkdownView`）：名称、摘要、基本信息表、表单、步骤、结果、回调、K8s 环境、建议 |
| **修改** | Prompt ≥4 字；发送即应用；**不变更** versionId / version / identifier；无 changes 时不应用 |
| **引擎** | `aiPromptAnalyzer` → `aiPluginGenerator`（Prompt 驱动 → 模板匹配 → 通用骨架）→ `blueprintToDevConfig`；修改走 `aiPluginModifier` |
| **runtime 推断** | 构建/扫描 → k8s；shell/主机 → host；API/通知 → serverless |
| **禁止** | 不自动发布、不自动上架、不修改已发布版本号/插件 ID |

### D3 · AI 触发运行（run-pipeline Skill）

| 模块 | 内容 |
|------|------|
| **M1** Skill 与多端接入 | 三端共用 Skill 正文与 7 个 Tool 契约；意图路由 `run_pipeline` |
| **M2** 流水线检索与定位 | 三路径：会话上下文优先 / 按源信息 / 按空间·分组·名称；候选 ≥2 须用户选择 |
| **M3** 参数确认与 NL 调整 | 展示 `PipelineRunConfig`；支持改分支与 variables；**不论有无参数都须确认**才可触发 |
| **M4** 触发与详情链接 | 返回构建号 + `runDetailUrl`；不支持批量触发与自动重试 |
| **M5** 实时运行进度 | 文本平铺「阶段名 · 任务名」，✓ / ⟳ / ○ / ✗；终态后定格不删除历史 |
| **M6** 终态结论 | 成功列产物与报告；失败 5 秒内自动排错；取消不排错 |
| **M7** 诊断流程路由 | 排错展示后自动进入；可修才询问，不可修静默结束；**FixPlan 落盘交给 fix-pipeline** |

**硬规则：** 先检索、后确认、再触发；密钥类参数只读占位，不可通过 NL 修改或展示明文；禁止捏造构建号、伪造日志、声称已修复或已重跑。

### D4 · AI 智能排错与自动修复

#### D4.1 排错分析（知识库 PRD M1）

| 项 | 内容 |
|----|------|
| **触发** | 图形可视化运行详情 → **失败任务** → 执行详情（左任务树 / 中日志 / 右 AI 面板）；**成功不展示入口** |
| **匹配** | 仅「已发布」知识参与；**优先按失败任务所属插件类型过滤**（本期变更）；未命中 → 模型兜底（中等置信）并触发未命中自动发现 |
| **展示** | 失败场景、置信度、是否专家认证、失败位置、构建号、关键日志（1～3 条）、一句话诊断、根因、修复指南 |
| **证据** | `evidenceLogs` 提取 ERROR 行，最多 3 条，须为日志原文，禁止捏造 |
| **禁止** | 不自动改配置、不自动重跑、不修复凭证/主机；不声称已修复或已重跑 |

#### D4.2 反馈与知识贡献（知识库 PRD M2）

- 👍 / 👎 **互斥**，选定不可切换；💡 贡献独立，任何时候可用。
- 正反馈提升 `confidence_score`（上限 100）并更新 `last_used_success`；负反馈降低分数（下限 0）。
- 贡献三项必填，提交后进入 `pending_review`；同一次分析中反馈区 Loading 防重复点击。

#### D4.3 可修判定与自动修复（fix-pipeline）

| 模块 | 内容 |
|------|------|
| **M2** 判定 | 不可修复规则优先命中 → 静默；可修复需同时满足「有明确变更点 + 有编辑权限」；无法归类**默认不可修复** |
| **M3** 修改策略 | 四类：依赖版本 / 编译命令 / 制品路径 / 参数定义；`before`、`after` 须来自真实配置解析 |
| **M4** 确认与执行 | 仅 fixable 时发 fix-offer（含变更列表 + Diff）；确认后 `applyPipelineFix` 落盘，版本号递增 |
| **M5** 重跑衔接 | 修复成功后询问重跑；**必须**走 run-pipeline M3 确认门禁，不得直接触发 |
| **M6** 静默结束 | 四类不可修复不询问修复、不询问重跑，保留排错结论与详情链接，Devtool 不展示「一键修复」 |

| 可修复 | 不可修复 |
|--------|---------|
| `dependency_version` | `code_error` |
| `compile_command` | `credential_expired` |
| `artifact_path` | `host_agent_failure` |
| `parameter_definition` | `plugin_issue` |

**边界：** 不改 `sources` 仓库地址、不改触发器、不改阶段拓扑；单次变更 ≤10 条；密文参数不可自动填充明文；不提供撤销修复。

**性能：** 判定 ≤2s；FixPlan 生成 ≤5s；应用保存 ≤5s。

### D5 · 流水线知识库治理

| 模块 | 内容 |
|------|------|
| **M3** 列表与检索 | 产品配置 → 系统治理 → 流水线知识库；筛选仅保留 类型 / 来源 / 审核状态；展示待审核数量 |
| **M4** 新增与编辑 | 管理员新增五项（场景绑定、问题描述、日志匹配规则、根因分析、解决方案），**创建后即发布** |
| **M5** 审核 | 待审条目可先调整再同意/拒绝；支持批量；审核意见双行（意见 + 人/时间） |
| **M6** 明细 | 完整诊断内容阅读；非预置已发布条目可编辑、可删除 |
| **M7** 未命中自动发现 | 排错未命中时自动沉淀候选条目（待审），同类不重复建条目，追加关联流水线，列表以 **+n** 汇总 |
| **M8** 匹配与预置 | 预置 Maven 编译/单测、源码拉取、NPM 依赖、制品发布等场景；知识库命中与模型兜底用同一套展示结构 |

**知识来源与默认处理：**

| 来源 | 默认处理 |
|------|---------|
| 系统预置 | 只读，不可编辑/删除 |
| 自定义（专家新增） | 创建后直接发布 |
| 用户贡献 | 待审核 → 通过后发布 |
| 未命中自动发现 | 待审核 → 通过后发布 |

**状态：** 待审核（不参与匹配）/ 已发布（可被引用）/ 已驳回（不入库）。

### E · Agent 工程层

| 项 | 内容 |
|----|------|
| **分层** | System Prompt（意图路由 + 上下文 + 状态机）→ Flow（场景流程）→ Tool（推断引擎）→ Skill（执行层） |
| **目录** | `gitee-pipe-ai-flows/`：`gitee-pipe-ai-agent-architecture.md`、`gitee-pipe-system-prompt.md`、`pipeline-ai-agent-追问逻辑设计.md`、`agent/flows/` |
| **Flow 现状** | pipeline 5（build / deploy / quality / release / _shared）、plugin 1（create）、query 1（pipeline-status）、troubleshoot 3（build-failure / deploy-failure / pipeline-slow）、_shared 4 |
| **对话规则** | 追问用选择题，不超过 3 个必填项；能推断的不问，能默认的不问；跨场景共享信息只分析一次 |
| **Skill 清单（需求侧）** | `create-pipeline`、`create-plugin`、`run-pipeline`、`fix-pipeline` |

---

## 四、跨模块契约与边界

### 4.1 共用契约

| 契约 | 定义处 | 消费方 |
|------|--------|--------|
| `AiPipelineBlueprint` | 统一文档 §2.2 | D1 UI、`aiPipelineGenerator`、`create-pipeline` Skill |
| `AiPluginBlueprint` | 统一文档 §2.2 | D2 UI、`aiPluginGenerator`、`create-plugin` Skill |
| `PipelineRunConfig` | D3 M3 | D3 M3/M4、D4.3 M5 重跑 |
| `AiTroubleshootAnalysis` | D4.1 | D4 排错展示、D4.3 判定输入 |
| `FixPlan` / `UnfixableResult` | D4.3 M1 | D4.3 M3/M4 |
| `TroubleshootKnowledgeItem` | D5 M8 | D4.1 匹配、D5 治理 |

### 4.2 会话 kind 全集

| 域 | kind |
|----|------|
| D1 流水线助手 | `welcome` / `working` / `create-preview` / `success` / `error` |
| D2 插件助手 | `welcome` / `working` / `create-identifier-confirm` / `create-preview` / `success` / `error` |
| D3 运行 | `run-config` / `run-progress` / `run-success` / `run-failure` |
| D4 诊断修复 | `diagnosis-enter` / `fix-offer` / `fix-applied` / `fix-error` / `fix-diagnosis` / `rerun-offer` |

> 三端 UI 壳层可不同，**kind 名称与承载结构必须一致**。

### 4.3 共用引擎与硬约束

| 约束 | 适用 |
|------|------|
| 排错引擎、知识库匹配规则、Devtool 展示共用一套，不重写 | D3 M6/M7、D4 |
| 创建 Prompt ≥8 字（最大 500 字）、修改 Prompt ≥4 字 | D1、D2 |
| 生成/修改成功仅写内存，顶栏「保存」才持久化 | D1、D2 |
| 密钥类参数不展示明文、不可通过 NL 修改 | D3 M3、D4.3 M3 |
| 无流水线编辑权限时不展示 fix-offer，降级为建议 + 编排页链接 | D4.3 |
| 审计：记录来源端、操作人、变更摘要、版本号 | D3、D4.3 |

### 4.4 意图互斥与路由

| 请求 | 路由 |
|------|------|
| 流水线 / YAML 编排 / CI/CD 配置 | `create-pipeline` |
| 插件 / 表单+步骤 | `create-plugin` |
| 运行 / 触发 / 执行构建 | `run-pipeline` |
| 失败诊断与自动修复 | `fix-pipeline` |

流水线请求不得用 `create-plugin`，插件请求不得用 `create-pipeline`；运行意图与「创建流水线」「查询构建历史」互斥，由 System Prompt 路由。

### 4.5 三端接入矩阵

| 端 | 创建（D1/D2） | 运行（D3） | 排错（D4.1） | 修复（D4.3） |
|----|------|------|------|------|
| Gitee One Chat | — | ✅ | ✅ 失败卡片 | ✅ |
| Cursor | ✅ 加载 Skill | ✅ 加载 Skill | ✅ | ✅ |
| Pipe AI（产品内） | ✅ 全页助手 | ✅ 会话 | ✅ Devtool 侧栏 | ✅ |

---

## 五、冲突处置

| # | 冲突点 | 处置 | 状态 |
|---|--------|------|------|
| 1 | 流水线 AI 创建形态：统一文档 V2.1「弹窗 720px」 vs V2.5「不弹窗，全页双视图」 | **以 V2.5 为准**；统一文档 V2.1 §3.2.2 待回填 | ✅ 已决 |
| 2 | 编排页形态：统一文档「右侧 440px 侧边栏 + 应用按钮」 vs V2.5「全页双视图 + 发送即应用」 | **以 V2.5 为准**；统一文档 V2.1 §3.2.3 待回填 | ✅ 已决 |
| 3 | 排错展示字段：V1.1「置信度/专家认证/修复指南 V1.0 不展示」 vs 知识库 PRD M1「必须展示」 | **全展示**；V1.1 §3.3 展示映射表「V1.0 不展示」注释作废 | ✅ 已决 |
| 4 | 插件模板数量：统一文档 8 类（含「计算」） vs 插件 V2.2 7 类 | 待确认是否补「计算」类模板 | ⚠️ 待决 |
| 5 | 排错匹配逻辑：知识库 PRD「优先按插件类型过滤」 vs V1.1「场景枚举 + logPatterns → 关键字 fallback」 | V1.1 §3.3 REQ-AN-02/03 待同步为插件类型优先 | ⚠️ 待决 |
| 6 | run-pipeline M7 与 fix-pipeline M2/M4/M6 整段重复，且确认话术两套（「需要/不需要」 vs 「确认修复/暂不需要」） | 待确认是否将 M7 收缩为纯路由、判定与话术统一收口到 fix-pipeline | ⚠️ 待决 |
| 7 | Agent 架构文档 `skills/` 命名 `update-pipeline` / `query-pipeline` / `suggest-fix`，与需求侧 `fix-pipeline` 等对不上 | 待确认 Skill 命名基线 | ⚠️ 待决 |
| 8 | 排错「重试」入口：原型未实现、需求文档未定义 | 是否补需求 + 补原型 | ⚠️ 待决 |

---

## 六、影响范围

### 6.1 受影响的文档

| 文档 | 影响 |
|------|------|
| `docs/GiteePipe-AI创建流水线与插件统一需求说明书.md` | §3.2.2、§3.2.3 需按 V2.5 回填；§3.3.4 模板数量待核对 |
| `docs/AI智能排错需求说明书.md` | §3.3 展示映射表、§3.3 REQ-AN-02/03 匹配逻辑需同步 |
| `docs/AI手动触发流水线Skill需求说明书.md` | M7 是否收缩为路由待决 |
| `gitee-pipe-ai-flows/gitee-pipe-ai-agent-architecture.md` | Skill 命名与目录规划待对齐 |

### 6.2 受影响的原型

| 能力域 | 组件 |
|--------|------|
| D1 | `src/components/Pipeline/` 全页助手相关 |
| D2 | `src/components/PluginCenter/` 助手与 Markdown 预览 |
| D3 | `src/components/PipeApp/PipeProductAiAssistantPage.tsx`、`PipelineRunConfigPanel.tsx`、`PipelineRunProgressView.tsx`、`PipelineRunSuccessView.tsx`、`PipelineRunTroubleshootView.tsx` |
| D4 | `src/components/PipeApp/AiFixRemediationPage.tsx`、`src/components/Troubleshoot/AiTroubleshootAnalysisView.tsx`、`AiTroubleshootDevtoolPanel.tsx`、`AiTroubleshootFeedbackActions.tsx`、`PipelineRunFailureFixModal.tsx` |
| D5 | `src/components/Troubleshoot/AiKnowledgeAuditPage.tsx`、`PipelineKnowledgeFormModal.tsx`、`PipelineKnowledgeReviewModal.tsx`、`PipelineKnowledgeDetailModal.tsx` |

### 6.3 不在本期范围

- AI 模型配置（飞书 1.1.2，原型 `src/components/ProductConfig/AiModelConfigPage.tsx`）
- 知识库版本记录（R1 自动记录 / R2 历史视图 / R3 版本对比 / R4 回滚）

---

## 七、演进路线

| 阶段 | 能力 |
|------|------|
| 当前 | 规则引擎 + 双模块 UI + Dev Skill；Runtime Skill 文档化 |
| 近期 | Skill 自动化校验 CI；冲突项回填统一 |
| V3.0 | LLM 替换 generator 内核，Blueprint / FixPlan 契约不变；Skill 正文转为 System Prompt |
| V3.1 | `gitee pipe ai generate` CLI，Skill 作为 API `skill_id` |
| V4.0 | 跨模块组合 Skill：「先创建插件 → 插入流水线」 |
