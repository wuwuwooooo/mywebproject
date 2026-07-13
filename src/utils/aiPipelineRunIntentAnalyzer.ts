import type { PipelineItem } from '../data/mockPipelines';
import { PIPELINE_GROUPS } from '../data/mockPipelineGroups';

export type PipelineRunAction = 'run' | 'unknown';
export type PipelineRunCategory = 'build' | 'deploy' | 'scan' | 'test' | 'all';

export interface PipelineRunIntent {
  action: PipelineRunAction;
  groupKeyword?: string;
  groupId?: string;
  groupName?: string;
  category: PipelineRunCategory;
  pipelineNameKeyword?: string;
  summary: string;
}

const RUN_KEYWORDS = /运行|执行|触发|跑一下|启动|跑一次|帮我跑|帮我运行|帮我执行/;
const BUILD_KEYWORDS = /编译|构建|build|maven|打包|npm\s*build|gradle|镜像构建/i;
const DEPLOY_KEYWORDS = /部署|deploy|发布|上线|k8s/i;
const SCAN_KEYWORDS = /扫描|scan|sonar|安全|漏洞/i;
const TEST_KEYWORDS = /测试|test|单测|单元测试/i;

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ');
}

function extractGroupKeyword(prompt: string): string | undefined {
  const groupMatch = prompt.match(
    /(?:pipe|Pipe)\s*(?:项目|产品|分组|组)?|pipe\s*项目|pipe\s*分组|pipe\s*组/i,
  );
  if (groupMatch) return groupMatch[0].replace(/\s+/g, '');

  const namedGroup = prompt.match(/([^\s，,。]{2,20})(?:分组|组|空间)/);
  return namedGroup?.[1]?.trim();
}

function extractPipelineNameKeyword(prompt: string): string | undefined {
  const m = prompt.match(/(?:流水线)[是为：:\s]*[「"']?([^「"'\n，,。]{2,30})/);
  if (m) return m[1].trim();

  const nameMatch = prompt.match(/([a-zA-Z0-9_\u4e00-\u9fa5-]{3,30})(?:流水线)?/);
  if (nameMatch && !/运行|执行|触发|编译|构建|pipe/i.test(nameMatch[1])) {
    return nameMatch[1].trim();
  }
  return undefined;
}

function resolveGroup(groupKeyword?: string): { groupId?: string; groupName?: string } {
  if (!groupKeyword) return {};

  const kw = normalize(groupKeyword);
  const matched = PIPELINE_GROUPS.find((group) => {
    const name = normalize(group.name);
    return name.includes(kw) || kw.includes(name.replace(/_/g, '')) || /pipe/.test(name) && /pipe/.test(kw);
  });

  if (matched) {
    return { groupId: matched.id, groupName: matched.name };
  }

  if (/pipe/.test(kw)) {
    const pipeGroup = PIPELINE_GROUPS.find((g) => /pipe/i.test(g.name));
    if (pipeGroup) return { groupId: pipeGroup.id, groupName: pipeGroup.name };
  }

  return { groupName: groupKeyword };
}

function detectCategory(prompt: string): PipelineRunCategory {
  const p = normalize(prompt);
  if (BUILD_KEYWORDS.test(p)) return 'build';
  if (DEPLOY_KEYWORDS.test(p)) return 'deploy';
  if (SCAN_KEYWORDS.test(p)) return 'scan';
  if (TEST_KEYWORDS.test(p)) return 'test';
  return 'all';
}

function isBuildPipeline(pipeline: PipelineItem): boolean {
  const text = [
    pipeline.name,
    ...pipeline.tags,
    ...pipeline.stages.map((s) => s.name),
    ...pipeline.stages.flatMap((s) => s.jobs.map((j) => j.name)),
  ]
    .join(' ')
    .toLowerCase();

  return BUILD_KEYWORDS.test(text) || /java|maven|npm|docker|编译|构建/.test(text);
}

function isDeployPipeline(pipeline: PipelineItem): boolean {
  const text = [
    pipeline.name,
    ...pipeline.stages.map((s) => s.name),
    ...pipeline.stages.flatMap((s) => s.jobs.map((j) => j.name)),
  ]
    .join(' ')
    .toLowerCase();

  return DEPLOY_KEYWORDS.test(text);
}

function isScanPipeline(pipeline: PipelineItem): boolean {
  const text = [pipeline.name, ...pipeline.tags].join(' ').toLowerCase();
  return SCAN_KEYWORDS.test(text) || pipeline.tags.includes('安全');
}

function isTestPipeline(pipeline: PipelineItem): boolean {
  const text = [
    pipeline.name,
    ...pipeline.stages.flatMap((s) => s.jobs.map((j) => j.name)),
  ]
    .join(' ')
    .toLowerCase();

  return TEST_KEYWORDS.test(text);
}

function matchCategory(pipeline: PipelineItem, category: PipelineRunCategory): boolean {
  if (category === 'all') return true;
  if (category === 'build') return isBuildPipeline(pipeline);
  if (category === 'deploy') return isDeployPipeline(pipeline);
  if (category === 'scan') return isScanPipeline(pipeline);
  if (category === 'test') return isTestPipeline(pipeline);
  return true;
}

export function analyzePipelineRunIntent(prompt: string): PipelineRunIntent {
  const trimmed = prompt.trim();
  const action: PipelineRunAction = RUN_KEYWORDS.test(trimmed) ? 'run' : 'unknown';
  const groupKeyword = extractGroupKeyword(trimmed);
  const { groupId, groupName } = resolveGroup(groupKeyword);
  const category = detectCategory(trimmed);
  const pipelineNameKeyword = extractPipelineNameKeyword(trimmed);

  let summary = '已理解您的运行请求';
  if (action === 'unknown') {
    summary = '暂未识别到运行意图，请说明要运行的流水线或分组';
  } else if (groupName && category !== 'all') {
    summary = `将在「${groupName}」分组中查找${category === 'build' ? '编译构建' : category}类流水线`;
  } else if (groupName) {
    summary = `将在「${groupName}」分组中查找匹配的流水线`;
  } else if (category === 'build') {
    summary = '将查找编译构建类流水线';
  }

  return {
    action,
    groupKeyword,
    groupId,
    groupName,
    category,
    pipelineNameKeyword,
    summary,
  };
}

export function searchPipelinesForRun(
  intent: PipelineRunIntent,
  pipelines: PipelineItem[],
): PipelineItem[] {
  let result = [...pipelines];

  if (intent.groupId) {
    result = result.filter((p) => p.groupId === intent.groupId);
  } else if (intent.groupName) {
    const name = normalize(intent.groupName);
    result = result.filter((p) => normalize(p.groupName).includes(name) || name.includes(normalize(p.groupName)));
  }

  if (intent.category !== 'all') {
    result = result.filter((p) => matchCategory(p, intent.category));
  }

  if (intent.pipelineNameKeyword) {
    const kw = normalize(intent.pipelineNameKeyword);
    result = result.filter(
      (p) => normalize(p.name).includes(kw) || kw.includes(normalize(p.name)),
    );
  }

  return result.sort((a, b) => {
    if (a.lastRunStatus === 'success' && b.lastRunStatus !== 'success') return -1;
    if (b.lastRunStatus === 'success' && a.lastRunStatus !== 'success') return 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export const AI_PIPELINE_RUN_PROMPT_EXAMPLES = [
  '帮我运行一下 Pipe 项目的编译构建流水线',
  '触发 Pipe 分组下的 Maven 构建流水线',
  '运行研发一组的前端构建部署流水线',
  '执行 osc 全局共享空间的安全扫描流水线',
];
