---
solutionId: sol-application_relation_proxima_version-20260708
plugin: APPLICATION_RELATION_PROXIMA_VERSION@v1.0.0
pluginName: 关联Proxima版本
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

**关联Proxima版本**（`APPLICATION_RELATION_PROXIMA_VERSION@v1.0.0`）流水线插件，用于 关联Proxima版本 相关任务。

补充：运行环境 KUBERNETES。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|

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
