# 任务（Job）结构

任务（job）是流水线执行的最小单元，位于 `stages.<stage_id>.jobs` 下，以**对象映射**声明，键为任务唯一标识。

## 字段分层

| 层级 | 字段 | 说明 |
|------|------|------|
| 映射键 | `<job_id>` | 任务唯一标识，字母开头，可含字母、数字、`_`、`-`，流水线内不可重复 |
| 任务元数据 | `name` | 任务展示名称（中文可读） |
| 任务元数据 | `plugin` | 插件唯一标识，如 `JAVA_MAVEN_BUILD@v1.0.0` |
| 任务元数据 | `workspace` | 可选，任务使用的源；与 `defaultWorkspace` 同时存在时优先本字段 |
| 任务元数据 | `dependsOn` | 可选，前置依赖任务的 `<job_id>`（字符串，仅同 stage 内） |
| 插件参数 | `with` | **插件用户参数容器**，guide 中的用户参数写在这里 |
| 高级配置 | `advanced` | 重试、超时、失败策略、跳过、资源规格、集群等 |

<HARD-GATE>
插件 guide「用户参数清单」中的字段（如 `command`、`pluginJavaVersion`）必须写在 `with` 下，不得平铺在 job 根级，也不得提升到 `variables` 或 `stage.variables`。
</HARD-GATE>

## 标准示例

```yaml
stages:
  build:
    name: 构建
    jobs:
      # 任务唯一标识
      demo_job:
        # 任务名称
        name: maven构建
        # 插件唯一标识
        plugin: JAVA_MAVEN_BUILD@v1.0.0
        with:
          command: |
            set -ex # 构建失败时，终止执行
            # maven build default command
            mvn -B clean package -Dmaven.test.skip=true -Dautoconfig.skip
          pluginWorkspaceRepo: "2"
          pluginMavenVersion: "3.5.3"
          pluginJavaVersion: "8"
          pluginArtifactBuildPath:
            - name: AGILE_PRODUCT_PATH
              type: .zip
              fullPath: false
              path:
                - target/
        advanced:
          fastFail: true
          resourceKey: 默认规格
```

## `with` — 插件用户参数

- 键名与插件 guide「用户参数清单」**参数名**一一对应。
- 组装流程见 [plugin-param-assembly.md](plugin-param-assembly.md)：先读 guide 上半部分，再按**表单类型**分流。
- **标量表单**（`MonacoEditor`、`RemoteSelect`、`InputParams` 等）：按 guide 默认值/备注直接填写。
- **业务组件**（`AddCertificateSelect`、`ArtifactBuild`、`TreeSelectShell`、`CodeScan` 等）：value 结构见 [plugin-business-component-fields.md](plugin-business-component-fields.md)。
- **`pluginArtifactBuildPath`**（`ArtifactBuild`）：见 [plugin-business-component-fields.md#artifactbuild](plugin-business-component-fields.md#artifactbuild)。
- 多行脚本用 `|` 块标量。
- 未确定的必填参数用 `TODO_<FIELD_NAME>` 占位。

常见错误：

```yaml
# 错误：参数平铺在 job 根级
demo_job:
  plugin: JAVA_MAVEN_BUILD@v1.0.0
  command: mvn clean package
  pluginJavaVersion: "8"

# 错误：参数提升到全局 variables
variables:
  pluginJavaVersion: "8"
```

## `advanced` — 任务高级配置

常见字段（以 schema 与平台能力为准）：

| 字段 | 说明 |
|------|------|
| `fastFail` | 任务失败是否快速阻断（boolean） |
| `resourceKey` | 执行资源规格，如 `默认规格` |
| `retry` | 重试策略 |
| `timeout` | 超时策略 |
| `skip` | 自动跳过条件 |
| `architectures` | 集群/架构配置 |

阶段级也有 `fastFail`，与任务级 `advanced.fastFail` 作用域不同：阶段级控制阶段内并行任务失败策略，任务级控制单任务高级行为。

## `dependsOn`

- 值为**单个**前置任务 `<job_id>` 字符串。
- 仅引用**同一 stage** 内的其他 job。
- 跨 stage 顺序由 `stages` 键声明顺序决定，不用 `dependsOn` 跨 stage。

```yaml
jobs:
  compile:
    plugin: JAVA_MAVEN_BUILD@v1.0.0
    with:
      command: mvn compile
  package:
    plugin: JAVA_MAVEN_BUILD@v1.0.0
    dependsOn: compile
    with:
      command: mvn package
```

## 组装 checklist

填充单个 job 时按序检查：

```
- [ ] job_id 符合命名规则且 stage 内唯一
- [ ] name 已填（可读展示名）
- [ ] plugin 格式为 <PLUGIN_ID>@<version>
- [ ] 已按 plugin-param-assembly 读 guide 并填写 with
- [ ] 业务组件参数 value 已对照 component-fields
- [ ] pluginArtifactBuildPath 已对照 component-fields ArtifactBuild 章节（若使用）
- [ ] 需要高级行为时配置 advanced
- [ ] dependsOn 仅引用同 stage 内 job_id
```
