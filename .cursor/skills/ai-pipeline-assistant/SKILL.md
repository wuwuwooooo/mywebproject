---
name: ai-pipeline-assistant
description: >-
  Guides development and extension of Gitee Pipe AI pipeline creation and
  modification (YAML orchestration assistant). Use when implementing or
  debugging AI pipeline generation, adding pipeline scenarios/templates,
  wiring list-page or orchestration-page AI assistant UI, validating pipeline
  YAML output, or when the user mentions AI 创建流水线、问答式编排、流水线 YAML
  智能助手、aiPipelineGenerator, or pipeline AI assistant.
---

# Gitee Pipe — AI 流水线助手

教 AI 在本仓库中正确实现、扩展或排查 **流水线 YAML 编排 AI 智能助手**（创建 + 增量修改）。

## 产品定位

- **目标**：用户用自然语言描述 CI/CD 场景，系统生成 ≥80% 可用的流水线 YAML 骨架。
- **当前实现**：前端规则引擎（关键词 + 正则 + 场景模板），**非 LLM**；UI 模拟分步进度。
- **演进方向**：替换 `generatePipelineBlueprintAsync` / `applyAiPipelineModificationAsync` 内部实现为 LLM，**保持 Blueprint 接口与 UI 契约不变**。

## 双入口

| 入口 | 组件 | 行为 |
|------|------|------|
| 列表页「AI 创建流水线」 | `PipelineHome` → 弹窗 | 可选代码库工程 + Prompt → 预览 → 创建记录并跳转编排页 |
| 编排页「AI 助手」 | `PipelineAiAssistPanel` / `PipelineAiAssistantPage` | 侧边栏对话：创建或增量修改左侧 YAML |

两套入口共用同一套生成引擎，结果必须一致。

## 生成流水线（必读顺序）

```
Prompt [+ CodeProject] [+ 当前 YAML（修改时）]
  → aiPipelinePromptAnalyzer      # 场景 / 分支 / JDK / 触发
  → codeProjectPipelinePlanner    # 列表页选工程时
  → aiPipelineTaskPlanner         # 任务规划 + 插件解析
  → aiPipelineGenerator           # 组装 document → YAML
  → pipelineYamlValidator         # 结构校验
  → pipelineYamlDiff              # 修改时行级对比
```

### Blueprint 契约

`AiPipelineBlueprint`（`src/utils/aiPipelineGenerator.ts`）是 UI 与引擎的唯一交接结构：

| 字段 | 说明 |
|------|------|
| `pipelineName` | 流水线名称 |
| `yamlContent` | 完整 YAML 文本 |
| `summary` | 一句话生成摘要 |
| `suggestions` | 用户可见的后续调整建议 |
| `scenario` | 匹配到的场景枚举 |
| `validationPassed` | 是否通过 `validatePipelineYaml` |
| `fallbackTaskCount` | 使用 HOST_SCRIPT 兜底的任务数 |
| `codeProjectId/Name/Type` | 列表页选工程时的上下文 |

**不要**在 UI 层直接拼装 YAML；始终通过 generator 产出 Blueprint。

## YAML 结构约束

遵循 `src/data/pipelineYamlSyntax.ts`：

```yaml
pipelineName: 流水线名称
sources:
  demo-source:
    type: gitee
    branch: master
    endpoint: <仓库地址>
    trigger: { enable, branch: [...] }  # 可选
variables:
  JDK_VERSION: "17"
  IMAGE_NAME: my-app
stages:
  build_stage:
    name: 构建
    jobs:
      maven_build:
        name: Maven 构建
        plugin: _system@JAVA_MAVEN@v1.0.0
        # dependsOn 仅引用同阶段内其他 job
```

### 硬规则

- `stages` 至少一个阶段；每阶段至少一个 `jobs` 任务。
- 阶段 key：字母开头，仅含字母数字下划线。
- `dependsOn` **不可跨阶段**；阶段间按 `stages` 声明顺序串行。
- `variables` 放常改项（JDK、镜像名、部署环境）；`sources` 暂不支持 `${参数}` 引用。
- 无专用插件时回退 `HOST_SCRIPT`，在 `command` 写 Shell 占位脚本。

### 支持插件白名单（第一期）

- `_system@JAVA_MAVEN@v1.0.0` — Maven 构建
- `_system@MAVEN_UNIT_TEST@v1.0.0` — 单元测试
- `BUG_BYE_JAVA` / `BUG_BYE_JS` — 代码扫描
- `_system@image-build@*` — 镜像构建
- `_system@K8s-deploy@*` — K8s 部署
- `HOST_SCRIPT` / `HOST_COMPILATION` — 主机命令 / 兜底

## 场景（Scenario）

`PipelineScenario` 定义于 `aiPipelinePromptAnalyzer.ts`，常见值：

| 场景 | 典型触发词 |
|------|-----------|
| `java_build` | Java 构建、Maven 打包、JDK |
| `maven_ci` / `maven_test` | Maven 构建 / 单测 |
| `code_scan` | 扫描、Sonar、漏洞 |
| `full_cicd` / `npm_full_cicd` / `docker_cicd` | 完整 CI/CD、镜像、部署 |
| `host_script` | 自定义脚本、主机执行 |

新增场景时同步修改：`aiPipelinePromptAnalyzer` → `aiPipelineTaskPlanner` → 必要时 `codeProjectPipelinePlanner`。

## 阶段排序

`pipelineStageOrchestration.orderPipelineStages` 按最佳实践排序：

**扫描 → 构建 → 测试 → 镜像 → 部署**

增量添加阶段时走 `aiPipelineModifier`，**智能插入**而非简单追加到末尾。

## 创建 vs 修改

| 模式 | 推断 | 引擎 |
|------|------|------|
| create | 空白模板 / 关键词「创建/新建」/ 无 jobs | `generatePipelineBlueprint` |
| modify | 已有 YAML + 「添加/修改/删除/换成」 | `applyAiPipelineModification` |

修改输出必须包含：`yamlContent`、变更摘要、**行级 Diff**（绿=新增，黄=修改）。

## 列表页创建输入边界

- **路径 A**：选中代码库工程 → 按工程类型生成集成流水线（自动填 `sources`）。
- **路径 B**：纯 Prompt ≥ **8 字**（trim 后）。
- **路径 C**：工程 + 补充描述（≥8 字时可覆盖场景/触发）。
- 示例 Prompt 使用 `AI_PIPELINE_PROMPT_EXAMPLES`（`aiPipelineGenerator.ts`），保持 6 条与需求文档一致。

## 实现检查清单

扩展或改 bug 时逐项核对：

- [ ] 生成结果经 `validatePipelineYaml`，`validationPassed` 正确反映校验状态
- [ ] `suggestions` 覆盖占位项（endpoint、resourceId、ARTIFACT_REPO 等）
- [ ] 修改模式产生 Diff 且变更列表与 YAML 一致
- [ ] 异步 API 保留分步 `onStep` 回调（`getAiPipelineGenerationSteps`）
- [ ] 列表页与编排页调用同一 generator，无分叉逻辑
- [ ] HOST_SCRIPT 兜底时 `fallbackTaskCount` 与 summary 文案一致

## 关键文件

| 文件 | 职责 |
|------|------|
| `src/utils/aiPipelineGenerator.ts` | Blueprint 生成入口 |
| `src/utils/aiPipelinePromptAnalyzer.ts` | Prompt → 场景解析 |
| `src/utils/aiPipelineTaskPlanner.ts` | 任务与插件映射 |
| `src/utils/aiPipelineModifier.ts` | 增量修改 |
| `src/utils/codeProjectPipelinePlanner.ts` | 代码库工程集成流水线 |
| `src/utils/pipelineYamlValidator.ts` | YAML 校验 |
| `src/utils/pipelineYamlUtils.ts` | 解析 / 格式化 |
| `src/components/Pipeline/PipelineAiAssistPanel.tsx` | 编排页侧边栏 |
| `src/components/Pipeline/PipelineAiAssistantPage.tsx` | 全页助手（列表创建流程） |

## 需求文档

- 统一规格（含 System Skill）：`docs/GiteePipe-AI创建流水线与插件统一需求说明书.md`
- 流水线详版：`docs/流水线YAML编排AI智能助手需求说明书.md`
- Runtime System Skill：`.claude/skills/create-pipeline.md`
- 产品背景：`.cursor/rules/pipeline-orchestration.mdc`

## 示例：新增「Go 构建」场景

1. 在 `aiPipelinePromptAnalyzer` 增加 `go_build` 场景与关键词匹配。
2. 在 `aiPipelineTaskPlanner` 规划 build → test 任务，优先用白名单插件，否则 `HOST_SCRIPT`。
3. 在 `buildPipelineVariables` 补充 `GO_VERSION` 等变量。
4. 添加 1 条 `AI_PIPELINE_PROMPT_EXAMPLES` 与单元测试用例（如有）。
5. 手动验证：列表创建 + 编排页修改，Diff 与校验均通过。
