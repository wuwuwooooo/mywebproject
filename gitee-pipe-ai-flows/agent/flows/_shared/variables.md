# 变量与密钥配置 — 公共模块

> 被 pipeline / plugin / troubleshoot 引用。
> 用于管理流水线运行时的环境变量和敏感信息（密钥、Token、密码等）。

---

## 槽位定义

| 槽位 | 说明 | 默认值 |
|------|------|--------|
| `env_vars` | 普通环境变量 | 空 |
| `secrets` | 密钥变量（加密存储） | 空 |
| `var_source` | 变量来源 | `pipeline` |

---

## 变量来源策略

| 来源 | 适用场景 | 安全级别 |
|------|---------|---------|
| `pipeline` | 流水线级别变量（仅该流水线可用） | 中 |
| `project` | 项目级别变量（所有流水线共享） | 中 |
| `vault` | 外部密钥管理服务（如 HashiCorp Vault） | 高 |

---

## 自动检测 + 追问

### Step 1: 检测是否需要变量（静默）

**执行动作**：
- 分析流水线配置，识别需要外部参数的步骤
- 检查是否已有变量配置

**常见需要变量的场景**：
| 步骤类型 | 常见变量 | 敏感级别 |
|---------|---------|---------|
| 部署到 K8s | KUBECONFIG, NAMESPACE | 🔴 密钥 |
| 推送镜像 | REGISTRY_URL, REGISTRY_USER, REGISTRY_PASS | 🔴 密钥 |
| 数据库操作 | DB_HOST, DB_USER, DB_PASS | 🔴 密钥 |
| 通知推送 | WEBHOOK_URL, API_TOKEN | 🔴 密钥 |
| Maven 私有仓库 | MAVEN_USER, MAVEN_PASS | 🔴 密钥 |
| 环境配置 | ENV, REGION, CLUSTER_NAME | 🟢 普通 |

### Step 2: 智能推荐变量（如需配置）

```
检测到你的流水线需要以下配置信息：

🔴 **密钥信息**（加密存储，运行时注入）：
1. REGISTRY_USER — 镜像仓库用户名
2. REGISTRY_PASS — 镜像仓库密码

🟢 **普通变量**（明文存储）：
1. DEPLOY_ENV — 部署环境（默认：production）
2. CLUSTER_NAME — K8s 集群名称

这些变量需要现在配置吗？
→ [现在配置] / [稍后在流水线设置中配置] / [不需要]
```

### Step 3: 配置方式（如用户选择"现在配置"）

```
密钥信息需要安全存储，你希望：

A. 直接在流水线变量中配置（加密存储）
B. 从项目级别变量引用（团队共享，统一管理）
C. 从外部密钥服务读取（如 Vault，最安全）
```

**选 A 时**：
```
请输入变量值（密钥信息会加密存储，不会明文显示）：

REGISTRY_USER: > [输入]
REGISTRY_PASS: > [输入，隐藏显示]

✅ 已保存，变量将在运行时自动注入
```

**选 B 时**：
```
从项目变量引用：

1. REGISTRY_USER → 引用项目变量 `${REGISTRY_USER}`
2. REGISTRY_PASS → 引用项目变量 `${REGISTRY_PASS}`

⚠️ 请确保项目管理员已在项目设置中配置这些变量
```

**选 C 时**：
```
从 Vault 读取：

1. REGISTRY_USER → vault://secret/registry/user
2. REGISTRY_PASS → vault://secret/registry/pass

✅ 运行时将自动从 Vault 获取最新值
```

---

## 输出格式

```json
{
  "variables": {
    "env_vars": [
      {
        "name": "DEPLOY_ENV",
        "value": "production",
        "source": "pipeline"
      }
    ],
    "secrets": [
      {
        "name": "REGISTRY_USER",
        "source": "pipeline",
        "encrypted": true
      },
      {
        "name": "REGISTRY_PASS",
        "source": "pipeline",
        "encrypted": true
      }
    ]
  }
}
```

---

## 安全规则

### 密钥变量处理
- ❌ **绝不在对话中展示密钥明文**
- ✅ 用 `***` 或 `<已配置>` 代替
- ✅ 存储时自动加密
- ✅ 运行时注入，不写入日志

### 变量命名规范
- 使用大写字母 + 下划线：`REGISTRY_USER`
- 避免通用名称：`PASSWORD` → `DB_PASSWORD`
- 敏感词标识：包含 `PASS`、`TOKEN`、`KEY`、`SECRET` 的自动标记为密钥

---

## 常见变量模板

### Docker 镜像推送
```json
{
  "secrets": [
    { "name": "REGISTRY_URL", "source": "pipeline" },
    { "name": "REGISTRY_USER", "source": "pipeline", "encrypted": true },
    { "name": "REGISTRY_PASS", "source": "pipeline", "encrypted": true }
  ]
}
```

### Kubernetes 部署
```json
{
  "secrets": [
    { "name": "KUBECONFIG", "source": "vault", "vault_path": "secret/k8s/config" }
  ],
  "env_vars": [
    { "name": "NAMESPACE", "value": "default" },
    { "name": "CLUSTER_NAME", "value": "prod-cluster" }
  ]
}
```

### Maven 私有仓库
```json
{
  "secrets": [
    { "name": "MAVEN_USER", "source": "pipeline", "encrypted": true },
    { "name": "MAVEN_PASS", "source": "pipeline", "encrypted": true }
  ]
}
```
