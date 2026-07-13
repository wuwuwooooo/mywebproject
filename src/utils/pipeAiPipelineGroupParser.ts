import { PIPELINE_GROUPS, type PipelineGroup } from '../data/mockPipelineGroups';

export type PipelineGroupSelectionResult =
  | { ok: true; group: PipelineGroup; matchedBy: 'name' }
  | { ok: false; reason: string };

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, '');
}

function matchGroupByKeyword(keyword: string): PipelineGroup | null {
  const kw = normalize(keyword);
  if (!kw) return null;

  const exact = PIPELINE_GROUPS.find((group) => normalize(group.name) === kw);
  if (exact) return exact;

  const partial = PIPELINE_GROUPS.filter((group) => {
    const name = normalize(group.name);
    return name.includes(kw) || kw.includes(name.replace(/_/g, ''));
  });
  if (partial.length === 1) return partial[0];

  if (/pipe/.test(kw) && !/走查|备用|yaml|osc|研发|运维/.test(kw)) {
    return PIPELINE_GROUPS.find((group) => group.id === 'grp-pipe') ?? null;
  }

  return null;
}

/** 从创建流水线的 Prompt 中解析目标分组；未提及则返回 null */
export function extractPipelineGroupFromPrompt(prompt: string): PipelineGroup | null {
  const trimmed = prompt.trim();

  const explicitInQuotes = trimmed.match(
    /(?:在|放入|保存到|写到)?[「"']([^「"'\n，,。]{2,30})[」"'](?:分组|组|空间)(?:下|里|中)?/,
  );
  if (explicitInQuotes) {
    const group = matchGroupByKeyword(explicitInQuotes[1].trim());
    if (group) return group;
  }

  const namedGroup = trimmed.match(/([^\s，,。]{2,24})(?:分组|组|空间)(?:下|里|中)?/);
  if (namedGroup) {
    const group = matchGroupByKeyword(namedGroup[1].trim());
    if (group) return group;
  }

  const pipeProject = trimmed.match(/(?:pipe|Pipe)\s*(?:项目|产品)(?:分组|组)?/i);
  if (pipeProject) {
    const group = matchGroupByKeyword(pipeProject[0].replace(/\s+/g, ''));
    if (group) return group;
  }

  for (const group of PIPELINE_GROUPS) {
    if (trimmed.includes(group.name)) {
      return group;
    }
  }

  return null;
}

/** 从用户输入中解析分组名称（不含序号选择） */
export function parsePipelineGroupName(
  input: string,
  groups: PipelineGroup[] = PIPELINE_GROUPS,
): PipelineGroupSelectionResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      ok: false,
      reason: '请在对话中说明目标分组名，例如「Pipe项目」或「在 Pipe项目 分组下创建…」',
    };
  }

  const fromPrompt = extractPipelineGroupFromPrompt(trimmed);
  if (fromPrompt && groups.some((item) => item.id === fromPrompt.id)) {
    return { ok: true, group: fromPrompt, matchedBy: 'name' };
  }

  const group = matchGroupByKeyword(trimmed);
  if (group && groups.some((item) => item.id === group.id)) {
    return { ok: true, group, matchedBy: 'name' };
  }

  const partialCount = groups.filter((item) => {
    const kw = normalize(trimmed);
    const name = normalize(item.name);
    return name.includes(kw) || kw.includes(name);
  }).length;

  if (partialCount > 1) {
    return { ok: false, reason: '匹配到多个分组，请写出更完整的分组名称' };
  }

  return { ok: false, reason: '未找到对应分组，请检查分组名称后重试' };
}

export function formatPipelineGroupGuidanceMessage(
  groups: PipelineGroup[] = PIPELINE_GROUPS,
): string {
  const sampleGroup = groups[0]?.name ?? 'Pipe项目';
  const nameHints = groups
    .slice(0, 4)
    .map((group) => `「${group.name}」`)
    .join('、');
  return `创建流水线需要指定目标分组。请在对话中补充分组名，例如：在 ${sampleGroup} 分组下创建一条 Java 构建流水线。当前可用分组包括：${nameHints} 等。`;
}

export function buildPipelineGroupNameExamples(
  groups: PipelineGroup[] = PIPELINE_GROUPS,
): string[] {
  const sampleGroup = groups[0]?.name ?? 'Pipe项目';
  return [sampleGroup, `在 ${sampleGroup} 分组下创建 Java 构建流水线`];
}
