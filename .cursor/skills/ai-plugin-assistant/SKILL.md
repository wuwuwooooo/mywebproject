---
name: ai-plugin-assistant
description: >-
  Guides development and extension of Gitee Pipe AI plugin creation and
  modification (plugin center assistant). Use when implementing or debugging AI
  plugin generation, adding plugin templates or form/step builders, wiring
  PluginAiAssistantPage UI, converting Blueprint to DevConfig (JSON Schema), or
  when the user mentions AI 创建插件、插件智能助手、aiPluginGenerator, or plugin AI
  assistant.
---

# Gitee Pipe — AI 插件助手

教 AI 在本仓库中正确实现、扩展或排查 **插件中心 AI 智能助手**（创建 + 增量修改）。

## 产品定位

- **目标**：用户用自然语言描述插件能力，自动生成可编辑的插件开发配置（表单、步骤、结果、环境）。
- **当前实现**：前端规则引擎（关键词 + 场景模板 + Prompt 字段解析），**非 LLM**。
- **演进方向**：替换 `generatePluginBlueprintAsync` / 修改引擎为 LLM，**保持 Blueprint 与 UI 消息契约不变**。
- **数据格式**：Blueprint 与 DevConfig 均以 **JSON Schema** 为契约（**非 YAML**）。生成、校验、互转均基于 JSON 对象。

## 双视图（V2.0）

| 视图 | `PluginDevelopPage` | 说明 |
|------|---------------------|------|
| AI 助手 | `view=assistant` | 全页对话：创建 / 修改 / 预览 |
| 插件开发工作台 | `view=config` | 侧栏 + 表单/步骤/环境等配置 |

### 入口

- **AI 创建**：列表页「AI 创建插件」→ 直接进入开发页 **助手视图**（无弹窗）。
- **AI 修改**：开发页顶栏「AI 助手」→ 切换助手视图。

顶栏约定：左侧仅「AI 助手」标题；右侧「清空会话」+ 主按钮 **「插件开发工作台」**（`type="primary"`）。**不展示**插件名/版本标签，**无**左上角返回箭头样式。

## 创建流程（严格顺序）

```
1. 用户输入 Prompt（≥8 字）
2. generatePluginBlueprintAsync → Blueprint（JSON）
3. 分支：
   - Prompt 含显式标识且通过校验 → 直接应用，跳过确认
   - 否则 → PluginAiCreateIdentifierConfirm（可在底部输入框发送调整）
4. Markdown 完整预览 — PluginAiCreatePreviewView
5. onCreateComplete → blueprintToDevConfig → 写入 DevConfig（JSON）+ 更新插件元信息
```

### 标识规则

- 从 Prompt 解析显式标识：`extractPluginIdentifierFromPrompt`（标识为/identifier:/标识改为）
- 无显式标识：默认由名称生成英文名 slug；`shouldSkipPluginIdentifierConfirm` 为 false
- 显式标识 + 格式合法 + 企业内唯一 → `shouldSkipPluginIdentifierConfirm` 为 true，**跳过确认**
- 确认阶段：底部输入框**仅**可调整插件标识（`parsePluginIdentifierAdjustment`）；确认卡片只读展示

## 修改流程

```
用户 Prompt（≥4 字）→ aiPluginModifier → 发送即应用
  → success 消息：Markdown 预览 + 「本次变更」列表
  → 更新内存 DevConfig（用户须在工作台点「保存」才持久化）
```

- 成功消息存 `previewBlueprint`（`devConfigToBlueprint`），避免历史与当前 config 不一致。
- **无**「复制 Markdown」、**无**右上角摘要 Tag、**无**大表格 diff。

## 生成流水线（引擎顺序）

```
Prompt
  → aiPromptAnalyzer           # 运行环境 / 分类 / 能力推断
  → aiPluginGenerator          # 模板匹配 或 Prompt 驱动生成 → AiPluginBlueprint JSON
  → aiPluginModifier（修改时）  # 增量修改 PluginDevConfig JSON
  → blueprintToDevConfig / devConfigToBlueprint  # Blueprint ↔ DevConfig 互转
```

**禁止**将 AI 生成结果先落成 YAML 再解析；`pluginDevYaml.ts` 仅作工作台历史兼容/导出，**不是** AI 助手主契约。

## JSON Schema 契约

类型定义即 Schema 真源：

| 契约 | TypeScript 类型 | 定义文件 |
|------|----------------|----------|
| Blueprint | `AiPluginBlueprint` | `src/utils/aiPluginGenerator.ts` |
| DevConfig | `PluginDevConfig` | `src/data/mockPluginDevConfig.ts` |

### Blueprint Schema（`AiPluginBlueprint`）

AI 生成引擎的直接输出，经 `blueprintToDevConfig` 写入工作台。

| 字段 | 类型 | 说明 |
|------|------|------|
| `name` | string | 插件名称 |
| `identifier` | string | 唯一标识（字母开头，字母/数字/下划线/连字符） |
| `category` | enum | `security` \| `test` \| `build` \| `deploy` \| `tool`（非 `all`） |
| `description` | string | 插件描述 |
| `versionDescription` | string | 版本说明 |
| `runtime` | enum | `k8s` \| `host` \| `serverless` |
| `configComponents` | FormComponent[] | 配置页表单组件 |
| `resultComponents` | FormComponent[] | 结果页展示组件 |
| `steps` | BackendStep[] | 后端执行步骤 |
| `callbackEnabled` | boolean | 是否启用回调解析 |
| `callbackScript` | string | 回调脚本 |
| `k8sConfig` | K8sConfig? | K8s 环境（`runtime=k8s` 时） |
| `summary` | string | 预览摘要 |
| `suggestions` | string[] | 优化建议 |

示例：

```json
{
  "name": "Maven 构建插件",
  "identifier": "maven_build",
  "category": "build",
  "description": "执行 Maven 构建命令",
  "versionDescription": "v1.0.0 初始版本",
  "runtime": "k8s",
  "configComponents": [
    {
      "id": "cmp_build_command",
      "label": "构建命令",
      "name": "build_command",
      "type": "commandEditor",
      "required": true
    }
  ],
  "resultComponents": [
    { "id": "cmp_result_title", "label": "构建结果", "name": "result_title", "type": "title", "required": false },
    { "id": "cmp_result_text", "label": "输出", "name": "result_text", "type": "text", "required": false, "defaultValue": "${build_output}" }
  ],
  "steps": [
    {
      "id": "step_build",
      "type": "custom",
      "name": "执行构建",
      "language": "shell",
      "command": "#!/bin/bash\n${build_command}\n"
    }
  ],
  "callbackEnabled": false,
  "callbackScript": "",
  "k8sConfig": {
    "baseImage": "maven:3.9-eclipse-temurin-17",
    "architectures": ["amd64"],
    "resourceSpecs": [{ "id": "spec_default", "name": "默认规格", "cpu": 0.5, "memory": 1024 }]
  },
  "summary": "共 1 个表单字段、1 个执行步骤、2 个结果组件",
  "suggestions": ["可在「环境配置」中调整基础镜像与资源规格"]
}
```

### DevConfig Schema（`PluginDevConfig`）

绑定到插件版本下的完整开发配置，工作台内存态与持久化均使用此结构。

| 字段 | 类型 | 说明 |
|------|------|------|
| `versionId` | string | 版本 ID（`blueprintToDevConfig` 注入） |
| `version` | string | 版本号，如 `v1.0.0` |
| `description` | string | 版本说明（来自 Blueprint.`versionDescription`） |
| `runtime` | enum | `k8s` \| `host` \| `serverless` |
| `configComponents` | FormComponent[] | 配置页表单组件 |
| `resultComponents` | FormComponent[] | 结果页展示组件 |
| `resultTabs` | ResultTab[] | 结果页 Tab（默认含 task_detail / params / logs） |
| `steps` | BackendStep[] | 后端执行步骤 |
| `k8sConfig` | K8sRuntimeConfig | K8s 运行时配置 |
| `hostConfig` | HostRuntimeConfig | Host 运行时配置 |
| `callbackEnabled` | boolean | 回调开关 |
| `callbackScript` | string | 回调脚本 |

嵌套类型：

- **FormComponent**：`id`, `label`, `name`, `type`, `required`, 可选 `placeholder` / `description` / `defaultValue` / `secret` / `displayField` 等
- **BackendStep**：`id`, `type`（`codeClone` \| `artifactUpload` \| `custom`）, `name`, `language`（`shell` \| `groovy`）, `command`
- **K8sRuntimeConfig**：`cluster`, `baseImage`, `architectures`, `workDir`, `runUser`, `resourceSpecs[]`
- **HostRuntimeConfig**：`platforms`, `execMode`（`native` \| `container`）, 可选 `baseImage`
- **ResultTab**：`id`, `label`, 可选 `builtin`

示例：

```json
{
  "versionId": "ver_abc123",
  "version": "v1.0.0",
  "description": "v1.0.0 初始版本",
  "runtime": "k8s",
  "configComponents": [
    {
      "id": "cmp_build_command",
      "label": "构建命令",
      "name": "build_command",
      "type": "commandEditor",
      "required": true
    }
  ],
  "resultComponents": [
    { "id": "cmp_result_title", "label": "构建结果", "name": "result_title", "type": "title", "required": false }
  ],
  "resultTabs": [
    { "id": "task_detail", "label": "任务详情", "builtin": true },
    { "id": "params", "label": "参数", "builtin": true },
    { "id": "logs", "label": "日志", "builtin": true }
  ],
  "steps": [
    {
      "id": "step_build",
      "type": "custom",
      "name": "执行构建",
      "language": "shell",
      "command": "#!/bin/bash\n${build_command}\n"
    }
  ],
  "k8sConfig": {
    "cluster": "默认集群",
    "baseImage": "maven:3.9-eclipse-temurin-17",
    "architectures": ["amd64"],
    "workDir": "/root/workspace",
    "runUser": "root",
    "resourceSpecs": [{ "id": "spec_default", "name": "默认规格", "cpu": 0.5, "memory": 1024 }]
  },
  "hostConfig": {
    "platforms": ["linux"],
    "execMode": "native"
  },
  "callbackEnabled": false,
  "callbackScript": ""
}
```

### Blueprint ↔ DevConfig 转换

| 方向 | 函数 | 说明 |
|------|------|------|
| Blueprint → DevConfig | `blueprintToDevConfig(versionId, version, blueprint)` | 补全 `resultTabs`、默认 `k8sConfig` / `hostConfig` |
| DevConfig → Blueprint | `devConfigToBlueprint(plugin, config, summary?)` | 用于修改预览与历史快照 |

### 校验规则（JSON Schema 语义）

1. `identifier` 格式合法且企业内唯一
2. `runtime` 为 `k8s` / `host` / `serverless` 之一
3. `configComponents` / `resultComponents` 每项必有 `label`、`name`、`type`；`name` 不重复
4. `steps` 至少 1 个 `custom` 类型；每项必有 `name`、`command`；`language` 为 `shell` 或 `groovy`
5. 步骤脚本中 `${field}` 引用必须在 `configComponents[].name` 中存在
6. `runtime=k8s` 时 `k8sConfig.baseImage` 非空

### 运行环境选型

| runtime | 适用场景 |
|---------|---------|
| `serverless` | HTTP API、通知、轻量逻辑 |
| `k8s` | Maven/NPM 构建、Sonar 扫描、镜像相关 |
| `host` | Shell 脚本、依赖主机环境 |

推断逻辑在 `aiPromptAnalyzer`；K8s 镜像等细节见 `getK8sConfigForAnalysis`。

### 生成策略（三选一）

1. **Prompt 驱动**（`analysis.promptDriven` + 解析出表单字段）：步骤脚本引用 `${field_name}`。
2. **模板匹配**（`TEMPLATES` 关键词）：HTTP API、Shell、通知、Maven、Sonar 等预制蓝图。
3. **通用骨架**：无明确字段时生成 `input_param` 占位，提示用户在工作台完善。

新增模板：在 `aiPluginGenerator.ts` 的 `TEMPLATES` 数组添加 `keywords` + `build()`，返回符合 Blueprint Schema 的对象。

### 表单组件类型

配置页组件见 `src/data/pluginComponentLibrary.ts`（`input`、`textarea`、`select`、`credential`、`approval` 等）；结果页常用 `title`、`text`、`report`、`table`。

步骤类型：`codeClone`、`artifactUpload`、`custom`；脚本语言：`shell`、`groovy`。

## 会话与状态硬边界

- 会话更新必须用函数式 `onSessionChange(prev => ...)`。
- `createFlowDone` 防止创建完成后切视图重复触发生成。
- **不自动发布、不自动上架**；不修改已发布版本的 ID/版本号。
- 已发布版本保存时仅可「创建为新版本」；未发布/驳回/审核中可覆盖或新建。开启审核时已发布页顶部可「下线」当前版本。
- 创建未完成标识确认前，仅禁止全量重生成；确认中允许底部输入框发送标识/名称调整

### 消息类型（`pluginAiAssistantSession.ts`）

| kind | 用途 |
|------|------|
| `welcome` | 欢迎卡片 |
| `working` | 分步进度 |
| `create-identifier-confirm` | 名称/标识确认 |
| `create-preview` | 创建后 Markdown 预览 |
| `success` | 修改成功 + 变更列表 |
| `error` | 失败说明 |

创建进度 6 步，文案来自 `getAiGenerationSteps()`。

## 输入边界

| 模式 | Prompt 最小长度 | 最大长度 |
|------|----------------|----------|
| 创建 | 8 字（trim） | 500 字 |
| 修改 | 4 字（trim） | 500 字 |

示例 Prompt 使用 `AI_PROMPT_EXAMPLES`（`aiPluginGenerator.ts`），保持 6 条与需求文档一致。

## 实现检查清单

- [ ] 生成结果符合 `AiPluginBlueprint` JSON Schema（**非 YAML**）
- [ ] Blueprint 可正确转为 `PluginDevConfig`（`blueprintToDevConfig`）
- [ ] 步骤 `command` 中 `${name}` 与 `configComponents[].name` 一致
- [ ] 修改后 `previewBlueprint` 与内存 DevConfig 同步
- [ ] 标识唯一性校验使用 `existingPluginIdentifiers`
- [ ] 异步 API 保留 `onStep` 分步回调
- [ ] UI 不回归已删除能力（弹窗创建、Markdown 复制、大表格 diff）
- [ ] LLM 接入时输出 JSON 并通过 Schema 校验，不经过 YAML 中转

## 关键文件

| 文件 | 职责 |
|------|------|
| `src/utils/aiPluginGenerator.ts` | 生成入口 + Blueprint Schema + `blueprintToDevConfig` |
| `src/data/mockPluginDevConfig.ts` | DevConfig Schema 类型定义 |
| `src/utils/aiPromptAnalyzer.ts` | Prompt 解析与字段抽取 |
| `src/utils/aiPluginModifier.ts` | 增量修改 DevConfig JSON |
| `src/utils/pluginDevYaml.ts` | 历史 YAML 导出（非 AI 主契约） |
| `src/utils/pluginAiAssistantSession.ts` | 会话消息类型 |
| `src/components/PluginCenter/PluginAiAssistantPage.tsx` | 助手主界面 |
| `src/components/PluginCenter/PluginAiCreateIdentifierConfirm.tsx` | 标识确认 |
| `src/components/PluginCenter/PluginAiCreatePreviewView.tsx` | 创建预览 |
| `src/components/PluginCenter/PluginAiModifyResultView.tsx` | 修改结果 |
| `src/components/PluginCenter/PluginCenterHome.tsx` | AI 创建入口 |

## 需求文档

- 统一规格（含 System Skill）：`docs/GiteePipe-AI创建流水线与插件统一需求说明书.md`
- 插件详版：`docs/插件中心AI智能生成插件需求说明书.md`
- Runtime System Skill：`.claude/skills/create-plugin.md`
- 当前 UI 约定：`.cursor/rules/plugin-ai-assistant.mdc`
- 插件中心能力：`.cursor/rules/plugin-center.mdc`

## 示例：新增「Gradle 构建」模板

1. 在 `TEMPLATES` 添加 `keywords: ['gradle', '构建']` 与 `build()` 返回符合 Blueprint Schema 的 JSON 对象。
2. 在 `aiPromptAnalyzer` 补充 `gradle` 关键词 → `runtime: k8s`、`category: build`。
3. `k8sConfig.baseImage` 设为 `gradle:8-jdk17`。
4. `steps` 使用 `custom` + groovy，`command` 引用表单字段。
5. 添加 1 条 `AI_PROMPT_EXAMPLES`，走创建全流程验证标识确认与预览。
