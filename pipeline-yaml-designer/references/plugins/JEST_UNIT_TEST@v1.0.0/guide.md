---
solutionId: sol-jest_unit_test-20260708
plugin: JEST_UNIT_TEST@v1.0.0
pluginName: Jest单元测试
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 测试
  - test
  - 单元测试
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**Jest单元测试**（`JEST_UNIT_TEST@v1.0.0`）流水线插件，用于 Jest单元测试 相关任务。

补充：含代码拉取步骤，路径类参数相对于代码库根目录；运行环境 KUBERNETES。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| command | 测试命令；提示：测试命令为用户自定义测试命令，命令执行目录为代码库根路径，支持 ${参数Key} 获取环境变量 | MonacoEditor（代码编辑器） | 无联动条件（始终显示） | 是 | set -ex 
# 在这里输入测试命令
npm install && npm run test |
| pluginNodeVersion | Node.js 版本；提示：使用 Nodejs 云端单元测试并进行质量关卡配置；占位：请选择Node.js版本；选项由远程接口加载 | RemoteSelect（远程下拉选择） | 无联动条件（始终显示） | 是 | 16.18.0 |
| pluginNodejsReportIndex | 测试报告入口文件；提示：测试报告入口文件为测试报告入口文件名称，例如index.html；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | mochawesome.html |
| pluginNodejsReportPath | 测试报告目录；提示：测试报告目录为测试命令执行后生成的测试报告所在目录，例如report；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 是 | mochawesome-report |
| pluginJestReportFile | 覆盖率报告文件；提示：覆盖率报告文件为测试命令执行后生成的覆盖率报告json所在文件路径，例如coverage-summary.json；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 否 | coverage-summary.json |
| pluginJestReportIndex | 覆盖率报告入口文件；提示：覆盖率报告入口文件为覆盖率报告入口文件名称，例如lcov-report/index.html；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 否 | lcov-report/index.html |
| pluginJestReportPath | 覆盖率报告目录；提示：覆盖率报告目录为测试命令执行后生成的覆盖率报告所在目录，例如coverage；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 否 | coverage |
| pluginNodejsRedLines | 质量门禁；JSON 结构 | QualityFields（质量门禁字段） | 无联动条件（始终显示）；含自定义校验 | 否 | [] |
| pluginNodejsReportFile | 测试报告文件；提示：测试报告文件为 json 测试报告文件名称，例如 report.json；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 否 | mochawesome-report.json |

## 输出参数说明

| 参数名 | 类型 | 说明 | 下游引用 |
|--------|------|------|----------|
| `PLUGIN_JEST_COVERAGE_STATS` | string | 插件输出参数 | `${PLUGIN_JEST_COVERAGE_STATS}` |
| `PLUGIN_JEST_TEST_STATS` | string | 插件输出参数 | `${PLUGIN_JEST_TEST_STATS}` |
| `PLUGIN_JEST_TEST_STATUS` | string | 插件输出参数 | `${PLUGIN_JEST_TEST_STATUS}` |

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 同一参数可填具体 URL/路径，也可引用上游制品或镜像输出地址。
5. 插件包含代码拉取步骤，路径类参数均相对于代码库根目录。
6. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：测试报告入口文件 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `pluginNodejsReportIndex` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `pluginNodejsReportIndex` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题二：测试报告目录 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `pluginNodejsReportPath` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `pluginNodejsReportPath` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题三：测试命令 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `command`（测试命令）。

【原因】
- 必填参数 `command` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `command`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `command`。
3. 对照「用户参数清单」中该参数的说明填写。
