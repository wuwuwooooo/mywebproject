---
solutionId: sol-image_build-20260708
plugin: IMAGE_BUILD@v1.0.0
pluginName: 镜像构建
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 构建
  - build
  - 镜像
  - docker
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**镜像构建**（`IMAGE_BUILD@v1.0.0`）基于 Dockerfile 构建容器镜像并推送到镜像仓库。

补充：含代码拉取步骤，路径类参数相对于代码库根目录；运行环境 KUBERNETES。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| authMethod | 认证方式；选项：仓库凭证（`1`）、账号密码（`2`） | Radio.Group（单选组） | 无隐藏联动（作为控制项，选项见说明列） | 是 | 1 |
| dockerImageName | 镜像名称；提示：支持固定字符串和参数, 镜像项目路径，例如 ubuntu/prod；占位：请输入镜像名称，例如 ubuntu；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | 无 |
| dockerImageVersion | 镜像标签；提示：支持固定参数例如1.0，或者参数例如release-${AGILE_PIPELINE_ BUILD _NUMBER}；占位：请输入镜像标签；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | 无 |
| dockerfilePath | Dockerfile路径；提示：Dockerfile 路径为Dockerfile相对于代码库根目录所在路径，如 META/config/Dockerfile或Dockerfile；占位：请输入 Dockerfile 文件位置，例如：./Dockerfile；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | 无 |
| processorType | 镜像架构；提示：支持构建多架构类型镜像，拉取时根据主机架构自动拉取对应架构镜像。；占位：请选择镜像架构；选项：amd64（`amd64`）、arm64（`arm64`） | Select（下拉选择） | 无隐藏联动（作为控制项，选项见说明列） | 是 | [] |
| systemCertificate | 仓库凭证；凭证类型：DOCKER_REGISTRY；JSON 结构 | AddCertificateSelect（凭证选择） | 当 `authMethod` = 仓库凭证（`1`） 时显示；须选择有效凭证 | 是 | {"id": "", "type": "DOCKER_REGISTRY"} |
| systemCertificateDockerRegistry | 镜像仓库地址；占位：请输入镜像仓库地址；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 当 `authMethod` = 账号密码（`2`） 时显示 | 是 | 无 |
| systemCertificatePassword | 镜像仓库密码；占位：请输入镜像仓库密码；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 当 `authMethod` = 账号密码（`2`） 时显示 | 是 | 无 |
| systemCertificateUsername | 镜像仓库用户名；占位：请输入镜像仓库用户名；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 当 `authMethod` = 账号密码（`2`） 时显示 | 是 | 无 |
| agileProductPath | 构建物地址；提示：构建物地址为编译构建阶段产出的制品文件下载地址，无制品时可为空，支持自定义地址，例如 http://xxx。也支持自定义环境变量，例如${xxx}；占位：请输入构建物地址，可以填写之前步骤的产物，例如 ${OUTPUT}；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 否 | 无 |
| customImageParamName | 产物唯一标识；提示：流水线后续的任务中可通过唯一标识作为参数引用镜像；占位：唯一标识，后续任务可通过该表示进行引用；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 否 | 无 |
| dockerCache | Docker缓存；提示：不使用缓存，docker build 将使用 --no-cache=true 参数进行镜像构建 | Switch（开关） | 无联动条件（始终显示） | 否 | False |
| imageSetValues | 扩展参数；提示：向 Dockerfile 中定义的 ARG 变量传值 1、同一参数可以多次指定, 最后的值优先级最高 2、参数通过AGILE_COMPILE_BRANCH=${AGILE_COMPILE_BRANCH}的形式指定，AGILE_COMPILE_BRANCH为参数名，${AGILE_COMPILE_BRANCH}为参数值；JSON 结构 | ArrayItems（数组列表） | 无联动条件（始终显示） | 否 | [] |

> **嵌套参数说明**：`systemCertificate` 为对象，子字段：`id`（凭证标识）、`type`（凭证类型，`DOCKER_REGISTRY`）。

> **嵌套参数说明**：`imageSetValues` 为 JSON 数组，每个元素包含 `param`（ARG 名）和 `value`（ARG 值，可写 `${变量}`）。

## 输出参数说明

该插件未在 formConfig 中声明固定输出字段。

可能通过用户配置字段产生动态输出，例如：
- `${customImageParamName}`：由 `customImageParamName` 指定的输出参数名

下游步骤可通过 `${参数名}` 引用上述输出（以实际运行日志为准）。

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

### 问题一：镜像名称 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `dockerImageName` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `dockerImageName` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题二：镜像标签 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `dockerImageVersion` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `dockerImageVersion` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题三：Dockerfile路径 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `dockerfilePath` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `dockerfilePath` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。
