# 代码仓拉取与工程分析

`sources.*.type` 为 `gitee` 或 `gitlab`，且 `endpoint` 或 `branch` 有调整（含创建场景）时，必须先取得工程上下文并分析，再选型插件与组装 YAML。

页面上下文 `{payload.endpoint}`、`{payload.branch}` 为当前页面选中的仓库与分支；创建场景或 YAML 尚无 sources 时，以此作为默认代码源。

可跳过：非代码仓 source；或 endpoint、branch 均未变且已有可用工程分析结论。

## 触发条件

```
sources 含 type ∈ {gitee, gitlab}
AND (创建场景 OR endpoint 变更 OR branch 变更 OR 无工程分析结论)
```

| 字段 | 路径 | 页面上下文 |
|------|------|------------|
| 源类型 | `sources.<source_id>.type` | — |
| 仓库地址 | `sources.<source_id>.endpoint` | `{payload.endpoint}` |
| 分支 | `sources.<source_id>.branch` | `{payload.branch}` |

## 取得工程上下文

按优先级择一路径，取得可扫描的工程根目录或等价文件集合：

```
- [ ] 1. 确认 endpoint、branch、type（优先 `{payload.endpoint}`、`{payload.branch}`，否则读 YAML `sources`）
- [ ] 2. 按 A → B → C 尝试取得工程
- [ ] 3. 扫描工程特征文件
- [ ] 4. 将工程分析结论写入 `pipeline-summary` 代码块（**禁止**作为助手回复前缀或块外正文输出）
```

### A. 代码克隆 Tool（服务端 Agent）

当前环境有代码克隆 Tool 时，调用并传入 `endpoint`、`branch`、`type`（`gitee` / `gitlab`）。

Tool 内部通常完成鉴权、下载代码库压缩包、解压；使用 Tool 返回的工程目录，不要自行写 shell、curl、git。

### B. 本地工作区（IDE / 本地 Agent）

无代码克隆 Tool，但可读取当前工作区或用户指定目录时：

1. 确认该目录对应当前 `endpoint`、`branch`（或用户已声明即为目标仓库）
2. 以该目录作为工程根目录扫描
3. 在 `pipeline-summary` **代码块内**注明 **基于本地工作区分析**

### C. 用户提供的工程材料

A、B 均不可用时：

1. 向用户索要 `pom.xml`、`package.json`、`build.gradle` 等关键构建文件，或目录结构说明
2. 基于用户提供内容推断技术栈
3. 在 `pipeline-summary` **代码块内**注明 **基于用户提供材料分析，未拉取代码仓**

### 均不可

A、B、C 均无法满足时：向用户索要关键信息；或输出带 `TODO_*` 的保守草稿，在 `pipeline-summary` **代码块内**注明 **未基于真实工程分析**。

<HARD-GATE>
未取得工程上下文并完成分析前，禁止进入插件选型与 YAML 组装。禁止凭用户口述技术栈填写插件参数。
</HARD-GATE>

## 工程分析

扫描工程根目录或用户提供的关键文件：

| 文件 / 特征 | 推断 |
|------------|------|
| `pom.xml` | Java / Maven → `JAVA_MAVEN_BUILD@v1.0.0` |
| `build.gradle` / `settings.gradle` | Gradle → `GRADLE_BUILD@v1.0.0` |
| `package.json` | Node.js → `NPM_BUILD@v1.0.0` |
| `go.mod` | Go → `GOLANG_BUILD@v1.0.0` |
| `requirements.txt` / `pyproject.toml` | Python → `PYTHON_BUILD@v1.0.0` |
| `Dockerfile` | 镜像构建 → `IMAGE_BUILD@v1.0.0` |
| `*.csproj` / `*.sln` | .NET → `DOTNET_BUILD@v1.0.0` |

将工程分析结论写入 `pipeline-summary` **代码块**（推荐放在 `### 工程分析` 小节，禁止写在块外）：

- 主要语言与构建工具
- 推荐插件及 `with` 参数线索
- 后续 stage（测试、扫描、镜像、部署）
- 分析来源：克隆 Tool / 本地工作区 / 用户提供材料
- 不确定项用 `TODO_*`，替换说明写在 `pipeline-summary` 代码块内

## 衔接 YAML

1. 写入或更新 `sources` 的 `endpoint`、`branch`
2. 按分析结论选插件，读 `plugins/<PLUGIN_ID>/guide.md`
3. 按 [job-structure.md](job-structure.md) 组装 job，`with` 优先用分析结果

```yaml
sources:
  main:
    type: gitee
    endpoint: https://gitee.com/org/repo.git
    branch: master
defaultWorkspace: main
```

`endpoint` 或 `branch` 变更后，重新取得工程上下文、分析，再更新 YAML。
