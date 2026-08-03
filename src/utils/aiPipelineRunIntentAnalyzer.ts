import type { PipelineItem } from '../data/mockPipelines';
import { PIPELINE_GROUPS } from '../data/mockPipelineGroups';
import type { PipeProductAssistantMessage } from '../data/pipeProductAiAssistantSession';

export type PipelineRunAction = 'run' | 'unknown';
export type PipelineRunCategory = 'build' | 'deploy' | 'scan' | 'test' | 'all';

export interface PipelineRunIntent {
  action: PipelineRunAction;
  spaceKeyword?: string;
  spaceName?: string;
  groupKeyword?: string;
  groupId?: string;
  groupName?: string;
  category: PipelineRunCategory;
  pipelineNameKeyword?: string;
  sourceKeyword?: string;
  /** 用户指向会话内刚创建/编辑的流水线 */
  useContextPipeline?: boolean;
  contextPipelineId?: string;
  summary: string;
}

const RUN_KEYWORDS = /运行|执行|触发|跑一下|启动|跑一次|帮我跑|帮我运行|帮我执行/;
const CONTEXT_KEYWORDS = /刚创建|刚新建|刚编辑|刚改|刚保存|这条流水线|这个流水线|这条|这个|刚才/;
const BUILD_KEYWORDS = /编译|构建|build|maven|打包|npm\s*build|gradle|镜像构建/i;
const DEPLOY_KEYWORDS = /部署|deploy|发布|上线|k8s/i;
const SCAN_KEYWORDS = /扫描|scan|sonar|安全|漏洞/i;
const TEST_KEYWORDS = /测试|test|单测|单元测试/i;

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ');
}

function extractSpaceKeyword(prompt: string): string | undefined {
  const spaceMatch = prompt.match(/([^\s，,。]{2,24})(?:空间|租户)/);
  if (spaceMatch) return spaceMatch[1].trim();

  if (/osc\s*全局|全局共享/i.test(prompt)) return 'osc全局_共享';
  return undefined;
}

function extractGroupKeyword(prompt: string): string | undefined {
  const groupMatch = prompt.match(
    /(?:pipe|Pipe)\s*(?:项目|产品|分组|组)?|pipe\s*项目|pipe\s*分组|pipe\s*组/i,
  );
  if (groupMatch) return groupMatch[0].replace(/\s+/g, '');

  const namedGroup = prompt.match(/([^\s，,。]{2,20})(?:分组|组)/);
  return namedGroup?.[1]?.trim();
}

function extractSourceKeyword(prompt: string): string | undefined {
  const urlMatch = prompt.match(/(?:https?:\/\/)?(?:gitee\.com|github\.com)\/[^\s，,。]+/i);
  if (urlMatch) return urlMatch[0].trim();

  const repoMatch = prompt.match(/(?:仓库|源码|代码库)[是为：:\s]*[「"']?([^\s「"'\n，,。]{2,40})/);
  if (repoMatch) return repoMatch[1].trim();

  const pathMatch = prompt.match(/\b([a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+)\b/);
  if (pathMatch && !/pipe/i.test(pathMatch[1])) return pathMatch[1];

  const nameMatch = prompt.match(/([a-zA-Z0-9_][a-zA-Z0-9_-]{2,30})\s*(?:仓库|repo)/i);
  return nameMatch?.[1]?.trim();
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

function resolveSpace(spaceKeyword?: string): { spaceName?: string; groupIds?: string[] } {
  if (!spaceKeyword) return {};

  const kw = normalize(spaceKeyword);
  const matchedGroups = PIPELINE_GROUPS.filter((group) => {
    const name = normalize(group.name);
    return name.includes(kw) || kw.includes(name.replace(/_/g, ''));
  });

  if (matchedGroups.length > 0) {
    return {
      spaceName: matchedGroups[0].name,
      groupIds: matchedGroups.map((g) => g.id),
    };
  }

  if (/osc|全局|共享/.test(kw)) {
    const oscGroup = PIPELINE_GROUPS.find((g) => /osc|共享/i.test(g.name));
    if (oscGroup) return { spaceName: oscGroup.name, groupIds: [oscGroup.id] };
  }

  return { spaceName: spaceKeyword };
}

function resolveGroup(groupKeyword?: string): { groupId?: string; groupName?: string } {
  if (!groupKeyword) return {};

  const kw = normalize(groupKeyword);
  const matched = PIPELINE_GROUPS.find((group) => {
    const name = normalize(group.name);
    return name.includes(kw) || kw.includes(name.replace(/_/g, '')) || (/pipe/.test(name) && /pipe/.test(kw));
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

function matchSource(pipeline: PipelineItem, sourceKeyword: string): boolean {
  const kw = normalize(sourceKeyword);
  const haystack = normalize(
    [pipeline.sourceRepo, pipeline.sourceInfo, pipeline.sourceBranch, pipeline.yamlContent ?? ''].join(' '),
  );
  return haystack.includes(kw) || kw.includes(normalize(pipeline.sourceRepo));
}

function scorePipeline(pipeline: PipelineItem, intent: PipelineRunIntent): number {
  let score = 0;

  if (intent.contextPipelineId && pipeline.id === intent.contextPipelineId) {
    score += 1000;
  }

  if (intent.pipelineNameKeyword) {
    const kw = normalize(intent.pipelineNameKeyword);
    const name = normalize(pipeline.name);
    if (name === kw) score += 500;
    else if (name.includes(kw) || kw.includes(name)) score += 200;
  }

  if (intent.sourceKeyword && matchSource(pipeline, intent.sourceKeyword)) {
    score += 150;
  }

  if (intent.groupId && pipeline.groupId === intent.groupId) score += 80;
  else if (intent.groupName && normalize(pipeline.groupName).includes(normalize(intent.groupName))) {
    score += 60;
  }

  if (intent.spaceName && normalize(pipeline.groupName).includes(normalize(intent.spaceName))) {
    score += 40;
  }

  if (pipeline.lastRunStatus === 'success') score += 5;

  return score;
}

/** 从历史会话消息中取最近 create/modify 保存的流水线 */
export function findSessionContextPipeline(
  messages: PipeProductAssistantMessage[],
): PipelineItem | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (msg.role !== 'assistant') continue;
    if ((msg.kind === 'create-saved' || msg.kind === 'pipeline-modify-preview') && msg.createdPipeline) {
      if (msg.kind === 'pipeline-modify-preview' && msg.awaitingApplyConfirm) continue;
      return msg.createdPipeline;
    }
  }
  return null;
}

export function analyzePipelineRunIntent(
  prompt: string,
  options?: { contextPipelineId?: string },
): PipelineRunIntent {
  const trimmed = prompt.trim();
  const action: PipelineRunAction = RUN_KEYWORDS.test(trimmed) ? 'run' : 'unknown';
  const useContextPipeline = CONTEXT_KEYWORDS.test(trimmed) && !extractPipelineNameKeyword(trimmed);
  const spaceKeyword = extractSpaceKeyword(trimmed);
  const { spaceName, groupIds: spaceGroupIds } = resolveSpace(spaceKeyword);
  const groupKeyword = extractGroupKeyword(trimmed);
  const { groupId, groupName } = resolveGroup(groupKeyword);
  const category = detectCategory(trimmed);
  const pipelineNameKeyword = extractPipelineNameKeyword(trimmed);
  const sourceKeyword = extractSourceKeyword(trimmed);
  const contextPipelineId = useContextPipeline ? options?.contextPipelineId : undefined;

  let summary = '已理解您的运行请求';
  if (action === 'unknown') {
    summary = '暂未识别到运行意图，请说明要运行的流水线或分组';
  } else if (useContextPipeline && contextPipelineId) {
    summary = '将运行会话中刚保存的流水线';
  } else if (sourceKeyword && groupName) {
    summary = `将在「${groupName}」分组中查找与「${sourceKeyword}」相关的流水线`;
  } else if (sourceKeyword) {
    summary = `将按源信息「${sourceKeyword}」检索关联流水线`;
  } else if (spaceName && groupName && category !== 'all') {
    summary = `将在「${spaceName} / ${groupName}」中查找${category === 'build' ? '编译构建' : category}类流水线`;
  } else if (groupName && category !== 'all') {
    summary = `将在「${groupName}」分组中查找${category === 'build' ? '编译构建' : category}类流水线`;
  } else if (groupName) {
    summary = `将在「${groupName}」分组中查找匹配的流水线`;
  } else if (spaceName) {
    summary = `将在「${spaceName}」空间中查找匹配的流水线`;
  } else if (category === 'build') {
    summary = '将查找编译构建类流水线';
  }

  return {
    action,
    spaceKeyword,
    spaceName,
    groupKeyword,
    groupId: groupId ?? spaceGroupIds?.[0],
    groupName,
    category,
    pipelineNameKeyword,
    sourceKeyword,
    useContextPipeline,
    contextPipelineId,
    summary,
  };
}

export function searchPipelinesForRun(
  intent: PipelineRunIntent,
  pipelines: PipelineItem[],
): PipelineItem[] {
  if (intent.contextPipelineId) {
    const contextHit = pipelines.find((p) => p.id === intent.contextPipelineId);
    if (contextHit) return [contextHit];
  }

  let result = [...pipelines];

  if (intent.groupId) {
    result = result.filter((p) => p.groupId === intent.groupId);
  } else if (intent.groupName) {
    const name = normalize(intent.groupName);
    result = result.filter(
      (p) => normalize(p.groupName).includes(name) || name.includes(normalize(p.groupName)),
    );
  } else if (intent.spaceName) {
    const name = normalize(intent.spaceName);
    result = result.filter((p) => normalize(p.groupName).includes(name));
  }

  if (intent.sourceKeyword) {
    result = result.filter((p) => matchSource(p, intent.sourceKeyword!));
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

  return result
    .map((pipeline) => ({ pipeline, score: scorePipeline(pipeline, intent) }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.pipeline.lastRunStatus === 'success' && b.pipeline.lastRunStatus !== 'success') return -1;
      if (b.pipeline.lastRunStatus === 'success' && a.pipeline.lastRunStatus !== 'success') return 1;
      return b.pipeline.updatedAt.localeCompare(a.pipeline.updatedAt);
    })
    .map(({ pipeline }) => pipeline);
}

export const AI_PIPELINE_RUN_PROMPT_EXAMPLES = [
  '帮我运行 gitee.com/osc/pipe-demo 仓库关联的 Maven 构建流水线',
  '触发 osc 全局共享空间 下 Pipe 项目 分组的 Java 编译构建 流水线',
  '运行刚创建的前端部署流水线',
  '执行研发一组的安全扫描流水线',
];
