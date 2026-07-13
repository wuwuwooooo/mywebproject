---
solutionId: sol-ruby_code_scanner-20260708
plugin: RUBY_CODE_SCANNER@v1.0.0
pluginName: Ruby代码扫描
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 代码扫描
  - scan
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**Ruby代码扫描**（`RUBY_CODE_SCANNER@v1.0.0`）流水线插件，用于 Ruby代码扫描 相关任务。

补充：运行环境 NATIVE。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| codeScan | CodeScan；JSON 结构 | CodeScan（代码扫描配置） | 无联动条件（始终显示）；含自定义校验 | 否 | {"scanType": 1, "scanLevel": 3, "scanScheme": null, "scanOnlyPaths": [], "exclusionPaths": [], "baselineEnabled": 0} |

## 输出参数说明

| 参数名 | 类型 | 说明 | 下游引用 |
|--------|------|------|----------|
| `PLUGIN_SCAN_RESULT` | string | 插件输出参数 | `${PLUGIN_SCAN_RESULT}` |

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：CodeScan JSON 格式错误

【现象】
任务失败，日志提示 `codeScan` 解析失败或格式非法。

【原因】
- `codeScan` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `codeScan`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。
