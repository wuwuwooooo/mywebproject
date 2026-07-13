---
solutionId: sol-jenkins_pipeline_trigger_tool-20260708
plugin: JENKINS_PIPELINE_TRIGGER_TOOL@v1.0.0
pluginName: Jenkins流水线触发
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 触发
  - trigger
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**Jenkins流水线触发**（`JENKINS_PIPELINE_TRIGGER_TOOL@v1.0.0`）流水线插件，用于 Jenkins流水线触发 相关任务。

补充：运行环境 NATIVE。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| systemCertificate | Jenkins 凭证；凭证类型：JENKINS；JSON 结构 | AddCertificateSelect（凭证选择） | 无联动条件（始终显示）；须选择有效凭证 | 是 | {"id": "", "type": "JFROG_ARTIFACTORY"} |
| jenkinsJobName | Job 名称；提示：触发的 Jenkins Job 的名字；选项由远程接口加载 | RemoteSelect（远程下拉选择） | 无联动条件（始终显示） | 否 | 无 |
| jenkinsParams | 构建参数；提示：当 Jenkins 任务设置了参数化构建过程时，可以从这里添加流水线参数进行构建；JSON 结构 | ArrayItems（数组列表） | 无联动条件（始终显示） | 否 | [] |

> **嵌套参数说明**：`systemCertificate` 为对象，子字段：`id`（凭证标识）、`type`（凭证类型，如 `JFROG_ARTIFACTORY`、`DOCKER_REGISTRY`）。

## 输出参数说明

| 参数名 | 类型 | 说明 | 下游引用 |
|--------|------|------|----------|
| `JENKINS_CONSOLE_URL` | string | 插件输出参数 | `${JENKINS_CONSOLE_URL}` |

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：Jenkins 凭证 JSON 格式错误

【现象】
任务失败，日志提示 `systemCertificate` 解析失败或格式非法。

【原因】
- `systemCertificate` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `systemCertificate`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。

### 问题二：构建参数 JSON 格式错误

【现象】
任务失败，日志提示 `jenkinsParams` 解析失败或格式非法。

【原因】
- `jenkinsParams` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `jenkinsParams`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。

### 问题三：Job 名称 配置不当

【现象】
任务结果与预期不符，或与 `jenkinsJobName` 相关的步骤未生效。

【原因】
- `jenkinsJobName` 填写值不符合插件预期。
- 使用了错误的默认值。

【解决】
1. 核对「用户参数清单」中 `jenkinsJobName` 的说明。
2. 按说明修正取值或默认值。
