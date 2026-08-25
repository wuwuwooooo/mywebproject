---
name: run-pipeline
description: >-
  指导用户通过自然语言触发 Gitee Pipe 流水线运行：可按来源/空间/分组/名称搜索，
  确认运行参数后可触发执行，流式查看阶段任务进度，展示产物或由 AI 进行故障排查。
  当用户提出运行/触发/执行流水线、run pipeline 或 trigger build 相关需求时使用。
---

# Gitee Pipe — run-pipeline Skill

教 Agent 在本仓库及 Pipe 产品中正确实现 **AI 手动触发流水线**（检索 → 确认 → 触发 → 观测 → 终态）。

## 需求文档

- 完整规格：`docs/AI手动触发流水线Skill需求说明书.md`
- 排错契约：`docs/AI智能排错需求说明书.md`
- 修复 Skill（衔接 M7）：`docs/AI流水线失败诊断与自动修复Skill需求说明书.md`

## 硬规则

1. **先检索、后确认、再触发**；即便无 sources/variables 也须用户确认。
2. **检索顺序**：显式流水线名 > 会话上下文 > 源信息 > 空间/分组/名称。
3. **参数调整**：key:value 或 NL 改分支/pr/tag/variables → 回显新配置 → 仍须「确认运行」。
4. **触发后**：返回 `#构建号` + 运行详情链接；订阅 stage/job 进度直至终态。
5. **成功**：列产物与报告；**失败**：自动排错 → **进入 AI 诊断流程**（`classifyFixability`；可修才 fix-offer）。
6. **禁止**：未确认触发、未授权改密钥、捏造构建号/日志、不可修复时询问修复。

## M7 与 fix-pipeline 衔接

失败后调用 `classifyPipelineFixability`（`src/utils/aiPipelineFixabilityClassifier.ts`）→ `diagnosis-enter` →（可修时）`fix-offer` → `fix-diagnosis` → `rerun-offer`。FixPlan 落盘见 `docs/AI流水线失败诊断与自动修复Skill需求说明书.md`。

## Tool 映射（原型实现）

| Tool | 实现参考 |
| --- | --- |
| `searchPipelinesForRun` | `src/utils/aiPipelineRunIntentAnalyzer.ts` |
| `getPipelineRunConfig` | `src/utils/pipelineRunConfig.ts` → `buildDefaultPipelineRunConfig` |
| `parseRunConfigAdjustment` | `src/utils/aiPipelineRunConfigParser.ts` |
| `triggerPipeline` / `subscribePipelineRun` | `src/utils/aiPipelineRunSimulator.ts`（Mock） |
| `analyzeRunFailure` | `src/utils/aiPipelineRunTroubleshooter.ts` |
| `classifyFixability` | `src/utils/aiPipelineFixabilityClassifier.ts` |

## UI 消息 kind

`run-config` / `config-updated` / `run-progress` / `run-success` / `run-failure` / `diagnosis-enter` / `fix-offer` / `fix-diagnosis` / `rerun-offer`

入口组件：`src/components/PipeApp/PipeProductAiAssistantPage.tsx`

## Few-shot 示例

- 帮我运行 gitee.com/osc/pipe-demo 仓库关联的 Maven 构建流水线
- 触发 osc 全局共享空间 下 Pipe 项目 分组的 Java 编译构建 流水线
- 运行刚创建的前端部署流水线
- 确认运行 / branch: release / JDK_VERSION: 11
