# 流水线公共追问模块

> 被所有 pipeline Flow 引用，提取共性追问逻辑，避免重复。

---

## 公共槽位定义

### 所有流水线共有的必填槽位

| 槽位 | 说明 | 默认值 | 追问方式 |
|------|------|--------|---------|
| `pipeline_name` | 流水线名称 | 自动：`{repo_name}-{type}` | 自动生成，用户确认 |
| `trigger` | 触发条件 | `push` | 选择题 |
| `branch` | 触发分支 | `main` | 选择题 |

### 所有流水线共有的推荐槽位

| 槽位 | 说明 | 默认值 | 追问方式 |
|------|------|--------|---------|
| `notification` | 通知配置 | 失败通知触发者 | 引用 `_shared/notification.md` |
| `timeout` | 超时时间 | 30min | 不问，使用默认值 |
| `concurrency` | 并发策略 | 取消旧运行 | 不问，使用默认值 |

---

## 公共追问步骤

### Step: 触发条件追问

```
流水线什么时候自动运行？

A. 代码 Push 到指定分支时（推荐，持续集成）
B. 提交 Pull Request / Merge Request 时
C. 定时运行（每天/每周）
D. 仅手动触发
```

**追问分支：**
- 选 A → 追问分支名（默认 main，检测仓库默认分支）
- 选 B → 追问目标分支（默认 main）
- 选 C → 追问 cron 表达式或选择预设（每天凌晨2点 / 每周一上午9点）
- 选 D → 不追问

### Step: 分支选择

```
触发分支是？
A. main（推荐）
B. develop
C. 所有分支
D. 自定义（输入分支名或通配符，如 release/*）
```

**智能推断**：调用 repo-analyzer 获取仓库默认分支，将默认分支设为推荐项。

### Step: 并发策略（不问，使用默认）

默认行为：
- 同一分支有新触发时，自动取消正在运行的旧任务
- 不同分支的流水线可以并行运行

### Step: 超时时间（不问，使用默认）

默认值：
- 构建流水线：30 分钟
- 部署流水线：15 分钟
- 质量扫描：60 分钟
- 发布流水线：120 分钟

---

## 公共输出字段

所有流水线 Skill 调用时，都包含以下公共字段：

```json
{
  "pipeline_name": "string",
  "trigger": {
    "type": "push | pr | cron | manual",
    "branch": "string",
    "cron_expr": "string (仅 cron 类型)"
  },
  "notification": {
    "on_success": "none | trigger_user | channel",
    "on_failure": "trigger_user",
    "channel_id": "string (可选)"
  },
  "settings": {
    "timeout_minutes": 30,
    "concurrency": "cancel_previous"
  }
}
```

---

## 公共确认模板

```
📋 流水线配置汇总：

🔹 名称：{pipeline_name}
🔹 触发：{trigger_type} → {branch}
🔹 通知：{notification_summary}
{场景特有配置}

确认创建？
→ [确认创建] / [调整xxx]
```
