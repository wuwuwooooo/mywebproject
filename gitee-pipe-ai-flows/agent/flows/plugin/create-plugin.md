# 创建插件 - Flow

## 元信息
- **intent**: `plugin.create`
- **触发信号**: 创建插件、写个插件、开发插件、自定义步骤、plugin
- **priority**: medium
- **estimated_turns**: 4-6 轮

## 前置条件
- 用户已关联仓库（可选，不强制）
- 调用 plugin-registry 检查是否已有同类插件

---

## 槽位定义

### 必填槽位

| 槽位 | 说明 | 推断来源 | 追问方式 |
|------|------|---------|---------|
| `plugin_name` | 插件名称 | 用户描述 | 开放输入 + 规范化 |
| `plugin_type` | 插件类型 | 关键词推断 | 选择题 |
| `runtime` | 运行环境 | 功能推断 | 选择题 |
| `description` | 插件描述 | 用户描述 | 自动生成 |

### 推荐槽位

| 槽位 | 说明 | 默认值 | 追问方式 |
|------|------|--------|---------|
| `input_params` | 输入参数 | 根据类型推荐 | 推荐 + 确认 |
| `output_vars` | 输出变量 | 根据类型推荐 | 推荐 + 确认 |
| `icon` | 插件图标 | 自动选择 | 不问 |

### 可选槽位

| 槽位 | 说明 | 默认值 |
|------|------|--------|
| `version` | 插件版本 | 1.0.0 |
| `category` | 分类标签 | 根据类型 |
| `timeout` | 执行超时 | 30min |
| `retry_on_failure` | 失败重试 | false |

---

## 追问步骤

### Step 0: 查重检查（静默）

**执行动作**：调用 `plugin-registry` 搜索相似插件

**发现相似插件时**：
```
🔍 发现已有类似插件：

1. sonar-scan-plugin — SonarQube 代码扫描
2. trivy-scan-plugin — Trivy 安全扫描

你是想：
A. 基于已有插件定制（更快）
B. 从零创建一个全新的插件
```

**未发现相似插件**：继续下一步。

### Step 1: 插件用途

```
你的插件是用来做什么的？

A. 代码编译 / 构建
B. 自动化测试
C. 部署 / 发布
D. 通知 / 审批
E. 代码扫描 / 安全检测
F. 数据处理 / 转换
G. 其他（描述一下你的需求）
```

**追问分支**：
- 选 A-F → 自动设置 `plugin_type`
- 选 G → 追问一句 "简单描述一下你想实现什么功能？"

### Step 2: 运行环境

**执行动作（静默）**：根据插件类型推断推荐运行环境

```
插件在什么环境里运行？

A. Docker 容器（推荐，隔离性好、可复现）
B. Shell 脚本（简单直接，依赖宿主机环境）
C. Node.js 运行时（适合前端工具链）
D. Python 运行时（适合数据分析、AI 类）
E. Go 二进制（高性能、无依赖）
```

**智能推荐**：
| 插件类型 | 推荐运行环境 | 原因 |
|---------|------------|------|
| 构建类 | Docker | 需要编译环境 |
| 部署类 | Shell / Docker | 需要访问目标环境 |
| 通知类 | Node.js / Shell | 调用 API 即可 |
| 扫描类 | Docker | 需要扫描工具 |
| 数据处理 | Python | 生态丰富 |

### Step 3: 参数设计（智能推荐）

**执行动作（静默）**：根据插件类型 + 运行环境，推荐常见参数

```
我根据你的需求推荐了以下参数，看看需不需要调整：

📥 输入参数（用户配置）：
1. TARGET_URL（必填）— 目标服务地址
2. API_TOKEN（必填，密钥）— 认证令牌
3. TIMEOUT（选填）— 超时时间，默认 300s

📤 输出变量（流水线可用）：
1. RESULT_STATUS — 执行状态（success/failure）
2. RESULT_DETAIL — 详细结果

这些参数够用吗？
→ [够用] / [我要加参数] / [我要改参数]
```

**追问分支**：
- 用户说"加参数" → "告诉我参数名和用途，我来帮你规范化"
- 用户说"改参数" → "要改哪个参数？"

### Step 4: 确认预览

```
📋 插件配置汇总：

🔹 名称：my-deploy-notify
🔹 类型：通知
🔹 运行环境：Docker（Node.js 18）
🔹 描述：部署完成后发送飞书/钉钉通知
🔹 输入参数：
   · TARGET_URL（必填）— 目标服务地址
   · API_TOKEN（必填，密钥）— 认证令牌
   · NOTIFY_CHANNEL（选填）— 通知渠道
🔹 输出变量：
   · NOTIFY_STATUS — 通知发送结果

确认生成插件脚手架？
→ [确认生成] / [调整xxx]
```

### Step 5: 执行生成

**调用 Skill**: `create-plugin`

**传入参数**：
```json
{
  "plugin_name": "my-deploy-notify",
  "plugin_type": "notification",
  "runtime": {
    "type": "docker",
    "base_image": "node:18-alpine"
  },
  "description": "部署完成后发送飞书/钉钉通知",
  "input_params": [
    {
      "name": "TARGET_URL",
      "type": "string",
      "required": true,
      "description": "目标服务地址"
    },
    {
      "name": "API_TOKEN",
      "type": "secret",
      "required": true,
      "description": "认证令牌"
    },
    {
      "name": "NOTIFY_CHANNEL",
      "type": "string",
      "required": false,
      "default": "default",
      "description": "通知渠道"
    }
  ],
  "output_vars": [
    {
      "name": "NOTIFY_STATUS",
      "type": "string",
      "description": "通知发送结果"
    }
  ]
}
```

**执行结果展示**：
```
✅ 插件脚手架生成成功！

📁 文件结构：
   my-deploy-notify/
   ├── plugin.yaml          # 插件定义
   ├── Dockerfile           # 运行环境
   ├── src/
   │   └── main.js          # 主逻辑
   ├── tests/
   │   └── main.test.js     # 测试用例
   └── README.md            # 使用文档

🔗 已在插件中心创建草稿
💡 下一步：
1. 在 src/main.js 中编写核心逻辑
2. 本地测试：pipe plugin test
3. 发布到插件市场：pipe plugin publish
```

---

## 插件类型 → 推荐参数映射

| 插件类型 | 推荐输入参数 | 推荐输出变量 |
|---------|------------|------------|
| 构建 | SOURCE_DIR, BUILD_CMD, OUTPUT_DIR | BUILD_ARTIFACT, BUILD_STATUS |
| 测试 | TEST_CMD, COVERAGE_THRESHOLD | TEST_RESULT, COVERAGE_RATE |
| 部署 | TARGET_HOST, DEPLOY_PATH, CREDENTIALS | DEPLOY_URL, DEPLOY_STATUS |
| 通知 | WEBHOOK_URL, MESSAGE_TEMPLATE, CHANNEL | NOTIFY_STATUS |
| 扫描 | SCAN_TARGET, RULE_SET, SEVERITY_THRESHOLD | SCAN_RESULT, ISSUE_COUNT |
| 数据处理 | INPUT_FILE, OUTPUT_FORMAT, TRANSFORM_RULE | OUTPUT_FILE, ROW_COUNT |

---

## 引用公共模块

- `flows/_shared/confirm-and-generate.md` → 确认 + 生成流程
