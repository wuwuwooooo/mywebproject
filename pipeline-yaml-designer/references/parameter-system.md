# 流水线参数体系

说明流水线 YAML 中**参数声明在哪、如何引用、如何从前序任务流转到后续任务**。组装 `with`、衔接上下游时先读本文，再查具体插件 guide。

## 参数分层

流水线里与「参数」相关的配置分四层，职责不同：

| 层级 | YAML 位置 | 作用 | 引用方式 |
|------|-----------|------|----------|
| **全局参数** | 根节点 `variables` | 整条流水线共享的静态配置 | `${参数名}` |
| **阶段参数** | `stages.<stage_id>.variables` | 当前阶段及之后阶段可用；同名时**覆盖**全局参数 | `${参数名}` |
| **插件输入** | `job.with` | 当前任务的插件用户参数（**不是**变量声明区） | 值内可写 `${上游参数}` |
| **任务输出** | 运行时由插件产出 | 供后续任务引用 | `${参数名}` |

<HARD-GATE>
插件 guide「用户参数清单」中的字段必须写在 `job.with`，**不得**提升到 `variables` 或 `stage.variables`。
</HARD-GATE>

### 作用域与覆盖

```
根 variables（全局）
    ↓ 同名被覆盖
stage.variables（阶段，仅本阶段及之后）
    ↓ 任务执行后追加
前序 job 输出参数（运行时环境）
    ↓ 写入后续 job.with 的值
当前 job.with 中的 ${引用}
```

- 全局参数：流水线内所有阶段、任务均可 `${变量名}` 引用（见 `pipeline-schema.json`）。
- 阶段参数：当前阶段及**后续**阶段可用；与全局同名时，**阶段参数优先**。
- 全局参数名：字母开头，仅含字母/数字/下划线；`GITEE_` 为系统保留前缀，自定义参数避免使用。

## 引用语法

在 `with` 参数值、脚本、`variables` 值中，用 **`${参数名}`** 引用已有参数：

```yaml
variables:
  ARTIFACT_REPO: my-repo

stages:
  build:
    jobs:
      maven_build:
        plugin: JAVA_MAVEN_BUILD@v1.0.0
        with:
          command: mvn package
          pluginArtifactBuildPath:
            - name: AGILE_PRODUCT_PATH
              path: [target/]
              type: .zip
  image:
    jobs:
      image_build:
        plugin: IMAGE_BUILD@v1.0.0
        with:
          agileProductPath: ${AGILE_PRODUCT_PATH}
          dockerImageName: my-app
          dockerImageVersion: release-${ARTIFACT_REPO}
```

规则：

- 区分大小写，`${AGILE_PRODUCT_PATH}` ≠ `${agile_product_path}`
- 引用前，参数须已由**全局/阶段 variables** 声明，或由**前序 job** 产出
- 填结构化配置（如 `pluginArtifactBuildPath`）时写 YAML/JSON 对象，**不要**把整个字段写成 `${...}` 字面量

## 参数从哪来（产出源）

| 产出方式 | 说明 | 查哪里 |
|----------|------|--------|
| **手动声明** | 用户在 `variables` / `stage.variables` 写入 | YAML 根或 stage |
| **构建物打包** | `with.pluginArtifactBuildPath[].name` → 产出 `${name}` | [plugin-business-component-fields.md#artifactbuild](plugin-business-component-fields.md#artifactbuild) |
| **插件固定输出** | 插件执行后上报固定名，如 `PLUGIN_JEST_TEST_STATS` | 上游 guide「输出参数说明」 |
| **插件动态输出** | 由用户配置字段决定输出名，如 `customImageParamName` | 上游 guide「输出参数说明」 |
| **生成参数插件** | `GEN_PARAMS` 等按 `PARAM_KEY` 产出 | 对应 guide |
| **平台系统参数** | 运行时由平台/源注入 | 全局系统参数、源系统参数 | **本文 §系统参数** |
| **上游插件输出** | 前序 job 执行后上报 | 编译、镜像构建等固定 Key | **本文 §上游插件输出** + guide |

构建物产出是最常见的跨任务流转：

```yaml
# 上游：name 即输出参数名
pluginArtifactBuildPath:
  - name: AGILE_PRODUCT_PATH    # → 产出 ${AGILE_PRODUCT_PATH}
    path: [target/]
    type: .zip

# 下游：引用必须与 name 完全一致
agileProductPath: ${AGILE_PRODUCT_PATH}
```

## 系统参数（平台默认）

流水线启动后，平台按**全局**、**源类型**自动注入系统参数，无需在 YAML 中声明，任务中直接 `${Key}` 引用。

### 全局系统参数

每次构建均可用：

| Key | 说明 | 示例值 |
|-----|------|--------|
| `AGILE_COMPANY` | 公司 | `osc` |
| `AGILE_WORKSPACE` | 项目 | `pipe` |
| `AGILE_PIPELINE_BUILD_NUMBER` | 流水线构建编号 | `1` |
| `AGILE_PIPELINE_BUILD_ID` | 流水线构建 ID | `996018` |
| `AGILE_TRIGGER_USER` | 流水线触发人账号 | `pipeline` |

常见用法：`dockerImageVersion: ${AGILE_PIPELINE_BUILD_NUMBER}`，将构建号作为镜像标签的一部分。

### 源系统参数

随 `sources.*.type` 不同，额外注入下列参数（任务通过 `workspace` 或默认源关联到对应 source）。

#### Gitee / Gitlab 源

| Key | 说明 | 示例值 |
|-----|------|--------|
| `AGILE_MODULE_TYPE` | 物料源类型 | `GITEE` / `GITLAB` |
| `AGILE_MODULE_NAME` | 代码库路径 | `enterprise__pipedemo/java_maven_pipe_repo` |
| `AGILE_COMMENTS` | 提交说明 | — |
| `AGILE_CODE_SUBMITTER` | 代码提交人 | `osc-admin` |
| `AGILE_COMPILE_BRANCH` | 目标分支（merge 分支或 tag） | `uat-2021Q1` / `v1.0.0` |
| `AGILE_REVISION` | 目标 commit id | `bdce63e40e952df068fe649675b5e4e62ee93e3f` |
| `AGILE_SOURCE_BRANCH` | 源分支（PR 场景） | — |
| `AGILE_SOURCE_REVISION` | 源 commit id（PR 场景） | — |
| `IPIPE_TEAM_ID` | 关联 TEAM 事项 ID | `"TEAM-001","TEAM-002"` |

常见用法：按分支打镜像标签 → `dockerImageVersion: ${AGILE_COMPILE_BRANCH}`。

#### SVN 源

| Key | 说明 |
|-----|------|
| `AGILE_MODULE_TYPE` | `SVN` |
| `AGILE_MODULE_NAME` | 代码库路径 |
| `AGILE_COMMENTS` | comments |
| `AGILE_CODE_SUBMITTER` | 代码提交人 |
| `AGILE_REVISION` | 目标 revision |

#### 流水线源

接收**上游流水线的所有非同名参数**（上游已产出的 `${Key}` 透传到当前流水线环境）。

#### JFrog 镜像源

| Key | 说明 | 示例值 |
|-----|------|--------|
| `JFROG_DOCKER_IMAGE_URL` | 镜像地址 | `192.168.80.97:8082/docker-dev/gitee-test/background:16` |

常见用法：与制品标记类插件搭配，引用源镜像地址。

#### JFrog 通用库源

| Key | 说明 | 示例值 |
|-----|------|--------|
| `JFROG_GENERIC_DOWN_URL` | 二进制文件下载地址 | `http://192.168.80.97:8082/artifactory/.../pipe.json` |

常见用法：主机脚本任务中拉取二进制到执行环境。

## 上游插件输出参数

前序 job 执行完成后上报，后续 job 在 `with` 或脚本中用 `${Key}` 引用。除下表外，各插件还可能产出 guide「输出参数说明」中的其他 Key。

### 编译类插件（构建物产出）

| Key | 说明 | 示例值 |
|-----|------|--------|
| `AGILE_PRODUCT_PATH` | **默认**制品下载地址 | `http://.../maven/1608776954996_maveDemo.tar` |

- 默认输出名 `AGILE_PRODUCT_PATH`；可在 `pluginArtifactBuildPath[].name` **自定义**唯一标识，产出变为 `${自定义name}`。
- 常见下游：`IMAGE_BUILD.agileProductPath: ${AGILE_PRODUCT_PATH}`；主机脚本 `wget ${AGILE_PRODUCT_PATH}`。

详见 [plugin-business-component-fields.md#artifactbuild](plugin-business-component-fields.md#artifactbuild)。

### 镜像构建（`IMAGE_BUILD`）

| Key | 说明 | 示例值 |
|-----|------|--------|
| `IPIPE_DOCKER_IMAGE_NAME` | 镜像名称 | `poc-images/ipipe-test-demo` |
| `IPIPE_DOCKER_IMAGE_URL` | 镜像全路径 URI | `registry.example.com/gitee-poc/ipipe-test-demo:16` |
| `IPIPE_DOCKER_IMAGE_VERSION` | 镜像标签/版本 | `v1.1.0` |

常见下游：部署插件引用 `${IPIPE_DOCKER_IMAGE_URL}`；制品标记类插件引用镜像信息。

### 其他插件

测试、扫描等插件的固定输出 Key 以各 guide「输出参数说明」为准（如 `PLUGIN_JEST_TEST_STATS`、`GITEE_GRADLE_UNIT_TEST_REPORT` 等）。

## 参数怎么流转（执行顺序）

参数能被后续任务使用前，必须先**执行产出方**。执行顺序由两部分决定：

### 1. 跨阶段：stages 声明顺序

```yaml
stages:
  scan:    # 先执行
  build:   # 再执行；可引用 scan 阶段已产出参数
  deploy:  # 最后；可引用 build 阶段已产出参数
```

跨 stage **不用** `dependsOn`；顺序只看 `stages` 键的书写顺序。

### 2. 同阶段内：dependsOn

```yaml
stages:
  build:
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

`dependsOn` 值为**同 stage 内**前置 job 的 `<job_id>` 字符串。

### 流转示意

```mermaid
flowchart TD
  SYS["平台系统参数<br/>AGILE_PIPELINE_BUILD_NUMBER 等"] --> J1
  SRC["源系统参数<br/>AGILE_COMPILE_BRANCH 等"] --> J1
  V["variables / stage.variables"] --> J1["job A.with"]
  J1 -->|执行产出| O1["${AGILE_PRODUCT_PATH} 等"]
  O1 --> J2["job B.with 中的 ${引用}"]
  J2 -->|执行产出| O2["${IPIPE_DOCKER_IMAGE_URL} 等"]
  O2 --> J3["job C.with"]
```

## 组装上下游 checklist

衔接两个任务时按序核对：

```
- [ ] 已确认执行顺序（stages 顺序 + dependsOn）
- [ ] 已读上游 guide「输出参数说明」，确认输出参数名
- [ ] 下游 with 中用 ${参数名} 引用，名称与上游完全一致
- [ ] 构建物场景：上游 pluginArtifactBuildPath[].name 与下游 ${name} 一致
- [ ] 未把插件输入参数误写到 variables
- [ ] 需要静态配置时用 variables；需要运行时制品/镜像地址用 ${上游输出}
```

## 典型链路

### 构建 → 镜像 → 部署

| 阶段 | 任务 | 产出 | 下游引用 |
|------|------|------|----------|
| build | `JAVA_MAVEN_BUILD` | `${AGILE_PRODUCT_PATH}` | `IMAGE_BUILD.agileProductPath` |
| image | `IMAGE_BUILD` | `${IPIPE_DOCKER_IMAGE_NAME}`、`${IPIPE_DOCKER_IMAGE_URL}`、`${IPIPE_DOCKER_IMAGE_VERSION}` | 部署 / 制品标记插件 |
| deploy | `K8S_DEPLOY` / `HELM_DEPLOY` | — | `fromUrl` 等填 `${IPIPE_DOCKER_IMAGE_URL}` |

镜像标签可组合系统参数：`dockerImageVersion: ${AGILE_COMPILE_BRANCH}` 或 `${AGILE_PIPELINE_BUILD_NUMBER}`。

### 构建 → 主机脚本部署

| 上游产出 | 下游用法 |
|----------|----------|
| `${AGILE_PRODUCT_PATH}` | 脚本内 `wget ${AGILE_PRODUCT_PATH}` 拉取制品 |

### 构建 → 制品上传

| 上游产出 | 下游参数示例 |
|----------|-------------|
| `${AGILE_PRODUCT_PATH}` | `JFROG_ARTIFACT_UPLOAD_TOOL.agileProductPath` |
| `${AGILE_PRODUCT_PATH}` | `REPO_ARTIFACT_UPLOAD_TOOL` 中制品源参数 |

## 与现有文档的关系

| 场景 | 读什么 |
|------|--------|
| 参数声明位置、作用域、引用语法 | **本文** |
| 插件输入怎么填 | [plugin-param-assembly.md](plugin-param-assembly.md) + guide |
| 业务组件 value 结构 | [plugin-business-component-fields.md](plugin-business-component-fields.md) |
| 系统参数 / 源参数 / 上游输出 Key | **本文 §系统参数、§上游插件输出** |
| 某插件其他产出参数 | 该插件 guide「输出参数说明」 |

## 常见错误

| 现象 | 原因 | 处理 |
|------|------|------|
| 下游值为空或仍为 `${...}` 字面量 | 上游未执行、未产出，或参数名不一致 | 核对顺序与大小写 |
| `${AGILE_PRODUCT_PATH}` 无值 | 上游未配 `pluginArtifactBuildPath` 或 `name` 不一致 | 核对 ArtifactBuild 配置 |
| 插件参数不生效 | 误写到 `variables` 而非 `with` | 移回 `job.with` |
| 阶段参数未生效 | 写在当前 stage 之后的 stage | 阶段参数仅本阶段及之后可用 |
