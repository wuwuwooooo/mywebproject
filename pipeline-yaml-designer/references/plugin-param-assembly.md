# 插件参数组装

将 `job.with` 中的用户参数与插件知识文档、业务组件字段说明串联起来的执行指引。参数声明、上下游流转见 [parameter-system.md](parameter-system.md)。

**插件选型**：先读 [plugins/README.md](plugins/README.md) 索引定位插件 ID，**不要**遍历 `plugins/` 目录。

## 读取顺序

```
插件索引 README.md（按场景/分类/关键词定位 ID）
    ↓
plugins/<PLUGIN_ID>/guide.md 上半部分
    ↓
plugin-param-assembly.md（标量 vs 业务组件分流）
    ↓
plugin-business-component-fields.md（按表单类型查 value 结构）
    ↓
写入 job.with
```

## 插件 guide 怎么用

每个 `plugins/<PLUGIN_ID>/guide.md` 分为两段，以第二个 `---` 为界：

| 段落 | 用途 | YAML 设计时 |
|------|------|------------|
| **上半部分** | 插件介绍、用户参数清单、输出参数、配置注意事项 | **必读** |
| **下半部分** | 运行排错（QA） | 仅排错时读 |

「用户参数清单」列说明：

| 列 | 作用 |
|----|------|
| 参数名 | 写入 `with` 的键名 |
| 说明 | 业务含义 |
| 表单类型 | 决定 value 是标量还是业务组件结构 |
| 是否必填 | 缺失时用 `TODO_<参数名>` 占位 |
| 默认值/备注 | 优先采用的初始值；嵌套结构见同行或下方「嵌套参数说明」 |

## 表单类型分流

### 标量 / 简单类型（直接填写）

`MonacoEditor`、`RemoteSelect`、`InputParams`、`Input.TextArea`、`Select`、`Switch`、`Radio.Group`、`脚本参数`、`ArrayItems`（无独立 schema 时按 guide 嵌套说明）等：

- 值类型以 guide「默认值/备注」为准
- 多行脚本用 YAML `|` 块
- 上游引用用 `${参数名}`

### 业务组件（查 component-fields）

表单类型为下列组件时，**必须**对照 [plugin-business-component-fields.md](plugin-business-component-fields.md) 填写 value 结构：

`AddCertificateSelect`、`ArtifactBuild`、`TreeSelectShell`、`CodeScan`、`CheckinTest`、`PrivateRepo`、`RepoUrlInput`、`RepoRepositorySelect`、`SingleFileUpload`、`CustomScriptExecution`、`FileUpload`、`QualityFields`

<HARD-GATE>
guide 标明业务组件的参数，不得凭 UI 名称臆造 JSON 形状；必须按 component-fields 填写，且参数键名与 guide 一致。
</HARD-GATE>

`ArtifactBuild`（`pluginArtifactBuildPath`）的 `name`/`path` 语义与下游 `${name}` 引用，见 component-fields 的 [ArtifactBuild](#artifactbuild) 章节。

## 组装 checklist

填充单个插件的 `with` 时：

```
- [ ] 已读 guide 上半部分用户参数清单
- [ ] 所有参数键名与 guide 一致，写在 with 下
- [ ] 业务组件参数已查 component-fields，value 结构正确
- [ ] pluginArtifactBuildPath 已对照 component-fields ArtifactBuild 章节（若使用）
- [ ] 联动字段已先设控制参数（authMethod、implementation、repoUrlType 等）
- [ ] 必填但未确定的项使用 TODO_<参数名>
- [ ] 系统/源参数（如 `${AGILE_COMPILE_BRANCH}`、`${AGILE_PIPELINE_BUILD_NUMBER}`）按需用于标签、分支等
- [ ] 衔接上下游时已读 parameter-system.md 与上游 guide「输出参数说明」
- [ ] 已按 [plugin-with-validation.md](plugin-with-validation.md) 自检 with
- [ ] 未把插件参数提升到 variables 或 stage.variables
```

## 示例：Maven 构建

guide 摘录 → 组装结果：

```yaml
with:
  command: |
    set -ex
    mvn -B clean package -Dmaven.test.skip=true -Dautoconfig.skip
  pluginJavaVersion: "8"
  pluginMavenVersion: "3.5.3"
  pluginWorkspaceRepo: "2"
  systemCertificate:          # AddCertificateSelect
    id: TODO_CERTIFICATE_ID
    type: JFROG_ARTIFACTORY
  pluginArtifactBuildPath:    # ArtifactBuild
    - name: AGILE_PRODUCT_PATH
      path:
        - target/
      type: .zip
      fullPath: false
```

## 示例：主机脚本

```yaml
with:
  command: |
    echo "hello"
  language: shell
  hostSelection:              # TreeSelectShell
    implementation: 1
    agentInfos:
      - TODO_AGENT_ID
```
