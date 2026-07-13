---
solutionId: sol-dotnet_build-20260708
plugin: DOTNET_BUILD@v1.0.0
pluginName: DoNet构建
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 构建
  - build
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**DoNet构建**（`DOTNET_BUILD@v1.0.0`）使用 .NET SDK 执行构建命令。

补充：含代码拉取步骤，路径类参数相对于代码库根目录；支持通过 `pluginArtifactBuildPath` 配置构建物产出（默认 `${AGILE_PRODUCT_PATH}`）；运行环境 KUBERNETES。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| command | 执行命令；提示：构建命令为用户自定义构建命令，命令执行目录为代码库根路径，支持 ${参数Key} 获取环境变量 | MonacoEditor（代码编辑器） | 无联动条件（始终显示） | 是 | set -ex 
# input your command here
dotnet restore
dotnet publish -c Release -o out |
| dotnetVersion | .NET Core 版本号；提示：.NET Core 版本号；选项：3.1（`3.1`）、5.0（`5.0`）、6.0（`6.0`）、8.0（`8.0`） | Select（下拉选择） | 无隐藏联动（作为控制项，选项见说明列） | 是 | 3.1 |
| PLUGIN_ARTIFACT_BUILD_PATH | ArtifactBuild | ArtifactBuild（构建物产出） | 无联动条件（始终显示）；含自定义校验 | 否 | [] |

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
4. 插件包含代码拉取步骤，路径类参数均相对于代码库根目录。
5. 可通过 `pluginArtifactBuildPath` 配置构建物产出，默认 `name: AGILE_PRODUCT_PATH`，语义见 [../../plugin-business-component-fields.md#artifactbuild](../../plugin-business-component-fields.md#artifactbuild)。
6. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：.NET Core 版本号 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `dotnetVersion`（.NET Core 版本号）。

【原因】
- 必填参数 `dotnetVersion` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `dotnetVersion`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `dotnetVersion`。
3. 对照「用户参数清单」中该参数的说明填写。

### 问题二：执行命令 未配置或为空

【现象】
任务启动失败或执行报错，提示缺少 `command`（执行命令）。

【原因】
- 必填参数 `command` 未填写或值为空。
- 条件显示字段未在满足条件时补全。

【解决】
1. 在 `job.with` 中补充 `command`。
2. 若字段受其他参数控制显示，先设置依赖参数再填写 `command`。
3. 对照「用户参数清单」中该参数的说明填写。

### 问题三：ArtifactBuild 配置不当

【现象】
任务结果与预期不符，或与 `PLUGIN_ARTIFACT_BUILD_PATH` 相关的步骤未生效。

【原因】
- `PLUGIN_ARTIFACT_BUILD_PATH` 填写值不符合插件预期。
- 使用了错误的默认值。

【解决】
1. 核对「用户参数清单」中 `PLUGIN_ARTIFACT_BUILD_PATH` 的说明。
2. 按说明修正取值或默认值。
