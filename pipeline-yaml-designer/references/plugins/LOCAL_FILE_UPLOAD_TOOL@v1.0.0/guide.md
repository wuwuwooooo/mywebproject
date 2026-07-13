---
solutionId: sol-local_file_upload_tool-20260708
plugin: LOCAL_FILE_UPLOAD_TOOL@v1.0.0
pluginName: 本地文件上传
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

**本地文件上传**（`LOCAL_FILE_UPLOAD_TOOL@v1.0.0`）流水线插件，用于 本地文件上传 相关任务。

补充：运行环境 NATIVE。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| fileUpload | FileUpload | FileUpload（文件上传） | 无联动条件（始终显示）；含自定义校验 | 否 | 无 |

## 输出参数说明

| 参数名 | 类型 | 说明 | 下游引用 |
|--------|------|------|----------|
| `current_upload_user` | string | 插件输出参数 | `${current_upload_user}` |
| `file_list` | string | 插件输出参数 | `${file_list}` |

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：FileUpload 配置不当

【现象】
任务结果与预期不符，或与 `fileUpload` 相关的步骤未生效。

【原因】
- `fileUpload` 填写值不符合插件预期。
- 使用了错误的默认值。

【解决】
1. 核对「用户参数清单」中 `fileUpload` 的说明。
2. 按说明修正取值或默认值。
