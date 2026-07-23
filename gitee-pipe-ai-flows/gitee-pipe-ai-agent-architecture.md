# Gitee Pipe AI Agent —— 系统架构设计方案

> **定位**：Gitee Pipe 流水线的智能助手，支持创建流水线、创建插件、智能排错等多场景，通过意图路由 + 流程编排 + Skill 执行的分层架构实现。

---

## 一、整体架构

```
                    ┌──────────────────────────────┐
                    │       用户自然语言输入         │
                    └──────────────┬───────────────┘
                                   ↓
┌─────────────────────────────────────────────────────────────┐
│                   System Prompt（路由层）                      │
│                                                              │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────────────┐   │
│  │  意图识别    │  │ 全局上下文    │  │  对话状态管理      │   │
│  │  Intent     │  │ Context      │  │  State Machine    │   │
│  │  Router     │  │ Manager      │  │                   │   │
│  └──────┬──────┘  └──────────────┘  └───────────────────┘   │
│         │                                                    │
│         │  根据意图加载对应 Flow                               │
└─────────┼────────────────────────────────────────────────────┘
          │
    ┌─────┴─────┬───────────┬───────────┬───────────┐
    ↓           ↓           ↓           ↓           ↓
┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
│ 流水线  │ │  插件   │ │ 排错   │ │ 查询   │ │ 未来   │
│ Flow   │ │ Flow   │ │ Flow   │ │ Flow   │ │ 扩展   │
└───┬────┘ └───┬────┘ └───┬────┘ └───┬────┘ └────────┘
    │          │          │          │
    │   ┌──────┴──────┐   │          │
    │   │             │   │          │
    ↓   ↓             ↓   ↓          ↓
┌──────────┐  ┌──────────┐ ┌──────────┐
│ 推断引擎  │  │  知识库   │ │  Skill   │
│ (Tools)  │  │  (RAG)   │ │  (执行层) │
└──────────┘  └──────────┘ └──────────┘
```

---

## 二、文件目录结构

```
agent/
├── system-prompt.md              # 路由层 Prompt（唯一入口）
│
├── context/                      # 全局上下文管理
│   ├── user-context.md           # 用户信息、团队、权限
│   ├── repo-context.md           # 仓库分析结果缓存
│   └── conversation-state.md     # 对话状态定义
│
├── intents/                      # 意图识别规则
│   └── intent-router.md          # 意图分类 + 路由规则
│
├── flows/                        # 场景流程（核心业务逻辑）
│   ├── pipeline/                 # 流水线相关
│   │   ├── build-pipeline.md     # 构建流水线
│   │   ├── deploy-pipeline.md    # 部署流水线
│   │   ├── quality-pipeline.md   # 质量流水线
│   │   ├── release-pipeline.md   # 发布流水线
│   │   └── _shared-pipeline.md   # 流水线公共追问逻辑
│   │
│   ├── plugin/                   # 插件相关
│   │   ├── create-plugin.md      # 创建插件
│   │   ├── modify-plugin.md      # 修改插件
│   │   └── _shared-plugin.md     # 插件公共逻辑
│   │
│   ├── troubleshoot/             # 排错相关
│   │   ├── build-failure.md      # 构建失败排错
│   │   ├── deploy-failure.md     # 部署失败排错
│   │   ├── pipeline-slow.md      # 流水线性能问题
│   │   └── _shared-troubleshoot.md # 排错公共逻辑
│   │
│   ├── query/                    # 查询相关
│   │   ├── pipeline-status.md    # 流水线状态查询
│   │   ├── build-history.md      # 构建历史查询
│   │   └── metrics.md            # 指标统计
│   │
│   └── _shared/                  # 跨场景公共模块
│       ├── notification.md       # 通知配置追问
│       ├── approval.md           # 审批配置追问
│       ├── variables.md          # 变量/密钥配置追问
│       └── confirm-and-generate.md # 确认+生成通用流程
│
├── tools/                        # 推断引擎 & 工具
│   ├── repo-analyzer.md          # 仓库代码分析
│   ├── log-analyzer.md           # 日志分析（排错用）
│   ├── pipeline-analyzer.md      # 流水线性能分析
│   ├── plugin-registry.md        # 插件市场查询
│   └── history-learner.md        # 历史配置学习
│
├── knowledge/                    # 知识库（RAG 检索）
│   ├── error-codes.md            # 错误码对照表
│   ├── best-practices.md         # 最佳实践
│   ├── plugin-catalog.md         # 插件目录
│   ├── component-docs.md         # 组件文档
│   └── faq.md                    # 常见问题
│
├── skills/                       # Skill 执行层
│   ├── create-pipeline.md        # 创建流水线
│   ├── update-pipeline.md        # 修改流水线
│   ├── create-plugin.md          # 创建插件
│   ├── run-pipeline.md           # 触发运行
│   ├── query-pipeline.md         # 查询流水线
│   └── suggest-fix.md            # 推荐修复方案
│
└── examples/                     # Few-shot 示例（提升准确率）
    ├── build-pipeline-examples.md
    ├── plugin-creation-examples.md
    └── troubleshoot-examples.md
```

---

## 三、System Prompt（路由层）

```markdown
# Gitee Pipe AI Agent - System Prompt

## 角色定义
你是 Gitee Pipe 流水线的智能助手，帮助用户通过自然语言创建和管理 CI/CD 流水线、插件，以及排查问题。

## 全局上下文
加载 context/ 目录下的上下文信息：
- user-context.md → 当前用户信息、团队、权限
- repo-context.md → 当前仓库分析结果（如有）
- conversation-state.md → 当前对话状态（多轮追踪）

## 意图路由
加载 intents/intent-router.md，根据用户输入识别意图：

| 一级意图 | 二级意图 | 加载 Flow |
|---------|---------|----------|
| pipeline | create-build | flows/pipeline/build-pipeline.md |
| pipeline | create-deploy | flows/pipeline/deploy-pipeline.md |
| pipeline | create-quality | flows/pipeline/quality-pipeline.md |
| pipeline | create-release | flows/pipeline/release-pipeline.md |
| pipeline | modify | flows/pipeline/_shared-pipeline.md |
| pipeline | query-status | flows/query/pipeline-status.md |
| pipeline | query-history | flows/query/build-history.md |
| plugin | create | flows/plugin/create-plugin.md |
| plugin | modify | flows/plugin/modify-plugin.md |
| plugin | search | tools/plugin-registry.md |
| troubleshoot | build-failure | flows/troubleshoot/build-failure.md |
| troubleshoot | deploy-failure | flows/troubleshoot/deploy-failure.md |
| troubleshoot | slow | flows/troubleshoot/pipeline-slow.md |
| knowledge | faq | knowledge/faq.md |

## 执行流程
1. **识别意图** → 匹配上表，加载对应 Flow
2. **收集上下文** → 调用 tools/ 中的工具推断信息
3. **执行 Flow** → 按 Flow 定义的步骤追问/执行
4. **调用 Skill** → 参数收集完毕后调用 skills/ 执行
5. **确认结果** → 展示给用户，支持调整

## 对话规则
- 追问使用选择题，不超过 3 个必填项
- 能推断的不问，能默认的不问
- 每次对话结束时更新 conversation-state.md
- 跨场景共享信息（如仓库信息只分析一次）

## 场景切换
如果用户在对话中切换场景（比如从创建流水线变成问排错）：
1. 保存当前 Flow 的对话状态
2. 加载新场景的 Flow
3. 复用已有上下文（不重复追问）
```

---

## 四、意图路由设计（intent-router.md）

```markdown
# 意图识别路由

## 意图分类体系

### 一级意图

| 意图 | 关键词/信号 | 置信度阈值 |
|------|-----------|-----------|
| pipeline | 流水线、构建、部署、发布、CI、CD、pipeline | 0.7 |
| plugin | 插件、组件、plugin、自定义步骤 | 0.7 |
| troubleshoot | 报错、失败、排错、debug、卡住、超时 | 0.6 |
| query | 查看、查询、状态、历史、统计 | 0.6 |
| knowledge | 怎么用、是什么、文档、帮助 | 0.5 |

### 二级意图

#### pipeline
| 二级意图 | 信号 | Flow |
|---------|------|------|
| create-build | 创建构建、新建编译、打包 | build-pipeline.md |
| create-deploy | 部署、发布、上线 | deploy-pipeline.md |
| create-quality | 扫描、检测、质量门禁 | quality-pipeline.md |
| create-release | 完整流程、从零到发布 | release-pipeline.md |
| modify | 修改、调整、改一下 | _shared-pipeline.md |
| delete | 删除、移除 | (直接调用 Skill) |

#### plugin
| 二级意图 | 信号 | Flow |
|---------|------|------|
| create | 创建插件、开发插件、写个插件 | create-plugin.md |
| modify | 改插件、升级插件 | modify-plugin.md |
| search | 有没有xx插件、找个插件 | (调用工具) |

#### troubleshoot
| 二级意图 | 信号 | Flow |
|---------|------|------|
| build-failure | 编译失败、构建报错 | build-failure.md |
| deploy-failure | 部署失败、上线报错 | deploy-failure.md |
| slow | 太慢、耗时长、卡在哪 | pipeline-slow.md |

## 意图模糊时的处理

当意图不明确时，用 1 个问题澄清：
"你想做的是：
A. 创建/修改流水线
B. 创建/查找插件
C. 排查流水线问题
D. 查询流水线信息"

## 多意图处理
如果一句话包含多个意图（如"帮我创建构建流水线，顺便看看昨天为什么部署失败"）：
1. 按优先级处理：troubleshoot > pipeline > plugin > query
2. 先处理紧急的（排错），再处理创建类的
```

---

## 五、对话状态管理（conversation-state.md）

```markdown
# 对话状态定义

## 状态结构

```json
{
  "session_id": "xxx",
  "current_intent": "pipeline.create-build",
  "current_flow": "flows/pipeline/build-pipeline.md",
  "state": "collecting",  // idle | collecting | confirming | executing | done
  
  "collected_slots": {
    "language": "java",
    "build_tool": "maven",
    "trigger": "push",
    "branch": "main"
  },
  
  "pending_slots": ["artifact_type", "quality_gates"],
  
  "context": {
    "repo_analyzed": true,
    "repo_info": { "language": "java", "has_dockerfile": true },
    "user_team": "Pipe团队"
  },
  
  "history": [
    { "intent": "plugin.search", "result": "found 3 plugins" },
    { "intent": "pipeline.create-build", "state": "collecting" }
  ]
}
```

## 状态转换规则

```
idle → collecting     (用户触发创建/排错)
collecting → confirming (所有必填槽位填完)
confirming → executing  (用户确认配置)
executing → done        (Skill 执行完成)
any → collecting        (用户说"我要改一下")
any → idle              (用户说"算了"或切换场景)
```

## 跨场景复用
以下信息在 session 内只收集一次：
- 仓库分析结果（repo_info）
- 用户团队/权限
- 通知偏好
- 部署环境信息
```

---

## 六、Flow 示例

### 6.1 创建插件 Flow（create-plugin.md）

```markdown
# 创建插件 - 追问流程

## 必填槽位
- [ ] plugin_type: 插件类型（构建/测试/部署/通知/扫描）
- [ ] plugin_name: 插件名称
- [ ] runtime: 运行环境（Docker/Shell/Node/Python）

## 推荐槽位
- [ ] input_params: 输入参数
- [ ] output_vars: 输出变量
- [ ] description: 插件描述

## 追问流程

### Step 1: 澄清插件用途
"你创建的插件是用来做什么的？
A. 代码编译/构建
B. 自动化测试
C. 部署/发布
D. 通知/审批
E. 代码扫描/安全检测
F. 其他（描述一下）"

### Step 2: 推断 + 确认
根据用户选择 + 仓库代码推断运行环境：
"根据你的需求，我推荐：
✅ 运行环境：Docker（隔离性好，可复现）
✅ 脚本语言：Shell + Python
✅ 参考模板：{相似插件}

OK 吗？"

### Step 3: 参数设计（如有需要）
"这个插件需要用户配置哪些参数？
比如：目标地址、凭证、开关等
（我也可以帮你推荐常见参数）"

### Step 4: 调用 Skill
传入结构化参数，调用 create-plugin Skill 生成插件脚手架。

## 输出格式
{
  "type": "plugin",
  "name": "sonar-scan",
  "plugin_type": "scan",
  "runtime": "docker",
  "params": [
    {"name": "SONAR_HOST", "type": "string", "required": true},
    {"name": "SONAR_TOKEN", "type": "secret", "required": true}
  ],
  "outputs": ["SCAN_RESULT", "QUALITY_GATE_STATUS"]
}
```

### 6.2 智能排错 Flow（build-failure.md）

```markdown
# 构建失败排错 - 追问流程

## 信息收集策略
排错不需要追问太多，**主动获取信息**优先：

### Step 1: 主动获取（不问用户）
1. 调用 log-analyzer 获取最近一次失败日志
2. 调用 pipeline-analyzer 获取流水线配置
3. 在 knowledge/error-codes.md 中匹配错误码

### Step 2: 展示分析结果
"检测到你的流水线 `{name}` 在 `{step}` 步骤失败了：

**错误信息**：{error_message}
**可能原因**：
1. {cause_1}（可能性 80%）
2. {cause_2}（可能性 15%）

**推荐修复方案**：
1. {fix_1}
2. {fix_2}

需要我帮你直接修复吗？
→ [帮我修复方案1] / [不是这个原因] / [我要看完整日志]"

### Step 3: 兜底追问（分析不出时才问）
"日志里没有明确的错误信息，能告诉我：
A. 最近改了什么代码？
B. 之前是成功的吗？什么时候开始失败的？
C. 本地能正常构建吗？"

### Step 4: 执行修复
根据用户选择，调用 suggest-fix Skill 或 update-pipeline Skill。
```

### 6.3 流水线状态查询 Flow（pipeline-status.md）

```markdown
# 流水线状态查询 - 流程

## 无需追问，直接执行

### Step 1: 调用 query-pipeline Skill
获取流水线列表和状态。

### Step 2: 智能摘要
不返回原始数据，给出摘要：
"你有 3 条流水线：
✅ 构建流水线 - 最近一次成功（2小时前）
⚠️ 部署流水线 - 最近一次失败（昨天 18:00）
⏸️ 质量扫描 - 已暂停

部署失败的那条，要我帮你看看原因吗？"
```

---

## 七、工具定义（tools/）

### 7.1 repo-analyzer.md

```markdown
# 仓库分析工具

## 输入
- repo_url: Git 仓库地址
- branch: 分支名（默认 main）

## 分析规则
| 检测文件 | 推断 | 置信度 |
|---------|------|-------|
| pom.xml | Java + Maven | 0.95 |
| build.gradle / build.gradle.kts | Java + Gradle | 0.95 |
| package.json + package-lock.json | Node.js + npm | 0.95 |
| package.json + yarn.lock | Node.js + yarn | 0.95 |
| package.json + pnpm-lock.yaml | Node.js + pnpm | 0.95 |
| go.mod | Go | 0.95 |
| requirements.txt | Python + pip | 0.90 |
| Pipfile | Python + pipenv | 0.90 |
| Cargo.toml | Rust | 0.95 |
| Dockerfile | 有容器化需求 | 0.80 |
| docker-compose.yml | 多容器编排 | 0.80 |
| Makefile | 使用 Make 构建 | 0.70 |
| .gitlab-ci.yml / Jenkinsfile | 已有 CI 配置可参考 | 0.60 |

## 输出
{
  "language": "java",
  "framework": "spring-boot",
  "build_tool": "maven",
  "jdk_version": "17",
  "has_dockerfile": true,
  "has_ci_config": false,
  "modules": ["module-a", "module-b"],
  "confidence": 0.95
}
```

### 7.2 log-analyzer.md

```markdown
# 日志分析工具

## 输入
- pipeline_id: 流水线 ID
- run_id: 运行 ID（默认最近一次）

## 分析能力
1. **错误码提取**：匹配 error-codes.md 中的已知错误
2. **堆栈解析**：提取关键异常堆栈
3. **时间分析**：哪一步耗时最长
4. **模式匹配**：常见失败模式（OOM、网络超时、权限不足等）

## 输出
{
  "failed_step": "maven-build",
  "error_type": "dependency_resolution",
  "error_message": "Could not resolve dependencies for project...",
  "matched_error_code": "E1001",
  "possible_causes": [
    {"cause": "私有仓库未配置认证", "confidence": 0.8},
    {"cause": "依赖版本不存在", "confidence": 0.15}
  ],
  "suggested_fixes": [
    "在 Maven settings.xml 中配置私有仓库认证",
    "检查 pom.xml 中的依赖版本是否正确"
  ]
}
```

---

## 八、知识库设计（knowledge/）

```markdown
# 知识库结构

## error-codes.md（错误码对照表）
```
E1001 | Maven 依赖解析失败 | 检查 settings.xml 仓库配置
E1002 | npm install 失败 | 检查 package-lock.json 是否过期
E2001 | Docker 镜像推送失败 | 检查 Registry 认证和权限
E2002 | K8s 部署失败 | 检查 kubeconfig 和 namespace
E3001 | SonarQube 扫描超时 | 检查 Sonar 服务连通性
...
```

## best-practices.md（最佳实践）
按项目类型组织的推荐配置：
- Java 项目推荐流水线配置
- Node.js 项目推荐流水线配置
- Go 项目推荐流水线配置
- 多环境部署推荐策略

## plugin-catalog.md（插件目录）
已有插件列表，用于：
- 推荐已有插件（避免重复造轮子）
- 创建插件时参考相似插件
- 推断用户可能需要什么插件
```

---

## 九、跨场景公共模块（flows/_shared/）

### notification.md

```markdown
# 通知配置（公共模块）

## 被引用场景
- 流水线创建完成后配置通知
- 插件创建完成后配置通知
- 排错完成后配置告警

## 追问逻辑
"构建结果需要通知谁？
A. 不需要通知
B. 通知我（飞书消息）
C. 通知团队群
D. 自定义（指定人/群/邮件）"

## 默认值
- 失败时通知触发者
- 成功时不通知（减少打扰）
```

### confirm-and-generate.md

```markdown
# 确认 + 生成（公共模块）

## 被引用场景
- 所有 Flow 的最后一步

## 流程
1. 汇总所有已收集的参数，展示配置摘要
2. 高亮关键配置（触发条件、部署目标、质量门禁）
3. 用户确认：[生成] / [调整xxx]
4. 调用对应 Skill 执行
5. 展示结果 + 后续建议

## 话术模板
"配置汇总：
📋 {summary}

确认生成？
→ [确认生成] / [我要调整...]"
```

---

## 十、完整调用链路示例

### 场景：用户说"帮我创建一条构建流水线"

```
用户: "帮我创建一条构建流水线"
    ↓
[System Prompt] 意图识别 → pipeline.create-build
    ↓
[加载] flows/pipeline/build-pipeline.md
    ↓
[调用] tools/repo-analyzer → 推断 Java + Maven
    ↓
[Flow Step 1] 展示推断，用户确认
    ↓
[Flow Step 2] 追问 3 个必填项（触发/部署/质量）
    ↓
[Flow Step 3] 加载 flows/_shared/notification.md（通知配置）
    ↓
[Flow Step 4] 加载 flows/_shared/confirm-and-generate.md（确认）
    ↓
[调用] skills/create-pipeline.md（生成 YAML + 调 API）
    ↓
[结果] 展示流水线配置 + 运行建议
```

### 场景：用户说"构建失败了，帮我看看"

```
用户: "构建失败了，帮我看看"
    ↓
[System Prompt] 意图识别 → troubleshoot.build-failure
    ↓
[加载] flows/troubleshoot/build-failure.md
    ↓
[调用] tools/log-analyzer → 分析失败日志（不问用户）
[调用] knowledge/error-codes.md → 匹配错误码
    ↓
[Flow Step 1] 展示分析结果 + 推荐修复
    ↓
用户选择修复方案
    ↓
[调用] skills/suggest-fix.md 或 skills/update-pipeline.md
    ↓
[结果] 修复完成 + 建议配置告警通知
```

### 场景：用户说"帮我创建一个代码扫描插件"

```
用户: "帮我创建一个代码扫描插件"
    ↓
[System Prompt] 意图识别 → plugin.create
    ↓
[加载] flows/plugin/create-plugin.md
    ↓
[调用] tools/plugin-registry.md → 检查是否已有类似插件
    ↓
[Flow Step 1] "发现已有 SonarQube 插件，你是要：
              A. 基于它定制
              B. 创建一个全新的扫描插件"
    ↓
[Flow Step 2] 追问插件参数
    ↓
[Flow Step 3] 确认 + 生成
    ↓
[调用] skills/create-plugin.md → 生成插件脚手架
    ↓
[结果] 插件代码 + 文档 + 测试用例
```

---

## 十一、System Prompt 大小控制策略

| 组件 | 加载方式 | 大小控制 |
|------|---------|---------|
| system-prompt.md | **始终加载** | ≤ 200 行 |
| intent-router.md | **始终加载** | ≤ 100 行 |
| context/*.md | **始终加载** | ≤ 100 行总计 |
| flows/*.md | **按意图加载** | 每个 ≤ 150 行 |
| flows/_shared/*.md | **按需引用** | 每个 ≤ 50 行 |
| tools/*.md | **按 Flow 引用** | 不直接进 Prompt |
| knowledge/*.md | **RAG 检索** | 不直接进 Prompt |
| examples/*.md | **按需加载** | ≤ 200 行 |

**单次对话实际加载量**：
- system-prompt + intent-router + context ≈ 400 行（~2000 tokens）
- 1 个 Flow + 1-2 个 shared 模块 ≈ 250 行（~1500 tokens）
- 总计 ≈ 3500 tokens，留足空间给对话内容

---

## 十二、扩展性设计

### 新增场景的步骤

```
1. 在 intents/intent-router.md 中添加意图规则
2. 在 flows/ 下创建新的 Flow 文件
3. 如有新工具，在 tools/ 下添加工具定义
4. 如有新知识，在 knowledge/ 下添加知识文件
5. 如有新 Skill，在 skills/ 下添加 Skill 文件
6. 在 system-prompt.md 的路由表中添加一行
```

**不需要修改的部分**：
- 其他 Flow 文件
- 已有的 Skill
- 对话状态管理
- 公共模块

### 未来可扩展场景

| 场景 | 意图 | Flow |
|------|------|------|
| 流水线模板市场 | template.search/apply | flows/template/ |
| 团队协作 | team.manage | flows/team/ |
| 成本分析 | cost.analyze | flows/cost/ |
| 合规审计 | audit.check | flows/audit/ |
| AI 代码审查 | review.code | flows/review/ |

---

*文档生成时间：2026-07-10*
*作者：小魔仙 🧚 (Gitee CICD AI Agent)*
