---
solutionId: sol-linux_host_compilation_build-20260708
plugin: LINUX_HOST_COMPILATION_BUILD@v1.0.0
pluginName: 主机编译
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 构建
  - build
  - linux
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**主机编译**（`LINUX_HOST_COMPILATION_BUILD@v1.0.0`）流水线插件，用于 主机编译 相关任务。

补充：含代码拉取步骤，路径类参数相对于代码库根目录；支持通过 `pluginArtifactBuildPath` 配置构建物产出（默认 `${AGILE_PRODUCT_PATH}`）；运行环境 MACHINE。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| command | 执行命令 | MonacoEditor（代码编辑器） | 无联动条件（始终显示） | 是 | 无 |
| executeType | 执行方式；选项：命令执行（`COMMAND`）、容器执行（`CONTAINER`） | Select（下拉选择） | 无隐藏联动（作为控制项，选项见说明列） | 是 | COMMAND |
| imagePath | 镜像地址；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 当 `executeType` = 容器执行（`CONTAINER`） 时显示 | 是 | 无 |
| hostSelection | 主机选择；JSON 结构 | TreeSelectShell（Shell 主机选择） | 无联动条件（始终显示） | 否 | {"agentInfos": [], "implementation": 1} |
| pluginArtifactBuildPath | 构建物产出配置 | ArtifactBuild（构建物产出） | 无联动条件（始终显示）；含自定义校验 | 否 | []（未配置则跳过打包） |

> **嵌套参数说明（pluginArtifactBuildPath）**：JSON 数组；每项 `name` 为**用户自定义**输出参数名（下游 `${name}` 引用；平台默认 AGILE_PRODUCT_PATH，可改为 PRODUCT 等）、`path`（必填）、`type`、`fullPath`、`id`（表单 UUID）。详见 [../../plugin-business-component-fields.md#artifactbuild](../../plugin-business-component-fields.md#artifactbuild)。

## 输出参数说明

本插件含 **ARTIFACT_PACKAGER** 制品打包步骤。在 `pluginArtifactBuildPath` 中配置的 `name` 即为输出参数名：

| 输出参数 | 说明 | 下游引用 |
|----------|------|----------|
| `${name}` | 由 `pluginArtifactBuildPath[].name` 决定，默认 `AGILE_PRODUCT_PATH` | 如 `${AGILE_PRODUCT_PATH}`（与 name 一致） |
| `${name}_SIZE`（可能存在） | 制品大小辅助信息 | 如 `${AGILE_PRODUCT_PATH_SIZE}` |

配置格式与 path 语义见 [../../plugin-business-component-fields.md#artifactbuild](../../plugin-business-component-fields.md#artifactbuild)。未配置 `pluginArtifactBuildPath` 时跳过打包。

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 同一参数可填具体 URL/路径，也可引用上游制品或镜像输出地址。
5. 插件包含代码拉取步骤，路径类参数均相对于代码库根目录。
6. 可通过 `pluginArtifactBuildPath` 配置构建物产出，默认 `name: AGILE_PRODUCT_PATH`，语义见 [../../plugin-business-component-fields.md#artifactbuild](../../plugin-business-component-fields.md#artifactbuild)。
7. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：构建物产出 path 不存在或 JSON 格式错误

【现象】
打包步骤失败，日志出现 `package directory or file does not exist`、`artifact configuration parsing failed` 或 `no valid packaging paths`。

【原因】
- `path` 配置的目录/文件在构建后不存在（本插件常见输出：output/）。
- `pluginArtifactBuildPath` 不是合法 JSON 数组，或 `path` 写成了字符串。
- 误将本参数当作 `${{...}}` 上游引用填写。
- 下游引用了错误的 name（与上游 `pluginArtifactBuildPath[].name` 不一致）。

【解决】
1. 确认构建命令已成功产出，再配置 `path`（如 `output/`）。
2. 使用 JSON 数组结构，每项含自定义 `name`、`path`、`type`、`fullPath`。
3. 本参数填结构化配置；下游引用 `${name}`，name 与上游配置完全一致。
4. 详见 [../../plugin-business-component-fields.md#artifactbuild](../../plugin-business-component-fields.md#artifactbuild)。

### 问题二：镜像地址 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `imagePath` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `imagePath` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题三：执行方式 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `executeType`（执行方式）。

【原因】
- 必填参数 `executeType` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `executeType`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `executeType`。
3. 对照「用户参数清单」中该参数的说明填写。
