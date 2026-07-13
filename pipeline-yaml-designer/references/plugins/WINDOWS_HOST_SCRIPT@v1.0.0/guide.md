---
solutionId: sol-windows_host_script-20260708
plugin: WINDOWS_HOST_SCRIPT@v1.0.0
pluginName: 脚本执行
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - windows
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**脚本执行**（`WINDOWS_HOST_SCRIPT@v1.0.0`）流水线插件，用于 脚本执行 相关任务。

补充：运行环境 MACHINE。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| command | 脚本内容 | MonacoEditor（代码编辑器） | 无联动条件（始终显示） | 是 | 无 |
| language | 脚本语言；选项：Python（`Python`）、Bat（`Bat`）、PowerShell（`PowerShell`）、Shell（`Shell`） | Select（下拉选择） | 无隐藏联动（作为控制项，选项见说明列） | 是 | 无 |
| artifacts | 产物上传；提示：支持配置多个产物信息，第一个字段为产物标识，如FILE_1，第二个字段为产物文件路径，如1.txt；JSON 结构 | ArrayItems（数组列表） | 无联动条件（始终显示） | 否 | [] |
| hostSelection | 主机选择；JSON 结构 | TreeSelectShell（Shell 主机选择） | 无联动条件（始终显示） | 否 | {"agentInfos": [], "implementation": "1"} |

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

### 问题一：脚本语言 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `language`（脚本语言）。

【原因】
- 必填参数 `language` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `language`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `language`。
3. 对照「用户参数清单」中该参数的说明填写。

### 问题二：脚本内容 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `command`（脚本内容）。

【原因】
- 必填参数 `command` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `command`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `command`。
3. 对照「用户参数清单」中该参数的说明填写。

### 问题三：产物上传 JSON 格式错误

【现象】
任务失败，日志提示 `artifacts` 解析失败或格式非法。

【原因】
- `artifacts` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `artifacts`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。
