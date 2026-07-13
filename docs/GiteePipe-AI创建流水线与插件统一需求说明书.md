# Gitee Pipe — AI 创建流水线与插件统一需求说明书

| 属性 | 内容 |
|------|------|
| 产品 | Gitee Pipe 持续集成与持续交付（CI/CD） |
| 模块 | AI 自治生成能力（流水线 YAML + 插件开发配置） |
| 版本 | **V2.1** |
| 状态 | 原型已实现（规则引擎 Mock，可演进 LLM + System Skill） |
| 关联文档 | `docs/流水线YAML编排AI智能助手需求说明书.md`、`docs/插件中心AI智能生成插件需求说明书.md` |
| 关联 Skill | `.cursor/skills/ai-pipeline-assistant/`、`.cursor/skills/ai-plugin-assistant/`、`.claude/skills/create-pipeline.md`、`.claude/skills/create-plugin.md` |

---

## 1. 概述

### 1.1 背景

Gitee Pipe 2026 年战略目标之一是 **AI 自治流水线**：75% 流水线场景由 AI 生成并可用。当前产品已在两条主链路上落地 AI 辅助能力：

| 链路 | 产物 | 用户角色 |
|------|------|---------|
| **AI 创建流水线** | 声明式流水线 YAML（sources / variables / stages） | DevOps 工程师、研发工程师 |
| **AI 创建插件** | 插件开发配置（表单 / 步骤 / 结果 / 环境） | 插件开发者、平台管理员 |

两条链路共享同一产品理念：**自然语言 → Blueprint → 预览确认 → 可编辑落地**，但面向不同抽象层级（编排 vs 能力封装）。

### 1.2 统一目标

| 编号 | 目标 | 度量 |
|------|------|------|
| G-01 | 用户用一句话描述场景，生成 ≥80% 可用配置骨架 | 创建后无需重写顶层结构 |
| G-02 | 双入口 / 双视图体验一致 | 列表创建与编排/开发页助手结果一致 |
| G-03 | 支持多轮增量修改 | 创建后可对话微调，无需全文重写 |
| G-04 | 引擎可替换 | 规则引擎 → LLM 时 UI 与 Blueprint 契约不变 |
| G-05 | System Skill 与产品能力对齐 | Skill 版本与场景模板、校验规则同步 |

### 1.3 术语

| 术语 | 流水线 | 插件 |
|------|--------|------|
| **Prompt** | 自然语言流水线需求 | 自然语言插件能力描述 |
| **Blueprint** | `AiPipelineBlueprint` | `AiPluginBlueprint` |
| **规则引擎** | 关键词 + 场景模板 + 任务规划 | 关键词 + 8 类模板 + 字段解析 |
| **System Skill** | 指导 LLM/Agent 生成流水线 YAML 的系统指令 | 指导 LLM/Agent 生成插件 YAML 的系统指令 |
| **应用/确认** | 写入 YAML 编辑器或创建流水线记录 | 写入 DevConfig + 确认插件元信息 |

### 1.4 能力关系

```
                    ┌─────────────────────────────────────┐
                    │         用户自然语言 Prompt          │
                    └─────────────────┬───────────────────┘
                                      │
              ┌───────────────────────┴───────────────────────┐
              ▼                                               ▼
   ┌──────────────────────┐                     ┌──────────────────────┐
   │   AI 创建流水线       │                     │   AI 创建插件         │
   │   产物：Pipeline YAML │                     │   产物：Plugin DevConfig│
   └──────────┬───────────┘                     └──────────┬───────────┘
              │         stages.jobs.plugin 引用 ──────────────┘
              ▼
   ┌──────────────────────────────────────────────────────────┐
   │  System Skill 层（create-pipeline / create-plugin）       │
   └──────────────────────────────────────────────────────────┘
```

---

## 2. 统一架构

### 2.1 分层模型

| 层级 | 职责 | 流水线 | 插件 |
|------|------|--------|------|
| **L1 交互层** | 入口、会话、预览、确认 | 列表弹窗 + 编排页侧边栏 | 列表直达助手 + 开发页助手 |
| **L2 编排层** | 模式推断、进度、消息状态机 | create / modify | create / modify + 标识确认 |
| **L3 生成层** | Prompt 解析 → Blueprint | `aiPipelineGenerator` | `aiPluginGenerator` |
| **L4 校验层** | 结构校验、Diff、建议 | `pipelineYamlValidator` | `pluginDevYaml` + 业务规则 |
| **L5 Skill 层** | LLM 系统指令（演进） | `create-pipeline` | `create-plugin` |

### 2.2 Blueprint 契约

两类 Blueprint 均为 **UI 与生成引擎的唯一交接结构**，LLM 接入时输出必须可反序列化为相同字段。

**流水线 `AiPipelineBlueprint`：**

```typescript
interface AiPipelineBlueprint {
  pipelineName: string;
  yamlContent: string;
  summary: string;
  suggestions: string[];
  scenario: PipelineScenario;
  validationPassed: boolean;
  fallbackTaskCount?: number;
  codeProjectId?: string;
  codeProjectName?: string;
  codeProjectType?: string;
}
```

**插件 `AiPluginBlueprint`：**

```typescript
interface AiPluginBlueprint {
  name: string;
  identifier: string;
  category: 'security' | 'test' | 'build' | 'deploy' | 'tool';
  description: string;
  versionDescription: string;
  runtime: 'k8s' | 'host' | 'serverless';
  configComponents: PluginFormComponent[];
  resultComponents: PluginFormComponent[];
  steps: PluginBackendStep[];
  callbackEnabled: boolean;
  callbackScript: string;
  k8sConfig?: Partial<PluginK8sRuntimeConfig>;
  summary: string;
  suggestions: string[];
}
```

### 2.3 引擎演进策略

| 阶段 | 实现 | System Skill 角色 |
|------|------|------------------|
| **当前（V2.0）** | 前端规则引擎 + 模拟进度 | 文档化规范；供 IDE/外部 Agent |
| **演进（V3.0）** | LLM 替换 generator 内核 | Skill 正文作为 System Prompt 注入 |
| **约束** | UI、Blueprint、校验器、系统边界不变 | Skill 版本号与场景表同步发布 |

---

## 3. 功能需求

### 3.1 功能总览

两条 AI 生成链路共享 **「Prompt → Blueprint → 预览确认 → 落地」** 模式，功能模块划分如下：

```
链路 A — AI 创建流水线（§3.2）
  入口与导航（列表弹窗 / 编排页侧边栏）
    → 列表创建：选工程 + Prompt → 预览 → 创建记录
    → 编排助手：推断 create/modify → 预览/Diff → 「应用」写入编辑器
    → 生成引擎：场景匹配 → 任务规划 → YAML 校验

链路 B — AI 创建插件（§3.3）
  入口与导航（列表直达 / 开发页助手）
    → 创建：Prompt → 生成 → 信息确认 → Markdown 预览
    → 修改：Prompt → 发送即应用 → 预览 + 变更列表
    → 生成引擎：模板匹配 / Prompt 驱动 → DevConfig

共性
  · 列表页与编排/开发页助手共用同一 generator
  · 规则引擎（当前），可演进 LLM + System Skill（§5）
  · 不自动发布、不自动上架
```

| 功能域 | 流水线模块（§3.2） | 插件模块（§3.3） | 落地方式 |
|--------|------------------|----------------|---------|
| 入口与导航 | 列表弹窗 + 编排侧边栏 | 全页助手 + 工作台切换 | — |
| 创建 | 列表预览 → 创建记录 | Prompt → 确认 → DevConfig | 流水线记录 / Mock 存储 |
| 修改 | 侧边栏 Diff → 「应用」 | 发送即应用 → 变更列表 | YAML 编辑器 / 内存 DevConfig |
| 预览 | 任务图 + YAML + 摘要 | Markdown 完整预览 | 不持久化 |
| 生成引擎 | 12 场景 + HOST_SCRIPT 兜底 | 8 模板 + 通用骨架 | Blueprint 契约 |

### 3.2 AI 创建流水线

#### 3.2.1 入口与导航

| 编号 | 需求 |
|------|------|
| REQ-P-EN-01 | 流水线列表页提供 **「AI 创建流水线」** 按钮，与「新建流水线」并列 |
| REQ-P-EN-02 | 「新建流水线」下拉首项为「AI 创建流水线」 |
| REQ-P-EN-03 | 编排页 YAML 模式工具栏提供 **「AI 助手」** 按钮，切换侧边栏 |
| REQ-P-EN-04 | 图形可视化编排模式**不提供** AI 助手入口 |
| REQ-P-EN-05 | AI 助手与插件任务面板**互斥**展示；进入编排页时插件面板默认收起 |
| REQ-P-EN-06 | 列表页与编排页 **共用** `generatePipelineBlueprint` / `applyAiPipelineModification` |

#### 3.2.2 列表页 AI 创建

**流程：**

```
点击「AI 创建流水线」（弹窗 720px）
  → 选工程（可选）+ Prompt
  → 6～7 步生成进度
  → 预览：摘要 + 任务图 + YAML（可改名称）
  → 「创建并进入编排」：写入流水线记录，跳转编排页
```

| 编号 | 需求 |
|------|------|
| REQ-P-CR-01 | 支持双路径：**选代码库工程** 或 **纯 Prompt（≥8 字）** 或 **二者组合** |
| REQ-P-CR-02 | 未选工程时 Prompt 必填（标签带 `*`）；已选工程时补充描述可选 |
| REQ-P-CR-03 | 未满足条件时「开始生成」禁用；拦截 Toast 提示 |
| REQ-P-CR-04 | 展示 **6 条**示例 Prompt Tag，点击填充 |
| REQ-P-CR-05 | 选工程后展示识别提示卡片：工程类型、仓库路径、默认分支、JDK/Node 版本 |
| REQ-P-CR-06 | 生成中禁止关闭弹窗；失败 Toast 并回到 input 阶段 |
| REQ-P-CR-07 | 预览含：生成摘要、校验警告、可编辑流水线名称、指标卡片、任务预览图、YAML 预览、优化建议 |
| REQ-P-CR-08 | YAML 预览默认折叠前 30 行，可展开 |
| REQ-P-CR-09 | 「创建并进入编排」：创建 YAML 流水线记录，跳转编排页「流程编排」Tab |

**工程类型 → 默认集成场景：**

| 工程类型 | 场景 | 默认阶段 |
|---------|------|---------|
| Maven / Gradle | `full_cicd` | 构建 → 镜像 → K8s 部署 |
| NPM | `npm_full_cicd` | NPM 构建 → 镜像 → K8s 部署 |
| Docker / Go / Python | `docker_cicd` | 构建（可选）→ 镜像 → K8s 部署 |

**内置示例 Prompt（6 条）：**

1. Java 构建：提交触发，JDK 17，单测，JAR 上传制品库  
2. 持续部署：dev 合并触发，镜像 → staging → 冒烟 → 人工审批 → production  
3. 质量门禁：提交触发，覆盖率低于阈值则失败阻断  
4. 制品晋级：手动触发，snapshot → release  
5. 集成编排：上游构建 → 并行集成测试+安全扫描 → 部署  
6. 安全扫描：定时触发，SAST + CVE，高危告警  

#### 3.2.3 编排页 AI 助手

| 编号 | 需求 |
|------|------|
| REQ-P-AS-01 | 左侧 YAML 编辑器，右侧 AI 助手侧边栏（默认 440px，可拖拽 320～720px） |
| REQ-P-AS-02 | 侧边栏宽度持久化至 `localStorage`（`pipeline-ai-panel-width`） |
| REQ-P-AS-03 | 发送 Prompt 时自动推断 **create** / **modify** 模式 |
| REQ-P-AS-04 | 欢迎态展示最多 **4 条**示例 Prompt Chip |
| REQ-P-AS-05 | 输入框最多 **800 字**；Enter 发送，Shift+Enter 换行 |
| REQ-P-AS-06 | 生成结果以气泡展示：摘要、suggestions、变更明细（修改时）、YAML 预览 |
| REQ-P-AS-07 | 修改模式展示 **行级 Diff**（绿=新增，黄=修改） |
| REQ-P-AS-08 | 点击 **「应用」** 将 YAML 写入左侧编辑器；应用后变为「已应用」 |

**模式判定：**

| 条件 | 模式 |
|------|------|
| Prompt 含「创建/新建/生成…流水线/从零/空白」 | create |
| Prompt 含「添加/修改/改为/增加/删除/更新/调整/替换」 | modify |
| 当前 YAML 为空白模板或所有阶段 jobs 为空 | create |
| 其他 | modify |

#### 3.2.4 生成引擎与场景

| 编号 | 需求 |
|------|------|
| REQ-P-GE-01 | 生成链路：Prompt 解析 → 任务规划 → YAML 组装 → 结构校验 |
| REQ-P-GE-02 | 支持 12 种 `PipelineScenario`（见下表） |
| REQ-P-GE-03 | 无白名单插件时回退 `HOST_SCRIPT`，统计 `fallbackTaskCount` |
| REQ-P-GE-04 | 阶段按 **扫描 → 构建 → 测试 → 镜像 → 部署** 排序 |
| REQ-P-GE-05 | 增量添加阶段时**智能插入**，非简单追加到末尾 |
| REQ-P-GE-06 | 生成结果经 `validatePipelineYaml`，`validationPassed` 反映校验状态 |
| REQ-P-GE-07 | `suggestions` 须覆盖占位项（endpoint、resourceId、ARTIFACT_REPO 等） |

**场景一览：**

| 场景 | 典型触发词 | 阶段概要 |
|------|-----------|---------|
| `java_build` | Java 构建、编译+单测+制品 | 编译 → 单测 → 制品上传 |
| `maven_ci` / `maven_test` | maven、单测 | 构建 / 单测 |
| `code_scan` | 扫描、Sonar、漏洞 | Java/JS 扫描 |
| `npm_ci` / `npm_full_cicd` | npm、前端 | 构建 / 构建+镜像+部署 |
| `docker_build` / `docker_cicd` | 镜像、docker | 镜像 / 镜像+部署 |
| `full_cicd` | 完整 CI/CD | 构建 → 镜像 → K8s 部署 |
| `k8s_deploy` | k8s、部署 | K8s 部署 |
| `host_script` | 主机、shell | 主机脚本 |
| `generic` | 无匹配 | 基础骨架 |

**插件白名单（第一期）：**

| 插件 | 用途 |
|------|------|
| `_system@JAVA_MAVEN@v1.0.0` | Maven 构建 |
| `_system@MAVEN_UNIT_TEST@v1.0.0` | 单元测试 |
| `BUG_BYE_JAVA` / `BUG_BYE_JS` | 代码扫描 |
| `_system@image-build@*` | 镜像构建 |
| `_system@K8s-deploy@*` | K8s 部署 |
| `HOST_SCRIPT` / `HOST_COMPILATION` | 主机命令 / 兜底 |

**YAML 结构约束：**

- 顶层：`pipelineName`、`sources`、`variables`（可选）、`stages`（必填）
- 阶段 key：字母开头，仅含字母数字下划线
- `dependsOn` **仅同阶段内**；阶段间按声明顺序串行
- `sources` 不支持 `${变量}` 引用

**生成进度（6～7 步）：**

1. 正在识别所选代码库工程类型…（**仅**已选工程时）  
2. 正在理解您的流水线需求…  
3. 正在匹配 YAML 语法规则与插件能力…  
4. 正在生成 sources、variables 与 stages…  
5. 正在编排阶段任务与插件参数…  
6. 正在执行语法与结构校验…  
7. 生成完成，请预览 YAML 配置  

---

### 3.3 AI 创建插件

> 插件 AI 助手详细功能需求见 `docs/插件中心AI智能生成插件需求说明书.md` §2。以下为统一文档摘要。

#### 3.3.1 入口与导航

| 编号 | 需求 |
|------|------|
| REQ-PL-EN-01 | 插件列表 **「AI 创建插件」** → 直达开发页助手视图（无弹窗） |
| REQ-PL-EN-02 | 开发页顶栏 **「AI 助手」** 切换助手视图 |
| REQ-PL-EN-03 | 助手顶栏 **「插件开发工作台」** 主按钮返回配置视图 |
| REQ-PL-EN-04 | 助手顶栏不展示插件名/版本/状态 Tag，无左上角返回箭头 |

#### 3.3.2 AI 创建流程

| 编号 | 需求 |
|------|------|
| REQ-PL-CR-01 | 创建 Prompt ≥ **8 字**；最大 **500 字** |
| REQ-PL-CR-02 | 生成后展示 **插件信息确认**（名称 + 标识） |
| REQ-PL-CR-03 | 标识默认英文名 slug（非拼音）；未手工改时随名称自动同步 |
| REQ-PL-CR-04 | 「确认并应用配置」后写入 DevConfig + 插件元信息 |
| REQ-PL-CR-05 | 确认后展示 **Markdown 完整预览** |
| REQ-PL-CR-06 | `createFlowDone` 后后续 Prompt 走修改模式 |

#### 3.3.3 AI 修改流程

| 编号 | 需求 |
|------|------|
| REQ-PL-MD-01 | 修改 Prompt ≥ **4 字** |
| REQ-PL-MD-02 | **发送即应用**：成功后立即更新内存 DevConfig |
| REQ-PL-MD-03 | 成功消息：Markdown 预览 + 「本次变更」列表 |
| REQ-PL-MD-04 | 修改不自动持久化；须工作台「保存」 |
| REQ-PL-MD-05 | 无法识别意图或无 changes 时不应用配置 |

#### 3.3.4 生成引擎与模板

| 编号 | 需求 |
|------|------|
| REQ-PL-GE-01 | 生成策略：Prompt 驱动 → 8 类场景模板 → 通用骨架 |
| REQ-PL-GE-02 | 8 类模板：HTTP API、Shell、通知、计算、构建、扫描、K8s 部署、单元测试 |
| REQ-PL-GE-03 | 运行环境：构建/扫描 → k8s；主机/shell → host；API/通知 → serverless |
| REQ-PL-GE-04 | 步骤脚本引用 `${field_name}`；至少 1 个 custom 步骤 |
| REQ-PL-GE-05 | k8s runtime 须含 `baseImage` |

---

## 4. 系统边界

> 本章约束 §3 各功能模块的行为边界。**硬边界**违反则必须拒绝或报错；**软边界**为尽力满足但不保证准确。

### 4.1 硬边界 — 流水线（§3.2）

#### 4.1.1 列表页 AI 创建（§3.2.2）

| 编号 | 规则 |
|------|------|
| HB-P-CR-01 | 未选工程且 Prompt trim **< 8 字** → 拦截，「开始生成」禁用 |
| HB-P-CR-02 | 生成中禁止关闭弹窗 |
| HB-P-CR-03 | 应用前须用户在预览阶段确认（「创建并进入编排」） |
| HB-P-CR-04 | 生成异常 → 不创建流水线记录 |

#### 4.1.2 编排页 AI 助手（§3.2.3）

| 编号 | 规则 |
|------|------|
| HB-P-AS-01 | 修改 Prompt trim **< 4 字** → 拦截 |
| HB-P-AS-02 | Prompt 最大 **800 字** |
| HB-P-AS-03 | 生成中禁止重复发送 |
| HB-P-AS-04 | 「应用」前须用户确认；应用后写入编辑器 |
| HB-P-AS-05 | AI 助手与插件任务面板互斥展示 |

#### 4.1.3 生成引擎（§3.2.4）

| 编号 | 规则 |
|------|------|
| HB-P-GE-01 | 无白名单插件 → `HOST_SCRIPT` 兜底，**非静默失败** |
| HB-P-GE-02 | `dependsOn` **不可跨阶段** |
| HB-P-GE-03 | `sources` 不支持 `${变量}` 引用 |
| HB-P-GE-04 | `stages` 至少一阶段，每阶段至少一 job |
| HB-P-GE-05 | 生成异常 → 不写入编辑器 |
| HB-P-GE-06 | 列表页与编排页同 Prompt **必须**生成一致结果 |

### 4.2 硬边界 — 插件（§3.3）

> 完整条目见 `docs/插件中心AI智能生成插件需求说明书.md` §3.1。

| 编号 | 规则 |
|------|------|
| HB-PL-CR-01 | 创建 Prompt **< 8 字** → 拦截 |
| HB-PL-CR-02 | Prompt 最大 **500 字** |
| HB-PL-ID-01 | 标识确认前不得写入 DevConfig；确认前禁止新 Prompt |
| HB-PL-ID-02 | 名称 2～30 字；标识企业内唯一 |
| HB-PL-MD-01 | 修改 Prompt **< 4 字** → 拦截 |
| HB-PL-MD-02 | 无 changes → 不应用；修改不变更 versionId / 插件 id |
| HB-PL-MD-03 | 修改不自动持久化，须工作台「保存」 |
| HB-PL-UI-01 | 顶栏不展示插件名/版本 Tag；无左上角返回箭头 |

### 4.3 软边界 — 共性

| 编号 | 说明 |
|------|------|
| SB-COM-01 | 复杂/歧义 Prompt 可能落入 `generic` 或通用骨架 |
| SB-COM-02 | 步骤/脚本为示例级，生产前须人工审核 |
| SB-COM-03 | 模拟进度 2～4 秒，非真实 AI 耗时 |
| SB-COM-04 | 无单条消息 Undo；须手动或清空会话 |
| SB-COM-05 | LLM 接入、向量记忆、Prompt 脱敏、安全审计尚未实现 |

### 4.4 软边界 — 流水线（§3.2）

| 编号 | 说明 |
|------|------|
| SB-P-01 | 列表页选工程时，Prompt 可覆盖默认集成场景 |
| SB-P-02 | `HOST_SCRIPT` 占位 resourceId / command 须用户替换 |
| SB-P-03 | 增量添加阶段按最佳实践插入，极端描述可能顺序不理想 |
| SB-P-04 | 编排页不提供代码库工程选择（仅列表页支持） |

### 4.5 软边界 — 插件（§3.3）

| 编号 | 说明 |
|------|------|
| SB-PL-01 | 8 类模板计分命中，未命中则通用骨架 |
| SB-PL-02 | 字段/场景推断基于关键词，生僻描述可能不准确 |
| SB-PL-03 | 修改意图软匹配，模糊描述可能失败 |
| SB-PL-04 | 标识自动生成按词义映射英文，可能与用户预期不完全一致 |

---

## 5. System Skill 规范

> 定义 AI 生成能力的系统级 Skill，供 LLM 接入、Cursor Agent、Claude Code 及外部 API 调用。Skill 内容与规则引擎保持 **语义等价**。

### 5.1 Skill 体系

| Skill ID | 类型 | 路径 | 用途 |
|----------|------|------|------|
| `create-pipeline` | Runtime System Skill | `.claude/skills/create-pipeline.md` | LLM 直接生成流水线 YAML |
| `create-plugin` | Runtime System Skill | `.claude/skills/create-plugin.md` | LLM 直接生成插件 YAML |
| `ai-pipeline-assistant` | Dev Skill | `.cursor/skills/ai-pipeline-assistant/` | 开发/扩展流水线 AI 助手 |
| `ai-plugin-assistant` | Dev Skill | `.cursor/skills/ai-plugin-assistant/` | 开发/扩展插件 AI 助手 |

**路由规则：**

- 流水线 / YAML 编排 / CI/CD 配置 → `create-pipeline`
- 插件 / 表单+步骤 → `create-plugin`
- 改 generator 或 UI → 对应 Dev Skill

**互斥**：流水线请求不得使用 `create-plugin`；插件请求不得使用 `create-pipeline`。

### 5.2 元数据规范

```yaml
---
skill_id: create-pipeline          # 或 create-plugin
version: "2.0.0"
product: Gitee Pipe
output_format: yaml
language: zh-CN
validation: pipelineYamlValidator | pluginDevYaml
sync_with:
  - src/utils/aiPipelineGenerator.ts   # 或 aiPluginGenerator.ts
  - docs/GiteePipe-AI创建流水线与插件统一需求说明书.md
---
```

### 5.3 `create-pipeline` 要点

- **角色**：Gitee Pipe 流水线 YAML 编排专家  
- **能力**：12 种场景、工程集成、HOST_SCRIPT 兜底、阶段排序、增量修改  
- **输出**：YAML 代码块 + 摘要 + 建议列表；修改时附加变更摘要与 Diff 说明  
- **禁止**：编造白名单外插件、跨阶段 dependsOn、sources 中使用 `${变量}`  

### 5.4 `create-plugin` 要点

- **角色**：Gitee Pipe 插件开发专家  
- **能力**：8 类场景模板、字段提取、运行环境推断、YAML 校验  
- **输出**：插件概要 + YAML + 摘要 + 优化建议；修改时附加变更摘要  
- **禁止**：非法组件类型、敏感字段未标 secret、自动发布/上架  

### 5.5 同步与 LLM 接入

| 变更类型 | 须同步更新 |
|----------|-----------|
| 新增流水线场景 | analyzer + taskPlanner + create-pipeline Skill + §3.2.4 |
| 新增插件模板 | TEMPLATES + create-plugin Skill + §3.3.4 |
| 校验规则变更 | validator + 对应 Skill + §4 系统边界 |

**LLM API 契约（V3.0）：**

```
POST /api/ai/generate
Request:  { skill_id, mode, prompt, context? }
Response: { ok, blueprint, error? }
```

System Prompt = Runtime Skill 全文 + §4 硬边界摘要。

---

## 6. 验收标准

### 6.1 流水线

| 编号 | 条件 |
|------|------|
| AC-P01 | 列表与编排页同 Prompt 生成结果一致 |
| AC-P02 | 选 Maven 工程生成 full_cicd 三阶段 |
| AC-P03 | 修改分支后 Diff 高亮正确 |
| AC-P04 | HOST_SCRIPT 兜底时 suggestions 含 resourceId 提示 |
| AC-P05 | `create-pipeline` Skill 输出可通过 `validatePipelineYaml` |

### 6.2 插件

| 编号 | 条件 |
|------|------|
| AC-PL01 | 列表「AI 创建」直达助手，无弹窗 |
| AC-PL02 | 标识确认后方可写入 DevConfig |
| AC-PL03 | 修改后 Markdown 预览与 DevConfig 一致 |
| AC-PL04 | 8 类模板 Prompt 均可生成可用骨架 |
| AC-PL05 | `create-plugin` Skill 输出可通过 `pluginDevYaml` 解析 |

### 6.3 System Skill

| 编号 | 条件 |
|------|------|
| AC-S01 | `create-pipeline` 与 `aiPipelineGenerator` 场景表一致 |
| AC-S02 | `create-plugin` 与 `aiPluginGenerator.TEMPLATES` 一致 |
| AC-S03 | Skill 版本号在元数据中可追踪 |
| AC-S04 | Agent 路由规则可区分流水线 vs 插件请求 |

---

## 7. 演进路线图

| 版本 | 能力 | System Skill |
|------|------|-------------|
| V2.0 | 规则引擎 + 双模块 UI + Dev Skill | Runtime Skill 文档化 |
| V2.1 | 功能总览置于功能需求首章；系统边界后置 | 元数据头规范化 |
| V2.2 | Skill 自动化校验 CI | skill-validate 脚本 |
| V3.0 | LLM 替换 generator 内核 | Skill → System Prompt |
| V3.1 | `gitee pipe ai generate` CLI | Skill 作为 API skill_id |
| V4.0 | 跨模块「先创建插件 → 插入流水线」 | 组合 Skill |
