import { parse } from 'yaml';
import type { PipelineItem } from '../data/mockPipelines';
import { CODE_PROJECTS } from '../data/mockCodeProjects';
import type { ParsedPipelineYaml } from './pipelineYamlUtils';

export interface PipelineRunVariable {
  key: string;
  label: string;
  value: string;
  defaultValue: string;
  type: 'string' | 'boolean' | 'number';
  description?: string;
}

export interface PipelineRunSourceConfig {
  sourceKey: string;
  sourceName: string;
  repo: string;
  branch: string;
  defaultBranch: string;
  branchOptions: string[];
}

export interface PipelineRunConfig {
  pipelineId: string;
  pipelineName: string;
  sources: PipelineRunSourceConfig[];
  variables: PipelineRunVariable[];
}

function normalizeVariableValue(value: unknown): { type: PipelineRunVariable['type']; text: string } {
  if (typeof value === 'boolean') return { type: 'boolean', text: value ? 'true' : 'false' };
  if (typeof value === 'number') return { type: 'number', text: String(value) };
  return { type: 'string', text: String(value ?? '') };
}

function variableLabel(key: string): string {
  const labels: Record<string, string> = {
    JDK_VERSION: 'JDK 版本',
    MAVEN_GOALS: 'Maven 目标',
    NODE_VERSION: 'Node 版本',
    DEPLOY_ENV: '部署环境',
    IMAGE_NAME: '镜像名称',
    ISSKIP: '跳过步骤',
  };
  return labels[key] ?? key;
}

function resolveBranchOptions(repo: string, defaultBranch: string): string[] {
  const repoKey = repo.replace(/^https?:\/\/[^/]+\//, '').replace(/\.git$/, '');
  const matchedProject = CODE_PROJECTS.find(
    (p) =>
      p.repoPath === repoKey ||
      p.name === repo ||
      repoKey.endsWith(p.repoPath) ||
      repo.includes(p.name),
  );

  const branches = matchedProject?.branches ?? [defaultBranch, 'master', 'develop', 'release'];
  return [...new Set([defaultBranch, ...branches])];
}

function parseSourcesFromYaml(
  yamlText: string,
  fallbackRepo: string,
  fallbackBranch: string,
): PipelineRunSourceConfig[] {
  try {
    const doc = parse(yamlText) as ParsedPipelineYaml;
    if (!doc.sources || typeof doc.sources !== 'object') return [];

    return Object.entries(doc.sources).map(([sourceKey, source]) => {
      const s = source as {
        aliasName?: string;
        repo?: string;
        endpoint?: string;
        branch?: string;
      };
      const repo = s.repo ?? s.endpoint ?? fallbackRepo;
      const defaultBranch = s.branch ?? fallbackBranch;
      return {
        sourceKey,
        sourceName: s.aliasName ?? sourceKey,
        repo,
        branch: defaultBranch,
        defaultBranch,
        branchOptions: resolveBranchOptions(repo, defaultBranch),
      };
    });
  } catch {
    return [];
  }
}

function parseVariablesFromYaml(yamlText: string): PipelineRunVariable[] {
  try {
    const doc = parse(yamlText) as ParsedPipelineYaml;
    if (!doc.variables || typeof doc.variables !== 'object') return [];

    return Object.entries(doc.variables).map(([key, rawValue]) => {
      const { type, text } = normalizeVariableValue(rawValue);
      return {
        key,
        label: variableLabel(key),
        value: text,
        defaultValue: text,
        type,
      };
    });
  } catch {
    return [];
  }
}

function buildFallbackVariables(pipeline: PipelineItem): PipelineRunVariable[] {
  const isJava = pipeline.tags.includes('Java') || /java|maven/i.test(pipeline.name);
  const isFrontend = pipeline.tags.includes('前端') || /前端|frontend|npm/i.test(pipeline.name);

  if (isJava) {
    return [
      {
        key: 'JDK_VERSION',
        label: variableLabel('JDK_VERSION'),
        value: '17',
        defaultValue: '17',
        type: 'string',
        description: 'Maven 编译使用的 JDK 版本',
      },
      {
        key: 'MAVEN_GOALS',
        label: variableLabel('MAVEN_GOALS'),
        value: 'clean package -DskipTests',
        defaultValue: 'clean package -DskipTests',
        type: 'string',
        description: 'Maven 构建目标',
      },
    ];
  }

  if (isFrontend) {
    return [
      {
        key: 'NODE_VERSION',
        label: variableLabel('NODE_VERSION'),
        value: '18',
        defaultValue: '18',
        type: 'string',
        description: 'Node.js 运行版本',
      },
      {
        key: 'DEPLOY_ENV',
        label: variableLabel('DEPLOY_ENV'),
        value: 'test',
        defaultValue: 'test',
        type: 'string',
        description: '部署目标环境',
      },
    ];
  }

  return [
    {
      key: 'RUN_MODE',
      label: '运行模式',
      value: 'default',
      defaultValue: 'default',
      type: 'string',
      description: '流水线运行模式',
    },
  ];
}

export function buildDefaultPipelineRunConfig(pipeline: PipelineItem): PipelineRunConfig {
  const yamlSources = pipeline.yamlContent
    ? parseSourcesFromYaml(pipeline.yamlContent, pipeline.sourceRepo, pipeline.sourceBranch)
    : [];

  const sources =
    yamlSources.length > 0
      ? yamlSources
      : [
          {
            sourceKey: 'code',
            sourceName: pipeline.sourceRepo,
            repo: pipeline.sourceRepo,
            branch: pipeline.sourceBranch,
            defaultBranch: pipeline.sourceBranch,
            branchOptions: resolveBranchOptions(pipeline.sourceRepo, pipeline.sourceBranch),
          },
        ];

  const yamlVariables = pipeline.yamlContent ? parseVariablesFromYaml(pipeline.yamlContent) : [];
  const variables = yamlVariables.length > 0 ? yamlVariables : buildFallbackVariables(pipeline);

  return {
    pipelineId: pipeline.id,
    pipelineName: pipeline.name,
    sources,
    variables,
  };
}

export function clonePipelineRunConfig(config: PipelineRunConfig): PipelineRunConfig {
  return {
    ...config,
    sources: config.sources.map((s) => ({ ...s, branchOptions: [...s.branchOptions] })),
    variables: config.variables.map((v) => ({ ...v })),
  };
}

export function isRunConfigUsingDefaults(config: PipelineRunConfig): boolean {
  const sourcesDefault = config.sources.every((s) => s.branch === s.defaultBranch);
  const variablesDefault = config.variables.every((v) => v.value === v.defaultValue);
  return sourcesDefault && variablesDefault;
}

export function formatRunConfigSummary(config: PipelineRunConfig): string {
  const sourcePart = config.sources
    .map((s) => `${s.sourceName} · ${s.repo} @ ${s.branch}`)
    .join('；');
  const variablePart =
    config.variables.length > 0
      ? config.variables.map((v) => `${v.key}=${v.value}`).join(', ')
      : '无';
  return `${sourcePart} | 参数：${variablePart}`;
}

export function configVariablesToRecord(config: PipelineRunConfig): Record<string, string> {
  return Object.fromEntries(config.variables.map((v) => [v.key, v.value]));
}

export function getPrimarySourceBranch(config: PipelineRunConfig): string {
  return config.sources[0]?.branch ?? 'master';
}

export function getPrimarySourceRepo(config: PipelineRunConfig): string {
  return config.sources[0]?.repo ?? '';
}
