---
solutionId: sol-team_chart_deploy_banana_tool-20260708
plugin: TEAM_CHART_DEPLOY_BANANA_TOOL@v1.0.0
pluginName: Team-Chart发布至香蕉
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 部署
  - deploy
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**Team-Chart发布至香蕉**（`TEAM_CHART_DEPLOY_BANANA_TOOL@v1.0.0`）流水线插件，用于 Team-Chart发布至香蕉 相关任务。

补充：运行环境 KUBERNETES。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| Action | Action；选项：install（`install`）、upgrade（`upgrade`）、delete（`delete`） | Select（下拉选择） | 无隐藏联动（作为控制项，选项见说明列） | 是 | upgrade |
| ChartURL | ChartURL；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | ${IPIPE_CHART_PATH} |
| Namespace | Namespace；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | 无 |
| ReleaseName | ReleaseName；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 否 | 无 |

## 输出参数说明

该插件未在 formConfig 中声明固定输出字段。

下游步骤可通过 `${参数名}` 引用上述输出（以实际运行日志为准）。

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 同一参数可填具体 URL/路径，也可引用上游制品或镜像输出地址。
5. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：ChartURL 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `ChartURL` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `ChartURL` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题二：Namespace 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `Namespace` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `Namespace` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题三：Action 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `Action`（Action）。

【原因】
- 必填参数 `Action` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `Action`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `Action`。
3. 对照「用户参数清单」中该参数的说明填写。
