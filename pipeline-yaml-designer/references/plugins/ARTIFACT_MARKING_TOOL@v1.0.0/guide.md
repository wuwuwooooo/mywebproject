---
solutionId: sol-artifact_marking_tool-20260708
plugin: ARTIFACT_MARKING_TOOL@v1.0.0
pluginName: 制品标记
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 制品
  - artifact
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**制品标记**（`ARTIFACT_MARKING_TOOL@v1.0.0`）流水线插件，用于 制品标记 相关任务。

补充：运行环境 NATIVE。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| pluginTagContent | 标记内容；提示：例如：标记版本信息，version 1.0.0，标记物，标记内容支持${}变量的获取；JSON 结构 | ArrayItems（数组列表） | 无联动条件（始终显示）；含自定义校验 | 是 | [] |
| pluginTagItem | 标记物；占位：请输入标记物；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | 无 |
| systemCertificate | 选择凭证；凭证类型：JFROG_ARTIFACTORY；JSON 结构 | AddCertificateSelect（凭证选择） | 无联动条件（始终显示）；须选择有效凭证 | 是 | {"id": "", "type": "JFROG_ARTIFACTORY"} |

> **嵌套参数说明**：`systemCertificate` 为对象，子字段：`id`（凭证标识）、`type`（凭证类型，如 `JFROG_ARTIFACTORY`、`DOCKER_REGISTRY`）。

## 输出参数说明

| 参数名 | 类型 | 说明 | 下游引用 |
|--------|------|------|----------|
| `PLUGIN_ARTIFACT_TABLE_DATA` | string | 插件输出参数 | `${PLUGIN_ARTIFACT_TABLE_DATA}` |

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 同一参数可填具体 URL/路径，也可引用上游制品或镜像输出地址。
5. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：标记内容 JSON 格式错误

【现象】
任务失败，日志提示 `pluginTagContent` 解析失败或格式非法。

【原因】
- `pluginTagContent` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `pluginTagContent`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。

### 问题二：标记物 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `pluginTagItem` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `pluginTagItem` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题三：选择凭证 JSON 格式错误

【现象】
任务失败，日志提示 `systemCertificate` 解析失败或格式非法。

【原因】
- `systemCertificate` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `systemCertificate`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。
