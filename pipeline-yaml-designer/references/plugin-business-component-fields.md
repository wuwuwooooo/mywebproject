---
name: plugin-business-component-fields
description: >-
  提供流水线插件业务组件的字段信息，含字段名、类型、是否必填及简化 JSON 结构。
  在用户需要查询业务组件有哪些字段、确认组件 value 数据结构，或编写插件配置时使用。
---

# 插件业务组件字段速查

从 `src/materials/advanced/*/schema.json` 提取的**简化字段 JSON**，仅保留 `type`、`required`、`title`、`default`、`enum` 等数据形状信息，省略 `x-component`、`x-component-props`、`x-reactions` 等 UI 配置。

## 使用方式

1. 按组件名在下文「组件清单」中定位
2. 复制对应简化 JSON 作为该字段的 `value` 形状参考
3. 在 Formily Schema 中设置 `x-component` 为组件名，并将 `properties`（object 类型）或 `items`（array 类型）与简化 JSON 对齐
4. 固定 `name` 见下文「组件索引」中的「固定 name」列

## 字段提取规则

| schema 根类型 | 简化 JSON 含义 |
|--------------|---------------|
| `object` + `x-component` | 组件 value 为对象，取 `properties` |
| `array` + `x-component` | 组件 value 为数组，取 `items.properties` |
| `string` + `x-component` | 组件 value 为字符串标量 |
| 嵌套 `array` | 展开 `items.properties` 或 `items` 元素类型 |

## 在流水线 YAML 中的用法

组装 `job.with` 时，与插件 guide 串联：

1. 读 `plugins/<PLUGIN_ID>/guide.md` **上半部分**「用户参数清单」，确认参数名、表单类型、是否必填、默认值
2. **表单类型**为下列业务组件时，按下文「组件索引」定位，按简化 JSON 填写 `with` 中的 **value**（YAML 中即该参数键的值）
3. `ArtifactBuild` → 查本文档 [ArtifactBuild](#artifactbuild) 章节（含 `name` 与下游 `${name}` 引用）
4. 标量类表单（`MonacoEditor`、`RemoteSelect`、`InputParams`、`Select`、`Switch`、`Radio.Group` 等）按 guide 默认值/备注直接填写
5. 参数键名必须与 guide「用户参数清单」一致；有固定 name 的组件不得擅自改名

| guide 表单类型 | 查本文档章节 | with 中常见参数键 |
|---------------|-------------|------------------|
| AddCertificateSelect | AddCertificateSelect | `systemCertificate` |
| ArtifactBuild | ArtifactBuild | `pluginArtifactBuildPath` |
| TreeSelectShell | TreeSelectShell | `hostSelection` |
| CodeScan | CodeScan | `codeScan` |
| CheckinTest | CheckinTest | `manualApproval` |
| PrivateRepo | PrivateRepo | `pluginWorkspaceMavenSettings` |
| RepoUrlInput | RepoUrlInput | 以 guide 参数名为准 |
| RepoRepositorySelect | RepoRepositorySelect | 以 guide 参数名为准 |
| SingleFileUpload | SingleFileUpload | 以 guide 参数名为准 |
| CustomScriptExecution | CustomScriptExecution | `customScriptExecution` |
| FileUpload | FileUpload | `fileUpload` |
| QualityFields | QualityFields | 以 guide 参数名为准 |

联动字段（`RepoUrlInput`、`TreeSelectShell`）须先设控制参数，再填依赖子字段；见各组件 `note`。

---

| 组件 | 值类型 | 固定 name | schema 来源 |
|------|--------|-----------|-------------|
| AddCertificateSelect | object | `systemCertificate` | `AddCertificateSelect/schema.json` |
| ArtifactBuild | array | `pluginArtifactBuildPath` | `ArtifactBuild/schema.json` |
| CheckinTest | object | `manualApproval` | `CheckinTest/schema.json` |
| CodeScan | object | `codeScan` | `CodeScan/schema.json` |
| CustomScriptExecution | array | `customScriptExecution` | `CustomScriptExecution/schema.json` |
| FileUpload | object | `fileUpload` | `FileUpload/schema.json` |
| PrivateRepo | array | `pluginWorkspaceMavenSettings` | `PrivateRepo/schema.json` |
| QualityFields | array | 可自定义 | `QualityFields/schema.json` |
| RepoRepositorySelect | string | 可自定义 | `RepoRepositorySelect/schema.json` |
| RepoUrlInput | object | 可自定义 | `RepoUrlInput/schema.json` |
| TreeSelectShell | object | `hostSelection` | `TreeSelectShell/schema.json` |
| SingleFileUpload | string | 可自定义 | 组件 Props（无 schema.json） |
| RepoCertificateSelect | string | — | 子组件，用于 RepoUrlInput.secret |
| KVRenderWithPath | — | — | 纯展示，无表单 value |

---

## AddCertificateSelect

选择凭证。默认 name：`systemCertificate`。

```json
{
  "id": {
    "type": "string",
    "required": true,
    "title": "凭证ID"
  },
  "type": {
    "type": "string",
    "required": true
  }
}
```

默认值：`{ "id": "", "type": "JFROG_ARTIFACTORY" }`

---

## ArtifactBuild

产物上传列表。默认 name：`pluginArtifactBuildPath`。

跨插件公共能力：构建类插件在 `job.with` 中配置本参数，由内置 **ARTIFACT_PACKAGER** 步骤（`pack` CLI）打包产物并通过 `out` 上报，供下游 `${name}` 引用。

### value 结构

```json
[
  {
    "name": {
      "type": "string",
      "required": true,
      "title": "产物唯一标识"
    },
    "path": {
      "type": "array",
      "required": true,
      "title": "打包目录/文件",
      "items": { "type": "string" },
      "minItems": 1
    },
    "type": {
      "type": "string",
      "title": "打包方式",
      "default": ".zip",
      "enum": [".zip", ".tar"]
    },
    "fullPath": {
      "type": "boolean",
      "title": "打包时包含完整产物路径",
      "default": false
    }
  }
]
```

表单 UI 可能含 `id`（UUID），**pack 不读取**，YAML 中可省略。

### 字段语义

| 字段 | 必填 | 说明 |
|------|------|------|
| `name` | **是** | 输出参数名，默认 `AGILE_PRODUCT_PATH`；下游 **`${name}`** 引用 |
| `path` | **是** | 待打包路径数组，相对代码库根目录 |
| `type` | **是** | `.zip`、`.tar` ；默认`.zip`|
| `fullPath` | **是** | 归档内是否保留完整相对路径；默认 `false` |

### path 路径语义

| 写法 | 含义 |
|------|------|
| `target` | 打包 `target` 目录，归档内包含 `target/` 这一层 |
| `target/` | 仅打包 `target` 下内容 |
| `target/app.jar` | 打包单个文件 |

### 输出与下游引用

**`name` 决定下游引用名**，默认 `AGILE_PRODUCT_PATH`，可改为 `PRODUCT` 等；多个制品各自 `name`，分别产出 `${name1}`、`${name2}`。

| 上游 `name` | 下游写法 |
|-------------|----------|
| `AGILE_PRODUCT_PATH`（默认） | `${AGILE_PRODUCT_PATH}` |
| 用户改为 `PRODUCT` | `${PRODUCT}` |

<HARD-GATE>
下游引用必须与上游 `pluginArtifactBuildPath[].name` **完全一致**（区分大小写）。不得将本参数写成无结构字符串。
</HARD-GATE>

### YAML 示例

```yaml
pluginArtifactBuildPath:
  - name: AGILE_PRODUCT_PATH
    type: .zip
    fullPath: false
    path:
      - target/
```

构建 → 镜像典型链路：上游 `name: AGILE_PRODUCT_PATH`，下游 `agileProductPath: ${AGILE_PRODUCT_PATH}`。

### 适用插件（典型 path）

| 插件 | 典型 path |
|------|----------|
| `JAVA_MAVEN_BUILD@v1.0.0` | `target/` |
| `GRADLE_BUILD@v1.0.0` | `build/libs/` |
| `NPM_BUILD@v1.0.0` | `dist/`、`build/` |
| `GOLANG_BUILD@v1.0.0` | 二进制输出目录 |
| `PYTHON_BUILD@v1.0.0` | `dist/` |

未配置时跳过打包；可能存在辅助参数 `${name}_SIZE`。

---

## CheckinTest

人工卡点配置。默认 name：`manualApproval`。

```json
{
  "examineType": {
    "type": "number",
    "required": true,
    "title": "审批方式",
    "default": 1,
    "enum": [
      { "label": "会签", "value": 1 },
      { "label": "或签", "value": 2 }
    ]
  },
  "examineUsers": {
    "type": "array",
    "required": true,
    "title": "审批人",
    "minItems": 1,
    "items": {
      "type": "object",
      "properties": {
        "userId": { "type": "string" },
        "enterpriseCard": { "type": "string" },
        "displayName": { "type": "string" }
      }
    }
  },
  "tipParamsBody": {
    "type": "array",
    "title": "人工卡点提示（选填）",
    "items": {
      "type": "object",
      "properties": {
        "key": { "type": "string", "required": true, "title": "提示名称" },
        "value": { "type": "string", "required": true, "title": "参数" }
      }
    }
  }
}
```

---

## CodeScan

代码扫描配置。默认 name：`codeScan`。

```json
{
  "baselineEnabled": {
    "type": "number",
    "title": "基于基线增量扫描",
    "default": 0,
    "enum": [1, 0]
  },
  "scanLevel": {
    "type": "number",
    "required": true,
    "title": "扫描级别",
    "default": 3,
    "enum": [1, 2, 3]
  },
  "scanScheme": {
    "type": "number",
    "required": true,
    "title": "扫描方案"
  },
  "scanType": {
    "type": "number",
    "required": true,
    "title": "扫描策略",
    "default": 1,
    "enum": [1, 2]
  },
  "scanOnlyPaths": {
    "type": "array",
    "title": "扫描路径",
    "items": {
      "type": "object",
      "properties": {
        "path": { "type": "string", "required": true, "title": "扫描路径" }
      }
    }
  },
  "exclusionPaths": {
    "type": "array",
    "title": "排除路径",
    "items": {
      "type": "object",
      "properties": {
        "path": { "type": "string", "required": true, "title": "排除路径" }
      }
    }
  }
}
```

---

## CustomScriptExecution

自定义脚本执行步骤列表。默认 name：`customScriptExecution`。

```json
[
  {
    "stepName": {
      "type": "string",
      "required": true,
      "title": "步骤名称"
    },
    "imageName": {
      "type": "string",
      "required": true,
      "title": "镜像名称"
    },
    "command": {
      "type": "string",
      "required": true,
      "title": "执行命令"
    }
  }
]
```

---

## FileUpload

文件上传配置。默认 name：`fileUpload`。

```json
{
  "savePath": {
    "type": "string",
    "required": true,
    "title": "存储地址"
  },
  "mappingParams": {
    "type": "array",
    "title": "上传设置",
    "items": { "type": "string", "required": true, "title": "参数" }
  },
  "uploadUsers": {
    "type": "array",
    "required": true,
    "title": "指定上传人",
    "minItems": 1,
    "items": {
      "type": "object",
      "properties": {
        "userId": { "type": "string", "required": true },
        "enterpriseCard": { "type": "string" },
        "displayName": { "type": "string", "required": true }
      }
    }
  }
}
```

---

## PrivateRepo

Maven 私有仓库列表。默认 name：`pluginWorkspaceMavenSettings`。

```json
[
  {
    "link": {
      "type": "string",
      "required": true,
      "title": "私有仓库地址"
    },
    "release": {
      "type": "boolean",
      "required": true,
      "title": "release",
      "default": true
    },
    "snapshot": {
      "type": "boolean",
      "required": true,
      "title": "snapshot",
      "default": true
    }
  }
]
```

---

## QualityFields

质量门禁指标列表。name 可自定义。

```json
[
  {
    "key": {
      "type": "string",
      "title": "指标",
      "default": "TestPassRate",
      "enum": ["TestPassRate"]
    },
    "relationalOperator": {
      "type": "string",
      "title": "关系符",
      "default": ">=",
      "enum": [">="]
    },
    "value": {
      "type": "string",
      "title": "数值",
      "default": "80"
    }
  }
]
```

---

## RepoRepositorySelect

制品仓库选择。value 为仓库 key 字符串。

```json
{
  "type": "string",
  "title": "制品仓库",
  "default": ""
}
```

---

## RepoUrlInput

制品库地址与认证。name 可自定义。

```json
{
  "repoUrlType": {
    "type": "string",
    "required": true,
    "title": "认证方式",
    "default": "CERTIFICATE",
    "enum": ["CERTIFICATE", "OTHER_ACCOUNT"]
  },
  "repoUrl": {
    "type": "string",
    "required": true,
    "title": "仓库地址"
  },
  "secret": {
    "type": "string",
    "required": true,
    "title": "凭证",
    "note": "repoUrlType=CERTIFICATE 时显示，值为 RepoCertificateSelect 选中的 secret"
  },
  "userName": {
    "type": "string",
    "required": true,
    "title": "用户名",
    "note": "repoUrlType=OTHER_ACCOUNT 时显示"
  },
  "password": {
    "type": "string",
    "required": true,
    "title": "密码",
    "note": "repoUrlType=OTHER_ACCOUNT 时显示"
  }
}
```

---

## TreeSelectShell

主机/主机组选择。默认 name：`hostSelection`。

```json
{
  "implementation": {
    "type": "string",
    "required": true,
    "title": "选择执行主机",
    "default": 1,
    "enum": [1, 2]
  },
  "agentGroup": {
    "type": "string",
    "required": true,
    "title": "主机组",
    "note": "implementation=2 时显示"
  },
  "agentInfos": {
    "type": "array",
    "required": true,
    "title": "主机",
    "items": { "type": "string" },
    "note": "implementation=1 时显示"
  }
}
```

---

## SingleFileUpload

单文件上传。无 schema.json，value 为上传成功后的文件地址字符串。

```json
{
  "type": "string",
  "title": "文件地址",
  "note": "上传完成后 onChange 返回 downloadSite URL"
}
```

组件 Props：`buttonText`（默认「上传文件」）、`savePath`（存储路径）

---

## RepoCertificateSelect

制品库凭证选择子组件，无独立 schema。被 `RepoUrlInput.secret` 引用。

```json
{
  "type": "string",
  "title": "凭证 secret",
  "note": "选中项的 secret 值，非完整凭证对象"
}
```

---

## KVRenderWithPath

结果页/回调页纯展示组件，无表单 value。从 `env` 指定路径读取 `[{key, value}]` 数组渲染键值对。

Props：`dataPath`（默认 `result.tipParams`）、`env`、`showSymbol`

---

## 流水线 YAML 检查清单

组装 `job.with` 中含业务组件的参数时：

```
- [ ] 参数键名与 guide「用户参数清单」一致
- [ ] 固定 name 的组件使用组件索引中的默认 name
- [ ] object 组件 value 字段与简化 JSON 一致
- [ ] array 组件 value 元素结构与简化 JSON 一致
- [ ] 联动字段已先设控制参数（implementation、repoUrlType 等）
- [ ] ArtifactBuild 已对照本文档 ArtifactBuild 章节（若使用）
```

## 编写 Formily Schema 检查清单

生成或审查含业务组件的 Formily Schema 时：

```
- [ ] x-component 使用组件索引中的组件名（大小写一致）
- [ ] 固定 name 的组件使用了默认 name
- [ ] object 类型组件的 properties 与简化 JSON 字段一致
- [ ] array 类型组件的 items.properties 与简化 JSON 一致
- [ ] required 字段在 Schema 中标记了 "required": true
- [ ] default 值与 schema.json 一致（如有）
- [ ] 联动字段（RepoUrlInput、TreeSelectShell）已配置 x-reactions
- [ ] 业务组件字段已添加对应 x-validator（如 validateCodeScan）
```

## 同步维护

新增或修改 `src/materials/advanced/*/schema.json` 后，同步更新本文档对应组件的简化 JSON。

源码入口：`src/materials/advanced/index.ts`、`src/materials/advanced/schemas.ts`
