---
solutionId: sol-jacoco_coverage_test-20260708
plugin: JACOCO_COVERAGE_TEST@v1.0.0
pluginName: Jacoco 覆盖率采集
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 测试
  - test
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**Jacoco 覆盖率采集**（`JACOCO_COVERAGE_TEST@v1.0.0`）流水线插件，用于 Jacoco 覆盖率采集 相关任务。

补充：含代码拉取步骤，路径类参数相对于代码库根目录；运行环境 KUBERNETES。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| command | 测试命令；提示：测试命令为用户自定义测试命令，命令执行目录为代码库根路径，支持 ${参数Key} 获取环境变量 | MonacoEditor（代码编辑器） | 无联动条件（始终显示） | 是 | set -ex
mvn test -Dmaven.test.failure.ignore=true |
| pluginJacocoCoverageBaseBranch | 基线分支/tag；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 当 `pluginJacocoCoverageCollectStrategy` = 增量（`2`） 时显示 | 是 | 无 |
| pluginJacocoCoverageBaseCommit | 基线commit；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 当 `pluginJacocoCoverageCollectStrategy` = 增量（`2`） 时显示 | 是 | 无 |
| pluginJacocoCoverageReportIndex | 测试报告入口文件；提示：覆盖率报告入口文件为覆盖率报告入口文件名称，例如lcov-report/index.html；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | index.html |
| pluginJacocoCoverageReportPath | 覆盖率报告入口文件；提示：覆盖率报告入口文件为覆盖率报告入口文件名称，例如lcov-report/index.html；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | ./target/site/jacoco |
| pluginJavaVersion | Java版本；选项由远程接口加载 | RemoteSelect（远程下拉选择） | 无联动条件（始终显示） | 是 | 8 |
| pluginMavenVersion | Maven版本；选项由远程接口加载 | RemoteSelect（远程下拉选择） | 无联动条件（始终显示） | 是 | 3.6.3 |
| systemCertificate | 选择凭证；凭证类型：MAVEN；JSON 结构 | AddCertificateSelect（凭证选择） | 当 `pluginWorkspaceRepo` = Maven 私服凭证（`1`） 时显示；须选择有效凭证 | 是 | {"id": "", "type": "JFROG_ARTIFACTORY"} |
| pluginJacocoCoverageCollectStrategy | 采集策略；提示：增量仅支持代码库、gitlab类型的源；选项：全量（`1`）、增量（`2`） | Radio.Group（单选组） | 无隐藏联动（作为控制项，选项见说明列） | 否 | 1 |
| pluginJacocoRedLines | 质量门禁；JSON 结构 | QualityFields（质量门禁字段） | 无联动条件（始终显示）；含自定义校验 | 否 | [] |
| pluginWorkspaceMavenSettings | PrivateRepo；JSON 结构 | PrivateRepo（私有仓库配置） | 当 `pluginWorkspaceRepo` = 自定义（`2`） 时显示；含自定义校验 | 否 | [] |
| pluginWorkspaceRepo | 私有依赖仓库；选项：Maven 私服凭证（`1`）、自定义（`2`） | Radio.Group（单选组） | 无隐藏联动（作为控制项，选项见说明列） | 否 | 2 |

> **嵌套参数说明**：`systemCertificate` 为对象，子字段：`id`（凭证标识）、`type`（凭证类型，如 `JFROG_ARTIFACTORY`、`DOCKER_REGISTRY`）。

## 输出参数说明

| 参数名 | 类型 | 说明 | 下游引用 |
|--------|------|------|----------|
| `PLUGIN_JACOCO_STATS` | string | 插件输出参数 | `${PLUGIN_JACOCO_STATS}` |

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 同一参数可填具体 URL/路径，也可引用上游制品或镜像输出地址。
5. 插件包含代码拉取步骤，路径类参数均相对于代码库根目录。
6. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：基线分支/tag 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `pluginJacocoCoverageBaseBranch` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `pluginJacocoCoverageBaseBranch` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题二：基线commit 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `pluginJacocoCoverageBaseCommit` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `pluginJacocoCoverageBaseCommit` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题三：测试报告入口文件 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `pluginJacocoCoverageReportIndex` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `pluginJacocoCoverageReportIndex` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。
