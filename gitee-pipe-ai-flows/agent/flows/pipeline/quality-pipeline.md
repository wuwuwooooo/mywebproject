# 质量流水线 - Flow

## 元信息
- **intent**: `pipeline.create.quality`
- **触发信号**: 质量扫描、代码检测、安全扫描、sonar、quality pipeline、质量门禁
- **priority**: medium
- **estimated_turns**: 3-5 轮

## 前置条件
- 用户已关联仓库
- 检查是否有构建流水线（质量扫描通常在构建后执行）

---

## 槽位定义

### 必填槽位

| 槽位 | 说明 | 推断来源 | 追问方式 |
|------|------|---------|---------|
| `scan_types` | 扫描类型（多选） | — | 多选题 |
| `trigger` | 触发条件 | — | 引用公共模块 |
| `branch` | 触发分支 | — | 引用公共模块 |

### 推荐槽位

| 槽位 | 说明 | 默认值 | 追问方式 |
|------|------|--------|---------|
| `fail_on_severity` | 阻断级别 | high | 不问，使用默认 |
| `scan_tool` | 扫描工具 | 根据类型自动选 | 不问，使用默认 |
| `coverage_threshold` | 覆盖率阈值 | 80% | 不问，使用默认 |

### 可选槽位

| 槽位 | 说明 | 默认值 |
|------|------|--------|
| `custom_rules` | 自定义规则集 | 无 |
| `exclusions` | 排除路径 | 无 |
| `scan_timeout` | 扫描超时 | 60min |

---

## 追问步骤

### Step 1: 扫描类型选择

```
需要哪些质量检查？（可多选）

□ 单元测试（跑不过就中断）
□ 代码规范扫描（代码风格、潜在 Bug）
□ 安全漏洞扫描（依赖库已知漏洞）
□ 代码覆盖率检查（测试覆盖率达标）
□ 容器镜像扫描（镜像安全漏洞）

💡 不确定选哪些？推荐全选，先跑一次看看效果。
```

**选项映射**：
| 用户选择 | 组件/工具 |
|---------|----------|
| 单元测试 | 语言对应测试框架（JUnit/pytest/go test/Jest） |
| 代码规范扫描 | SonarQube / ESLint / Checkstyle |
| 安全漏洞扫描 | Trivy / Snyk / Dependency-Check |
| 代码覆盖率 | JaCoCo / coverage.py / Istanbul |
| 容器镜像扫描 | Trivy / Grype |

### Step 2: 阻断策略（轻量追问）

```
发现问题时怎么处理？

A. 只有高危问题才阻断（推荐，平衡质量和效率）
B. 中危及以上都阻断（严格模式）
C. 只报告不阻断（宽松模式，适合初期接入）
```

### Step 3: 触发条件

引用 `flows/pipeline/_shared-pipeline.md`。

**智能推荐**：
- 推荐 PR/MR 触发（代码合入前检查）
- 或 Push 触发（持续监控）

### Step 4: 确认预览

```
📋 质量流水线配置汇总：

🔹 名称：myapp-quality
🔹 检查项：
   ✅ 单元测试
   ✅ 代码规范扫描（SonarQube）
   ✅ 安全漏洞扫描（Trivy）
   ✅ 代码覆盖率（阈值 80%）
🔹 阻断策略：高危问题阻断
🔹 触发：PR 提交时 → main 分支
🔹 通知：失败时通知我

确认创建？
→ [确认创建] / [调整xxx]
```

### Step 5: 执行生成

**调用 Skill**: `create-pipeline`

**传入参数**：
```json
{
  "type": "quality",
  "pipeline_name": "myapp-quality",
  "scan_types": ["unit_test", "code_scan", "security_scan", "coverage"],
  "tools": {
    "unit_test": "junit",
    "code_scan": "sonarqube",
    "security_scan": "trivy",
    "coverage": "jacoco"
  },
  "gate": {
    "fail_on_severity": "high",
    "coverage_threshold": 80
  },
  "trigger": {
    "type": "pr",
    "branch": "main"
  },
  "notification": {
    "on_success": "none",
    "on_failure": "trigger_user"
  },
  "settings": {
    "timeout_minutes": 60
  }
}
```

**执行结果展示**：
```
✅ 质量流水线创建成功！

📋 流水线：myapp-quality
🔗 链接：https://gitee.com/xxx/pipelines/789

💡 下一步建议：
1. 提交一个 PR 试试效果
2. 如果误报太多，可以配置排除路径
3. 要不要和构建流水线串联（构建通过 → 质量扫描）？
```

---

## 扫描工具选择规则

| 语言 | 单元测试 | 代码扫描 | 安全扫描 | 覆盖率 |
|------|---------|---------|---------|-------|
| Java | JUnit/TestNG | SonarQube/Checkstyle | Trivy/Dependency-Check | JaCoCo |
| Go | go test | golangci-lint | Trivy/govulncheck | go test -cover |
| Node.js | Jest/Mocha | ESLint/SonarQube | npm audit/Trivy | Istanbul/nyc |
| Python | pytest | Pylint/SonarQube | Safety/Bandit | coverage.py |
| Rust | cargo test | clippy | cargo-audit | cargo-tarpaulin |

---

## 引用公共模块

- `flows/pipeline/_shared-pipeline.md` → 触发条件、分支、并发、超时
- `flows/_shared/notification.md` → 通知配置
- `flows/_shared/confirm-and-generate.md` → 确认 + 生成流程
