# Gitee Pipe — AI 流水线失败诊断与自动修复 Skill 产品需求说明书

## 一、背景

### 1.1 愿景

在流水线运行失败并完成 AI 排错后，将「根因 + 解决方案」从**只读建议**升级为**可执行的配置修复能力**：系统根据排错上下文判断失败是否属于**流水线配置可修**范畴；可修则经用户确认后**自动编辑流水线**并可选**立即重跑**，不可修则**静默结束**，避免无效打扰，形成「失败 → 排错 → 判定 → 修复 → 重跑」闭环。

### 1.2 目标

- **配置类失败自动修**：依赖版本、编译命令、制品路径、全局参数等流水线配置问题，在用户确认后自动落盘修改。
- **修复类型可判定**：排错结论输出后，Skill 先分类「可修复 / 不可修复」，仅对可修复类型发起修复询问。
- **与触发 Skill 衔接**：修复成功后询问是否重跑，确认后进入 `run-pipeline` 确认参数并触发。

### 1.3 核心术语

| 术语 | 说明 |
| --- | --- |
| **fix-pipeline Skill** | 指导 Agent 完成「读取排错上下文 → 判定可修复性 → 确认 → 自动改配置 → 可选重跑」的系统 Skill |
| **排错上下文** | 单次失败运行的结构化信息：`AiTroubleshootAnalysis` + `PipelineRunResult` + 当前流水线 YAML/图形配置 + 失败任务日志 |
| **FixPlan** | 修复计划契约：修复类型、目标变更点、变更前后值、是否可自动应用、关联 Diff |
| **可修复类型** | 本期允许自动修改流水线配置的失败分类（见 M2） |
| **不可修复类型** | 本期仅展示排错结论、不询问修复的分类（见 M6） |
| **自动修复** | 用户确认后，系统将 FixPlan 写入流水线（YAML 或图形配置持久化），无需用户手工编辑 |
| **run-pipeline Skill** | 触发运行 Skill；修复后重跑时复用其参数确认与触发流程 |

---

## 二、功能模块总览

> 开发和测试先看本表，再跳到对应模块。**本期状态**标明相对「仅展示修复建议（run-pipeline M7 原型）」的变动范围。

| 模块 ID | 模块名称 | 产品入口 / 范围 | 本期状态 | 本期主要变动 |
| --- | --- | --- | --- | --- |
| M1 | fix-pipeline Skill 与多端接入 | Gitee One Chat / Cursor / Pipe AI | **新增** | 定义 Skill 正文、FixPlan 契约、Tool 与三端规范 |
| M2 | 修复类型判定 | 排错结论产出后 | **新增** | 可修复 / 不可修复分类；决定是否询问用户 |
| M3 | 可修复场景与修改策略 | 判定为可修复后 | **新增** | 四类配置问题的自动修改规则 |
| M4 | 用户确认与自动修复执行 | AI 会话内 | **新增** | 询问 → 确认 → 写配置 → Diff 回显 |
| M5 | 修复后重运行衔接 | AI 会话内 | **新增** | 询问重跑 → 衔接 run-pipeline M3/M4 |
| M6 | 不可修复与静默结束 | AI 会话 / Devtool | **新增** | 四类不可修复静默结束，不询问修复 |

**建议测试优先级：** M2 → M3 → M4 → M1 → M5 → M6。

**关联文档：**

- `docs/AI智能排错需求说明书.md`（排错引擎与 `AiTroubleshootAnalysis`）
- `docs/AI手动触发流水线Skill需求说明书.md`（run-pipeline 触发与 M6/M7 衔接）
- `docs/流水线YAML编排AI智能助手需求说明书.md`（YAML 修改与 Diff 规范）
- `gitee-pipe-ai-flows/gitee-pipe-ai-agent-architecture.md`（Agent 架构）

**与 run-pipeline M7 的关系：**

| 项 | run-pipeline M7（旧） | 本 Skill（新） |
| --- | --- | --- |
| 失败是否都询问修复 | 是 | **否**；仅可修复类型询问 |
| 修复方式 | 建议 + 跳转编排页 | **用户确认后自动写配置** |
| 重跑 | 可选文案 | **标准询问 → run-pipeline 流程** |

---

## 三、模块详细需求

### M1 fix-pipeline Skill 与多端接入

**入口：** 流水线运行失败且 AI 排错已完成；或由 `run-pipeline` 失败终态路由至本 Skill；Devtool 侧栏「一键修复」（可修时）亦可触发。

#### 用户故事

> 作为 DevOps 工程师，当流水线因配置问题失败时，我希望 AI 在确认后直接帮我改好流水线配置并重跑，以便无需离开会话即可完成闭环。

#### 流程

```
排错上下文就绪（AiTroubleshootAnalysis + 流水线配置 + runResult）
  → classifyFixability（M2）
      ├─ 不可修复 → M6 静默结束
      └─ 可修复 → 生成 FixPlan（M3）
            → 询问用户是否修复（M4）
                ├─ 拒绝 → 保留排错结论，结束
                └─ 确认 → applyPipelineFix（M4）→ 展示 Diff + 保存成功
                      → 询问是否重新运行（M5）
                          ├─ 确认 → run-pipeline 参数确认 → 触发
                          └─ 拒绝 → 结束，保留编辑链接
```

#### 功能详细设计

**Skill 交付物：**

| 交付物 | 路径建议 | 说明 |
| --- | --- | --- |
| Runtime Skill 正文 | `.claude/skills/fix-pipeline.md` | 流程、FixPlan 规范、Few-shot |
| Cursor Skill | `.cursor/skills/fix-pipeline/SKILL.md` | Tool 映射与触发词 |
| Flow 编排 | `gitee-pipe-ai-flows/agent/flows/troubleshoot/fix-pipeline.md` | 与 build-failure 等 Flow 衔接 |
| Tool 定义 | Agent Tool 层 | 见下表 |

**Tool 契约：**

| Tool | 输入 | 输出 | 说明 |
| --- | --- | --- | --- |
| `classifyFixability` | 排错上下文 | `fixable` / `unfixable` + `fixCategory` / `unfixableReason` | M2 |
| `buildFixPlan` | 排错上下文 + 分类 | `FixPlan` | M3 生成变更计划 |
| `previewPipelineFix` | FixPlan | Diff 预览 + 变更摘要 | 应用前预览 |
| `applyPipelineFix` | FixPlan + pipelineId | 新版本号、保存结果 | M4 持久化 |
| `offerRerunAfterFix` | pipelineId + 上次 runConfig? | 会话消息 kind | M5 询问重跑 |

**FixPlan 契约（UI 与引擎交接结构）：**

```typescript
type PipelineFixCategory =
  | 'dependency_version'
  | 'compile_command'
  | 'artifact_path'
  | 'parameter_definition';

type PipelineUnfixableCategory =
  | 'code_error'
  | 'credential_expired'
  | 'host_agent_failure'
  | 'plugin_issue';

interface FixPlanChange {
  target: 'variable' | 'job_param' | 'stage_job' | 'global_variable';
  path: string;           // 如 variables.JDK_VERSION、jobs.maven_build.command
  before: string;
  after: string;
  reason: string;
}

interface FixPlan {
  pipelineId: string;
  pipelineName: string;
  fixCategory: PipelineFixCategory;
  fixable: true;
  summary: string;        // 一句话修复说明
  rootCauseRef: string;   // 引用排错根因摘要
  solutionRef: string;    // 引用 fixGuide 要点
  changes: FixPlanChange[];
  yamlDiff?: string;      // 行级 Diff 文本
  nextVersion?: string;   // 预期新版本，如 1.0.1
}

interface UnfixableResult {
  fixable: false;
  unfixableCategory: PipelineUnfixableCategory;
  reason: string;         // 对用户可见的简短说明（仅展示，不询问修复）
}
```

**三端接入：**

| 端 | 触发 | 自动修复落盘 |
| --- | --- | --- |
| Gitee One Chat | 失败卡片 →「AI 修复」/ 对话确认 | 调用 Pipe API 保存流水线新版本 |
| Cursor | Agent 加载 fix-pipeline Skill | 同左；Diff 在会话中展示 |
| Pipe AI | run-failure 后可修时 fix-offer | 同 `applyPipeAiPipelineNewVersion` 路径 |

**验收标准：**

1. 三端 Tool 名称与 FixPlan 字段一致。
2. Skill 禁止：未判定可修复性就询问修复、未确认就写配置、不可修复时询问修复。
3. 无流水线编辑权限时，可修类型降级为「仅展示 FixPlan + 编排页链接」，不调用 `applyPipelineFix`。

#### 方案边界

- 不替代 AI 排错引擎；排错仍由 `analyzeRunFailure` 产出。
- 图形可视化与 YAML 两种配置模式均支持，以 **实际存储格式** 写入（YAML 模式写 YAML，图形模式写对应 job/变量节点）。

---

### M2 修复类型判定

**入口：** `AiTroubleshootAnalysis` 与失败上下文就绪后立即执行。

#### 用户故事

> 作为使用者，当失败根因是代码 bug 或主机离线时，我不希望 AI 反复问我「要不要修复」，以便减少无效交互。

#### 流程

```
输入：scenario、oneLineDiagnosis、rootCause、fixGuide、evidenceLogs、
      failedJob/Stage、插件类型、流水线 YAML、（可选）代码库 pom/package 解析结果
  → classifyFixability
      ├─ 命中不可修复规则 → unfixable（M6）
      └─ 命中可修复规则 → fixable + fixCategory（M3）
      └─ 无法明确归类 → 默认 unfixable（保守策略，静默结束）
```

#### 功能详细设计

**可修复类型（fixCategory）判定规则：**

| fixCategory | 典型日志 / 场景信号 | 与排错 scenario 关系 | 判定要点 |
| --- | --- | --- | --- |
| `dependency_version` | JDK 版本不兼容、`Unsupported class file major version`、流水线 JDK 与 pom/requirements 不一致 | `maven-compile` 等 | **可**从代码/manifest 推断目标版本，且当前 variables/YAML 中版本 **可明确不一致** |
| `compile_command` | Maven goals 错误、命令参数与项目结构不匹配、`Unknown lifecycle phase` | `maven-compile` / 构建类 | 失败任务为构建插件，且 fixGuide 指向 **命令/Goals 配置** 而非源码 |
| `artifact_path` | 找不到制品、`No such file`、上传步骤 glob 无匹配 | `artifact-upload` | 失败任务为制品上传类插件，且上游构建产物路径 **可推断** |
| `parameter_definition` | 参数未定义、类型错误、必填项为空、`${VAR}` 未替换 | 多场景 | 日志/校验提示指向 **全局参数或 variables**，非密钥 |

**不可修复类型（unfixableCategory）判定规则 — 命中即静默结束：**

| unfixableCategory | 典型信号 | 说明 |
| --- | --- | --- |
| `code_error` | `cannot find symbol`（源码引用错误且无版本可对齐）、单测断言失败、语法错误行号指向业务代码 | **编码/测试逻辑问题**，改流水线不能解决 |
| `credential_expired` | 401/403、凭证认证失败、Token 过期 | 需用户在凭证管理更新，Skill **不改** credential 引用 |
| `host_agent_failure` | Agent 离线、连接超时、主机不可达、缺少运行环境 | 基础设施问题，非编排配置 |
| `plugin_issue` | 插件内部异常、插件版本缺陷、非配置项参数错误 | 本期静默；**后续**管理员可路由插件编辑 Flow |

**判定优先级（从高到低）：**

1. 不可修复规则（任一命中 → 不可修复）
2. 可修复规则（需同时满足：有明确 FixPlan 变更点 + 用户有编辑权限）
3. 默认 → **不可修复**（静默）

**验收标准：**

1. 四类不可修复场景 **不** 出现「是否需要修复」询问。
2. 四类可修复场景在上下文充分时 **必须** 产出 `fixCategory`。
3. `dependency_version` 与 `code_error` 可区分：仅流水线 JDK/依赖 **配置** 与项目要求不一致时可修；纯源码 symbol 错误归 `code_error`。
4. 判定结果写入会话状态，供 M4/M6 分支使用。

#### 方案边界

- 不通过 LLM 自由发挥分类；规则表 + 知识库 `tags` / `scenario` 为主，LLM 仅辅助抽取变更值。
- 插件问题本期一律 `plugin_issue`；管理员特权路由 **本期不做**，仅文档预留。

---

### M3 可修复场景与修改策略

**入口：** M2 判定 `fixable` 后，调用 `buildFixPlan`。

#### 用户故事

> 作为流水线维护者，我希望 AI 根据排错方案精确修改配置项（而不是给泛泛建议），以便修复后重跑即可验证。

#### 功能详细设计

**场景一：依赖版本错误（`dependency_version`）**

| 项 | 说明 |
| --- | --- |
| 检测 | 对比 `variables.JDK_VERSION` / Node 版本等与 pom.xml、`package.json`、`.java-version` 等 |
| 修改 | 自动编辑流水线 **全局参数 / variables**，修正为代码要求的版本 |
| 示例 | `JDK_VERSION: 11` → `17`（与 pom `java.version=17` 对齐） |
| 变更 target | `variable` / `global_variable` |

**场景二：编译命令错误（`compile_command`）**

| 项 | 说明 |
| --- | --- |
| 检测 | Maven/Gradle/NPM 命令与项目类型不匹配；Goals 拼写错误 |
| 修改 | 自动编辑失败任务或 variables 中的 **构建命令 / MAVEN_GOALS** |
| 示例 | `clean package` → `clean package -DskipTests`；`mvn compile` → `mvn clean compile` |
| 变更 target | `variable` 或 `job_param`（插件 command 字段） |

**场景三：目标构建物地址错误（`artifact_path`）**

| 项 | 说明 |
| --- | --- |
| 检测 | 上传制品步骤配置的 path/glob 与上游构建实际产出路径不一致 |
| 修改 | 自动编辑 **制品上传任务** 组件中的构建物地址 |
| 示例 | `target/*.jar` → `target/app-1.0.jar`；修正为上游 Maven 插件默认 output |
| 变更 target | `job_param`（上传插件 artifactPath 等） |
| 依赖 | 需读取上游构建任务的插件 output 约定或日志中的实际路径 |

**场景四：参数定义问题（`parameter_definition`）**

| 项 | 说明 |
| --- | --- |
| 检测 | 日志提示变量未定义、类型不匹配、必填为空 |
| 修改 | **增加**或**编辑**流水线全局参数（variables / 图形全局参数面板） |
| 示例 | 新增 `DEPLOY_ENV: test`；修正 `ISSKIP` 由 string 改为 boolean |
| 变更 target | `variable` / `global_variable` |
| 限制 | **密文参数**不可自动填充明文；仅可增加引用或提示用户去页面配置 |

**FixPlan 生成要求：**

- `changes` 至少 1 条，每条 `before` / `after` 必须来自真实配置解析，禁止捏造。
- `solutionRef` 须引用排错 `fixGuide` 中对应步骤（摘要即可）。
- 图形模式流水线：变更映射到具体 stage/job/插件表单字段 ID。

**验收标准：**

1. 四类场景各至少 1 条端到端 Mock/集成用例通过。
2. 应用 FixPlan 后流水线版本号递增（如 1.0.0 → 1.0.1）。
3. Diff 预览与最终保存内容一致。
4. 无法解析出明确 `after` 值时，降级为不可修复（M6）。

#### 方案边界

- 不修改 `sources` 仓库地址、不修改触发器、不修改阶段拓扑结构（增删 stage）。
- 单次 FixPlan 变更项 **≤10** 条；超出则仅展示前 10 条并提示剩余需手工处理。

---

### M4 用户确认与自动修复执行

**入口：** M2 为 `fixable` 时在 AI 会话展示 **fix-offer**（替换 run-pipeline M7「一律询问」逻辑）。

#### 用户故事

> 作为使用者，我希望在看到将要改什么之后确认一下，再由系统自动保存，以便可控又不繁琐。

#### 流程

```
fixable + FixPlan 就绪
  → 展示：失败摘要 + 修复类型 + 变更列表预览 + Diff（可折叠）
  → 询问：「是否按上述方案自动修复流水线配置？」
      ├─ 拒绝 → 结束
      └─ 确认
            → previewPipelineFix（可选，默认与 offer 同屏）
            → applyPipelineFix
            → fix-applied 消息：版本号 + Diff + 编排页链接
```

#### 功能详细设计

**fix-offer 展示结构：**

```
┌─────────────────────────────────────────────────┐
│ 可自动修复 · 依赖版本错误                          │
│ 根因：JDK 17 编译但流水线配置为 JDK 11              │
├─────────────────────────────────────────────────┤
│ 将修改：                                          │
│   JDK_VERSION: 11 → 17                           │
├─────────────────────────────────────────────────┤
│ [YAML Diff 预览]                                  │
├─────────────────────────────────────────────────┤
│ 回复「确认修复」执行；「暂不需要」取消                │
└─────────────────────────────────────────────────┘
```

**用户确认关键词：**

| 意图 | 示例 |
| --- | --- |
| 确认修复 | 确认修复、修复、帮我修、执行修复 |
| 拒绝 | 不用、暂不需要、取消 |

**交互规则：**

- **仅 fixable** 时发送 fix-offer；与 M2 联动，不可修复 **绝不** 发送。
- 用户确认后 **自动** 调用 `applyPipelineFix`，无需再点编排页「保存」。
- 保存失败（权限、冲突、校验）→ 明确错误文案 + 编排页链接，不假装成功。
- 会话 kind：`fix-offer` → `fix-applied` / `fix-error`。

**验收标准：**

1. 可修复失败在排错展示后 3 秒内出现 fix-offer（含变更预览）。
2. 确认后 5 秒内完成保存并回显新版本号。
3. 拒绝后不再自动追问修复。
4. 无编辑权限时不展示 fix-offer，仅保留排错结论（等同不可修复体验）。

#### 方案边界

- 不提供「撤销修复」；用户可在编排页回退版本或手动改回。
- 不批量修复多条流水线。

---

### M5 修复后重运行衔接

**入口：** M4 `fix-applied` 成功后。

#### 用户故事

> 作为使用者，修复配置后我希望一键重跑验证，以便立刻知道是否修好。

#### 流程

```
fix-applied 成功
  → 询问：「是否使用相同参数重新运行流水线？」
      ├─ 拒绝 → 结束，保留运行详情 / 编排链接
      └─ 确认
            → 加载 run-pipeline Skill
            → getPipelineRunConfig（基于修复后配置）
            → M3 参数确认（须用户「确认运行」）
            → triggerPipeline
```

#### 功能详细设计

**询问话术（示例）：**

> 流水线已修复并保存为 v1.0.1。是否使用相同参数重新运行「Java 编译构建-日常环境」？回复 **重新运行** 继续，或 **暂不运行** 结束。

**衔接规则：**

- 默认 **沿用上次运行** 的 `PipelineRunConfig`（分支、参数）；修复变更的参数以 **新版本流水线** 默认值为准。
- 重跑 **必须** 走 run-pipeline 确认门禁，Skill 不得跳过。
- 会话 kind：`rerun-offer` → 接入 `run-config` / `run-progress` 链路。

**验收标准：**

1. fix-applied 后 **必须** 出现重跑询问（成功保存时）。
2. 用户确认重跑后进入 run-pipeline 参数确认，而非直接触发。
3. 重跑进度与终态展示与 `docs/AI手动触发流水线Skill需求说明书.md` M5/M6 一致。

#### 方案边界

- 不自动重跑；须用户明确确认两次（修复一次、运行一次）。

---

### M6 不可修复与静默结束

**入口：** M2 判定 `unfixable`。

#### 用户故事

> 作为开发者，当失败是代码写错或主机挂了时，我只想看排错结论自行处理，不希望 AI 问要不要改流水线。

#### 流程

```
classifyFixability → unfixable
  → 仅展示排错结论（关键日志 + 根因 + fixGuide）
  → 提供运行详情链接
  → **结束**（不发送 fix-offer / rerun-offer）
```

#### 功能详细设计

**不可修复类型与用户可见说明（可选一行提示，非询问）：**

| unfixableCategory | 可选提示文案 |
| --- | --- |
| `code_error` | 本次失败属于代码或测试逻辑问题，请修改源码后重新提交再运行。 |
| `credential_expired` | 凭证失效需在「凭证管理」中更新，流水线配置无需修改。 |
| `host_agent_failure` | 构建/部署目标主机或 Agent 异常，请检查主机状态与环境。 |
| `plugin_issue` | 失败与插件运行相关，请联系管理员或查看插件文档。（后续支持管理员进入插件编辑） |

**交互规则：**

- **静默结束**：不询问「是否需要修复」、不询问「是否重跑」。
- 排错区块、详情链接、Devtool 反馈能力 **保留**。
- Devtool 侧栏 **不展示**「一键修复」按钮（可修时才展示）。

**验收标准：**

1. 四类不可修复场景均 **不出现** fix-offer。
2. 会话在 run-failure / 排错展示后自然终止，无 fix 相关 kind。
3. `generic` 场景且无法归类为可修复时，按不可修复处理。

#### 方案边界

- 不可修复时 fixGuide 仍展示，供用户 **人工** 参考。
- 插件问题管理员特权路由 **本期不做**。

---

## 四、跨模块边界

| 约束 | 适用模块 |
| --- | --- |
| 排错引擎产出 `AiTroubleshootAnalysis`，fix-pipeline 只读 + 引用 | M1、M2 |
| **可修复才 fix-offer**；run-pipeline M7「一律询问修复」由本 Skill **替代** | M2、M4、M6 |
| 修复写配置与 `applyAiPipelineModification` / 版本递增规则一致 | M3、M4 |
| 重跑必须衔接 run-pipeline，共用 `PipelineRunConfig` | M5 |
| 密文参数不可自动修复 | M3、M4 |
| 会话 kind：`fix-offer` / `fix-applied` / `fix-error` / `rerun-offer` | 全部 |
| 审计：记录 fixCategory、变更摘要、操作人、版本号、是否重跑 | M4、M5 |

---

## 五、Skill 正文要点（供开发摘录）

1. **先排错、再判定、再询问**；不可修复 **静默**，禁止询问修复。
2. **可修复四类**：依赖版本、编译命令、制品路径、参数定义；须产出 FixPlan。
3. **用户确认后才** `applyPipelineFix`；确认前仅 preview。
4. **修复成功后** 询问重跑；重跑走 run-pipeline 确认门禁。
5. **禁止**：修改源码、更新凭证明文、修复主机/Agent、不可修复时 fix-offer、未确认自动保存。

**Cursor Skill 描述建议：**

> Guides automatic pipeline config fix after CI failure: classify fixability from troubleshoot context, apply FixPlan on user confirm, offer rerun via run-pipeline. Use when user asks to 修复流水线、fix pipeline config, or after failed run with fixable dependency/command/artifact/parameter issues.

---

## 六、非功能需求（摘要）

| 项 | 要求 |
| --- | --- |
| 权限 | 判定可修复后仍须校验流水线编辑权限；无权限不 offer |
| 性能 | 判定 ≤2s；FixPlan 生成 ≤5s；应用保存 ≤5s |
| 安全 | 变更不落库凭证明文；Diff 不含 secret 值 |
| 审计 | 记录 fixCategory、changes、version、source（One/Cursor/Pipe AI） |

---

## 七、本期不做

- 编码错误、凭证、主机、插件问题的自动修复
- 插件管理员特权进入插件编辑（仅预留）
- 跨流水线批量修复
- 自动重跑（须用户确认）
- 修复回滚 Skill 化
- 修改源码仓库文件（仅改 Pipe 流水线配置）
