---
solutionId: sol-image_tag_tool-20260708
plugin: IMAGE_TAG_TOOL@v1.0.0
pluginName: 镜像Tag
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 镜像
  - docker
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**镜像Tag**（`IMAGE_TAG_TOOL@v1.0.0`）流水线插件，用于 镜像Tag 相关任务。

补充：运行环境 KUBERNETES。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| authMethod | 认证类型；提示：仓库认证类型，当前仅支持单仓库；选项：凭证（`cert`）、用户密码（`passwd`）、无认证（`none`） | Radio.Group（单选组） | 无隐藏联动（作为控制项，选项见说明列） | 是 | cert |
| sourceImage | 源镜像；提示：完整镜像名称，例如 docker.io/ubuntu:2026；占位：完整镜像名称，例如 docker.io/ubuntu:2026；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | 无 |
| systemCertificate | 选择凭证；凭证类型：DOCKER_REGISTRY；选项由远程接口加载；JSON 结构 | AddCertificateSelect（凭证选择） | 当 `authMethod` = 凭证（`cert`） 时显示；须选择有效凭证 | 是 | {"id": "", "type": "JFROG_ARTIFACTORY"} |
| systemCertificateDockerRegistry | 仓库地址；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 当 `authMethod` = 用户密码（`passwd`） 时显示 | 是 | 无 |
| systemCertificatePassword | 密码；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 当 `authMethod` = 用户密码（`passwd`） 时显示 | 是 | 无 |
| systemCertificateUsername | 用户名；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 当 `authMethod` = 用户密码（`passwd`） 时显示 | 是 | 无 |
| targetImage | 目标镜像；提示：重命名 TAG 后的完整镜像名称，例如 docker.io/ubuntu:2026-retag；占位：重命名 TAG 后的完整镜像名称，例如 docker.io/ubuntu:2026-retag；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | 无 |

> **嵌套参数说明**：`systemCertificate` 为对象，子字段：`id`（凭证标识）、`type`（凭证类型，如 `JFROG_ARTIFACTORY`、`DOCKER_REGISTRY`）。

## 输出参数说明

该插件未在 formConfig 中声明固定输出字段。

下游步骤可通过 `${参数名}` 引用上述输出（以实际运行日志为准）。

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 同一参数可填具体 URL/路径，也可引用上游制品或镜像输出地址。
5. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：源镜像 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `sourceImage` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `sourceImage` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题二：选择凭证 JSON 格式错误

【现象】
任务失败，日志提示 `systemCertificate` 解析失败或格式非法。

【原因】
- `systemCertificate` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `systemCertificate`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。

### 问题三：仓库地址 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `systemCertificateDockerRegistry` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `systemCertificateDockerRegistry` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。
