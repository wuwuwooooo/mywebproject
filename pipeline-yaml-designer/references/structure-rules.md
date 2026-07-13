# 结构规则

以 `schemas/pipeline-schema.json` 为最高约束。任务级字段分层详见 [job-structure.md](job-structure.md)。

## 对象映射（非数组）

| 字段 | 类型 | 错误写法 |
|------|------|---------|
| 根节点 | object | 根为 array |
| `stages` | object map | `stages: [{name: ...}]` |
| `jobs` | object map | `jobs: [{name: ...}]` |

除非用户明确要求兼容其他平台格式，且已说明差异，否则不使用 `tasks: - name:` 数组写法。

## 依赖与顺序

- `dependsOn`：字符串，引用**同一 stage 内**的前置 job ID。
- 跨 stage 顺序：由 `stages` 键的声明顺序决定，不用 `dependsOn` 跨 stage。

## 变量与参数

详见 [parameter-system.md](parameter-system.md)（参数分层、引用语法、产出与流转）。

简述：

- **全局参数** `variables`、**阶段参数** `stage.variables`：静态声明，用 `${参数名}` 引用
- **插件输入** `job.with`：插件用户参数，值内可引用 `${上游参数}`
- **任务输出**：前序 job 产出，后续 job 通过 `${参数名}` 引用

插件 guide「用户参数清单」中的字段必须写在 `job.with` 下，不得平铺在 job 根级，也不得提升到全局或 stage 变量。

## 构建物产出（跨插件公共参数）

构建类插件通过 `with.pluginArtifactBuildPath`（`ArtifactBuild` 组件）声明待打包路径；结构与语义见 [plugin-business-component-fields.md#artifactbuild](plugin-business-component-fields.md#artifactbuild)。

## pipelineName（流水线名称）

根节点 `pipelineName` 须符合下列格式（与 `pipeline-schema.json` 一致）：

- **仅支持**：字母、中文、数字、下划线（`_`）、短横线（`-`）
- **必须以**字母或中文开头
- **不支持**：空格、冒号、斜杠及其他特殊符号

| 合法 | 非法 |
|------|------|
| `demo-pipeline` | `demo pipeline`（含空格） |
| `Java构建流水线` | `123-pipeline`（数字开头） |
| `流水线20241119182749` | `Java构建：提交触发`（含冒号） |
| `java_maven_pipe` | `_demo`（下划线开头） |

<HARD-GATE>
输出完整 YAML 前须校验 `pipelineName` 格式；不符合时修正名称，不得原样输出。
</HARD-GATE>

## 标准骨架

```yaml
pipelineName: demo-pipeline
defaultWorkspace: main
sources:
  main:
    type: gitee
    endpoint: https://gitee.com/org/repo.git
    branch: master
stages:
  build:
    name: 构建
    jobs:
      demo_job:
        name: maven构建
        plugin: JAVA_MAVEN_BUILD@v1.0.0
        with:
          command: |
            set -ex
            mvn -B clean package -Dmaven.test.skip=true -Dautoconfig.skip
          pluginWorkspaceRepo: "2"
          pluginMavenVersion: "3.5.3"
          pluginJavaVersion: "8"
        advanced:
          fastFail: true
          resourceKey: 默认规格
  deploy:
    name: 部署
    jobs:
      k8s_deploy:
        name: K8S部署
        plugin: K8S_DEPLOY@v1.0.0
        dependsOn: demo_job
        with:
          TODO_DEPLOY_PARAMS: TODO_VALUE
```

## 占位约定

未确定但必须保留的字段写在 `with` 内：

```yaml
with:
  systemCertificate:
    id: TODO_CERTIFICATE_ID
    type: JFROG_ARTIFACTORY
```

统一使用 `TODO_<FIELD_NAME>` 格式；工程分析与占位替换说明写入 `pipeline-summary` 代码块（推荐表格列出路径与替换说明），不必在顶部摘要段落重复展开。

## 代码仓 source 与工程分析

当 `sources.*.type` 为 `gitee` 或 `gitlab` 时，`endpoint` 或 `branch` 有调整须先取得工程上下文并分析（克隆 Tool / 本地工作区 / 用户提供材料）。见 [repo-analysis.md](repo-analysis.md)。
