---
solutionId: sol-java_maven_build-20260708
plugin: JAVA_MAVEN_BUILD@v1.0.0
pluginName: Maven构建
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 构建
  - build
  - maven
  - java
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**Maven构建**（`JAVA_MAVEN_BUILD@v1.0.0`）使用指定 JDK/Maven 版本执行 Maven 构建命令，适用于 Java 项目编译打包。

补充：含代码拉取步骤，路径类参数相对于代码库根目录；支持通过 `pluginArtifactBuildPath` 配置构建物产出（默认 `${AGILE_PRODUCT_PATH}`）；运行环境 KUBERNETES。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| command | 执行命令；提示：请输入执行命令 | MonacoEditor（代码编辑器） | 无联动条件（始终显示） | 是 | set -ex # 构建失败时，终止执行
# maven build default command
mvn -B clean package -Dmaven.test.skip=true -Dautoconfig.skip |
| pluginJavaVersion | JDK版本；选项由远程接口加载 | RemoteSelect（远程下拉选择） | 无联动条件（始终显示） | 是 | 8 |
| pluginMavenVersion | Maven版本；选项由远程接口加载 | RemoteSelect（远程下拉选择） | 无联动条件（始终显示） | 是 | 3.5.3 |
| systemCertificate | 仓库凭证；凭证类型：MAVEN；选项由远程接口加载；JSON 结构 | AddCertificateSelect（凭证选择） | 当 `pluginWorkspaceRepo` = Maven 私服凭证（`1`） 时显示；须选择有效凭证 | 是 | {"id": "", "type": "JFROG_ARTIFACTORY"} |
| pluginArtifactBuildPath | 构建物产出配置 | ArtifactBuild（构建物产出） | 无联动条件（始终显示）；含自定义校验 | 否 | []（未配置则跳过打包） |
| pluginWorkspaceMavenSettings | PrivateRepo；JSON 结构 | PrivateRepo（私有仓库配置） | 当 `pluginWorkspaceRepo` = 自定义（`2`） 时显示；含自定义校验 | 否 | [] |
| pluginWorkspaceRepo | 私有依赖仓库；选项：Maven 私服凭证（`1`）、自定义（`2`） | Radio.Group（单选组） | 无隐藏联动（作为控制项，选项见说明列） | 否 | 2 |

> **嵌套参数说明（pluginArtifactBuildPath）**：JSON 数组；每项 `name` 为**用户自定义**输出参数名（下游 `${name}` 引用；平台默认 AGILE_PRODUCT_PATH，可改为 PRODUCT 等）、`path`（必填）、`type`、`fullPath`、`id`（表单 UUID）。详见 [../../plugin-business-component-fields.md#artifactbuild](../../plugin-business-component-fields.md#artifactbuild)。

> **嵌套参数说明**：`systemCertificate` 为对象，子字段：`id`（凭证标识）、`type`（凭证类型，如 `JFROG_ARTIFACTORY`、`DOCKER_REGISTRY`）。

## 输出参数说明

本插件含 **ARTIFACT_PACKAGER** 制品打包步骤。在 `pluginArtifactBuildPath` 中配置的 `name` 即为输出参数名：

| 输出参数 | 说明 | 下游引用 |
|----------|------|----------|
| `${name}` | 由 `pluginArtifactBuildPath[].name` 决定，默认 `AGILE_PRODUCT_PATH` | 如 `${AGILE_PRODUCT_PATH}`（与 name 一致） |
| `${name}_SIZE`（可能存在） | 制品大小辅助信息 | 如 `${AGILE_PRODUCT_PATH_SIZE}` |

配置格式与 path 语义见 [../../plugin-business-component-fields.md#artifactbuild](../../plugin-business-component-fields.md#artifactbuild)。未配置 `pluginArtifactBuildPath` 时跳过打包。

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 插件包含代码拉取步骤，路径类参数均相对于代码库根目录。
5. 可通过 `pluginArtifactBuildPath` 配置构建物产出，默认 `name: AGILE_PRODUCT_PATH`，语义见 [../../plugin-business-component-fields.md#artifactbuild](../../plugin-business-component-fields.md#artifactbuild)。
6. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：构建物产出 path 不存在或 JSON 格式错误

【现象】
打包步骤失败，日志出现 `package directory or file does not exist`、`artifact configuration parsing failed` 或 `no valid packaging paths`。

【原因】
- `path` 配置的目录/文件在构建后不存在（本插件常见输出：target/）。
- `pluginArtifactBuildPath` 不是合法 JSON 数组，或 `path` 写成了字符串。
- 误将本参数当作 `${{...}}` 上游引用填写。
- 下游引用了错误的 name（与上游 `pluginArtifactBuildPath[].name` 不一致）。

【解决】
1. 确认构建命令已成功产出，再配置 `path`（如 `target/`）。
2. 使用 JSON 数组结构，每项含自定义 `name`、`path`、`type`、`fullPath`。
3. 本参数填结构化配置；下游引用 `${name}`，name 与上游配置完全一致。
4. 详见 [../../plugin-business-component-fields.md#artifactbuild](../../plugin-business-component-fields.md#artifactbuild)。

### 问题二：仓库凭证 JSON 格式错误

【现象】
任务失败，日志提示 `systemCertificate` 解析失败或格式非法。

【原因】
- `systemCertificate` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `systemCertificate`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。

### 问题三：执行命令 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `command`（执行命令）。

【原因】
- 必填参数 `command` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `command`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `command`。
3. 对照「用户参数清单」中该参数的说明填写。
