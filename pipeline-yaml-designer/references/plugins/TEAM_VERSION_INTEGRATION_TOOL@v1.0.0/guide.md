---
solutionId: sol-team_version_integration_tool-20260708
plugin: TEAM_VERSION_INTEGRATION_TOOL@v1.0.0
pluginName: Team版本集成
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

**Team版本集成**（`TEAM_VERSION_INTEGRATION_TOOL@v1.0.0`）流水线插件，用于 Team版本集成 相关任务。

补充：运行环境 NATIVE。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| projectInfo | 所属项目；提示：请选择所属项目；选项由远程接口加载 | RemoteSelect（远程下拉选择） | 无联动条件（始终显示） | 是 | 无 |
| multiVersionState | 选择多版本集成 | Switch（开关） | 无联动条件（始终显示） | 否 | False |

## 输出参数说明

| 参数名 | 类型 | 说明 | 下游引用 |
|--------|------|------|----------|
| `IPIPE_TEAM_VERSION_LINK` | string | 插件输出参数 | `${IPIPE_TEAM_VERSION_LINK}` |

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：所属项目 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `projectInfo`（所属项目）。

【原因】
- 必填参数 `projectInfo` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `projectInfo`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `projectInfo`。
3. 对照「用户参数清单」中该参数的说明填写。

### 问题二：选择多版本集成 配置不当

【现象】
任务结果与预期不符，或与 `multiVersionState` 相关的步骤未生效。

【原因】
- `multiVersionState` 填写值不符合插件预期。
- 使用了错误的默认值。

【解决】
1. 核对「用户参数清单」中 `multiVersionState` 的说明。
2. 按说明修正取值或默认值。
