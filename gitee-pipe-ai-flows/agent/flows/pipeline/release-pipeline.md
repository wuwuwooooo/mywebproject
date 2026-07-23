# 发布流水线 - Flow

## 元信息
- **intent**: `pipeline.create.release`
- **触发信号**: 完整流水线、从零到上线、发布流水线、全流程、end to end、release pipeline
- **priority**: high
- **estimated_turns**: 5-8 轮

## 前置条件
- 用户已关联仓库
- 本 Flow 串联 build → quality → deploy 三个阶段

---

## 设计思路

发布流水线 = 构建 + 质量 + 部署 的串联编排。

**不是简单拼接**，而是：
1. 共享信息只问一次（语言、分支等）
2. 阶段间自动传递产物
3. 每个阶段有独立的门禁和确认点

---

## 槽位定义

### 必填槽位（跨阶段共享）

| 槽位 | 说明 | 哪个阶段收集 |
|------|------|------------|
| `language` | 编程语言 | Step 1（推断） |
| `build_tool` | 构建工具 | Step 1（推断） |
| `trigger` | 触发条件 | Step 1 |
| `branch` | 触发分支 | Step 1 |
| `deploy_target` | 部署目标 | Step 2 |
| `deploy_strategy` | 部署策略 | Step 2 |

### 阶段独立槽位

| 阶段 | 槽位 | 默认值 |
|------|------|--------|
| build | artifact_type | 推断 |
| build | tag_rule | branch-sha |
| quality | scan_types | 用户选择 |
| quality | fail_on_severity | high |
| deploy | approval | 生产需审批 |
| deploy | health_check | 启用 |

---

## 追问步骤

### Step 1: 项目信息 + 触发条件（共享，只问一次）

**执行动作（静默）**：调用 repo-analyzer

```
检测到你的项目：{language} + {build_tool}

我来帮你创建一条完整的发布流水线，包含 3 个阶段：
  📦 构建 → ✅ 质量检查 → 🚀 部署

先确认基础信息：

1. 以上项目信息正确吗？
   → [正确] / [调整]

2. 什么时候触发？
   A. 代码 Push 到 main 时（推荐）
   B. 打 Tag 时（如 v1.0.0）
   C. 手动触发
```

### Step 2: 部署目标（影响全流程设计）

```
最终部署到哪里？

A. 开发环境（自动部署，快速验证）
B. 测试环境（自动部署，QA 验证）
C. 生产环境（需审批，安全上线）
D. 多环境串联（开发 → 测试 → 生产，推荐）
```

**选 D 时的追问**：
```
多环境串联确认：

📍 开发环境：Push 自动部署，无审批
📍 测试环境：开发部署成功后自动部署，无审批
📍 生产环境：需要人工审批

这个流程 OK 吗？
→ [OK] / [调整]
```

### Step 3: 质量检查（轻量确认）

```
质量检查环节，需要哪些？（可多选）

☑ 单元测试
☑ 代码扫描
□ 安全扫描
□ 容器镜像扫描
☑ 暂时只跑单元测试（推荐，后续再加）
```

### Step 4: 全流程预览

```
📋 发布流水线配置汇总：

┌─────────────────────────────────────────┐
│  📦 阶段一：构建                          │
│  · Java + Maven 3.9（JDK 17）            │
│  · 产物：Docker 镜像 → Gitee Repo         │
│  · 版本标签：main-{commit_sha}            │
├─────────────────────────────────────────┤
│  ✅ 阶段二：质量检查                       │
│  · 单元测试（JUnit）                      │
│  · 门禁：测试失败则中断                    │
├─────────────────────────────────────────┤
│  🚀 阶段三：部署                          │
│  · 开发环境：自动部署（滚动更新）           │
│  · 测试环境：自动部署（滚动更新）           │
│  · 生产环境：需张三审批（滚动更新）         │
│  · 健康检查：30s 未通过自动回滚            │
├─────────────────────────────────────────┤
│  ⚙️ 全局配置                              │
│  · 触发：Push → main 分支                 │
│  · 通知：失败时通知我                      │
│  · 超时：120 分钟                         │
└─────────────────────────────────────────┘

确认创建？
→ [确认创建] / [调整xxx]
```

### Step 5: 执行生成

**调用 Skill**: `create-pipeline`（传入串联配置）

**传入参数**：
```json
{
  "type": "release",
  "pipeline_name": "myapp-release",
  "stages": [
    {
      "name": "build",
      "type": "build",
      "config": {
        "language": "java",
        "build_tool": "maven",
        "runtime_version": "17",
        "artifact": {
          "type": "docker_image",
          "storage": "gitee_repo",
          "tag_rule": "branch-commit_sha"
        }
      }
    },
    {
      "name": "quality",
      "type": "quality",
      "depends_on": "build",
      "config": {
        "scan_types": ["unit_test"],
        "gate": { "fail_on_severity": "any_failure" }
      }
    },
    {
      "name": "deploy-dev",
      "type": "deploy",
      "depends_on": "quality",
      "config": {
        "environment": "development",
        "strategy": "rolling_update",
        "approval": { "required": false },
        "auto_trigger": true
      }
    },
    {
      "name": "deploy-staging",
      "type": "deploy",
      "depends_on": "deploy-dev",
      "config": {
        "environment": "staging",
        "strategy": "rolling_update",
        "approval": { "required": false },
        "auto_trigger": true
      }
    },
    {
      "name": "deploy-production",
      "type": "deploy",
      "depends_on": "deploy-staging",
      "config": {
        "environment": "production",
        "strategy": "rolling_update",
        "approval": {
          "required": true,
          "approvers": ["ou_zhangsan"],
          "mode": "any"
        },
        "auto_trigger": false,
        "health_check": {
          "enabled": true,
          "timeout_seconds": 30,
          "auto_rollback": true
        }
      }
    }
  ],
  "trigger": {
    "type": "push",
    "branch": "main"
  },
  "notification": {
    "on_success": "trigger_user",
    "on_failure": "trigger_user"
  },
  "settings": {
    "timeout_minutes": 120,
    "concurrency": "cancel_previous"
  }
}
```

**执行结果展示**：
```
✅ 发布流水线创建成功！

📋 流水线：myapp-release
🔗 链接：https://gitee.com/xxx/pipelines/101

流程图：
  Push → main
    ↓
  📦 构建（Maven + Docker）
    ↓
  ✅ 质量检查（单元测试）
    ↓
  🚀 部署开发环境（自动）
    ↓
  🚀 部署测试环境（自动）
    ↓
  🚀 部署生产环境（需审批）

💡 下一步建议：
1. Push 代码试试完整流程
2. 配置环境变量和密钥
3. 后续可以加安全扫描和代码覆盖率检查
```

---

## 阶段间产物传递规则

| 上游阶段 | 传递产物 | 下游阶段使用 |
|---------|---------|------------|
| build → quality | 构建产物路径、Docker 镜像地址 | 扫描目标 |
| build → deploy | Docker 镜像地址 + 标签 | 部署镜像 |
| quality → deploy | 质量门禁结果 | 门禁通过才部署 |
| deploy-dev → deploy-staging | 部署验证结果 | 确认开发环境正常 |
| deploy-staging → deploy-production | 预发布验证结果 | 确认预发布正常 |

---

## 引用公共模块

- `flows/pipeline/_shared-pipeline.md` → 触发条件、分支、并发、超时
- `flows/_shared/notification.md` → 通知配置
- `flows/_shared/approval.md` → 审批配置
- `flows/_shared/confirm-and-generate.md` → 确认 + 生成流程
