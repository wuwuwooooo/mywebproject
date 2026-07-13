---
solutionId: sol-trigger_pipeline_tool-20260708
plugin: TRIGGER_PIPELINE_TOOL@v1.0.0
pluginName: 触发流水线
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

**触发流水线**（`TRIGGER_PIPELINE_TOOL@v1.0.0`）流水线插件，用于 触发流水线 相关任务。

补充：运行环境 NATIVE。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| pipeline | 流水线；占位：请选择流水线；选项由远程接口加载 | RemoteSelect（远程下拉选择） | 无联动条件（始终显示） | 是 | 无 |
| project | 所属项目；占位：请选择所属项目；选项由远程接口加载 | RemoteSelect（远程下拉选择） | 无联动条件（始终显示） | 是 | 无 |
| triggerParamsBody | 触发参数；提示：下游流水线需配置全局参数接收, key 代表参数名,value代表参数值；JSON 结构 | ArrayItems（数组列表） | 无联动条件（始终显示） | 否 | [] |

## 输出参数说明

该插件未在 formConfig 中声明固定输出字段。

下游步骤可通过 `${参数名}` 引用上述输出（以实际运行日志为准）。

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：流水线 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `pipeline`（流水线）。

【原因】
- 必填参数 `pipeline` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `pipeline`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `pipeline`。
3. 对照「用户参数清单」中该参数的说明填写。

### 问题二：所属项目 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `project`（所属项目）。

【原因】
- 必填参数 `project` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `project`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `project`。
3. 对照「用户参数清单」中该参数的说明填写。

### 问题三：触发参数 JSON 格式错误

【现象】
任务失败，日志提示 `triggerParamsBody` 解析失败或格式非法。

【原因】
- `triggerParamsBody` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `triggerParamsBody`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。
