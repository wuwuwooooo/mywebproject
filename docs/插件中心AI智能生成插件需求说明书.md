# Gitee Pipe 插件中心 — AI 助手需求说明书

| 属性 | 内容 |
|------|------|
| 产品 | Gitee Pipe 插件开发平台 |
| 模块 | AI 助手（插件创建 / 增量修改 / 配置预览） |
| 版本 | **V2.2**（精简版） |
| 状态 | 原型已实现（规则引擎 Mock，可演进 LLM） |
| 关联文档 | [AI 创建流水线与插件统一需求说明书](./GiteePipe-AI创建流水线与插件统一需求说明书.md)、[流水线 YAML 编排 AI 智能助手需求说明书](./流水线YAML编排AI智能助手需求说明书.md) |

---

## 1. 概述

插件开发者需配置表单、步骤、结果、环境等多处信息，学习成本高。AI 助手在**插件开发工作台**内通过自然语言完成从零创建与增量修改，以 **Markdown 预览**展示结果，并**即时同步**至开发页内存配置。

**目标：** 自然语言生成 ≥80% 可用配置骨架；创建与修改在同一助手会话中完成；引擎可替换为 LLM 而不改 Blueprint 与 UI 契约。

**术语：** Prompt（用户描述）、Blueprint（`AiPluginBlueprint` JSON）、DevConfig（版本绑定配置）、助手视图（`view=assistant`）、工作台（`view=config`）。

### 共通约定（与流水线 AI 助手一致）

| 项 | 规则 |
|----|------|
| 创建 Prompt | trim ≥ 8 字，最大 500 字 |
| 修改 Prompt | trim ≥ 4 字 |
| 应用方式 | 发送即应用至内存 DevConfig；工作台「保存」才持久化 |
| 引擎 | 规则引擎（关键词 + 模板），模拟进度 2～4 秒；可演进 LLM |
| 助手 UI | 全页双视图；顶栏「插件开发工作台」返回；清空会话不回滚已应用配置 |
| 禁止行为 | 不自动发布、不自动上架、不修改已发布版本号/插件 ID |

---

## 2. 用户故事

| 编号 | 用户故事 | 验收要点 |
|------|---------|---------|
| US-01 | 列表「AI 创建插件」→ 全页助手，自然语言描述能力 | Prompt ≥8 字；6 步进度；6 条示例 Chip |
| US-02 | 未指定标识时确认名称/标识；显式合法标识时跳过确认 | 确认区只读；底部可调整标识；`标识为 xxx` 合法唯一则直出预览 |
| US-03 | Markdown 预览完整配置后切换工作台微调并保存 | 含表单/步骤/结果/环境；无「复制 Markdown」；须手动保存 |
| US-04 | 创建后继续对话增量修改（增字段、改步骤等） | ≥4 字；发送即应用；展示「本次变更」列表 |
| US-05 | 开发页随时进入助手多轮迭代 | 「AI 助手」入口；动态建议 Chip ≤6 条 |
| US-06 | 已发布保存策略与模糊修改保护 | 已发布改动须在工作台保存为新版本；无 changes 时不应用 |
| US-07 | 无模板命中时仍获通用骨架与建议 | `input_param` 占位 + 完善建议 |

---

## 3. 功能需求

### 3.1 流程总览

```
创建：列表入口 → 草稿插件 v1.0.0 → 助手 Prompt → 生成引擎
      →（可选）标识确认 → Markdown 预览 → 工作台保存

修改：开发页助手 → Prompt → 修改引擎 → 预览 + 变更列表 → 工作台保存
```

引擎链路：`aiPromptAnalyzer` → `aiPluginGenerator`（模板 / Prompt 驱动 / 通用骨架）→ `blueprintToDevConfig`；修改时走 `aiPluginModifier`。

### 3.2 入口与导航

| 编号 | 需求 |
|------|------|
| REQ-EN-01 | 列表 **「AI 创建插件」** → 开发页助手视图（无弹窗） |
| REQ-EN-02 | 开发页 **「AI 助手」** → 助手视图 |
| REQ-EN-03 | 助手顶栏 **「插件开发工作台」** 主按钮返回配置页；**无**左上角返回箭头 |
| REQ-EN-04 | 有历史时提供 **「清空会话」** |

### 3.3 AI 创建

| 编号 | 需求 |
|------|------|
| REQ-CR-01 | 自动创建草稿「AI 新插件」、v1.0.0、空 DevConfig |
| REQ-CR-02 | 欢迎卡片 + 6 条示例 Prompt Chip（点击填充不发送） |
| REQ-CR-03 | 发送后 `working` 消息，6 步进度 |
| REQ-CR-04 | 显式标识（`标识为` / `identifier:`）合法且唯一 → 跳过确认，直接 `create-preview` |
| REQ-CR-05 | 否则 → `create-identifier-confirm`；底部输入框可发送标识调整；确认后写入 DevConfig |
| REQ-CR-06 | 标识：字母开头，字母/数字/`_`/`-`；企业内唯一；缺省由名称生成英文 slug |
| REQ-CR-07 | 确认写入：状态 offline、v1.0.0、企业内公开、DevConfig 含表单/步骤/结果/环境 |

**示例 Prompt（6 条）：** Maven 构建、SonarQube 扫描、第三方测试平台、HTTP API、Shell 脚本、K8s 部署。

### 3.4 配置预览

| 编号 | 需求 |
|------|------|
| REQ-PV-01 | `create-preview` / 修改 `success` 均用 Markdown 渲染（`PluginAiMarkdownView`） |
| REQ-PV-02 | 含名称、摘要、基本信息表、表单、步骤、结果、回调、K8s 环境、建议 |
| REQ-PV-03 | 白底浅边框；摘要仅出现一次；历史消息存 `previewBlueprint` 快照 |

### 3.5 AI 修改

| 编号 | 需求 |
|------|------|
| REQ-MD-01 | 创建完成后同会话走修改模式；5 步进度 |
| REQ-MD-02 | 发送即应用；成功更新内存 DevConfig，**不**变更 versionId/version/identifier |
| REQ-MD-03 | 变更列表在预览下方：运行环境、回调、表单、步骤、结果 |
| REQ-MD-04 | 支持意图：增删字段、更新步骤、切换 runtime、回调开关、结果组件、整体重生成 |

### 3.6 生成引擎

| 编号 | 需求 |
|------|------|
| REQ-GE-01 | 7 类场景模板：HTTP API、Shell、通知、构建、扫描、K8s 部署、单测 |
| REQ-GE-02 | 策略优先级：Prompt 驱动 → 模板匹配 → 通用骨架 |
| REQ-GE-03 | 步骤 `${field}` 引用须与 `configComponents[].name` 一致 |
| REQ-GE-04 | runtime 推断：构建/扫描 → k8s；shell → host；API/通知 → serverless |

**Blueprint 契约（`AiPluginBlueprint`）：** `name`、`identifier`、`category`、`runtime`、`configComponents`、`resultComponents`、`steps`、`callbackEnabled`、`k8sConfig`、`summary`、`suggestions`。详见 `.cursor/skills/ai-plugin-assistant/SKILL.md`。

### 3.7 约束与例外

| 场景 | 行为 |
|------|------|
| Prompt < 8 字（创建）/ < 4 字（修改） | Toast 拦截 |
| 生成/修改异常 | `error` 消息，配置不变 |
| 标识重复或格式非法 | 确认失败 |
| 确认步骤中 | 禁止全量重生成；仅允许标识调整 |
| 已发布版本 | AI 可改本地草稿；工作台「保存」仅可创建为新版本 |
| 修改后未保存 | 刷新丢失（预期） |

**消息类型：** `welcome` / `working` / `create-identifier-confirm` / `create-preview` / `success` / `error`

---

## 4. 演进规划

| 阶段 | 能力 |
|------|------|
| V2.0 | 全页助手 + Markdown 预览 + 规则引擎 |
| V2.1+ | LLM 接入，保留 Blueprint 契约 |
| V2.2+ | 企业规范 RAG、安全审计 |
