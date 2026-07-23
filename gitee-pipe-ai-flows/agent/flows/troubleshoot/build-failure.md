# 构建失败排错 - Flow

## 元信息
- **intent**: `troubleshoot.build`
- **触发信号**: 构建失败、编译报错、build error、跑不起来、打包失败
- **priority**: high
- **estimated_turns**: 2-4 轮

## 前置条件
- 用户有关联的流水线
- 最近有构建失败记录

---

## 槽位定义

### 必填槽位（系统自动收集，不问用户）

| 槽位 | 说明 | 获取方式 |
|------|------|---------|
| `pipeline_id` | 流水线 ID | 自动获取最近失败的 |
| `run_id` | 运行 ID | 自动获取最近一次 |
| `error_log` | 错误日志 | log-analyzer 提取 |
| `error_type` | 错误类型 | log-analyzer 分类 |

### 可选槽位（用户主动提供时才收集）

| 槽位 | 说明 | 获取方式 |
|------|------|---------|
| `recent_changes` | 最近改动 | 用户描述 |
| `local_works` | 本地是否能跑 | 用户回答 |

---

## 排错步骤

### Step 1: 主动获取信息（静默执行）

**执行动作**：
1. 调用 `pipeline-analyzer` 获取最近失败的运行
2. 调用 `log-analyzer` 提取错误日志和关键信息
3. 在 `knowledge/error-codes.md` 中匹配错误码

### Step 2: 展示分析结果

**置信度高时（匹配到已知错误模式）**：

```
🔍 检测到你的流水线 `{pipeline_name}` 构建失败

**失败步骤**：{failed_step}（Maven 编译）

**错误信息**：
```
Could not resolve dependencies for project com.example:myapp:jar:1.0.0: 
Could not find artifact com.internal:lib:jar:2.3.1 in central
```

**原因分析**：
私有依赖库 `com.internal:lib:2.3.1` 无法从 Maven Central 下载，需要配置私有仓库认证。

**修复方案**：
1. **方案 A（推荐）**：在 Maven settings.xml 中配置私有仓库认证
   ```xml
   <server>
     <id>internal-repo</id>
     <username>${env.MAVEN_USER}</username>
     <password>${env.MAVEN_PASS}</password>
   </server>
   ```
   
2. **方案 B**：在流水线中添加私有仓库配置步骤

需要我帮你应用修复方案吗？
→ [应用方案 A] / [应用方案 B] / [不是这个原因]
```

**置信度低时（无法确定原因）**：

```
🔍 检测到你的流水线 `{pipeline_name}` 构建失败

**失败步骤**：{failed_step}

**错误日志片段**：
```
{error_log_snippet}
```

我没有找到明确的错误原因，能告诉我更多信息吗？

1. **最近改了什么？**
   A. 加了新依赖
   B. 改了构建配置
   C. 升级了框架版本
   D. 没改什么，突然就失败了

2. **本地能正常构建吗？**
   A. 能，本地没问题
   B. 不能，本地也报错
   C. 还没试
```

### Step 3: 根据用户反馈调整

**用户选"应用方案 A"**：
- 调用 `update-pipeline` Skill
- 添加 Maven settings 配置步骤
- 提示用户设置环境变量

**用户选"不是这个原因"**：
```
好的，我再分析一下其他可能的原因：

**其他可能**：
1. 网络问题（私有仓库连接超时）
2. 依赖版本不存在（检查 pom.xml）
3. 磁盘空间不足（构建机存储满）

需要我帮你：
A. 看完整日志（我来定位）
B. 检查最近的代码改动
C. 对比上次成功的配置差异
```

**用户提供更多信息**：
- 根据用户选择，深入分析特定方向
- 调用相应工具（git diff、config compare 等）

### Step 4: 执行修复

**调用 Skill**: `update-pipeline` 或 `suggest-fix`

**传入参数**：
```json
{
  "action": "apply_fix",
  "pipeline_id": "xxx",
  "fix_type": "add_maven_settings",
  "fix_config": {
    "private_repo_id": "internal-repo",
    "use_env_vars": true
  }
}
```

**执行结果展示**：
```
✅ 已应用修复方案

**修改内容**：
- 添加了 Maven settings 配置步骤
- 使用环境变量 ${MAVEN_USER} 和 ${MAVEN_PASS}

**下一步**：
1. 在流水线变量中设置 MAVEN_USER 和 MAVEN_PASS
2. 重新运行流水线试试

需要我帮你重新运行吗？
→ [重新运行] / [稍后手动运行]
```

---

## 常见构建错误模式

### 模式 1: 依赖解析失败
**特征**：
- `Could not resolve dependencies`
- `Could not find artifact`
- `Connection refused` (私有仓库)

**修复**：
- 配置私有仓库认证
- 检查依赖版本是否存在
- 检查网络连接

### 模式 2: 编译错误
**特征**：
- `Compilation failure`
- `cannot find symbol`
- `incompatible types`

**修复**：
- 检查代码语法
- 检查依赖版本兼容性
- 检查 JDK 版本

### 模式 3: 内存不足
**特征**：
- `java.lang.OutOfMemoryError`
- `GC overhead limit exceeded`
- `Killed` (进程被系统杀死)

**修复**：
- 增加 JVM 内存参数 `-Xmx2048m`
- 优化构建脚本，减少内存占用
- 使用更大的构建机

### 模式 4: 测试失败
**特征**：
- `Tests run: X, Failures: Y`
- `BUILD FAILURE` (测试阶段)

**修复**：
- 查看失败的测试用例
- 修复代码或调整测试
- 临时跳过测试（不推荐）

---

## 工具调用

| 工具 | 用途 | 调用时机 |
|------|------|---------|
| log-analyzer | 提取错误日志、匹配错误模式 | Step 1 |
| pipeline-analyzer | 获取运行历史、配置信息 | Step 1 |
| knowledge/error-codes | 匹配已知错误码 | Step 1 |
| git-diff | 对比代码改动 | 用户反馈后 |
| config-compare | 对比配置差异 | 用户反馈后 |

---

## 引用公共模块

- `flows/_shared/confirm-and-generate.md` → 确认修复方案
- `knowledge/error-codes.md` → 错误码匹配
