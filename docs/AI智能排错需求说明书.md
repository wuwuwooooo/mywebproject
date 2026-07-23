# Gitee Pipe — AI 智能排错需求说明书

| 属性 | 内容 |
|------|------|
| 产品 | Gitee Pipe 持续集成与持续交付（CI/CD） |
| 模块 | AI 智能排错（Devtool 分析 / 用户反馈 / 知识库审核） |
| 版本 | **V1.1**（精简版） |
| 状态 | 原型已实现（规则引擎 + 知识库 Mock，可演进 LLM） |
| 关联文档 | [流水线 YAML 编排 AI 智能助手需求说明书](./流水线YAML编排AI智能助手需求说明书.md)；[【申万贯标】AI智能排错需求说明书](./【申万贯标】AI智能排错需求说明书.md)（飞书原文：[docx](https://giteecode.feishu.cn/docx/Bk6Ed40r3o6au2xiOEZcL13Hnsd)） |

---

## 1. 概述

流水线运行失败后，工程师需从冗长日志定位根因。AI 智能排错在**任务失败时**结合**流水线知识库**与**任务日志**，于图形可视化运行详情页 Devtool 输出结构化诊断，并支持反馈与知识贡献（SME 审核后沉淀）。

**产品形态：**

| 项 | 说明 |
|----|------|
| 触发 | 任务**失败**后展示 AI 入口；成功不展示 |
| 载体 | 列表 → 图形可视化失败运行 → **执行详情** → Devtool（左树 + 中日志 + 右 AI 侧栏） |
| 引擎 | 日志模式匹配 + 场景知识库（`aiPipelineRunTroubleshooter`）；可演进 LLM |
| 治理 | 产品配置 → 系统治理 → **流水线知识库审核** |

**目标：** 可操作根因分析与修复建议；引擎输出置信度、专家认证、证据日志等完整字段；Devtool V1.0 仅展示关键日志 / 解读 / 根因三章。

**禁止：** 不自动修改 YAML、不重跑、不修复凭证/主机。

**术语：** `AiTroubleshootAnalysis`（分析契约）、`TroubleshootKnowledgeItem`（知识条目）、场景（`maven-compile` / `agent-offline` / `generic` 等）、SME（审核人）。

---

## 2. 用户故事

| 编号 | 用户故事 | 验收要点 |
|------|---------|---------|
| US-01 | 图形运行详情查看失败任务阶段条与节点状态 | 阶段条绿/红；失败节点红标 |
| US-02 | 失败节点弹出卡片含日志与 AI 按钮 | 点击打开 Devtool，默认展开日志与 AI 侧栏 |
| US-03 | Devtool AI 侧栏展示关键日志、解读、根因 | 精简三段 + 底栏三反馈按钮 + 右下 FAB |
| US-04 | 约 5 秒内看到分析结果 | Mock ~600ms；Loading「AI 正在分析日志…」 |
| US-05 | 👍/👎 互斥反馈满意度 | 提交后感谢文案；不可重复切换 |
| US-06 | 💡 提交问题描述/根因/解决方案 | 三项必填；进入 `pending_review` |
| US-07 | SME 在知识库审核页同意/拒绝 | 同意 → `published`；拒绝 → `rejected` |
| US-08 | 无知识匹配时仍获通用分析 | `generic` 场景；置信度 62%；无专家认证 |
| US-09 | 成功任务不展示 AI 入口 | 不调用排错引擎 |

---

## 3. 功能需求

### 3.1 流程总览

```
任务失败 → 读取 logContent
  → inferScenario（意图识别）
  → matchKnowledge（匹配已发布知识）
  → 组装 AiTroubleshootAnalysis（命中模板 / generic 兜底）
  → Devtool 右侧栏展示（裁剪字段）
  → 用户反馈 / 知识贡献 → SME 审核
```

### 3.2 入口与触发

| 编号 | 需求 |
|------|------|
| REQ-EN-01 | 图形可视化且存在运行记录的流水线，点击名称/状态进入 `PipelineVisualRunPage` |
| REQ-EN-02 | **执行详情** Tab：阶段条 + 任务流程图；失败节点卡片含**日志**与 **AI 按钮** |
| REQ-EN-03 | 打开失败任务 Devtool 时默认展开日志 Tab 与 AI 侧栏 |
| REQ-EN-04 | 成功任务**不展示** AI 入口 |
| REQ-EN-05 | Demo：「前端构建部署流水线-日常环境」演示 Agent 离线 |

### 3.3 排错分析引擎

| 编号 | 需求 |
|------|------|
| REQ-AN-01 | 接口：`analyzePipelineRunFailure(pipeline, runResult): AiTroubleshootAnalysis` |
| REQ-AN-02 | 场景枚举：`maven-compile` / `maven-test` / `git-clone` / `npm-install` / `artifact-upload` / `agent-offline` / `generic` |
| REQ-AN-03 | 匹配优先级：知识库 `logPatterns` → 关键字 fallback → `generic` |
| REQ-AN-04 | 仅 `status=published` 知识参与匹配；待审/驳回不参与 |
| REQ-AN-05 | `evidenceLogs` 提取 ERROR 行，最多 3 条；须为日志原文，禁止捏造 |
| REQ-AN-06 | 未命中知识 → `buildGenericAnalysis`（62% 置信度，无 SME 认证） |
| REQ-AN-07 | V1.0 **无**对话式追问；切换 Devtool 任务须重新分析 |
| REQ-AN-08 | 回答不得声称已修复/已重跑；不得输出凭证明文 |

**输出字段（引擎层）：** `solutionId`、`confidenceScore`、`verifiedBySme`、`scenario`、`failedLocation`、`intro`、`oneLineDiagnosis`、`goodNews?`、`rootCause`、`fixGuide`、`evidenceLogs[]`、`quickVerify?`、`errorQuickRef?`

**Devtool 展示映射：**

| 引擎字段 | Devtool 展示 |
|---------|-------------|
| `evidenceLogs[0]` | 关键日志 |
| `oneLineDiagnosis` / `goodNews` | 关键日志解读 |
| `rootCause`（首条） | 根因 |
| `fixGuide` / 置信度 / SME 徽章 | V1.0 不展示（保留供演进） |

### 3.4 Devtool 界面

| 编号 | 需求 |
|------|------|
| REQ-DT-01 | 三栏：左任务树（180px）、中深色终端日志、右 AI 侧栏（~320px，深色 `#141414`） |
| REQ-DT-02 | 元信息行：状态 Tag、任务、插件、Agent ID |
| REQ-DT-03 | 底栏三按钮等宽：**👍 解决了** / **👎 还是没搞定** / **💡 我有更好的想法** |
| REQ-DT-04 | 右下 FAB（Robot 图标）toggle AI 侧栏显隐 |
| REQ-DT-05 | 文案中文 |

### 3.5 用户反馈

| 编号 | 需求 |
|------|------|
| REQ-FB-01 | 👍/👎 当次互斥；💡 贡献与满意度独立 |
| REQ-FB-02 | 贡献三项必填；提交调用 `addKnowledgeContribution`，状态 `pending_review` |
| REQ-FB-03 | 反馈 payload 含 `solutionId`；Mock 延迟 ~480ms |

### 3.6 知识库与 SME 审核

| 编号 | 需求 |
|------|------|
| REQ-KB-01 | 预置已发布场景：Maven 编译/单测、源码拉取、NPM 依赖、制品发布、Agent 离线 |
| REQ-KB-02 | 每条含 `logPatterns`、`confidenceScore`、`verifiedBySme`、`fixGuide` 等 |
| REQ-KA-01 | 审核入口：产品配置 → 系统治理 → 流水线知识库审核 |
| REQ-KA-02 | 列表：流水线详情、知识明细（Modal）、状态、提交人、时间、同意/拒绝 |
| REQ-KA-03 | 仅 `pending_review` 可审核；驳回不入库 |
| REQ-KA-04 | 审核通过后 Mock 仅改状态，**尚未**自动合并进 `TROUBLESHOOT_KNOWLEDGE_ITEMS` |

### 3.7 约束与例外

| 场景 | 行为 |
|------|------|
| 日志无匹配 | `generic`，62%，无专家认证 |
| 日志为空 | 仍返回 generic + 占位 intro |
| Loading 中切换任务 | 按新 `job.id` 重新分析 |
| 贡献字段未填全 | Toast 拦截 |
| 引擎异常（演进） | 展示错误提示，不展示半成品 |

**场景关键字 fallback（软匹配）：** `cannot find symbol` → maven-compile；`surefire` → maven-test；`git clone` → git-clone；`npm ERR!` → npm-install；`401`+artifact → artifact-upload；`Agent离线` → agent-offline。

---

## 4. 演进规划

| 阶段 | 能力 |
|------|------|
| V1.0 | Devtool 侧栏 + 知识库 Mock + 反馈审核 |
| V1.2 | Devtool 展示修复指南、速查表 |
| V1.3 | 对话式追问（须单独定义边界） |
| V2.0 | LLM/RAG 替换推断内核，契约不变；贡献审核后自动入库 |
