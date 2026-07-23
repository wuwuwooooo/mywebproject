# 部署失败排错 - Flow

## 元信息
- **intent**: `troubleshoot.deploy`
- **触发信号**: 部署失败、上线报错、发布失败、deploy error、回滚了
- **priority**: high
- **estimated_turns**: 2-4 轮

## 前置条件
- 用户有关联的部署流水线
- 最近有部署失败记录

---

## 槽位定义

### 自动收集（静默）

| 槽位 | 说明 | 获取方式 |
|------|------|---------|
| `pipeline_id` | 流水线 ID | 自动获取 |
| `run_id` | 运行 ID | 自动获取最近一次 |
| `deploy_log` | 部署日志 | log-analyzer |
| `target_env` | 目标环境 | pipeline-analyzer |
| `deploy_strategy` | 部署策略 | pipeline-analyzer |
| `health_check_result` | 健康检查结果 | log-analyzer |

### 用户补充（按需追问）

| 槽位 | 说明 | 获取方式 |
|------|------|---------|
| `service_status` | 服务当前状态 | 用户回答 |
| `recent_config_changes` | 最近配置改动 | 用户回答 |

---

## 排错步骤

### Step 1: 主动获取信息（静默执行）

**执行动作**：
1. 调用 `pipeline-analyzer` 获取部署流水线配置和运行记录
2. 调用 `log-analyzer` 提取部署日志、健康检查结果
3. 在 `knowledge/error-codes.md` 中匹配部署相关错误码

### Step 2: 展示分析结果

**置信度高时**：

```
🔍 检测到部署流水线 `{pipeline_name}` 部署失败

**失败阶段**：{failed_phase}（如：镜像拉取 / 容器启动 / 健康检查）

**错误信息**：
```
{error_snippet}
```

**原因分析**：{root_cause}

**修复方案**：

1. **方案 A（推荐）**：{fix_a}
2. **方案 B**：{fix_b}

**当前服务状态**：
{已自动回滚到上一版本 / 服务处于异常状态，需要手动干预}

需要我帮你修复吗？
→ [应用方案 A] / [应用方案 B] / [不是这个原因] / [先回滚]
```

**置信度低时**：

```
🔍 检测到部署流水线 `{pipeline_name}` 部署失败

**失败阶段**：{failed_phase}
**日志片段**：
```
{error_snippet}
```

需要更多信息来定位原因：

1. **服务现在是什么状态？**
   A. 已经自动回滚了
   B. 服务挂了，需要紧急处理
   C. 服务在跑，但有问题
   D. 不确定

2. **最近改了什么？**
   A. 改了应用配置（环境变量、configmap 等）
   B. 改了部署配置（资源限制、副本数等）
   C. 升级了应用版本
   D. 什么都没改，突然失败了
```

### Step 3: 根据反馈深入分析

**用户选"服务挂了，需要紧急处理"**：
```
⚠️ 紧急处理：

我先帮你回滚到上一个正常版本，可以吗？
→ [立即回滚] / [等等，我先看看]

回滚操作：
- 上一正常版本：{last_good_version}
- 预计恢复时间：约 30 秒
```

**根据部署阶段的针对性分析**：

| 失败阶段 | 常见原因 | 检查方向 |
|---------|---------|---------|
| 镜像拉取 | 认证失败、镜像不存在 | Registry 凭证、镜像标签 |
| 容器启动 | 端口冲突、资源不足、启动命令错误 | 资源限制、端口配置、启动日志 |
| 健康检查 | 服务未就绪、检查路径错误 | 健康检查配置、启动时间 |
| 网络配置 | Service/Ingress 配置错误 | 路由规则、端口映射 |
| 存储挂载 | PVC 不存在、权限不足 | 存储配置、权限 |

### Step 4: 执行修复

**调用 Skill**: `update-pipeline` 或 `suggest-fix`

**修复结果展示**：
```
✅ 修复完成

**修改内容**：
- {修改描述}

**验证方式**：
1. 重新运行部署流水线
2. 观察健康检查是否通过
3. 访问服务确认正常

需要我帮你重新部署吗？
→ [重新部署] / [稍后手动操作]
```

---

## 常见部署错误模式

### 模式 1: 镜像拉取失败
**特征**：
- `ImagePullBackOff`
- `ErrImagePull`
- `unauthorized: authentication required`

**修复**：
- 检查 Registry 认证配置
- 确认镜像地址和标签正确
- 检查网络连通性

### 模式 2: 容器启动失败
**特征**：
- `CrashLoopBackOff`
- `OOMKilled`
- `Error` (容器退出码非 0)

**修复**：
- 查看容器启动日志
- 增加资源限制（内存/CPU）
- 检查启动命令和参数

### 模式 3: 健康检查失败
**特征**：
- `Readiness probe failed`
- `Liveness probe failed`
- 部署成功但服务未上线

**修复**：
- 调整健康检查路径和端口
- 增加初始延迟（initialDelaySeconds）
- 检查应用启动时间

### 模式 4: 资源不足
**特征**：
- `Insufficient cpu`
- `Insufficient memory`
- `Pending` (Pod 无法调度)

**修复**：
- 调整资源请求/限制
- 扩容集群节点
- 清理不使用的资源

---

## 紧急操作

当用户表示服务异常时，优先提供紧急操作：

| 操作 | 触发条件 | 执行方式 |
|------|---------|---------|
| 立即回滚 | 用户确认 + 有上一正常版本 | 调用 rollback Skill |
| 暂停部署 | 正在部署中 | 调用 pause-pipeline Skill |
| 扩容恢复 | 资源不足导致 | 调用 scale Skill |

---

## 引用公共模块

- `flows/troubleshoot/_shared-troubleshoot.md` → 排错公共逻辑
- `flows/_shared/confirm-and-generate.md` → 确认修复方案
- `knowledge/error-codes.md` → 错误码匹配
