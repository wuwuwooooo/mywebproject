import { HOSTS } from '../data/mockHosts';
import { YAML_PIPELINE_PLUGINS } from '../data/mockPipelines';
import { parse } from 'yaml';
import type { ParsedPipelineYaml } from './pipelineYamlUtils';

export interface CompletionItem {
  label: string;
  insertText: string;
  description?: string;
  kind: 'keyword' | 'plugin' | 'host' | 'variable';
}

const YAML_KEYWORDS: CompletionItem[] = [
  { label: 'pipelineName', insertText: 'pipelineName: ', description: '流水线名称', kind: 'keyword' },
  { label: 'variables', insertText: 'variables:\n  ', description: '全局参数定义', kind: 'keyword' },
  { label: 'sources', insertText: 'sources:\n  code:\n    repo: \n    branch: ', description: '代码源配置', kind: 'keyword' },
  { label: 'stages', insertText: 'stages:\n  stage1:\n    jobs:\n', description: '流水线阶段列表', kind: 'keyword' },
  { label: 'jobs', insertText: 'jobs:\n', description: '阶段内任务列表', kind: 'keyword' },
  { label: 'plugin', insertText: 'plugin: ', description: '任务插件标识', kind: 'keyword' },
  { label: 'name', insertText: 'name: ', description: '任务展示名称', kind: 'keyword' },
  { label: 'dependsOn', insertText: 'dependsOn:\n  - ', description: '任务依赖', kind: 'keyword' },
  { label: 'strategy', insertText: 'strategy:\n  ', description: '执行策略', kind: 'keyword' },
  { label: 'notify', insertText: 'notify:\n  ', description: '通知设置', kind: 'keyword' },
  { label: 'command', insertText: 'command: |\n  ', description: '执行脚本', kind: 'keyword' },
  { label: 'language', insertText: 'language: shell', description: '脚本语言类型', kind: 'keyword' },
  { label: 'os', insertText: 'os: Linux', description: '主机系统', kind: 'keyword' },
  { label: 'resourceId', insertText: 'resourceId:\n  - ', description: '执行主机标识', kind: 'keyword' },
];

const KEYWORD_HINTS: Record<string, string> = {
  pipelineName: '流水线名称，在 YAML 中定义后页面标题处只读展示',
  variables: '全局参数，YAML 模式下在流程编排中定义，支持单行文本类型',
  sources: '代码源配置，当前版本支持 code/gitlab，需配置 repo 和 branch',
  stages: '流水线阶段列表，每个阶段需包含 jobs',
  jobs: '阶段内的任务列表，每个任务需配置 plugin 和 name',
  plugin: '插件唯一标识，如 HOST_SCRIPT、maven_build@v1.0',
  dependsOn: '同阶段任务依赖列表，定义阶段内串行关系（不可跨阶段引用）',
  strategy: '执行策略，如阻塞、跳过、手动/自动流转',
};

export function getKeywordHint(keyword: string): string | undefined {
  return KEYWORD_HINTS[keyword];
}

/** 根据当前输入获取补全建议 */
export function getCompletionItems(
  yamlText: string,
  cursorPos: number,
  word: string,
): CompletionItem[] {
  const textBefore = yamlText.slice(0, cursorPos);
  const lowerWord = word.toLowerCase();

  if (textBefore.endsWith('$') || textBefore.endsWith('${')) {
    return getVariableCompletions(yamlText);
  }

  if (lowerWord.startsWith('host') || word === '') {
    const hostItems = getHostCompletions(word);
    if (hostItems.length > 0 && isInJobsContext(textBefore)) {
      return hostItems;
    }
  }

  const pluginItems = YAML_PIPELINE_PLUGINS.filter(
    (p) =>
      !word ||
      p.identifier.toLowerCase().includes(lowerWord) ||
      p.name.toLowerCase().includes(lowerWord),
  ).map((p) => ({
    label: p.identifier,
    insertText: generatePluginSnippet(p.identifier),
    description: p.name,
    kind: 'plugin' as const,
  }));

  const keywordItems = YAML_KEYWORDS.filter(
    (k) => !word || k.label.toLowerCase().startsWith(lowerWord),
  );

  if (isInJobsContext(textBefore) && pluginItems.length > 0) {
    return pluginItems;
  }

  return [...keywordItems, ...pluginItems.filter((p) => !keywordItems.some((k) => k.label === p.label))];
}

function isInJobsContext(textBefore: string): boolean {
  return /jobs:\s*$/m.test(textBefore) || /\n\s+\w+:\s*$/m.test(textBefore.split('jobs:').pop() ?? '');
}

function getHostCompletions(word: string): CompletionItem[] {
  const lower = word.toLowerCase();
  return HOSTS.filter(
    (h) =>
      !word ||
      h.name.toLowerCase().includes(lower) ||
      h.id.toLowerCase().includes(lower),
  ).map((h) => ({
    label: `${h.name} (${h.id})`,
    insertText: `${h.id} # ${h.name}`,
    description: h.os,
    kind: 'host' as const,
  }));
}

function getVariableCompletions(yamlText: string): CompletionItem[] {
  try {
    const doc = parse(yamlText) as ParsedPipelineYaml;
    const vars = doc.variables ?? {};
    return Object.keys(vars).map((key) => ({
      label: key,
      insertText: `\${${key}}`,
      description: `全局参数 ${key}`,
      kind: 'variable' as const,
    }));
  } catch {
    return [];
  }
}

function generatePluginSnippet(identifier: string): string {
  const plugin = YAML_PIPELINE_PLUGINS.find((p) => p.identifier === identifier);
  if (!plugin) return `plugin: ${identifier}`;
  const lines = plugin.yamlExample.split('\n');
  const snippet = lines.slice(1).join('\n  ');
  return snippet;
}
