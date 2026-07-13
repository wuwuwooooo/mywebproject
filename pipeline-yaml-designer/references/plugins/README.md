# 插件索引

按需查阅，**不要**一次性读入全部 guide。根据**描述**与场景选型定位插件 ID，再读对应 guide 上半部分。

共 **86** 个插件。

## 查阅方式

1. **按用户意图**：「常见场景选型」表
2. **按能力分类**：「按分类浏览」表的**描述**列
3. **按工程文件**：「快速选型（工程分析 → 插件）」
4. **按 ID**：文末字母序表

## 常见场景选型

| 用户意图 / 场景 | 推荐插件 | 说明 |
|----------------|----------|------|
| Java/Maven 项目构建打包 | `JAVA_MAVEN_BUILD@v1.0.0` | 提供JAVA语言的MAVEN编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| Gradle 项目构建 | `GRADLE_BUILD@v1.0.0` | 提供Granle构建能力；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| Node.js/NPM 构建 | `NPM_BUILD@v1.0.0` | 使用指定 Node.js 版本执行 npm/yarn 等前端构建命令；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| Go 项目构建 | `GOLANG_BUILD@v1.0.0` | 提供Golang语言的编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| Python 项目构建 | `PYTHON_BUILD@v1.0.0` | 提供Python构建能力；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| .NET 项目构建 | `DOTNET_BUILD@v1.0.0` | Donet Core构建；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| Docker 镜像构建推送 | `IMAGE_BUILD@v1.0.0` | 基于 Dockerfile 构建容器镜像并推送到镜像仓库；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 |
| Java 代码扫描 | `JAVA_CODE_SCANNER@v1.0.0` | 对 Java 代码进行静态扫描，支持全量/增量/基线扫描方案；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` |
| Maven 单元测试 | `MAVEN_UNIT_TEST@v1.0.0` | 使用 Maven 执行 Java 单元测试并输出测试报告；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_MAVENUNIT_STATS` |
| K8s 集群部署 | `K8S_DEPLOY@v1.0.0` | 将应用部署到 Kubernetes 集群；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 |
| Helm Chart 部署 | `HELM_DEPLOY@v1.0.0` | 提供helm插件部署能力；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 |
| Linux 主机脚本执行 | `LINUX_HOST_SCRIPT@v1.0.0` | 在 Linux 主机上执行 Shell/Bash 等脚本，支持主机选择与产物上传；运行环境：主机 |
| JFrog 制品上传 | `JFROG_ARTIFACT_UPLOAD_TOOL@v1.0.0` | 将构建产物上传到 JFrog Artifactory 制品库；运行环境：K8S 容器；产出 `$PLUGIN_ARTIFACT_TASK_LINK`、`$PLUGIN_ARTIFACT_TASK_INFO` |
| 制品库上传 | `REPO_ARTIFACT_UPLOAD_TOOL@v1.0.0` | 将制品发布到 Gitee 制品库；运行环境：K8S 容器；产出 `$PIPE_REPO_PATH_ALIAS` |
| 触发其他流水线 | `TRIGGER_PIPELINE_TOOL@v1.0.0` | 触发执行另一条流水线；运行环境：原生任务 |
| 人工卡点审批 | `MANUAL_CARD_POSITION_TOOL@v1.0.0` | 人工卡点审批，流水线暂停等待指定人员审批；运行环境：原生任务；产出 `$APPROVAL_FINAL_MESSAGE`、`$APPROVAL_HISTORY` |

## 快速选型（工程分析 → 插件）

与 [repo-analysis.md](../repo-analysis.md) 工程文件推断对照：

| 工程特征 | 推荐插件 | 说明 |
|----------|----------|------|
| `pom.xml` / Maven | `JAVA_MAVEN_BUILD@v1.0.0` | 提供JAVA语言的MAVEN编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| `build.gradle` | `GRADLE_BUILD@v1.0.0` | 提供Granle构建能力；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| `package.json` | `NPM_BUILD@v1.0.0` | 使用指定 Node.js 版本执行 npm/yarn 等前端构建命令；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| `go.mod` | `GOLANG_BUILD@v1.0.0` | 提供Golang语言的编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| Python 构建文件 | `PYTHON_BUILD@v1.0.0` | 提供Python构建能力；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| `Dockerfile` | `IMAGE_BUILD@v1.0.0` | 基于 Dockerfile 构建容器镜像并推送到镜像仓库；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 |
| `*.csproj` | `DOTNET_BUILD@v1.0.0` | Donet Core构建；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` |
| Java 代码扫描 | `JAVA_CODE_SCANNER@v1.0.0` | 对 Java 代码进行静态扫描，支持全量/增量/基线扫描方案；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` |
| K8s 部署 | `K8S_DEPLOY@v1.0.0` | 将应用部署到 Kubernetes 集群；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 |
| 主机 Shell | `LINUX_HOST_SCRIPT@v1.0.0` | 在 Linux 主机上执行 Shell/Bash 等脚本，支持主机选择与产物上传；运行环境：主机 |

## 按分类浏览

### 镜像

| 插件 ID | 名称 | 描述 | 构建物产出 | guide |
|---------|------|------|:----------:|-------|
| `CODE_DOCKER_MANIFEST_PUSH@v1.0.0` | Manifest推送 | 推送 Docker 多架构 Manifest 清单到镜像仓库；运行环境：主机 | — | [guide](CODE_DOCKER_MANIFEST_PUSH@v1.0.0/guide.md) |
| `IMAGE_BUILD@v1.0.0` | 镜像构建 | 基于 Dockerfile 构建容器镜像并推送到镜像仓库；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 | — | [guide](IMAGE_BUILD@v1.0.0/guide.md) |
| `IMAGE_TAG_TOOL@v1.0.0` | 镜像Tag | 镜像重新打 Tag 转推，底层基于 skopeo 实现；运行环境：K8S 容器 | — | [guide](IMAGE_TAG_TOOL@v1.0.0/guide.md) |

### 构建

| 插件 ID | 名称 | 描述 | 构建物产出 | guide |
|---------|------|------|:----------:|-------|
| `ANT_BUILD@v1.0.0` | Ant 构建 | 提供JAVA语言的Ant编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | 是 | [guide](ANT_BUILD@v1.0.0/guide.md) |
| `DOTNET_BUILD@v1.0.0` | DoNet构建 | Donet Core构建；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | 是 | [guide](DOTNET_BUILD@v1.0.0/guide.md) |
| `GCC_BUILD@v1.0.0` | GCC构建 | 提供GCC语言的编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | 是 | [guide](GCC_BUILD@v1.0.0/guide.md) |
| `GOLANG_BUILD@v1.0.0` | Golang 构建 | 提供Golang语言的编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | 是 | [guide](GOLANG_BUILD@v1.0.0/guide.md) |
| `GRADLE_BUILD@v1.0.0` | Gradle构建 | 提供Granle构建能力；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | 是 | [guide](GRADLE_BUILD@v1.0.0/guide.md) |
| `JAVA_MAVEN_BUILD@v1.0.0` | Maven构建 | 提供JAVA语言的MAVEN编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | 是 | [guide](JAVA_MAVEN_BUILD@v1.0.0/guide.md) |
| `LINUX_HOST_COMPILATION_BUILD@v1.0.0` | 主机编译 | 在 Linux 主机上执行编译构建并回传产物；运行环境：主机；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | 是 | [guide](LINUX_HOST_COMPILATION_BUILD@v1.0.0/guide.md) |
| `NPM_BUILD@v1.0.0` | Npm构建 | 使用指定 Node.js 版本执行 npm/yarn 等前端构建命令；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | 是 | [guide](NPM_BUILD@v1.0.0/guide.md) |
| `PHP_BUILD@v1.0.0` | PHP构建 | 使用指定 PHP 版本执行构建命令；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | 是 | [guide](PHP_BUILD@v1.0.0/guide.md) |
| `PYTHON_BUILD@v1.0.0` | Python构建 | 提供Python构建能力；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | 是 | [guide](PYTHON_BUILD@v1.0.0/guide.md) |
| `WINDOWS_HOST_COMPILATION_BUILD@v1.0.0` | Windows主机编译 | windows主机编译；运行环境：主机；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | 是 | [guide](WINDOWS_HOST_COMPILATION_BUILD@v1.0.0/guide.md) |

### 单元测试

| 插件 ID | 名称 | 描述 | 构建物产出 | guide |
|---------|------|------|:----------:|-------|
| `GOLANG_UNIT_TEST@v1.0.0` | Golang 单元测试 | 使用 Golang 云端测试并进行质量关卡配置；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_GOLANGUNIT_STATS` | — | [guide](GOLANG_UNIT_TEST@v1.0.0/guide.md) |
| `GRADLE_UNIT_TEST@v1.0.0` | Gradle单元测试 | 使用 Gradle 执行 Java/Kotlin 单元测试；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_ARTIFACT_TABLE_DATA`、`$GITEE_GRADLE_UNIT_TEST_R... | — | [guide](GRADLE_UNIT_TEST@v1.0.0/guide.md) |
| `JACOCO_COVERAGE_TEST@v1.0.0` | Jacoco 覆盖率采集 | Jacoco覆盖率采集；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_JACOCO_STATS` | — | [guide](JACOCO_COVERAGE_TEST@v1.0.0/guide.md) |
| `JEST_UNIT_TEST@v1.0.0` | Jest单元测试 | 使用 Jest 执行 JavaScript 单元测试；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_JEST_COVERAGE_STATS`、`$PLUGIN_JEST_TEST_STATS`、`$P... | — | [guide](JEST_UNIT_TEST@v1.0.0/guide.md) |
| `MAVEN_UNIT_TEST@v1.0.0` | Maven单元测试 | 使用 Maven 执行 Java 单元测试并输出测试报告；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_MAVENUNIT_STATS` | — | [guide](MAVEN_UNIT_TEST@v1.0.0/guide.md) |
| `NODEJS_UNIT_TEST@v1.0.0` | Nodejs 单元测试 | Node.js单元测试；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_NODEJS_STATS`、`$PLUGIN_NODEJS_TEST_STATUS` | — | [guide](NODEJS_UNIT_TEST@v1.0.0/guide.md) |
| `PHP_UNIT_TEST@v1.0.0` | Php单元测试 | 使用 PHPUnit 执行 PHP 单元测试；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_ARTIFACT_TABLE_DATA`、`$GITEE_PHP_UNIT_TEST_REPORT` | — | [guide](PHP_UNIT_TEST@v1.0.0/guide.md) |
| `PYTEST@v1.0.0` | Pytest单元测试 | 使用Pytest框架测试Python项目；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_PYTHONUNIT_STATS` | — | [guide](PYTEST@v1.0.0/guide.md) |
| `PYUNIT_TEST@v1.0.0` | Pyunit单元测试 | 使用Python云端测试并进行质量关卡配置；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_PYTHONUNIT_STATS` | — | [guide](PYUNIT_TEST@v1.0.0/guide.md) |

### 代码扫描

| 插件 ID | 名称 | 描述 | 构建物产出 | guide |
|---------|------|------|:----------:|-------|
| `ANDROID_CODE_SCANNER@v1.0.0` | Android代码扫描 | 提供Android 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](ANDROID_CODE_SCANNER@v1.0.0/guide.md) |
| `COBOL_CODE_SCANNER@v1.0.0` | Cobol 代码扫描 | 提供Cobol 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](COBOL_CODE_SCANNER@v1.0.0/guide.md) |
| `CPP_CODE_SCANNER@v1.0.0` | CPP代码扫描 | C++ 代码扫描；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](CPP_CODE_SCANNER@v1.0.0/guide.md) |
| `CSHARP_CODE_SCANNER@v1.0.0` | csharp代码扫描 | C# 代码扫描；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](CSHARP_CODE_SCANNER@v1.0.0/guide.md) |
| `CSS_CODE_SCANNER@v1.0.0` | CSS代码扫描 | 提供CSS 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](CSS_CODE_SCANNER@v1.0.0/guide.md) |
| `DART_CODE_SCANNER@v1.0.0` | Dart代码扫描 | 提供Dart 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](DART_CODE_SCANNER@v1.0.0/guide.md) |
| `GOLANG_CODE_SCANNER@v1.0.0` | GoLang 代码扫描 | 提供Golang 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](GOLANG_CODE_SCANNER@v1.0.0/guide.md) |
| `HTML_CODE_SCANNER@v1.0.0` | HTML代码扫描 | 提供HTML 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](HTML_CODE_SCANNER@v1.0.0/guide.md) |
| `JAVASCRIPT_CODE_SCANNER@v1.0.0` | JavaScript 代码扫描 | 提供JavaScript 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](JAVASCRIPT_CODE_SCANNER@v1.0.0/guide.md) |
| `JAVA_CODE_SCANNER@v1.0.0` | Java代码扫描 | 对 Java 代码进行静态扫描，支持全量/增量/基线扫描方案；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](JAVA_CODE_SCANNER@v1.0.0/guide.md) |
| `KOTLIN_CODE_SCANNER@v1.0.0` | Kotlin 代码扫描 | 提供Kotlin 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](KOTLIN_CODE_SCANNER@v1.0.0/guide.md) |
| `NODEJS_CODE_SCANNER@v1.0.0` | NodeJs 代码扫描 | 提供Node.js代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](NODEJS_CODE_SCANNER@v1.0.0/guide.md) |
| `OBJC_CODE_SCANNER@v1.0.0` | Object-c 代码扫描 | 提供Object-c代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](OBJC_CODE_SCANNER@v1.0.0/guide.md) |
| `PHP_CODE_SCANNER@v1.0.0` | PHP 代码扫描 | 提供PHP代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](PHP_CODE_SCANNER@v1.0.0/guide.md) |
| `PYTHON_CODE_SCANNER@v1.0.0` | Python 代码扫描 | 提供Python代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](PYTHON_CODE_SCANNER@v1.0.0/guide.md) |
| `REACT_CODE_SCANNER@v1.0.0` | REACT 代码扫描 | 提供React代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](REACT_CODE_SCANNER@v1.0.0/guide.md) |
| `RUBY_CODE_SCANNER@v1.0.0` | Ruby代码扫描 | 提供Ruby代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](RUBY_CODE_SCANNER@v1.0.0/guide.md) |
| `RUST_CODE_SCANNER@v1.0.0` | Rust代码扫描 | 提供Rust代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](RUST_CODE_SCANNER@v1.0.0/guide.md) |
| `SWIFT_CODE_SCANNER@v1.0.0` | Swift 代码扫描 | 对 Swift 代码进行静态扫描与质量检查；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](SWIFT_CODE_SCANNER@v1.0.0/guide.md) |
| `TYPESCRIPT_CODE_SCANNER@v1.0.0` | TypeScript代码扫描 | 对 TypeScript 代码进行静态扫描与质量检查；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](TYPESCRIPT_CODE_SCANNER@v1.0.0/guide.md) |
| `VUE2_CODE_SCANNER@v1.0.0` | Vue代码扫描 | 对 Vue2 代码进行静态扫描与质量检查；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](VUE2_CODE_SCANNER@v1.0.0/guide.md) |
| `VUE3_CODE_SCANNER@v1.0.0` | Vue代码扫描 | 提供 Vue3 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | — | [guide](VUE3_CODE_SCANNER@v1.0.0/guide.md) |

### 部署

| 插件 ID | 名称 | 描述 | 构建物产出 | guide |
|---------|------|------|:----------:|-------|
| `HELM_DEPLOY@v1.0.0` | Helm部署 | 提供helm插件部署能力；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 | — | [guide](HELM_DEPLOY@v1.0.0/guide.md) |
| `K8S_DEPLOY@v1.0.0` | k8s部署 | 将应用部署到 Kubernetes 集群；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 | — | [guide](K8S_DEPLOY@v1.0.0/guide.md) |
| `K8S_SET_IMAGES_TOOL@v1.0.0` | 更新镜像 | K8S-Set-Images更新镜像；运行环境：K8S 容器 | — | [guide](K8S_SET_IMAGES_TOOL@v1.0.0/guide.md) |

### 制品库

| 插件 ID | 名称 | 描述 | 构建物产出 | guide |
|---------|------|------|:----------:|-------|
| `ARTIFACT_MARKING_TOOL@v1.0.0` | 制品标记 | 对制品进行标记分类；运行环境：原生任务；产出 `$PLUGIN_ARTIFACT_TABLE_DATA` | — | [guide](ARTIFACT_MARKING_TOOL@v1.0.0/guide.md) |
| `ARTIFACT_TRACE_ADD_TOOL@v1.0.0` | 制品轨迹添加 | 执行「制品轨迹添加」；运行环境：K8S 容器 | — | [guide](ARTIFACT_TRACE_ADD_TOOL@v1.0.0/guide.md) |
| `JFROG_ARTIFACT_PROMOTE_TOOL@v1.0.0` | JFrog制品晋级 | 将 JFrog 制品从源仓库晋级到目标仓库；运行环境：原生任务；产出 `$PLUGIN_ARTIFACT_TASK_INFO`、`$PLUGIN_ARTIFACT_TASK_LINK` | — | [guide](JFROG_ARTIFACT_PROMOTE_TOOL@v1.0.0/guide.md) |
| `JFROG_ARTIFACT_UPLOAD_TOOL@v1.0.0` | JFrog制品上传 | 将构建产物上传到 JFrog Artifactory 制品库；运行环境：K8S 容器；产出 `$PLUGIN_ARTIFACT_TASK_LINK`、`$PLUGIN_ARTIFACT_TASK_INFO` | — | [guide](JFROG_ARTIFACT_UPLOAD_TOOL@v1.0.0/guide.md) |
| `JFROG_VERSION_INTEGRATION_TOOL@v1.0.0` | JFrog 版本集成 | 支持根据制品属性筛选JFrog中的制品，并输出清单；运行环境：原生任务 | — | [guide](JFROG_VERSION_INTEGRATION_TOOL@v1.0.0/guide.md) |
| `LOCAL_FILE_UPLOAD_TOOL@v1.0.0` | 本地文件上传 | 本地文件上传插件；运行环境：原生任务；产出 `$current_upload_user`、`$file_list` | — | [guide](LOCAL_FILE_UPLOAD_TOOL@v1.0.0/guide.md) |
| `MANIFEST_MERGE@v1.0.0` | Manifest合并 | Pipeline_Manifest合并；运行环境：主机 | — | [guide](MANIFEST_MERGE@v1.0.0/guide.md) |
| `MANIFEST_MERGE_DEV@v1.0.0` | Manifest合并 | Pipeline_Manifest合并-开发；运行环境：主机 | — | [guide](MANIFEST_MERGE_DEV@v1.0.0/guide.md) |
| `MANIFEST_MERGE_TOOL@v1.0.0` | 合并 Manifest | 基于 google 工具 crane 完成镜像的 manifest 合并；运行环境：K8S 容器 | — | [guide](MANIFEST_MERGE_TOOL@v1.0.0/guide.md) |
| `REPO_ARTIFACT_ATTRIBUTE_ADD_TOOL@v1.0.0` | 制品属性添加 | 为制品库中的制品添加自定义属性；运行环境：原生任务；产出 `$PIPE_ARTIFACT_PROPERTIES`、`$PIPE_ARTIFACT_LIST` | — | [guide](REPO_ARTIFACT_ATTRIBUTE_ADD_TOOL@v1.0.0/guide.md) |
| `REPO_ARTIFACT_UPLOAD_TOOL@v1.0.0` | 制品发布 | 将制品发布到 Gitee 制品库；运行环境：K8S 容器；产出 `$PIPE_REPO_PATH_ALIAS` | — | [guide](REPO_ARTIFACT_UPLOAD_TOOL@v1.0.0/guide.md) |
| `REPO_GET_ARTIFACT_INVENTORY_TOOL@v1.0.0` | 获取制品清单 | 执行「获取制品清单」；运行环境：K8S 容器；产出 `$PIPE_REPO_ARTIFACTORY_LIST`、`$ARTIFACT_PROPERTY_LIST`、`$PIPE_REPO_ARTIFACTORY_REPORT` | — | [guide](REPO_GET_ARTIFACT_INVENTORY_TOOL@v1.0.0/guide.md) |
| `REPO_IMAGE_MERGE@v1.0.0` | 镜像合并 | 合并镜像必须提前打好{IMAGE}-arm和NULL-amd镜像才能合并；运行环境：主机 | — | [guide](REPO_IMAGE_MERGE@v1.0.0/guide.md) |
| `REPO_PRODUCT_MOVE_TOOL@v1.0.0` | 制品晋级 | 提供制品晋级能力；运行环境：原生任务；产出 `$PIPE_MOVE_ARTIFACT_LIST` | — | [guide](REPO_PRODUCT_MOVE_TOOL@v1.0.0/guide.md) |

### 主机脚本

| 插件 ID | 名称 | 描述 | 构建物产出 | guide |
|---------|------|------|:----------:|-------|
| `CUSTOM_SCRIPT_EXECUTE_TOOL@v1.0.0` | 镜像命令执行 | 使用自定义镜像按步骤执行脚本；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 | — | [guide](CUSTOM_SCRIPT_EXECUTE_TOOL@v1.0.0/guide.md) |
| `LINUX_HOST_SCRIPT@v1.0.0` | 脚本执行 | 在 Linux 主机上执行 Shell/Bash 等脚本，支持主机选择与产物上传；运行环境：主机 | — | [guide](LINUX_HOST_SCRIPT@v1.0.0/guide.md) |
| `SHELL_COMMAND_EXECUTE_TOOL@v1.0.0` | Shell命令执行 | 在流水线容器中执行 Shell 命令；运行环境：主机 | — | [guide](SHELL_COMMAND_EXECUTE_TOOL@v1.0.0/guide.md) |
| `WINDOWS_BAT_EXECUTE_TOOL@v1.0.0` | BAT 命令执行 | 执行「BAT 命令执行」；运行环境：主机 | — | [guide](WINDOWS_BAT_EXECUTE_TOOL@v1.0.0/guide.md) |
| `WINDOWS_HOST_SCRIPT@v1.0.0` | 脚本执行 | 在 Windows 主机上执行脚本；运行环境：主机 | — | [guide](WINDOWS_HOST_SCRIPT@v1.0.0/guide.md) |

### 触发与编排

| 插件 ID | 名称 | 描述 | 构建物产出 | guide |
|---------|------|------|:----------:|-------|
| `DYNAMIC_JOB@v1.0.0` | 动态子任务 | 动态解析并执行任务；运行环境：原生任务 | — | [guide](DYNAMIC_JOB@v1.0.0/guide.md) |
| `GEN_PARAMS@v1.0.0` | 生成参数 | 向流水线环境注入自定义参数，供后续任务引用；运行环境：K8S 容器 | — | [guide](GEN_PARAMS@v1.0.0/guide.md) |
| `JENKINS_PIPELINE_TRIGGER_TOOL@v1.0.0` | Jenkins流水线触发 | 支持触发Jenkins任务，并查看执行详情；运行环境：原生任务；产出 `$JENKINS_CONSOLE_URL` | — | [guide](JENKINS_PIPELINE_TRIGGER_TOOL@v1.0.0/guide.md) |
| `MANUAL_CARD_POSITION_TOOL@v1.0.0` | 人工卡位审批 | 人工卡点审批，流水线暂停等待指定人员审批；运行环境：原生任务；产出 `$APPROVAL_FINAL_MESSAGE`、`$APPROVAL_HISTORY` | — | [guide](MANUAL_CARD_POSITION_TOOL@v1.0.0/guide.md) |
| `PARAMETER_CONVERSION_TOOL@v1.0.0` | 转换参数 | 1. 支持转换流水线参数；运行环境：原生任务 | — | [guide](PARAMETER_CONVERSION_TOOL@v1.0.0/guide.md) |
| `PIPE_PLUGIN_MERGE@v1.0.0` | 插件合并 | Pipe插件专用合并；运行环境：主机 | — | [guide](PIPE_PLUGIN_MERGE@v1.0.0/guide.md) |
| `TRIGGER_PIPELINE_TOOL@v1.0.0` | 触发流水线 | 触发执行另一条流水线；运行环境：原生任务 | — | [guide](TRIGGER_PIPELINE_TOOL@v1.0.0/guide.md) |

### 应用与版本

| 插件 ID | 名称 | 描述 | 构建物产出 | guide |
|---------|------|------|:----------:|-------|
| `APPLICATION_CREATE_APP@v1.0.0` | 创建应用版本 | 执行「创建应用版本」；运行环境：K8S 容器 | — | [guide](APPLICATION_CREATE_APP@v1.0.0/guide.md) |
| `APPLICATION_FIND_VERSION_TOOL@v1.0.0` | 查找应用版本 | 判断是否已经存在指定应用版本；运行环境：K8S 容器 | — | [guide](APPLICATION_FIND_VERSION_TOOL@v1.0.0/guide.md) |
| `APPLICATION_PRODUCT_NAME_CONCAT@v1.0.0` | 参数拼接 | 执行「参数拼接」；运行环境：K8S 容器 | — | [guide](APPLICATION_PRODUCT_NAME_CONCAT@v1.0.0/guide.md) |
| `APPLICATION_RELATION_PROXIMA_VERSION@v1.0.0` | 关联Proxima版本 | 关联Proxima版本；运行环境：K8S 容器 | — | [guide](APPLICATION_RELATION_PROXIMA_VERSION@v1.0.0/guide.md) |
| `CREATE_CODE_TAG_TOOL@v1.0.0` | 创建代码标签 | 在代码仓库创建 Git 标签；运行环境：原生任务；产出 `$tagName` | — | [guide](CREATE_CODE_TAG_TOOL@v1.0.0/guide.md) |
| `GIT_DEPENDENCE_PACKAGE@v1.0.0` | Git依赖打包 | 执行「Git依赖打包」；运行环境：K8S 容器 | — | [guide](GIT_DEPENDENCE_PACKAGE@v1.0.0/guide.md) |
| `TEAM_CHART_DEPLOY_BANANA_TOOL@v1.0.0` | Team-Chart发布至香蕉 | 修改镜像信息，完全使用番茄镜像；运行环境：K8S 容器 | — | [guide](TEAM_CHART_DEPLOY_BANANA_TOOL@v1.0.0/guide.md) |
| `TEAM_VERSION_INTEGRATION_TOOL@v1.0.0` | Team版本集成 | 支持在执行时选择Team中的版本信息；运行环境：原生任务；产出 `$IPIPE_TEAM_VERSION_LINK` | — | [guide](TEAM_VERSION_INTEGRATION_TOOL@v1.0.0/guide.md) |

### 嵌入式

| 插件 ID | 名称 | 描述 | 构建物产出 | guide |
|---------|------|------|:----------:|-------|
| `EMBEDDED_POWER_CONTROL_TOOL@v1.0.0` | 嵌入式电源控制 | 嵌入式设备电源开关控制；运行环境：原生任务 | — | [guide](EMBEDDED_POWER_CONTROL_TOOL@v1.0.0/guide.md) |
| `EMBEDDED_TASK_EXECUTE_TOOL@v1.0.0` | 嵌入式任务执行 | 在嵌入式设备上执行指定任务；运行环境：原生任务 | — | [guide](EMBEDDED_TASK_EXECUTE_TOOL@v1.0.0/guide.md) |

### 工具与其他

| 插件 ID | 名称 | 描述 | 构建物产出 | guide |
|---------|------|------|:----------:|-------|
| `CODE_MERGE_TOOL@v1.0.0` | 代码合并 | 将代码库的运行分支合并到目标分支上；运行环境：原生任务 | — | [guide](CODE_MERGE_TOOL@v1.0.0/guide.md) |
| `HOST_INFORMATION_TOOL@v1.0.0` | 获取主机信息 | 获取流水线执行主机的基础信息；运行环境：主机 | — | [guide](HOST_INFORMATION_TOOL@v1.0.0/guide.md) |

## 按插件 ID 字母序

| 插件 ID | 名称 | 描述 | guide |
|---------|------|------|-------|
| `ANDROID_CODE_SCANNER@v1.0.0` | Android代码扫描 | 提供Android 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](ANDROID_CODE_SCANNER@v1.0.0/guide.md) |
| `ANT_BUILD@v1.0.0` | Ant 构建 | 提供JAVA语言的Ant编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | [guide](ANT_BUILD@v1.0.0/guide.md) |
| `APPLICATION_CREATE_APP@v1.0.0` | 创建应用版本 | 执行「创建应用版本」；运行环境：K8S 容器 | [guide](APPLICATION_CREATE_APP@v1.0.0/guide.md) |
| `APPLICATION_FIND_VERSION_TOOL@v1.0.0` | 查找应用版本 | 判断是否已经存在指定应用版本；运行环境：K8S 容器 | [guide](APPLICATION_FIND_VERSION_TOOL@v1.0.0/guide.md) |
| `APPLICATION_PRODUCT_NAME_CONCAT@v1.0.0` | 参数拼接 | 执行「参数拼接」；运行环境：K8S 容器 | [guide](APPLICATION_PRODUCT_NAME_CONCAT@v1.0.0/guide.md) |
| `APPLICATION_RELATION_PROXIMA_VERSION@v1.0.0` | 关联Proxima版本 | 关联Proxima版本；运行环境：K8S 容器 | [guide](APPLICATION_RELATION_PROXIMA_VERSION@v1.0.0/guide.md) |
| `ARTIFACT_MARKING_TOOL@v1.0.0` | 制品标记 | 对制品进行标记分类；运行环境：原生任务；产出 `$PLUGIN_ARTIFACT_TABLE_DATA` | [guide](ARTIFACT_MARKING_TOOL@v1.0.0/guide.md) |
| `ARTIFACT_TRACE_ADD_TOOL@v1.0.0` | 制品轨迹添加 | 执行「制品轨迹添加」；运行环境：K8S 容器 | [guide](ARTIFACT_TRACE_ADD_TOOL@v1.0.0/guide.md) |
| `COBOL_CODE_SCANNER@v1.0.0` | Cobol 代码扫描 | 提供Cobol 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](COBOL_CODE_SCANNER@v1.0.0/guide.md) |
| `CODE_DOCKER_MANIFEST_PUSH@v1.0.0` | Manifest推送 | 推送 Docker 多架构 Manifest 清单到镜像仓库；运行环境：主机 | [guide](CODE_DOCKER_MANIFEST_PUSH@v1.0.0/guide.md) |
| `CODE_MERGE_TOOL@v1.0.0` | 代码合并 | 将代码库的运行分支合并到目标分支上；运行环境：原生任务 | [guide](CODE_MERGE_TOOL@v1.0.0/guide.md) |
| `CPP_CODE_SCANNER@v1.0.0` | CPP代码扫描 | C++ 代码扫描；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](CPP_CODE_SCANNER@v1.0.0/guide.md) |
| `CREATE_CODE_TAG_TOOL@v1.0.0` | 创建代码标签 | 在代码仓库创建 Git 标签；运行环境：原生任务；产出 `$tagName` | [guide](CREATE_CODE_TAG_TOOL@v1.0.0/guide.md) |
| `CSHARP_CODE_SCANNER@v1.0.0` | csharp代码扫描 | C# 代码扫描；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](CSHARP_CODE_SCANNER@v1.0.0/guide.md) |
| `CSS_CODE_SCANNER@v1.0.0` | CSS代码扫描 | 提供CSS 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](CSS_CODE_SCANNER@v1.0.0/guide.md) |
| `CUSTOM_SCRIPT_EXECUTE_TOOL@v1.0.0` | 镜像命令执行 | 使用自定义镜像按步骤执行脚本；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 | [guide](CUSTOM_SCRIPT_EXECUTE_TOOL@v1.0.0/guide.md) |
| `DART_CODE_SCANNER@v1.0.0` | Dart代码扫描 | 提供Dart 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](DART_CODE_SCANNER@v1.0.0/guide.md) |
| `DOTNET_BUILD@v1.0.0` | DoNet构建 | Donet Core构建；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | [guide](DOTNET_BUILD@v1.0.0/guide.md) |
| `DYNAMIC_JOB@v1.0.0` | 动态子任务 | 动态解析并执行任务；运行环境：原生任务 | [guide](DYNAMIC_JOB@v1.0.0/guide.md) |
| `EMBEDDED_POWER_CONTROL_TOOL@v1.0.0` | 嵌入式电源控制 | 嵌入式设备电源开关控制；运行环境：原生任务 | [guide](EMBEDDED_POWER_CONTROL_TOOL@v1.0.0/guide.md) |
| `EMBEDDED_TASK_EXECUTE_TOOL@v1.0.0` | 嵌入式任务执行 | 在嵌入式设备上执行指定任务；运行环境：原生任务 | [guide](EMBEDDED_TASK_EXECUTE_TOOL@v1.0.0/guide.md) |
| `GCC_BUILD@v1.0.0` | GCC构建 | 提供GCC语言的编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | [guide](GCC_BUILD@v1.0.0/guide.md) |
| `GEN_PARAMS@v1.0.0` | 生成参数 | 向流水线环境注入自定义参数，供后续任务引用；运行环境：K8S 容器 | [guide](GEN_PARAMS@v1.0.0/guide.md) |
| `GIT_DEPENDENCE_PACKAGE@v1.0.0` | Git依赖打包 | 执行「Git依赖打包」；运行环境：K8S 容器 | [guide](GIT_DEPENDENCE_PACKAGE@v1.0.0/guide.md) |
| `GOLANG_BUILD@v1.0.0` | Golang 构建 | 提供Golang语言的编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | [guide](GOLANG_BUILD@v1.0.0/guide.md) |
| `GOLANG_CODE_SCANNER@v1.0.0` | GoLang 代码扫描 | 提供Golang 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](GOLANG_CODE_SCANNER@v1.0.0/guide.md) |
| `GOLANG_UNIT_TEST@v1.0.0` | Golang 单元测试 | 使用 Golang 云端测试并进行质量关卡配置；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_GOLANGUNIT_STATS` | [guide](GOLANG_UNIT_TEST@v1.0.0/guide.md) |
| `GRADLE_BUILD@v1.0.0` | Gradle构建 | 提供Granle构建能力；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | [guide](GRADLE_BUILD@v1.0.0/guide.md) |
| `GRADLE_UNIT_TEST@v1.0.0` | Gradle单元测试 | 使用 Gradle 执行 Java/Kotlin 单元测试；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_ARTIFACT_TABLE_DATA`、`$GITEE_GRADLE_UNIT_TEST_R... | [guide](GRADLE_UNIT_TEST@v1.0.0/guide.md) |
| `HELM_DEPLOY@v1.0.0` | Helm部署 | 提供helm插件部署能力；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 | [guide](HELM_DEPLOY@v1.0.0/guide.md) |
| `HOST_INFORMATION_TOOL@v1.0.0` | 获取主机信息 | 获取流水线执行主机的基础信息；运行环境：主机 | [guide](HOST_INFORMATION_TOOL@v1.0.0/guide.md) |
| `HTML_CODE_SCANNER@v1.0.0` | HTML代码扫描 | 提供HTML 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](HTML_CODE_SCANNER@v1.0.0/guide.md) |
| `IMAGE_BUILD@v1.0.0` | 镜像构建 | 基于 Dockerfile 构建容器镜像并推送到镜像仓库；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 | [guide](IMAGE_BUILD@v1.0.0/guide.md) |
| `IMAGE_TAG_TOOL@v1.0.0` | 镜像Tag | 镜像重新打 Tag 转推，底层基于 skopeo 实现；运行环境：K8S 容器 | [guide](IMAGE_TAG_TOOL@v1.0.0/guide.md) |
| `JACOCO_COVERAGE_TEST@v1.0.0` | Jacoco 覆盖率采集 | Jacoco覆盖率采集；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_JACOCO_STATS` | [guide](JACOCO_COVERAGE_TEST@v1.0.0/guide.md) |
| `JAVA_CODE_SCANNER@v1.0.0` | Java代码扫描 | 对 Java 代码进行静态扫描，支持全量/增量/基线扫描方案；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](JAVA_CODE_SCANNER@v1.0.0/guide.md) |
| `JAVA_MAVEN_BUILD@v1.0.0` | Maven构建 | 提供JAVA语言的MAVEN编译环境；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | [guide](JAVA_MAVEN_BUILD@v1.0.0/guide.md) |
| `JAVASCRIPT_CODE_SCANNER@v1.0.0` | JavaScript 代码扫描 | 提供JavaScript 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](JAVASCRIPT_CODE_SCANNER@v1.0.0/guide.md) |
| `JENKINS_PIPELINE_TRIGGER_TOOL@v1.0.0` | Jenkins流水线触发 | 支持触发Jenkins任务，并查看执行详情；运行环境：原生任务；产出 `$JENKINS_CONSOLE_URL` | [guide](JENKINS_PIPELINE_TRIGGER_TOOL@v1.0.0/guide.md) |
| `JEST_UNIT_TEST@v1.0.0` | Jest单元测试 | 使用 Jest 执行 JavaScript 单元测试；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_JEST_COVERAGE_STATS`、`$PLUGIN_JEST_TEST_STATS`、`$P... | [guide](JEST_UNIT_TEST@v1.0.0/guide.md) |
| `JFROG_ARTIFACT_PROMOTE_TOOL@v1.0.0` | JFrog制品晋级 | 将 JFrog 制品从源仓库晋级到目标仓库；运行环境：原生任务；产出 `$PLUGIN_ARTIFACT_TASK_INFO`、`$PLUGIN_ARTIFACT_TASK_LINK` | [guide](JFROG_ARTIFACT_PROMOTE_TOOL@v1.0.0/guide.md) |
| `JFROG_ARTIFACT_UPLOAD_TOOL@v1.0.0` | JFrog制品上传 | 将构建产物上传到 JFrog Artifactory 制品库；运行环境：K8S 容器；产出 `$PLUGIN_ARTIFACT_TASK_LINK`、`$PLUGIN_ARTIFACT_TASK_INFO` | [guide](JFROG_ARTIFACT_UPLOAD_TOOL@v1.0.0/guide.md) |
| `JFROG_VERSION_INTEGRATION_TOOL@v1.0.0` | JFrog 版本集成 | 支持根据制品属性筛选JFrog中的制品，并输出清单；运行环境：原生任务 | [guide](JFROG_VERSION_INTEGRATION_TOOL@v1.0.0/guide.md) |
| `K8S_DEPLOY@v1.0.0` | k8s部署 | 将应用部署到 Kubernetes 集群；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录 | [guide](K8S_DEPLOY@v1.0.0/guide.md) |
| `K8S_SET_IMAGES_TOOL@v1.0.0` | 更新镜像 | K8S-Set-Images更新镜像；运行环境：K8S 容器 | [guide](K8S_SET_IMAGES_TOOL@v1.0.0/guide.md) |
| `KOTLIN_CODE_SCANNER@v1.0.0` | Kotlin 代码扫描 | 提供Kotlin 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](KOTLIN_CODE_SCANNER@v1.0.0/guide.md) |
| `LINUX_HOST_COMPILATION_BUILD@v1.0.0` | 主机编译 | 在 Linux 主机上执行编译构建并回传产物；运行环境：主机；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | [guide](LINUX_HOST_COMPILATION_BUILD@v1.0.0/guide.md) |
| `LINUX_HOST_SCRIPT@v1.0.0` | 脚本执行 | 在 Linux 主机上执行 Shell/Bash 等脚本，支持主机选择与产物上传；运行环境：主机 | [guide](LINUX_HOST_SCRIPT@v1.0.0/guide.md) |
| `LOCAL_FILE_UPLOAD_TOOL@v1.0.0` | 本地文件上传 | 本地文件上传插件；运行环境：原生任务；产出 `$current_upload_user`、`$file_list` | [guide](LOCAL_FILE_UPLOAD_TOOL@v1.0.0/guide.md) |
| `MANIFEST_MERGE@v1.0.0` | Manifest合并 | Pipeline_Manifest合并；运行环境：主机 | [guide](MANIFEST_MERGE@v1.0.0/guide.md) |
| `MANIFEST_MERGE_DEV@v1.0.0` | Manifest合并 | Pipeline_Manifest合并-开发；运行环境：主机 | [guide](MANIFEST_MERGE_DEV@v1.0.0/guide.md) |
| `MANIFEST_MERGE_TOOL@v1.0.0` | 合并 Manifest | 基于 google 工具 crane 完成镜像的 manifest 合并；运行环境：K8S 容器 | [guide](MANIFEST_MERGE_TOOL@v1.0.0/guide.md) |
| `MANUAL_CARD_POSITION_TOOL@v1.0.0` | 人工卡位审批 | 人工卡点审批，流水线暂停等待指定人员审批；运行环境：原生任务；产出 `$APPROVAL_FINAL_MESSAGE`、`$APPROVAL_HISTORY` | [guide](MANUAL_CARD_POSITION_TOOL@v1.0.0/guide.md) |
| `MAVEN_UNIT_TEST@v1.0.0` | Maven单元测试 | 使用 Maven 执行 Java 单元测试并输出测试报告；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_MAVENUNIT_STATS` | [guide](MAVEN_UNIT_TEST@v1.0.0/guide.md) |
| `NODEJS_CODE_SCANNER@v1.0.0` | NodeJs 代码扫描 | 提供Node.js代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](NODEJS_CODE_SCANNER@v1.0.0/guide.md) |
| `NODEJS_UNIT_TEST@v1.0.0` | Nodejs 单元测试 | Node.js单元测试；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_NODEJS_STATS`、`$PLUGIN_NODEJS_TEST_STATUS` | [guide](NODEJS_UNIT_TEST@v1.0.0/guide.md) |
| `NPM_BUILD@v1.0.0` | Npm构建 | 使用指定 Node.js 版本执行 npm/yarn 等前端构建命令；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | [guide](NPM_BUILD@v1.0.0/guide.md) |
| `OBJC_CODE_SCANNER@v1.0.0` | Object-c 代码扫描 | 提供Object-c代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](OBJC_CODE_SCANNER@v1.0.0/guide.md) |
| `PARAMETER_CONVERSION_TOOL@v1.0.0` | 转换参数 | 1. 支持转换流水线参数；运行环境：原生任务 | [guide](PARAMETER_CONVERSION_TOOL@v1.0.0/guide.md) |
| `PHP_BUILD@v1.0.0` | PHP构建 | 使用指定 PHP 版本执行构建命令；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | [guide](PHP_BUILD@v1.0.0/guide.md) |
| `PHP_CODE_SCANNER@v1.0.0` | PHP 代码扫描 | 提供PHP代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](PHP_CODE_SCANNER@v1.0.0/guide.md) |
| `PHP_UNIT_TEST@v1.0.0` | Php单元测试 | 使用 PHPUnit 执行 PHP 单元测试；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_ARTIFACT_TABLE_DATA`、`$GITEE_PHP_UNIT_TEST_REPORT` | [guide](PHP_UNIT_TEST@v1.0.0/guide.md) |
| `PIPE_PLUGIN_MERGE@v1.0.0` | 插件合并 | Pipe插件专用合并；运行环境：主机 | [guide](PIPE_PLUGIN_MERGE@v1.0.0/guide.md) |
| `PYTEST@v1.0.0` | Pytest单元测试 | 使用Pytest框架测试Python项目；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_PYTHONUNIT_STATS` | [guide](PYTEST@v1.0.0/guide.md) |
| `PYTHON_BUILD@v1.0.0` | Python构建 | 提供Python构建能力；运行环境：K8S 容器；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | [guide](PYTHON_BUILD@v1.0.0/guide.md) |
| `PYTHON_CODE_SCANNER@v1.0.0` | Python 代码扫描 | 提供Python代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](PYTHON_CODE_SCANNER@v1.0.0/guide.md) |
| `PYUNIT_TEST@v1.0.0` | Pyunit单元测试 | 使用Python云端测试并进行质量关卡配置；运行环境：K8S 容器；含代码拉取，路径相对仓库根目录；产出 `$PLUGIN_PYTHONUNIT_STATS` | [guide](PYUNIT_TEST@v1.0.0/guide.md) |
| `REACT_CODE_SCANNER@v1.0.0` | REACT 代码扫描 | 提供React代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](REACT_CODE_SCANNER@v1.0.0/guide.md) |
| `REPO_ARTIFACT_ATTRIBUTE_ADD_TOOL@v1.0.0` | 制品属性添加 | 为制品库中的制品添加自定义属性；运行环境：原生任务；产出 `$PIPE_ARTIFACT_PROPERTIES`、`$PIPE_ARTIFACT_LIST` | [guide](REPO_ARTIFACT_ATTRIBUTE_ADD_TOOL@v1.0.0/guide.md) |
| `REPO_ARTIFACT_UPLOAD_TOOL@v1.0.0` | 制品发布 | 将制品发布到 Gitee 制品库；运行环境：K8S 容器；产出 `$PIPE_REPO_PATH_ALIAS` | [guide](REPO_ARTIFACT_UPLOAD_TOOL@v1.0.0/guide.md) |
| `REPO_GET_ARTIFACT_INVENTORY_TOOL@v1.0.0` | 获取制品清单 | 执行「获取制品清单」；运行环境：K8S 容器；产出 `$PIPE_REPO_ARTIFACTORY_LIST`、`$ARTIFACT_PROPERTY_LIST`、`$PIPE_REPO_ARTIFACTORY_REPORT` | [guide](REPO_GET_ARTIFACT_INVENTORY_TOOL@v1.0.0/guide.md) |
| `REPO_IMAGE_MERGE@v1.0.0` | 镜像合并 | 合并镜像必须提前打好{IMAGE}-arm和NULL-amd镜像才能合并；运行环境：主机 | [guide](REPO_IMAGE_MERGE@v1.0.0/guide.md) |
| `REPO_PRODUCT_MOVE_TOOL@v1.0.0` | 制品晋级 | 提供制品晋级能力；运行环境：原生任务；产出 `$PIPE_MOVE_ARTIFACT_LIST` | [guide](REPO_PRODUCT_MOVE_TOOL@v1.0.0/guide.md) |
| `RUBY_CODE_SCANNER@v1.0.0` | Ruby代码扫描 | 提供Ruby代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](RUBY_CODE_SCANNER@v1.0.0/guide.md) |
| `RUST_CODE_SCANNER@v1.0.0` | Rust代码扫描 | 提供Rust代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](RUST_CODE_SCANNER@v1.0.0/guide.md) |
| `SHELL_COMMAND_EXECUTE_TOOL@v1.0.0` | Shell命令执行 | 在流水线容器中执行 Shell 命令；运行环境：主机 | [guide](SHELL_COMMAND_EXECUTE_TOOL@v1.0.0/guide.md) |
| `SWIFT_CODE_SCANNER@v1.0.0` | Swift 代码扫描 | 对 Swift 代码进行静态扫描与质量检查；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](SWIFT_CODE_SCANNER@v1.0.0/guide.md) |
| `TEAM_CHART_DEPLOY_BANANA_TOOL@v1.0.0` | Team-Chart发布至香蕉 | 修改镜像信息，完全使用番茄镜像；运行环境：K8S 容器 | [guide](TEAM_CHART_DEPLOY_BANANA_TOOL@v1.0.0/guide.md) |
| `TEAM_VERSION_INTEGRATION_TOOL@v1.0.0` | Team版本集成 | 支持在执行时选择Team中的版本信息；运行环境：原生任务；产出 `$IPIPE_TEAM_VERSION_LINK` | [guide](TEAM_VERSION_INTEGRATION_TOOL@v1.0.0/guide.md) |
| `TRIGGER_PIPELINE_TOOL@v1.0.0` | 触发流水线 | 触发执行另一条流水线；运行环境：原生任务 | [guide](TRIGGER_PIPELINE_TOOL@v1.0.0/guide.md) |
| `TYPESCRIPT_CODE_SCANNER@v1.0.0` | TypeScript代码扫描 | 对 TypeScript 代码进行静态扫描与质量检查；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](TYPESCRIPT_CODE_SCANNER@v1.0.0/guide.md) |
| `VUE2_CODE_SCANNER@v1.0.0` | Vue代码扫描 | 对 Vue2 代码进行静态扫描与质量检查；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](VUE2_CODE_SCANNER@v1.0.0/guide.md) |
| `VUE3_CODE_SCANNER@v1.0.0` | Vue代码扫描 | 提供 Vue3 代码扫描能力；运行环境：原生任务；产出 `$PLUGIN_SCAN_RESULT` | [guide](VUE3_CODE_SCANNER@v1.0.0/guide.md) |
| `WINDOWS_BAT_EXECUTE_TOOL@v1.0.0` | BAT 命令执行 | 执行「BAT 命令执行」；运行环境：主机 | [guide](WINDOWS_BAT_EXECUTE_TOOL@v1.0.0/guide.md) |
| `WINDOWS_HOST_COMPILATION_BUILD@v1.0.0` | Windows主机编译 | windows主机编译；运行环境：主机；支持配置构建物产出（默认 AGILE_PRODUCT_PATH）；含代码拉取，路径相对仓库根目录；产出 `$AGILE_PRODUCT_PATH` | [guide](WINDOWS_HOST_COMPILATION_BUILD@v1.0.0/guide.md) |
| `WINDOWS_HOST_SCRIPT@v1.0.0` | 脚本执行 | 在 Windows 主机上执行脚本；运行环境：主机 | [guide](WINDOWS_HOST_SCRIPT@v1.0.0/guide.md) |

---

索引由仓库根 `scripts/gen_plugin_index.py` 根据各 `guide.md` 与 `scripts/new-job-center/data/parsed`（可选）自动生成；维护后请重新运行该脚本。
