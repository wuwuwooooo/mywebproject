# Gitee Pipe 流水线 — YAML 编排 AI 智能助手需求说明书

| 属性 | 内容 |
|------|------|
| 产品 | Gitee Pipe 持续集成与持续交付（CI/CD） |
| 模块 | YAML 编排 AI 智能助手（列表创建 / 编排对话 / 修改 / 预览） |
| 版本 | **V2.5**（精简版） |
| 状态 | 原型已实现（规则引擎 Mock；全页双视图，可演进 LLM） |
| 关联文档 | [AI 创建流水线与插件统一需求说明书](./GiteePipe-AI创建流水线与插件统一需求说明书.md)、[插件中心 AI 智能生成插件需求说明书](./插件中心AI智能生成插件需求说明书.md) |
| 关联 Skill | `.cursor/skills/ai-pipeline-assistant/` |

---

## 1. 概述

DevOps 工程师配置 YAML 流水线需熟悉 `sources`、`variables`、`stages`、`jobs`、插件参数及 `dependsOn` 等语法。AI 助手通过自然语言生成可编辑 YAML，在配置页提供**全页对话助手**（与编排工作台双视图切换），支持多轮修改、行级 Diff 与发送即应用。

**双入口（共用同一生成引擎）：**

1. **列表「AI 创建流水线」**：创建草稿 → 助手全页视图 → 生成并立即应用 → 对话预览 → 工作台保存。
2. **编排页「AI 助手」**：`view=assistant` 对话创建或增量修改已有 YAML。

**术语：** Blueprint（`AiPipelineBlueprint`）、场景（`java_build`、`full_cicd` 等）、代码库工程（底栏可选）、HOST_SCRIPT 兜底、Diff（绿=新增、黄=修改）。

### 共通约定（与插件 AI 助手一致）

| 项 | 规则 |
|----|------|
| 创建 Prompt | trim ≥ 8 字，最大 500 字 |
| 修改 Prompt | trim ≥ 4 字 |
| 应用方式 | 生成/修改成功立即 `onYamlChange`；顶栏「保存」才持久化 |
| 引擎 | 规则引擎，模拟进度 2～4 秒；可演进 LLM |
| 助手 UI | 全页双视图；顶栏「流水线编排工作台」返回；清空会话不回滚 YAML |
| 互斥 | 图形可视化编排无 AI 入口；助手与插件任务面板互斥 |

---

## 2. 用户故事

| 编号 | 用户故事 | 验收要点 |
|------|---------|---------|
| US-01 | 列表选代码库工程生成集成流水线 | 识别工程类型；填充 sources；默认 full_cicd / npm_full_cicd |
| US-02 | 纯 Prompt 描述场景生成 YAML | ≥8 字；6 条示例 Tag |
| US-03 | 生成后预览任务流程图与完整 YAML | 任务图 + 语法高亮 + 优化建议；YAML 已同步 |
| US-04 | 编排页空白 YAML 上对话生成 | `aiCreateMode`；6～7 步进度；`createFlowDone` 后转修改 |
| US-05 | 已有 YAML 上增量修改（加阶段、改分支等） | Diff 绿/黄；变更明细；发送即应用 |
| US-06 | 列表与编排页同 Prompt 结果一致 | 共用 `generatePipelineBlueprint` |
| US-07 | 无白名单插件时 HOST_SCRIPT 兜底 | `fallbackTaskCount` + suggestions 提示 |

---

## 3. 功能需求

### 3.1 流程总览

```
列表创建：草稿流水线 → 助手（选工程 + Prompt）→ 生成 → 立即应用 → 预览 → 保存

编排创建：aiCreateMode 助手 → 生成 → 应用 → 预览

编排修改：助手 → Prompt → applyAiPipelineModification → Diff 预览 → 保存
```

引擎链路：`aiPipelinePromptAnalyzer` → `aiPipelineTaskPlanner` → `aiPipelineGenerator` → `pipelineYamlValidator`；选工程时前置 `codeProjectPipelinePlanner`。

### 3.2 入口与导航

| 编号 | 需求 |
|------|------|
| REQ-EN-01 | 列表 **「AI 创建流水线」**（与「新建流水线」并列；下拉首项亦为 AI 创建） |
| REQ-EN-02 | 点击后**不弹窗**；创建草稿（`configMode: yaml`、空白模板）并进入助手视图 |
| REQ-EN-03 | 编排页 YAML 模式 **「AI 助手」** → `view=assistant`；助手内 **「流水线编排工作台」** 返回 |
| REQ-EN-04 | 进入编排页插件面板默认收起；图形可视化模式无 AI 入口 |

### 3.3 AI 创建

| 编号 | 需求 |
|------|------|
| REQ-CR-01 | 底栏可选**代码库工程** + 必选**分支**（选工程时）；Prompt ≥8 字 |
| REQ-CR-02 | 发送后 `working`：选工程 7 步 / 未选 6 步 |
| REQ-CR-03 | 成功：`onYamlChange` + `create-preview`（任务图 + YAML + 建议）；Toast「流水线已生成，YAML 已应用」 |
| REQ-CR-04 | `onCreateComplete` 静默更新名称与元数据；`createFlowDone=true` 后转修改模式 |
| REQ-CR-05 | 无独立确认步骤；名称由生成引擎产出 |

**工程类型 → 默认场景：**

| 工程类型 | 场景 | 默认阶段 |
|---------|------|---------|
| Maven / Gradle | `full_cicd` | 构建 → 镜像 → K8s 部署 |
| NPM | `npm_full_cicd` | NPM 构建 → 镜像 → K8s 部署 |
| Docker / Go / Python | `docker_cicd` | 构建（可选）→ 镜像 → K8s 部署 |

**示例 Prompt（6 条）：** Java 构建、持续部署、质量门禁、制品晋级、集成编排、安全扫描（详见 `AI_PIPELINE_PROMPT_EXAMPLES`）。

### 3.4 AI 修改

| 编号 | 需求 |
|------|------|
| REQ-MD-01 | 以编排页 YAML 内存为基准；5 步进度 |
| REQ-MD-02 | 成功：`success` 气泡含行级 Diff + 「本次变更」列表；立即 `onYamlChange` |
| REQ-MD-03 | 无「应用」按钮；多轮可继续对话 |
| REQ-MD-04 | 动态修改建议 Chip ≤6 条（`getAiPipelineModifySuggestions`） |

**支持意图：** 整体重生成、改分支、重命名、开启触发、改 JDK、添加 variables、添加阶段（智能插入，非末尾追加）。

**修改示例：** 添加代码扫描、增加 K8s 部署、分支改 develop、开启自动触发、JDK 改 17、添加 DEPLOY_ENV 参数。

### 3.5 生成引擎与 YAML 约束

| 编号 | 需求 |
|------|------|
| REQ-GE-01 | 12 种 `PipelineScenario`；阶段排序：扫描 → 构建 → 测试 → 镜像 → 部署 |
| REQ-GE-02 | 无白名单插件 → `HOST_SCRIPT` 兜底，统计 `fallbackTaskCount` |
| REQ-GE-03 | `dependsOn` 仅同阶段内；`sources` 不支持 `${变量}` |
| REQ-GE-04 | `stages` 至少一阶段，每阶段至少一 job；`variables` 放常改项 |

**插件白名单（第一期）：** `JAVA_MAVEN`、`MAVEN_UNIT_TEST`、`NPM_BUILD`、`BUG_BYE_JAVA/JS`、`IMAGE_BUILD`、`K8S_DEPLOY`、`HOST_SCRIPT`。

**Blueprint 字段：** `pipelineName`、`yamlContent`、`summary`、`suggestions`、`scenario`、`validationPassed`、`fallbackTaskCount`、`codeProjectId/Name/Type`、`baseYaml`（修改 Diff 基准）。

### 3.6 会话与界面

| 编号 | 需求 |
|------|------|
| REQ-UI-01 | `view=config`：Tab + YAML 编辑器；`view=assistant`：全页 `PipelineAiAssistantPage` |
| REQ-UI-02 | 消息类型：`welcome` / `working` / `create-preview` / `success` / `error` |
| REQ-UI-03 | 消息区独立滚动；底栏固定输入；校验失败时 Alert 警告但仍可继续编辑 |
| REQ-UI-04 | 保存时若校验错误未清零 → Toast「保存失败！请调整流水线配置」 |

### 3.7 约束与例外

| 场景 | 行为 |
|------|------|
| Prompt < 8 / < 4 字 | Toast 拦截 |
| 选工程未选分支 | 发送禁用 |
| 生成/修改异常 | `error` 气泡，YAML 不变 |
| YAML 无法解析（修改） | 不修改，返回 error |
| 跨阶段 dependsOn | 校验报错 |
| 未保存刷新 | 丢失（预期） |
| HOST_SCRIPT 缺参数 | 校验错误；suggestions 提示替换 resourceId |

---

## 4. 演进规划

| 阶段 | 能力 |
|------|------|
| V2.3 | 全页双视图，废弃弹窗与侧边栏方案 |
| V2.5 | 需求文档精简；聚焦 Web UI |
| V2.6+ | Gitee Code API 替换 mock 工程 |
| V3.0 | LLM 接入；YAML AST 上下文；图形编排 AI 辅助 |

**实现参考：** `.cursor/skills/ai-pipeline-assistant/SKILL.md`
