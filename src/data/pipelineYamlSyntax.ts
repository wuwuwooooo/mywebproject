/**
 * Gitee Pipe 声明式 YAML 流水线语法规则（与产品设计及示例配置对齐）
 */
export const PIPELINE_YAML_SYNTAX_RULES = `
## 顶层结构
- pipelineName: 流水线名称（必填）
- sources: 代码源配置（建议配置）
- variables: 全局参数（可选，仅放置部署环境、JDK 等常改项；sources 暂不支持 \$\{{参数名\}} 引用）
- stages 中任务字段可通过 \$\{{参数名\}} 引用 variables；构建命令、插件版本等稳定配置保留在 stages
- sources 的 branch、endpoint 等请直接填写具体值
- stages: 阶段列表（必填，至少一个阶段）
- strategy / notify: 可选

## sources 规则
- 以源唯一标识为 key，如 demo-source、demo-repo
- 子字段：type(gitee/gitlab)、branch、endpoint(仓库地址) 或 repo
- trigger.enable / trigger.branch 用于自动触发（pattern、match、event）

## stages 规则
- 阶段 key 为唯一标识，字母开头，仅含字母数字下划线
- 每阶段必须包含 jobs，至少一个任务
- 可选 name 作为阶段展示名
- jobs 下任务 key 唯一，包含 plugin、name
- plugin 格式：PLUGIN_ID 或 _system@PLUGIN_ID@version
- dependsOn 仅可引用**同阶段**内其他任务，用于阶段内串行；阶段间按 stages 声明顺序串行执行，不可跨阶段依赖

## 第一期支持插件（示例）
- _system@JAVA_MAVEN@v1.0.0 — Maven 构建
- _system@MAVEN_UNIT_TEST@v1.0.0 — Maven 单元测试
- BUG_BYE_JAVA / BUG_BYE_JS — 代码扫描
- HOST_SCRIPT / HOST_COMPILATION — 主机命令执行（亦用于无专用插件时的兜底实现）
- _system@image-build@* — 镜像构建
- _system@K8s-deploy@* — K8s 部署

## AI 生成兜底规则
- 若解析出的任务在流水线中无对应插件，自动改用 HOST_SCRIPT，在 command 中编写 Shell 脚本实现（如制品上传、质量门禁、通知等）
`;

export const DEFAULT_SOURCE_ENDPOINT =
  'http://631-one.dev.gitee.work/osc/dtd/java-maven-pipe-repo.git';

export const DEFAULT_SOURCE_BRANCH = 'master';
