import type { PipelinePromptAnalysis, PipelineScenario } from './aiPipelinePromptAnalyzer';

export type PipelineVariableValue = string | number | boolean;

/** 在 YAML 任务字段中引用全局参数 */
export function pipelineVarRef(name: string): string {
  return `\${${name}}`;
}

/**
 * 仅将常改项抽为全局参数（sources 暂不支持参数引用，分支/仓库写在 sources 中）：
 * - 部署环境、运行时版本（JDK / Node）
 * - 镜像名、K8s 命名空间等随环境变化的部署目标
 */
const SCENARIO_VARIABLE_KEYS: Record<PipelineScenario, string[]> = {
  java_build: ['JDK_VERSION', 'DEPLOY_ENV', 'ARTIFACT_REPO'],
  maven_ci: ['JDK_VERSION', 'DEPLOY_ENV'],
  maven_test: ['JDK_VERSION', 'DEPLOY_ENV'],
  code_scan: ['DEPLOY_ENV'],
  npm_ci: ['NODE_VERSION', 'DEPLOY_ENV'],
  npm_full_cicd: ['NODE_VERSION', 'IMAGE_NAME', 'K8S_NAMESPACE', 'DEPLOY_ENV', 'SKIP_DEPLOY'],
  docker_build: ['IMAGE_NAME', 'DEPLOY_ENV'],
  docker_cicd: ['IMAGE_NAME', 'K8S_NAMESPACE', 'DEPLOY_ENV', 'SKIP_DEPLOY'],
  k8s_deploy: ['K8S_NAMESPACE', 'DEPLOY_ENV'],
  host_script: ['DEPLOY_ENV'],
  full_cicd: ['JDK_VERSION', 'IMAGE_NAME', 'K8S_NAMESPACE', 'DEPLOY_ENV', 'SKIP_DEPLOY'],
  generic: ['JDK_VERSION', 'DEPLOY_ENV'],
};

function pickVariables(
  pool: Record<string, PipelineVariableValue>,
  keys: string[],
): Record<string, PipelineVariableValue> {
  const picked: Record<string, PipelineVariableValue> = {};
  for (const key of keys) {
    if (key in pool) picked[key] = pool[key];
  }
  for (const [key, value] of Object.entries(pool)) {
    if (!picked[key] && /^[A-Z][A-Z0-9_]*$/.test(key)) {
      picked[key] = value;
    }
  }
  return picked;
}

/** 根据场景生成全局参数（仅包含常改项，不含 sources 相关字段） */
export function buildPipelineVariables(
  analysis: PipelinePromptAnalysis,
): Record<string, PipelineVariableValue> {
  const pool: Record<string, PipelineVariableValue> = {
    JDK_VERSION: analysis.jdkVersion,
    NODE_VERSION: analysis.nodeVersion,
    DEPLOY_ENV: analysis.deployEnv,
    IMAGE_NAME: analysis.imageName,
    K8S_NAMESPACE: analysis.k8sNamespace,
    ARTIFACT_REPO: 'demo-snapshot',
    SKIP_DEPLOY: false,
    ...analysis.variables,
  };

  return pickVariables(pool, SCENARIO_VARIABLE_KEYS[analysis.scenario]);
}

export function mergePipelineVariables(
  existing: Record<string, unknown> | undefined,
  incoming: Record<string, PipelineVariableValue>,
): Record<string, unknown> {
  return { ...incoming, ...(existing ?? {}) };
}

export function setPipelineVariable(
  variables: Record<string, unknown> | undefined,
  key: string,
  value: PipelineVariableValue,
): Record<string, unknown> {
  return { ...(variables ?? {}), [key]: value };
}
