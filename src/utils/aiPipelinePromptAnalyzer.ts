import type { CodeProjectType } from '../data/mockCodeProjects';

export type PipelineScenario =
  | 'java_build'
  | 'maven_ci'
  | 'maven_test'
  | 'code_scan'
  | 'npm_ci'
  | 'npm_full_cicd'
  | 'docker_build'
  | 'docker_cicd'
  | 'k8s_deploy'
  | 'host_script'
  | 'full_cicd'
  | 'generic';

export interface PipelinePromptAnalysis {
  scenario: PipelineScenario;
  pipelineName: string;
  sourceId: string;
  branch: string;
  endpoint: string;
  jdkVersion: string;
  mavenVersion: string;
  nodeVersion: string;
  deployEnv: string;
  k8sNamespace: string;
  imageName: string;
  enableAutoTrigger: boolean;
  variables: Record<string, string | number | boolean>;
  stages: string[];
  summary: string;
  /** 来自所选代码库的工程类型 */
  codeProjectType?: CodeProjectType;
  codeProjectName?: string;
}

const DEFAULT_ENDPOINT =
  'http://631-one.dev.gitee.work/osc/dtd/java-maven-pipe-repo.git';

function normalize(prompt: string): string {
  return prompt.toLowerCase().replace(/\s+/g, ' ');
}

function extractName(prompt: string): string | null {
  const m = prompt.match(
    /(?:流水线(?:名称)?[是为：:\s]+|叫做|名为|创建(?:一条)?)\s*[「"']?([^「"'\n，,。]{2,30})/,
  );
  return m?.[1]?.trim() ?? null;
}

function extractBranch(prompt: string): string {
  const m = prompt.match(/(?:分支|branch)[是为：:\s]+[`"']?(\w[\w./-]*)[`"']?/i);
  if (m) return m[1];
  if (/develop/i.test(prompt)) return 'develop';
  if (/\bdev\b/i.test(prompt)) return 'dev';
  return 'master';
}

function extractEndpoint(prompt: string): string {
  const m = prompt.match(/(https?:\/\/[^\s，,。]+?\.git)/i);
  return m?.[1] ?? DEFAULT_ENDPOINT;
}

function extractJdk(prompt: string): string {
  const m = prompt.match(/jdk\s*(\d{1,2})|java\s*(\d{1,2})/i);
  return m?.[1] ?? m?.[2] ?? '17';
}

function extractNodeVersion(prompt: string): string {
  const m = prompt.match(/node\s*(\d{1,2})|nodejs\s*(\d{1,2})/i);
  return m?.[1] ?? m?.[2] ?? '18';
}

function extractDeployEnv(prompt: string): string {
  const p = normalize(prompt);
  if (/生产|prod/.test(p)) return 'prod';
  if (/预发|staging/.test(p)) return 'staging';
  if (/\bsit\b/.test(p)) return 'sit';
  if (/测试|test/.test(p)) return 'test';
  if (/开发|dev/.test(p)) return 'dev';
  return 'test';
}

function extractImageName(prompt: string): string | null {
  const m = prompt.match(/镜像[名为：:\s]+[`"']?([^\s`"']+:[^\s`"']+)[`"']?/i);
  return m?.[1] ?? null;
}

/** Java 构建流水线：编译打包 + 单元测试 + 制品上传等组合场景 */
function isJavaBuildPipeline(p: string): boolean {
  const hasBuild = /java|maven|编译|打包|构建|jar/i.test(p);
  const hasTest = /单元测试|单测|unit\s*test|mvn\s*test/i.test(p);
  const hasArtifact = /制品|上传|artifact/i.test(p);
  if (!hasBuild) return false;
  if (/java\s*构建|构建流水线/.test(p) && (hasTest || hasArtifact || /编译|打包/.test(p))) {
    return true;
  }
  if (hasBuild && hasTest && hasArtifact) return true;
  if (hasBuild && /编译打包|编译.*打包/.test(p) && hasTest) return true;
  return false;
}

function inferScenario(p: string): PipelineScenario {
  if (/扫描|scan|sonar|质量|漏洞/.test(p)) return 'code_scan';
  if (isJavaBuildPipeline(p)) return 'java_build';
  if (/单测|单元测试|unit\s*test|maven\s*test/.test(p)) return 'maven_test';
  if (/k8s|kubernetes|部署|deploy/.test(p) && /镜像|docker|构建|maven|npm/.test(p)) {
    return 'full_cicd';
  }
  if (/k8s|kubernetes/.test(p)) return 'k8s_deploy';
  if (/镜像|docker|image/.test(p)) return 'docker_build';
  if (/npm|node|前端|vue|react/.test(p)) return 'npm_ci';
  if (/主机|shell|脚本|host/.test(p)) return 'host_script';
  if (/maven|java|编译|打包|构建/.test(p)) return 'maven_ci';
  return 'generic';
}

function defaultName(scenario: PipelineScenario): string {
  const map: Record<PipelineScenario, string> = {
    java_build: 'Java 构建流水线',
    maven_ci: 'Maven 构建流水线',
    maven_test: 'Maven 单元测试流水线',
    code_scan: '代码扫描流水线',
    npm_ci: 'NPM 构建流水线',
    npm_full_cicd: 'NPM 集成流水线',
    docker_build: '镜像构建流水线',
    docker_cicd: '容器集成流水线',
    k8s_deploy: 'K8s 部署流水线',
    host_script: '主机脚本流水线',
    full_cicd: '构建部署流水线',
    generic: 'YAML 流水线',
  };
  return map[scenario];
}

export function analyzePipelinePrompt(prompt: string): PipelinePromptAnalysis {
  const trimmed = prompt.trim();
  const p = normalize(trimmed);
  const scenario = inferScenario(p);
  const pipelineName = extractName(trimmed) ?? defaultName(scenario);
  const branch = extractBranch(trimmed);
  const endpoint = extractEndpoint(trimmed);
  const jdkVersion = extractJdk(trimmed);
  const nodeVersion = extractNodeVersion(trimmed);
  const deployEnv = extractDeployEnv(trimmed);
  const k8sNamespace = /\bnamespace\b|命名空间/.test(p)
    ? (trimmed.match(/命名空间[是为：:\s]+[`"']?(\w[\w-]*)[`"']?/i)?.[1] ?? deployEnv)
    : deployEnv;
  const imageName = extractImageName(trimmed) ?? 'demo/app:latest';
  const enableAutoTrigger = /自动触发|webhook|代码提交|push/.test(p);

  const variables: Record<string, string | number | boolean> = {};
  if (/跳过|skip/i.test(p)) {
    variables.SKIP_DEPLOY = true;
  }
  const envMatch = trimmed.match(/(?:环境|DEPLOY_ENV)[是为：:\s]+[`"']?(\w+)[`"']?/i);
  if (envMatch) {
    variables.DEPLOY_ENV = envMatch[1];
  }

  const stages: string[] = [];
  if (scenario === 'full_cicd') stages.push('compile', 'image', 'deploy');
  else if (scenario === 'code_scan') stages.push('scan');
  else if (scenario === 'java_build') stages.push('compile', 'test', 'publish');
  else stages.push('stage1');

  const summaryMap: Record<PipelineScenario, string> = {
    java_build: 'Maven 编译打包 → 单元测试 → 制品上传',
    maven_ci: 'Java Maven 编译打包',
    maven_test: 'Maven 单元测试与报告',
    code_scan: '多语言代码安全扫描',
    npm_ci: 'NPM 安装与构建',
    npm_full_cicd: 'NPM 构建 → 镜像构建 → K8s 部署',
    docker_build: 'Docker 镜像构建推送',
    docker_cicd: '镜像构建 → K8s 部署',
    k8s_deploy: 'Kubernetes 集群部署',
    host_script: '主机 Shell 脚本执行',
    full_cicd: 'Maven 构建 → 镜像构建 → K8s 部署',
    generic: '基础 YAML 流水线骨架',
  };

  return {
    scenario,
    pipelineName,
    sourceId: 'demo-source',
    branch,
    endpoint,
    jdkVersion,
    mavenVersion: '3.6.3',
    nodeVersion,
    deployEnv,
    k8sNamespace,
    imageName,
    enableAutoTrigger,
    variables,
    stages,
    summary: summaryMap[scenario],
  };
}
