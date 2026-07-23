# 通知配置 — 公共模块

> 被 pipeline / plugin / troubleshoot 等多个 Flow 引用。
> 用于在流水线创建/修改完成后，配置运行结果通知。

---

## 槽位定义

| 槽位 | 说明 | 默认值 |
|------|------|--------|
| `on_success` | 成功时通知 | `none`（减少打扰） |
| `on_failure` | 失败时通知 | `trigger_user` |
| `channel` | 通知渠道 | 飞书 |
| `target` | 通知目标 | 触发者本人 |

---

## 追问话术

### 标准追问（创建流水线时）

```
构建结果需要通知吗？

A. 失败时通知我（推荐，避免打扰）
B. 成功和失败都通知
C. 通知团队群
D. 不需要通知
```

### 追问分支

**选 A**：
- `on_success = none`
- `on_failure = trigger_user`
- 不继续追问

**选 B**：
- `on_success = trigger_user`
- `on_failure = trigger_user`
- 不继续追问

**选 C**：追加一个问题
```
通知哪个群？

A. Pipe 产品群
B. 自定义群（输入群 ID）
C. 多群通知（输入多个群 ID）
```
- `channel = feishu_group`
- `target = {selected_group_id}`

**选 D**：
- `on_success = none`
- `on_failure = none`

---

## 排错场景的通知追问（简化版）

```
修复完成后通知你吗？
→ [通知我] / [不用了]
```

---

## 输出格式

```json
{
  "notification": {
    "on_success": "none | trigger_user | channel",
    "on_failure": "none | trigger_user | channel",
    "channel": "feishu | email | webhook",
    "target": "user_id | group_id | webhook_url"
  }
}
```

---

## 默认值策略

| 场景 | on_success | on_failure | 原因 |
|------|-----------|-----------|------|
| 构建流水线 | none | trigger_user | 成功无需打扰 |
| 部署流水线 | trigger_user | trigger_user | 部署结果都重要 |
| 质量扫描 | none | trigger_user | 通过即可，失败需关注 |
| 发布流水线 | trigger_user | trigger_user | 全流程结果都重要 |
| 定时任务 | none | trigger_user + channel | 定时任务失败需团队关注 |
