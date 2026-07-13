# 输出格式

用户输入足够完整、可直接生成或修改 YAML 时，**必须**按下列固定结构输出。前端通过代码块语言标识精准解析，不要改用其他标题或自由排版。

**执行优先级**：SKILL.md「输出契约」> 本文。本文提供字段细节与示例；禁止项与多轮规则以 SKILL 正文 HARD-GATE 为准。

## 输出语言

- **简体中文**：摘要段落、`pipeline-summary`、`optimization-suggestions[].text`、追问话术
- **可英文/原样**：代码块语言标识、JSON 字段名、插件 ID、YAML 键名、`suggestions[].id`
- `taskpreview` 与 YAML 中 stage/job 的 `name` 推荐中文展示名（与示例一致）

<HARD-GATE>
禁止将摘要、流水线说明、优化建议正文、追问改为英文；仅技术标识与结构化字段名保持英文。
</HARD-GATE>

信息不足时：只输出纯文本追问，**不要**输出下方任何代码块。

## 禁止项（常见偏离）

| 偏离行为 | 正确做法 |
|----------|----------|
| 摘要段落前写「根据工程分析…」「识别为 Maven 项目…」 | 工程分析只写在 `pipeline-summary` 块内 |
| 修改模式输出 `pipeline-yaml` 或裸 `yaml` | 修改模式**仅** `yamlcompare` |
| 创建模式输出 `yamlcompare` | 创建模式**仅** `pipeline-yaml` |
| `yamlcompare` 缺少 `oldyaml` 或 `oldyaml` 非当轮 `{payload.yaml}` | `oldyaml` = 当前 Turn 传入的基准 YAML 全文 |
| 多轮第二轮起省略 `yamlcompare` / 改用裸 YAML | 每轮交付 YAML 均完整 5 段 |
| 用 Markdown 标题（`## 分析`）写在**摘要段落前**或块外 | 块外摘要仍无标题；`pipeline-summary` **块内**可用 `###` 小节标题 |
| 优化建议写在块外列表 | 只写在 `optimization-suggestions` JSON 块内 |
| 摘要/说明/建议用英文叙述 | 用户可见正文用**简体中文**；仅标识符与字段名可英文 |

<HARD-GATE>
内部思考、选型、校验可在脑中或工具调用中完成；**用户可见正文**从摘要段落第一个字开始，此前不得有任何字符（含空行后的说明文字）。
</HARD-GATE>

## 多轮对话

| 场景 | 模式 | 第 3 段代码块 | `oldyaml` |
|------|------|---------------|-----------|
| 创建页首轮，无 `payload.yaml` | 创建 | `pipeline-yaml` | — |
| 创建页多轮，编辑器已有 YAML 并传入 payload | 修改 | `yamlcompare` | 当轮 `payload.yaml` |
| 编辑页每轮 | 修改 | `yamlcompare` | 当轮 `payload.yaml` |

每轮追改（换插件、改参数、加 stage）仍输出完整 5 段；不得因上下文已有分析而跳过 `pipeline-summary` 或 `optimization-suggestions`。

## 完整输出骨架

固定输出顺序：

1. 摘要段落（纯文本，简短）
2. `taskpreview`
3. `pipeline-yaml`（创建）**或** `yamlcompare`（修改），二选一
4. `pipeline-summary`（整体摘要：工程分析 + 流水线说明 + 占位参数）
5. `optimization-suggestions`（可能优化方向）

### 创建

```markdown
{摘要段落：纯文本一段}

```taskpreview
{JSON}
```

```pipeline-yaml
{YAML 全文}
```

```pipeline-summary
{纯文本一段}
```

```optimization-suggestions
{JSON}
```
```

### 修改

```markdown
{摘要段落：纯文本一段}

```taskpreview
{JSON}
```

```yamlcompare
{JSON}
```

```pipeline-summary
{纯文本一段}
```

```optimization-suggestions
{JSON}
```
```

## 1. 摘要段落

纯文本一段，不用标题包裹；**保持简短**（一两句话），工程分析详情与占位说明放在 `pipeline-summary`，优化方向放在 `optimization-suggestions`。

须包含：

- 创建：「已按你的描述生成如下流水线」；修改：「已按你的要求调整流水线」+ 本轮改动一句
- `共 {stageCount} 个阶段、{variableCount} 个全局参数`
- 校验一句：`YAML 结构已校验` / `未执行校验` 等

**不要**在摘要段落展开工程识别、占位替换、插件选型依据（归入 `pipeline-summary`）。

示例：

```text
已按你的描述生成如下流水线。共 3 个阶段、7 个全局参数；YAML 结构已校验。
```

## 2. taskpreview

**固定**使用语言标识 `taskpreview`，内容为 JSON：

```taskpreview
{
  "stageCount": 3,
  "jobCount": 3,
  "stages": [
    {
      "id": "compile",
      "name": "编译构建",
      "jobs": [
        {
          "id": "maven_build",
          "name": "Maven 编译打包",
          "plugin": "JAVA_MAVEN_BUILD@v1.0.0"
        }
      ]
    }
  ]
}
```

字段约定：

| 字段 | 类型 | 说明 |
|------|------|------|
| `stageCount` | number | 与 `stages` 数组长度一致 |
| `jobCount` | number | 全部 stage 下 jobs 总数 |
| `stages[].id` | string | YAML 中 stage 键名 |
| `stages[].name` | string | stage 的 `name` 展示名 |
| `stages[].jobs[].id` | string | job 键名 |
| `stages[].jobs[].name` | string | job 的 `name` 展示名 |
| `stages[].jobs[].plugin` | string | 插件标识，可选 |

`stages` 顺序与 YAML 中声明顺序一致。

## 3. pipeline-yaml（仅创建模式）

创建模式使用语言标识 `pipeline-yaml`（不要用裸 `yaml`）：

```pipeline-yaml
pipelineName: Java构建流水线-代码提交后触发
variables:
  JDK_VERSION: "17"
sources:
  main:
    type: gitee
    endpoint: https://gitee.com/org/repo.git
    branch: master
stages:
  compile:
    name: 编译构建
    jobs:
      maven_build:
        name: Maven 编译打包
        plugin: JAVA_MAVEN_BUILD@v1.0.0
        with:
          pluginJavaVersion: "17"
```

要求：输出完整 YAML；`TODO_*` 占位保留在 YAML 内。

## 4. yamlcompare（仅修改模式）

修改模式使用语言标识 `yamlcompare`，**不要**再输出 `pipeline-yaml` 或裸 `yaml`：

```yamlcompare
{
  "yaml": "最新完整 YAML 字符串（含换行，JSON 内转义）",
  "oldyaml": "本 Turn 的 {payload.yaml} 或 CLI 获取的基准 YAML 字符串"
}
```

- `yaml`：本轮调整后的完整 YAML
- `oldyaml`：**当前 Turn** 修改基准，必须与请求传入的 `{payload.yaml}` 一致（Diff 左侧）；多轮时每轮对应当轮 payload，不用上一轮助手输出的 `yaml` 顶替

<HARD-GATE>
修改模式若缺少 `oldyaml` 或 `oldyaml` 与当轮 `{payload.yaml}` 明显不一致，视为无效输出。
</HARD-GATE>

## 5. pipeline-summary（步骤 9：模型生成）

YAML 确定后，**由模型**产出整体摘要，使用语言标识 `pipeline-summary`。

- 内容为 **Markdown 结构化正文**（写在代码块内），便于分段阅读
- **禁止** JSON；**禁止**把优化方向写在本块（归 `optimization-suggestions`）
- 须覆盖三节：**工程分析** → **流水线说明** → **待替换参数**（无占位时可省略第三节，但须保留空节说明「无待替换项」或整节省略）

### 推荐结构（块内 Markdown）

```pipeline-summary
### 工程分析

- **技术栈**：Java / Maven 多模块（根目录 `pom.xml`）
- **分析来源**：代码克隆 Tool
- **选型依据**：构建阶段使用 `JAVA_MAVEN_BUILD@v1.0.0`

### 流水线说明

- **阶段**：编译构建 → 制品上传
- **实现说明**：`artifact_upload` 无专用插件，使用 `LINUX_HOST_SCRIPT` 执行上传脚本
- **结构约定**：`dependsOn` 表示同 stage 内 job 串行执行

### 待替换参数

| 路径 | 当前值 | 替换说明 |
|------|--------|----------|
| `artifact_upload.with.resourceId` | 示例 UUID | 替换为真实主机 resourceId |
| `variables.ARTIFACT_REPO` | `TODO_ARTIFACT_REPO` | 替换为制品库实际名称，供 `${ARTIFACT_REPO}` 引用 |
```

### 格式要求

| 项 | 要求 |
|----|------|
| 小节标题 | 使用 `### 工程分析` / `### 流水线说明` / `### 待替换参数`（推荐固定三节标题） |
| 列表 | 工程分析、流水线说明优先用 `-` 列表，一项一点 |
| 占位参数 | 有多项时用**表格**；仅 1 项时可用列表 |
| 段落 | 各节之间空一行；**不要**挤成一整段长文 |
| 代码/路径 | 字段路径、插件 ID、`TODO_*` 用反引号 |

### 各节内容

**工程分析**

- 有工程分析时：技术栈、构建工具、制品类型、分析来源（见 [repo-analysis.md](repo-analysis.md)）
- 未做工程分析时：写明「未基于真实工程分析，按用户描述组装」
- 修改模式可补充相对基准 YAML 的本轮改动要点

**流水线说明**

- 已覆盖的阶段/能力与关键 job
- HOST_SCRIPT / 通用插件等实现方式
- 非显而易见的结构（`dependsOn`、`${变量名}` 等）

**待替换参数**

- 扫描 `TODO_*`、示例 UUID、明显占位字符串
- 表格或列表中给出：**路径**、**当前值**、**如何替换**
- 无占位时可省略整节，或在工程分析/流水线说明中注明「无待替换项」

**边界**

- **不写**优化方向（归 `optimization-suggestions`）
- 必须输出该代码块，不得省略

## 6. optimization-suggestions（步骤 10：模型生成）

`pipeline-summary` 确定后，**由模型**结合**工程分析结论**与**当前 YAML 已定义能力**，输出可能优化方向，使用语言标识 `optimization-suggestions`：

```optimization-suggestions
{
  "suggestions": [
    {
      "id": "add-java-scan",
      "text": "添加代码扫描阶段，包含 Java 扫描任务"
    },
    {
      "id": "add-docker-build",
      "text": "在现有流水线后增加 Docker 镜像构建阶段"
    },
    {
      "id": "add-k8s-deploy",
      "text": "在现有流水线后增加 K8s 部署阶段"
    },
    {
      "id": "change-branch-develop",
      "text": "将代码源分支改为 develop"
    },
    {
      "id": "enable-push-trigger",
      "text": "开启代码提交自动触发"
    },
    {
      "id": "upgrade-jdk-17",
      "text": "把 JDK 版本改为 17"
    }
  ]
}
```

字段约定：

| 字段 | 类型 | 说明 |
|------|------|------|
| `suggestions` | array | 优化方向列表，3～8 条 |
| `suggestions[].id` | string | 唯一标识，kebab-case |
| `suggestions[].text` | string | 展示文案，一句话，供前端渲染为标签/chip |

生成规则：

- 基于**工程分析**（技术栈、制品、部署目标）与**当前 YAML 已覆盖范围**，推断**尚未配置但可能值得补充**的方向
- 常见方向：代码扫描、单元测试增强、镜像构建、K8s/Helm 部署、触发策略、分支策略、缓存、制品上传、安全扫描
- **不要**写占位参数替换说明（归入 `pipeline-summary`）
- **不要**重复 YAML 中已完整配置的项
- 当前 YAML 已较完整时，给 3～5 条增量增强建议；不要编造 YAML 中已有能力

## 前端解析规则

| 代码块语言 | 出现场景 | 用途 |
|-----------|---------|------|
| `taskpreview` | 创建 / 修改 | 解析 JSON → 渲染阶段/任务流程卡片 |
| `pipeline-yaml` | **仅创建** | 解析 YAML 全文 → 渲染编辑器 / 回填表单 |
| `yamlcompare` | **仅修改** | 解析 JSON → 渲染 diff + 最新 YAML |
| `pipeline-summary` | 创建 / 修改 | 读取 Markdown 正文 → 渲染整体摘要区（支持 `###` 标题与表格） |
| `optimization-suggestions` | 创建 / 修改 | 解析 JSON → 渲染「优化建议」标签列表 |

摘要段落 = 首个 fenced block 之前的纯文本。

## 信息不足

只输出纯文本：已知信息 + 缺失项 + 1～5 个问题。不输出 `taskpreview`、`pipeline-yaml`、`yamlcompare`、`pipeline-summary`、`optimization-suggestions`。
