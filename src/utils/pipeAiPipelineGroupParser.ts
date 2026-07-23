import { PIPELINE_GROUPS, type PipelineGroup } from '../data/mockPipelineGroups';

export type PipelineGroupSelectionResult =
  | { ok: true; group: PipelineGroup; matchedBy: 'choice' | 'name' }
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

function parseChoiceLetter(input: string): number | null {
  const trimmed = input.trim();
  const letter = trimmed.match(/^[AaBbCcDd]$/)?.[0];
  if (letter) return letter.toUpperCase().charCodeAt(0) - 65;

  const withPrefix = trimmed.match(/^[选]?[择]?[选项]?\s*([AaBbCcDd])(?:[.、)）]|$)/);
  if (withPrefix) return withPrefix[1].toUpperCase().charCodeAt(0) - 65;

  return null;
}

function isDefaultReply(input: string): boolean {
  return /^(随便|默认|推荐|都行|都可以|就这样|用推荐)$/i.test(input.trim());
}

/** 从用户输入中解析分组（支持 A/B/C/D、分组名、「随便/默认」） */
export function parsePipelineGroupName(
  input: string,
  groups: PipelineGroup[] = PIPELINE_GROUPS,
): PipelineGroupSelectionResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      ok: false,
      reason: formatPipelineGroupGuidanceMessage(groups, 'empty'),
    };
  }

  if (isDefaultReply(trimmed)) {
    const recommended = groups[0];
    if (recommended) {
      return { ok: true, group: recommended, matchedBy: 'choice' };
    }
  }

  const choiceIndex = parseChoiceLetter(trimmed);
  if (choiceIndex !== null) {
    // A/B/C 对应前 3 个分组；D 为「其他」，需写名称
    if (choiceIndex >= 0 && choiceIndex <= 2 && groups[choiceIndex]) {
      return { ok: true, group: groups[choiceIndex], matchedBy: 'choice' };
    }
    if (choiceIndex === 3) {
      return {
        ok: false,
        reason:
          '好的，请直接告诉我分组名称，例如「YAML」或「研发一组」，我再继续帮你创建。',
      };
    }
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
    return {
      ok: false,
      reason: formatPipelineGroupGuidanceMessage(groups, 'ambiguous'),
    };
  }

  return {
    ok: false,
    reason: formatPipelineGroupGuidanceMessage(groups, 'not_found'),
  };
}

export type GroupGuidanceReason = 'missing' | 'empty' | 'ambiguous' | 'not_found';

/** 柔和追问：选择题形式，每轮只问必填分组 */
export function formatPipelineGroupGuidanceMessage(
  groups: PipelineGroup[] = PIPELINE_GROUPS,
  reason: GroupGuidanceReason = 'missing',
): string {
  const options = groups.slice(0, 3);
  const lines = options.map((group, index) => {
    const letter = String.fromCharCode(65 + index);
    const recommend = index === 0 ? '（推荐）' : '';
    return `   ${letter}. ${group.name}${recommend}`;
  });
  lines.push('   D. 其他分组（直接告诉我名称即可）');

  const lead =
    reason === 'ambiguous'
      ? '看起来有几个分组名称比较接近，帮我再确认一下就好～'
      : reason === 'not_found'
        ? '我暂时没匹配到这个分组，我们换个方式确认一下～'
        : reason === 'empty'
          ? '收到～还差一个信息，确认后我就可以继续创建了。'
          : '好的，我来帮你创建流水线。还差一个信息，确认后就可以继续～';

  return [
    lead,
    '',
    '1. 【目标分组】希望把流水线放在哪个分组？',
    ...lines,
    '',
    '回复字母（如 A）或分组名都可以；说「随便」我会用推荐项。',
  ].join('\n');
}

export function buildPipelineGroupNameExamples(
  groups: PipelineGroup[] = PIPELINE_GROUPS,
): string[] {
  const sampleGroup = groups[0]?.name ?? 'Pipe项目';
  return ['A', sampleGroup, '随便'];
}

/** 意图模糊时的澄清话术（对齐 System Prompt §3.3） */
export function formatIntentClarifyMessage(): string {
  return [
    '想先确认一下你的目标，方便我更准确地帮你～',
    '',
    '你想做的是：',
    'A. 创建或修改流水线',
    'B. 创建或查找插件',
    'C. 排查流水线问题',
    'D. 查看流水线信息 / 触发运行',
    '',
    '回复字母即可，也可以直接说出具体需求。',
  ].join('\n');
}

export type IntentClarifyAction = 'create_pipeline' | 'create_plugin' | 'diagnose' | 'run' | null;

export function parseIntentClarifyChoice(input: string): IntentClarifyAction {
  const trimmed = input.trim();
  if (/^[Aa]$|^创建|^流水线/.test(trimmed)) return 'create_pipeline';
  if (/^[Bb]$|^插件/.test(trimmed)) return 'create_plugin';
  if (/^[Cc]$|^排错|^排查|^失败/.test(trimmed)) return 'diagnose';
  if (/^[Dd]$|^运行|^查看|^状态|^历史/.test(trimmed)) return 'run';
  return null;
}
