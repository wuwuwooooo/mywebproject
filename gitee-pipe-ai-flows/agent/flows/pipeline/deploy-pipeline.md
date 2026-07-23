# 部署流水线 - Flow

## 元信息
- **intent**: `pipeline.create.deploy`
- **触发信号**: 创建部署、部署流水线、发布上线、deploy pipeline
- **priority**: high
- **estimated_turns**: 4-6 轮

## 前置条件
- 用户已关联仓库
- 检查是否有构建流水线（无则提醒）

---

## 槽位定义

### 必填槽位

| 槽位 | 说明 | 推断来源 | 追问方式 |
|------|------|---------|---------|
| `deploy_target` | 部署目标环境 | 团队历史偏好 | 选择题 |
| `deploy_strategy` | 部署策略 | — | 场景化选择题 |
| `trigger` | 触发条件 | — | 引用公共模块 |
| `branch` | 触发分支 | — | 引用公共模块 |

### 推荐槽位

| 槽位 | 说明 | 默认值 | 追问方式 |
|------|------|--------|---------|
| `approval` | 审批机制 | 生产环境需审批 | 根据目标环境自动设置 |
| `rollback` | 回滚策略 | 自动回滚 | 不问，使用默认 |
| `health_check` | 健康检查 | 启用 | 不问，使用默认 |

### 可选槽位

| 槽位 | 说明 | 默认值 |
|------|------|--------|
| `canary_percentage` | 灰度比例 | 10% |
| `approval_users` | 审批人列表 | 无 |
| `pre_deploy_hook` | 部署前脚本 | 无 |
| `post_deploy_hook` | 部署后脚本 | 无 |

---

## 追问步骤

### Step 0: 前置检查

**执行动作（静默）**：
1. 检查用户是否有构建流水线
2. 检查仓库是否有 Dockerfile / K8s 配置

**无构建流水线时**：
```
⚠️ 部署流水线需要先有构建产物。

检测到你有以下构建流水线：
A. myapp-build（Docker 镜像 → Gitee Repo）
B. 没有构建流水线，先帮我创建一条

选择 A 继续，选择 B 跳转到构建流水线创建。
```

### Step 1: 部署目标

```
部署到哪个环境？

A. 开发环境（自动部署，用于日常开发测试）
B. 测试环境（自动部署，用于 QA 验证）
C. 预发布环境（模拟生产，发布前验证）
D. 生产环境（需要审批，影响线上服务）
E. 多环境串联（开发 → 测试 → 生产）
```

**追问分支**：
- 选 A/B → `approval = none`，继续
- 选 C → `approval = optional`，继续
- 选 D → 进入审批追问
- 选 E → 进入多环境串联流程（追问每个环境的配置）

### Step 2: 审批机制（仅生产环境）

```
生产环境部署需要谁审批？

A. 不需要审批（不推荐）
B. 指定审批人（我来选人）
C. 项目负责人自动审批
D. 多人会签（需要多人同意）
```

### Step 3: 部署策略（场景化提问）

```
你的服务能容忍短暂停服吗？

A. 不能，需要边运行边更新
   → 滚动更新（推荐，逐步替换实例）
B. 完全不能，需要秒级切换
   → 蓝绿部署（两套环境切换）
C. 需要先让部分用户试用
   → 灰度发布（先给 10% 用户）
D. 可以，短暂停服没关系
   → 直接替换（简单快速）
```

### Step 4: 触发条件

引用 `flows/pipeline/_shared-pipeline.md`。

**智能推荐**：
- 开发/测试环境 → 推荐 Push 触发
- 生产环境 → 推荐手动触发或 Tag 触发

### Step 5: 确认预览

```
📋 部署流水线配置汇总：

🔹 名称：myapp-deploy
🔹 部署目标：生产环境（K8s 集群 my-cluster）
🔹 部署策略：滚动更新（无停机）
🔹 审批：需要 张三 审批
🔹 触发：手动触发
🔹 健康检查：启用（30s 内未通过自动回滚）
🔹 回滚：失败自动回滚到上一版本
🔹 通知：成功/失败都通知我

确认创建？
→ [确认创建] / [调整xxx]
```

### Step 6: 执行生成

**调用 Skill**: `create-pipeline`

**传入参数**：
```json
{
  "type": "deploy",
  "pipeline_name": "myapp-deploy",
  "deploy_target": {
    "environment": "production",
    "platform": "kubernetes",
    "cluster": "my-cluster",
    "namespace": "default"
  },
  "deploy_strategy": {
    "type": "rolling_update",
    "max_surge": "25%",
    "max_unavailable": "0%"
  },
  "approval": {
    "required": true,
    "approvers": ["ou_zhangsan"],
    "mode": "any"
  },
  "trigger": {
    "type": "manual"
  },
  "health_check": {
    "enabled": true,
    "timeout_seconds": 30,
    "auto_rollback": true
  },
  "notification": {
    "on_success": "trigger_user",
    "on_failure": "trigger_user"
  }
}
```

**执行结果展示**：
```
✅ 部署流水线创建成功！

📋 流水线：myapp-deploy
🔗 链接：https://gitee.com/xxx/pipelines/456

💡 下一步建议：
1. 配置环境变量和密钥（数据库密码等）
2. 在构建流水线完成后自动触发部署
3. 配置失败告警通知团队
```

---

## 部署平台检测规则

| 检测文件/特征 | 推断部署平台 | 置信度 |
|--------------|-------------|-------|
| `k8s/` 或 `kubernetes/` 目录 | Kubernetes | 0.90 |
| `deployment.yaml` | Kubernetes | 0.95 |
| `docker-compose.yml` | Docker Compose | 0.85 |
| `Procfile` | Heroku / 类 PaaS | 0.70 |
| `serverless.yml` | Serverless | 0.80 |
| 团队历史部署配置 | 历史平台 | 0.75 |

---

## 引用公共模块

- `flows/pipeline/_shared-pipeline.md` → 触发条件、分支、并发、超时
- `flows/_shared/notification.md` → 通知配置
- `flows/_shared/approval.md` → 审批配置
- `flows/_shared/confirm-and-generate.md` → 确认 + 生成流程
