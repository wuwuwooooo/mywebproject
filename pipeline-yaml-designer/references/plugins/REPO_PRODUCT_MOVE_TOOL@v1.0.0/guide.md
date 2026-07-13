---
solutionId: sol-repo_product_move_tool-20260708
plugin: REPO_PRODUCT_MOVE_TOOL@v1.0.0
pluginName: 制品晋级
scope: PLUGIN
knowledgeLayer: PLUGIN
sourceType: SYSTEM
tags:
  - pipeline
  - plugin
  - 制品库
  - artifact
confidenceScore: 90
verifiedBySme: false
createdAt: "2026-07-08T06:35:44Z"
updatedAt: "2026-07-08T06:35:44Z"

---

## 插件介绍

**制品晋级**（`REPO_PRODUCT_MOVE_TOOL@v1.0.0`）流水线插件，用于 制品晋级 相关任务。

补充：运行环境 NATIVE。

## 用户参数清单

| 参数名 | 说明 | 表单类型 | 可配置条件 | 是否必填 | 默认值/备注 |
|--------|------|----------|------------|----------|-------------|
| artifactContainPath | 制品路径；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 当 `artifactGetWay` = 根据制品路径获取（`artPath`） 时显示；含自定义校验 | 是 | 无 |
| artifactGetWay | 制品获取方式；选项：根据制品属性获取（`artProperty`）、根据制品名称获取（`artName`）、根据制品路径获取（`artPath`） | Select（下拉选择） | 无隐藏联动（作为控制项，选项见说明列） | 是 | artProperty |
| artifactProperty | 制品属性；JSON 结构 | ArrayItems（数组列表） | 当 `artifactGetWay` = 根据制品属性获取（`artProperty`） 时显示；含自定义校验 | 是 | [] |
| artifactRegName | 制品名称；提示：支持正则匹配；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 当 `artifactGetWay` = 根据制品名称获取（`artName`） 时显示；含自定义校验 | 是 | 无 |
| moveWay | 晋级方式；选项：复制制品（`copy`）、移动制品（`move`） | Radio.Group（单选组） | 无隐藏联动（作为控制项，选项见说明列） | 是 | copy |
| sourceRepo | 源仓库；占位：请选择目标仓库；选项由远程接口加载；JSON 结构 | RepoRepositorySelect（制品库选择） | `certificateValue` 随 `repoCertificate` 联动；当 `artifactGetWay` ≠ 根据制品路径获取（`artPath`） 时显示 | 是 | [] |
| targetRepo | 目标仓库；占位：请选择目标仓库；选项由远程接口加载 | RepoRepositorySelect（制品库选择） | `certificateValue` 随 `repoCertificate` 联动 | 是 | 无 |
| artifactExcludePath | 排除列表；提示：按路径批量晋级时，可输入相对路径排除少量不晋级的制品或者路径。例如：排除制品：dir1/package.zip；排除路径下所有制品：dir2/** ；可使用流水线参数。；JSON 结构 | ArrayItems（数组列表） | 当 `artifactGetWay` = 根据制品路径获取（`artPath`） 时显示 | 否 | [] |
| repoCertificate | RepoUrlInput；支持具体值或上游 `${参数名}` 引用；JSON 结构 | RepoUrlInput（制品地址输入） | 无联动条件（始终显示）；含自定义校验 | 否 | {"secret": "", "repoUrl": "", "password": "", "userName": "", "repoUrlType": "CERTIFICATE"} |
| targetPath | 目标路径；提示：指定制品在制品库中存放的URL，如v1/path/.为空时默认存放制品库根路径下；支持具体值或上游 `${参数名}` 引用 | InputParams（参数输入框） | 无联动条件（始终显示） | 否 | 无 |

## 输出参数说明

| 参数名 | 类型 | 说明 | 下游引用 |
|--------|------|------|----------|
| `PIPE_MOVE_ARTIFACT_LIST` | string | 插件输出参数 | `${PIPE_MOVE_ARTIFACT_LIST}` |

## 配置注意事项

1. 用户参数必须写在 `job.with` 下，不要提升到 stage/root 变量。
2. 支持上游引用的参数请使用 `${参数名}`，并确保前序步骤已输出同名参数。
3. 条件显示字段需先设置控制参数（如认证方式），再填写依赖字段。
4. 同一参数可填具体 URL/路径，也可引用上游制品或镜像输出地址。
5. 修改参数后建议先单 job 试跑，确认上游引用解析正常。

---

## 运行排错（QA）

本节用于插件**运行失败**时的现象排查与解答，与上半部分参数配置说明分离。

### 问题一：制品路径 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `artifactContainPath` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `artifactContainPath` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。

### 问题二：制品属性 JSON 格式错误

【现象】
任务失败，日志提示 `artifactProperty` 解析失败或格式非法。

【原因】
- `artifactProperty` 不是合法 JSON。
- 数组/对象字段缺失或使用了单引号。

【解决】
1. 按 YAML/JSON 规范填写 `artifactProperty`。
2. 先在本地校验 JSON 结构，再粘贴到流水线配置。
3. 对照「用户参数清单」中该参数的说明修正格式。

### 问题三：制品名称 上游引用未解析或值为空

【现象】
任务执行失败，或参数 `artifactRegName` 实际值为空 / 仍为 `${...}` 字面量。

【原因】
- `artifactRegName` 引用了不存在或未在前序步骤输出的参数。
- 参数名大小写不一致，或引用语法错误。
- 填写了具体 URL/路径，但地址不可访问或格式不正确。

【解决】
1. 确认前序构建/制品步骤已正确输出可被引用的参数。
2. 使用 `${UPSTREAM_OUTPUT}` 形式引用上游输出，注意大小写。
3. 若填写具体地址，确保 URL 可直接下载且格式符合插件要求。
4. 无上游制品时可留空（若该参数非必填）。
