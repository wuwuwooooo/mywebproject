---
solutionId: sol-embedded_power_control_tool-20260708
plugin: EMBEDDED_POWER_CONTROL_TOOL@v1.0.0
pluginName: 嵌入式电源控制
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**嵌入式电源控制**（`EMBEDDED_POWER_CONTROL_TOOL@v1.0.0`）流水线插件，用于 嵌入式电源控制 相关任务。

补充：运行环境 NATIVE。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| boardId | 开发板；提示：用于执行上下电的开发板；占位：请选择开发板；选项由远程接口加载 | RemoteSelect（远程下拉选择） | 无联动条件（始终显示） | 是 | 无 |
| switchType | 开发板上下电控制；选项：上电（`on`）、下电（`off`）、状态反转（`reverse`） | Radio.Group（单选组） | 无隐藏联动（作为控制项，选项见说明列） | 是 | reverse |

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

### 问题一：开发板上下电控制 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `switchType`（开发板上下电控制）。

【原因】
- 必填参数 `switchType` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `switchType`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `switchType`。
3. 对照「用户参数清单」中该参数的说明填写。

### 问题二：开发板 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `boardId`（开发板）。

【原因】
- 必填参数 `boardId` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `boardId`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `boardId`。
3. 对照「用户参数清单」中该参数的说明填写。
