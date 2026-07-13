---
solutionId: sol-jfrog_artifact_upload_tool-20260708
plugin: JFROG_ARTIFACT_UPLOAD_TOOL@v1.0.0
pluginName: JFrog制品上传
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 制品
  - artifact
  - jfrog
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**JFrog制品上传**（`JFROG_ARTIFACT_UPLOAD_TOOL@v1.0.0`）流水线插件，用于 JFrog制品上传 相关任务。

补充：运行环境 KUBERNETES。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| agileProductPath | 制品源；提示：请输入产物唯一标识；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | 无 |
| pluginArtifactEndpoint | JFrog地址；占位：请输入JFrog地址；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示）；含自定义校验 | 是 | 无 |
| pluginArtifactName | 制品库；占位：请输入制品库；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示）；含自定义校验 | 是 | 无 |
| pluginArtifactPassword | 密码；占位：请输入密码；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示）；含自定义校验 | 是 | 无 |
| pluginArtifactPath | 路径；占位：请输入路径；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示）；含自定义校验 | 是 | 无 |
| pluginArtifactProductName | 制品名称；提示：请输入制品名称；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示）；含自定义校验 | 是 | 无 |
| pluginArtifactUsername | 用户名；占位：请输入用户名；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示）；含自定义校验 | 是 | 无 |

## 输出参数说明

| 参数名 | 类型 | 说明 | 下游引用 |
|--------|------|------|----------|
| `PLUGIN_ARTIFACT_TASK_LINK` | string | 插件输出参数 | `${PLUGIN_ARTIFACT_TASK_LINK}` |
| `PLUGIN_ARTIFACT_TASK_INFO` | string | 插件输出参数 | `${PLUGIN_ARTIFACT_TASK_INFO}` |

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 同一参数可填具体 URL/路径，也可引用上游制品或镜像输出地址。
5. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：制品源 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `agileProductPath` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `agileProductPath` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题二：JFrog地址 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `pluginArtifactEndpoint` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `pluginArtifactEndpoint` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题三：制品库 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `pluginArtifactName` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `pluginArtifactName` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。
