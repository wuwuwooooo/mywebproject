# 构建流水线 - Flow

## 元信息
- **intent**: `pipeline.create.build`
- **触发信号**: 创建构建、新建编译、打包、构建流水线、build pipeline
- **priority**: high
- **estimated_turns**: 3-5 轮

## 前置条件
- 用户已关联仓库（如无，先引导关联）

---

## 槽位定义

### 必填槽位（缺少则追问）

| 槽位 | 说明 | 推断来源 | 追问方式 |
|------|------|---------|---------|
| `language` | 编程语言 | repo-analyzer（pom.xml→Java） | 推断确认 / 选择题 |
| `build_tool` | 构建工具 | repo-analyzer（pom.xml→Maven） | 推断确认 / 选择题 |
| `trigger` | 触发条件 | — | 引用 `_shared-pipeline.md` |
| `branch` | 触发分支 | repo-analyzer（默认分支） | 引用 `_shared-pipeline.md` |

### 推荐槽位（有默认值，展示确认）

| 槽位 | 说明 | 默认值 | 推断来源 |
|------|------|--------|---------|
| `runtime_version` | 运行时版本 | 检测项目配置 | repo-analyzer |
| `artifact_type` | 产物类型 | 检测 Dockerfile | repo-analyzer |
| `artifact_storage` | 产物存储 | Gitee Repo | 团队配置 |
| `tag_rule` | 版本号规则 | `branch-commit_sha` | 团队历史偏好 |

### 可选槽位（高级配置，用户主动提才问）

| 槽位 | 说明 | 默认值 |
|------|------|--------|
| `multi_module` | 多模块构建 | 检测 modules |
| `parallel_build` | 并行构建 | false |
| `cache_deps` | 依赖缓存 | true |
| `custom_steps` | 自定义步骤 | 无 |

---

## 追问步骤

### Step 1: 智能推断 + 确认

**执行动作（静默）**：
1. 调用 `repo-analyzer` 分析仓库
2. 调用 `history-learner` 获取用户/团队历史偏好

**话术（推断置信度高时）**：
```
检测到你的项目信息：

✅ 语言：Java（Spring Boot）
✅ 构建工具：Maven 3.9
✅ JDK 版本：17
✅ 检测到 Dockerfile → 产物为 Docker 镜像
✅ 产物仓库：Gitee Repo（团队默认）

以上信息正确吗？
→ [正确] / [有要调整的]
```

**话术（推断置信度低时）**：
```
我来帮你创建构建流水线，先确认一下项目信息：

1. 【编程语言】你的项目是什么语言？
   A. Java
   B. Go
   C. Node.js
   D. Python
   E. 其他（告诉我）

2. 【构建工具】使用什么构建？
   → 根据语言动态展示选项：
     Java → A. Maven（推荐） B. Gradle
     Go → A. go build（推荐） B. Make
     Node.js → A. npm B. yarn C. pnpm
     Python → A. pip B. poetry C. pipenv
```

### Step 2: 触发条件（引用公共模块）

引用 `flows/pipeline/_shared-pipeline.md` 中的「触发条件追问」步骤。

### Step 3: 质量门禁（轻量追问）

```
构建时需要哪些质量检查？（可多选）

□ 单元测试（跑不过就中断）
□ 代码扫描（SonarQube 等）
□ 安全扫描（依赖漏洞检测）
☑ 暂时不需要（先跑通再说）

💡 建议：新项目先跑通，后续随时可以加。
```

### Step 4: 确认预览（引用公共模块）

引用 `flows/pipeline/_shared-pipeline.md` 中的「确认模板」：

```
📋 构建流水线配置汇总：

🔹 名称：myapp-build
🔹 语言/工具：Java + Maven 3.9（JDK 17）
🔹 触发：Push → main 分支
🔹 产物：Docker 镜像 → Gitee Repo
🔹 版本标签：main-{commit_sha}
🔹 质量门禁：暂不启用
🔹 通知：失败时通知我

确认创建？
→ [确认创建] / [调整xxx]
```

### Step 5: 执行生成

**调用 Skill**: `create-pipeline`

**传入参数**：
```json
{
  "type": "build",
  "pipeline_name": "myapp-build",
  "language": "java",
  "framework": "spring-boot",
  "build_tool": "maven",
  "runtime_version": "17",
  "trigger": {
    "type": "push",
    "branch": "main"
  },
  "artifact": {
    "type": "docker_image",
    "storage": "gitee_repo",
    "tag_rule": "branch-commit_sha"
  },
  "quality_gates": [],
  "notification": {
    "on_success": "none",
    "on_failure": "trigger_user"
  },
  "settings": {
    "timeout_minutes": 30,
    "concurrency": "cancel_previous",
    "cache_deps": true
  }
}
```

**执行结果展示**：
```
✅ 构建流水线创建成功！

📋 流水线：myapp-build
🔗 链接：https://gitee.com/xxx/pipelines/123

💡 下一步建议：
1. Push 代码到 main 分支，流水线会自动运行
2. 要不要加一条质量扫描流水线？
3. 要不要配置部署流水线？
```

---

## 推断规则明细

| 检测文件/特征 | 推断结果 | 置信度 |
|--------------|---------|-------|
| `pom.xml` | Java + Maven | 0.95 |
| `build.gradle` / `build.gradle.kts` | Java + Gradle | 0.95 |
| `package.json` + `package-lock.json` | Node.js + npm | 0.95 |
| `package.json` + `yarn.lock` | Node.js + yarn | 0.95 |
| `package.json` + `pnpm-lock.yaml` | Node.js + pnpm | 0.95 |
| `go.mod` | Go + go build | 0.95 |
| `requirements.txt` | Python + pip | 0.90 |
| `Pipfile` | Python + pipenv | 0.90 |
| `pyproject.toml` + `poetry.lock` | Python + poetry | 0.90 |
| `Cargo.toml` | Rust + cargo | 0.95 |
| `Makefile` | 辅助构建工具 Make | 0.70 |
| `Dockerfile` | 产物类型为 Docker 镜像 | 0.80 |
| `docker-compose.yml` | 多容器编排 | 0.80 |
| `Jenkinsfile` | 有 Jenkins 配置可参考 | 0.60 |
| `.gitlab-ci.yml` | 有 GitLab CI 配置可参考 | 0.60 |

**版本推断**：
| 检测 | 推断 |
|------|------|
| `pom.xml` 中 `<java.version>17</java.version>` | JDK 17 |
| `pom.xml` 中 `<maven.compiler.source>` | JDK 版本 |
| `.nvmrc` 或 `package.json` engines.node | Node.js 版本 |
| `go.mod` 中 `go 1.21` | Go 版本 |
| `Dockerfile` 中 `FROM openjdk:17` | JDK 17 |

---

## 引用公共模块

- `flows/pipeline/_shared-pipeline.md` → 触发条件、分支、并发、超时
- `flows/_shared/notification.md` → 通知配置
- `flows/_shared/confirm-and-generate.md` → 确认 + 生成流程
