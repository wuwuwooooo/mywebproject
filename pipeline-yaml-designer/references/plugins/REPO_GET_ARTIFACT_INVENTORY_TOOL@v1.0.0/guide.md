---
solutionId: sol-repo_get_artifact_inventory_tool-20260708
plugin: REPO_GET_ARTIFACT_INVENTORY_TOOL@v1.0.0
pluginName: 获取制品清单
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 制品
  - artifact
  - 制品库
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**获取制品清单**（`REPO_GET_ARTIFACT_INVENTORY_TOOL@v1.0.0`）流水线插件，用于 获取制品清单 相关任务。

补充：运行环境 KUBERNETES。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| artifactProperty | 制品属性；JSON 结构 | ArrayItems（数组列表） | 无联动条件（始终显示）；含自定义校验 | 是 | [] |
| artifactRepository | 制品仓库；占位：请选择目标仓库；选项由远程接口加载；JSON 结构 | RepoRepositorySelect（制品库选择） | `certificateValue` 随 `repoCertificate` 联动 | 是 | [] |
| repoArtifactoryObject | 制品清单对象参数；提示：任务执行后可通过引用定义的参数名在后续部署任务中使用制品清单JSON；占位：请输入制品清单对象参数；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示）；含自定义校验 | 是 | PIPE_REPO_ARTIFACTORY_OBJECT |
| repoArtifactoryReport | 制品清单报告参数；提示：任务执行后可使用定义的参数名获得制品清单文本报告；占位：请输入制品清单报告参数；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示）；含自定义校验 | 是 | PIPE_REPO_ARTIFACTORY_REPORT |
| repoCertificate | RepoUrlInput；支持具体值或上游 `${参数名}` 引用；JSON 结构 | RepoUrlInput（制品地址输入） | 无联动条件（始终显示）；含自定义校验 | 否 | {"secret": "", "repoUrl": "", "password": "", "userName": "", "repoUrlType": "CERTIFICATE"} |

## 输出参数说明

| 参数名 | 类型 | 说明 | 下游引用 |
|--------|------|------|----------|
| `PIPE_REPO_ARTIFACTORY_LIST` | string | 插件输出参数 | `${PIPE_REPO_ARTIFACTORY_LIST}` |
| `ARTIFACT_PROPERTY_LIST` | string | 插件输出参数 | `${ARTIFACT_PROPERTY_LIST}` |
| `PIPE_REPO_ARTIFACTORY_REPORT` | string | 插件输出参数 | `${PIPE_REPO_ARTIFACTORY_REPORT}` |

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 同一参数可填具体 URL/路径，也可引用上游制品或镜像输出地址。
5. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：制品属性 JSON 格式错误

【现象】
任务失败，日志提示 `artifactProperty` 解析失败或格式非法。

【原因】
- `artifactProperty` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `artifactProperty`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。

### 问题二：制品仓库 JSON 格式错误

【现象】
任务失败，日志提示 `artifactRepository` 解析失败或格式非法。

【原因】
- `artifactRepository` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `artifactRepository`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。

### 问题三：制品清单对象参数 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `repoArtifactoryObject` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `repoArtifactoryObject` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。
