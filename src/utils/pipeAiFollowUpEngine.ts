import { PIPELINE_GROUPS, type PipelineGroup } from '../data/mockPipelineGroups';
import { extractPipelineGroupFromPrompt, parsePipelineGroupName } from './pipeAiPipelineGroupParser';
import type { PipelineCreateSubtype } from './pipeAiIntentAnalyzer';

export type SlotKey = 'group' | 'language' | 'build_tool' | 'trigger' | 'branch' | 'plugin_type';

export interface PipeAiCollectedSlots {
  groupId?: string;
  groupName?: string;
  language?: string;
  buildTool?: string;
  trigger?: 'push' | 'pr' | 'cron' | 'manual';
  branch?: string;
  pluginType?: string;
}

export interface SlotChoiceOption {
  key: string;
  label: string;
  value: string;
  recommended?: boolean;
}

export interface SlotQuestion {
  slot: SlotKey;
  title: string;
  question: string;
  options: SlotChoiceOption[];
}

export interface PipelineCreateDraft {
  originalPrompt: string;
  subtype: PipelineCreateSubtype;
  slots: PipeAiCollectedSlots;
  pendingQuestions: SlotQuestion[];
  phase: 'collect' | 'confirm';
  followUpKind?: 'pipeline' | 'plugin';
}

const LANGUAGE_OPTIONS: SlotChoiceOption[] = [
  { key: 'A', label: 'Java（Spring Boot 等）', value: 'java', recommended: true },
  { key: 'B', label: 'Node.js / 前端', value: 'nodejs' },
  { key: 'C', label: 'Go', value: 'go' },
  { key: 'D', label: 'Python', value: 'python' },
];

const TRIGGER_OPTIONS: SlotChoiceOption[] = [
  { key: 'A', label: '代码 Push 到指定分支时（推荐，持续集成）', value: 'push', recommended: true },
  { key: 'B', label: '提交 Pull Request / Merge Request 时', value: 'pr' },
  { key: 'C', label: '定时运行（每天/每周）', value: 'cron' },
  { key: 'D', label: '只手动运行', value: 'manual' },
];

const BRANCH_OPTIONS: SlotChoiceOption[] = [
  { key: 'A', label: 'main（推荐）', value: 'main', recommended: true },
  { key: 'B', label: 'develop', value: 'develop' },
  { key: 'C', label: '所有分支', value: '*' },
  { key: 'D', label: 'master', value: 'master' },
];

const PLUGIN_TYPE_OPTIONS: SlotChoiceOption[] = [
  { key: 'A', label: '代码编译 / 构建', value: 'build', recommended: true },
  { key: 'B', label: '自动化测试', value: 'test' },
  { key: 'C', label: '部署 / 发布', value: 'deploy' },
  { key: 'D', label: '代码扫描 / 安全检测', value: 'scan' },
];

const BUILD_TOOL_BY_LANGUAGE: Record<string, SlotChoiceOption[]> = {
  java: [
    { key: 'A', label: 'Maven（推荐）', value: 'maven', recommended: true },
    { key: 'B', label: 'Gradle', value: 'gradle' },
    { key: 'C', label: '其他 / 稍后调整', value: 'other' },
    { key: 'D', label: '暂不确定，先用推荐', value: 'maven' },
  ],
  nodejs: [
    { key: 'A', label: 'npm（推荐）', value: 'npm', recommended: true },
    { key: 'B', label: 'yarn', value: 'yarn' },
    { key: 'C', label: 'pnpm', value: 'pnpm' },
    { key: 'D', label: '暂不确定，先用推荐', value: 'npm' },
  ],
  go: [
    { key: 'A', label: 'go build（推荐）', value: 'go', recommended: true },
    { key: 'B', label: 'Make', value: 'make' },
    { key: 'C', label: '其他', value: 'other' },
    { key: 'D', label: '暂不确定，先用推荐', value: 'go' },
  ],
  python: [
    { key: 'A', label: 'pip（推荐）', value: 'pip', recommended: true },
    { key: 'B', label: 'poetry', value: 'poetry' },
    { key: 'C', label: 'pipenv', value: 'pipenv' },
    { key: 'D', label: '暂不确定，先用推荐', value: 'pip' },
  ],
};

function buildGroupOptions(groups: PipelineGroup[] = PIPELINE_GROUPS): SlotChoiceOption[] {
  const top = groups.slice(0, 3);
  return [
    ...top.map((group, index) => ({
      key: String.fromCharCode(65 + index),
      label: group.name,
      value: group.id,
      recommended: index === 0,
    })),
    {
      key: 'D',
      label: '其他分组（直接回复分组名）',
      value: '__other__',
    },
  ];
}

/** 从用户描述中静默推断已有槽位（能推断的不问） */
export function extractSlotsFromPrompt(prompt: string): PipeAiCollectedSlots {
  const slots: PipeAiCollectedSlots = {};
  const group = extractPipelineGroupFromPrompt(prompt);
  if (group) {
    slots.groupId = group.id;
    slots.groupName = group.name;
  }

  const lower = prompt.toLowerCase();
  if (/java|jdk|maven|gradle|spring/i.test(prompt)) {
    slots.language = 'java';
    if (/gradle/i.test(prompt)) slots.buildTool = 'gradle';
    else if (/maven|mvn/i.test(prompt)) slots.buildTool = 'maven';
    else slots.buildTool = 'maven';
  } else if (/node|npm|yarn|pnpm|前端|react|vue/i.test(prompt)) {
    slots.language = 'nodejs';
    if (/pnpm/i.test(prompt)) slots.buildTool = 'pnpm';
    else if (/yarn/i.test(prompt)) slots.buildTool = 'yarn';
    else slots.buildTool = 'npm';
  } else if (/\bgo\b|golang/i.test(lower)) {
    slots.language = 'go';
    slots.buildTool = 'go';
  } else if (/python|pip|poetry/i.test(prompt)) {
    slots.language = 'python';
    if (/poetry/i.test(prompt)) slots.buildTool = 'poetry';
    else slots.buildTool = 'pip';
  }

  if (/手动运行|手动触发|仅手动|手工触发/.test(prompt)) slots.trigger = 'manual';
  else if (/定时|cron|每天|每周/.test(prompt)) slots.trigger = 'cron';
  else if (/pull\s*request|merge\s*request|\bpr\b|mr\b/i.test(prompt)) slots.trigger = 'pr';
  else if (/push|代码提交|提交后触发|推送/.test(prompt)) slots.trigger = 'push';

  if (/\bmain\b/i.test(prompt)) slots.branch = 'main';
  else if (/\bmaster\b/i.test(prompt)) slots.branch = 'master';
  else if (/\bdevelop\b/i.test(prompt)) slots.branch = 'develop';

  if (/构建|编译|打包|maven|gradle/i.test(prompt)) slots.pluginType = 'build';
  else if (/测试|单测|单元测试/i.test(prompt)) slots.pluginType = 'test';
  else if (/部署|发布|上线/i.test(prompt)) slots.pluginType = 'deploy';
  else if (/扫描|sonar|安全|漏洞/i.test(prompt)) slots.pluginType = 'scan';

  return slots;
}

function requiredSlotsForPipeline(subtype: PipelineCreateSubtype): SlotKey[] {
  // 能默认的不问：trigger/branch 有默认值，仅在信息过少时追问
  if (subtype === 'deploy') return ['group', 'trigger'];
  if (subtype === 'quality') return ['group', 'language'];
  return ['group', 'language', 'trigger'];
}

function requiredSlotsForPlugin(): SlotKey[] {
  return ['plugin_type'];
}

function isSlotFilled(slots: PipeAiCollectedSlots, key: SlotKey): boolean {
  switch (key) {
    case 'group':
      return Boolean(slots.groupId);
    case 'language':
      return Boolean(slots.language);
    case 'build_tool':
      return Boolean(slots.buildTool);
    case 'trigger':
      return Boolean(slots.trigger);
    case 'branch':
      return Boolean(slots.branch);
    case 'plugin_type':
      return Boolean(slots.pluginType);
    default:
      return true;
  }
}

export function buildSlotQuestion(
  slot: SlotKey,
  slots: PipeAiCollectedSlots,
  groups: PipelineGroup[] = PIPELINE_GROUPS,
): SlotQuestion {
  switch (slot) {
    case 'group':
      return {
        slot,
        title: '目标分组',
        question: '希望把流水线放在哪个分组？',
        options: buildGroupOptions(groups),
      };
    case 'language':
      return {
        slot,
        title: '编程语言',
        question: '项目主要是什么语言？',
        options: LANGUAGE_OPTIONS,
      };
    case 'build_tool': {
      const lang = slots.language ?? 'java';
      return {
        slot,
        title: '构建工具',
        question: '使用什么构建工具？',
        options: BUILD_TOOL_BY_LANGUAGE[lang] ?? BUILD_TOOL_BY_LANGUAGE.java,
      };
    }
    case 'trigger':
      return {
        slot,
        title: '触发条件',
        question: '流水线什么时候自动运行？',
        options: TRIGGER_OPTIONS,
      };
    case 'branch':
      return {
        slot,
        title: '触发分支',
        question: '触发分支是？',
        options: BRANCH_OPTIONS,
      };
    case 'plugin_type':
      return {
        slot,
        title: '插件用途',
        question: '你的插件是用来做什么的？',
        options: PLUGIN_TYPE_OPTIONS,
      };
  }
}

/** 每轮最多 3 个必填追问 */
export function getPendingQuestions(
  slots: PipeAiCollectedSlots,
  kind: 'pipeline' | 'plugin',
  subtype: PipelineCreateSubtype = 'build',
  max = 3,
): SlotQuestion[] {
  const required =
    kind === 'plugin' ? requiredSlotsForPlugin() : requiredSlotsForPipeline(subtype);

  // 语言已知但构建工具未知时，补问构建工具（仍受 max 限制）
  const ordered = [...required];
  if (kind === 'pipeline' && slots.language && !slots.buildTool && !ordered.includes('build_tool')) {
    ordered.splice(Math.min(2, ordered.length), 0, 'build_tool');
  }

  // trigger 为 push/pr 且未指定分支时，默认 main，不追问
  const missing = ordered.filter((key) => !isSlotFilled(slots, key));
  return missing.slice(0, max).map((key) => buildSlotQuestion(key, slots));
}

export function formatSlotFollowUpMessage(
  questions: SlotQuestion[],
  lead?: string,
): string {
  const header =
    lead ??
    (questions.length === 1
      ? '还差一个信息，确认后我就可以继续～'
      : `确认 ${questions.length} 个配置：`);

  const body = questions.map((q, index) => {
    const lines = q.options.map((opt) => {
      const mark = opt.recommended ? '（推荐）' : '';
      return `   ${opt.key}. ${opt.label}${mark}`;
    });
    return [`${index + 1}. 【${q.title}】${q.question}`, ...lines].join('\n');
  });

  return [
    header,
    '',
    ...body,
    '',
    '回复字母即可（多个问题可写「1A 2B」）；说「随便」我会全部用推荐项。',
  ].join('\n');
}

function isDefaultReply(input: string): boolean {
  return /^(随便|默认|推荐|都行|都可以|就这样|用推荐)$/i.test(input.trim());
}

function applyChoiceToSlot(
  slots: PipeAiCollectedSlots,
  question: SlotQuestion,
  option: SlotChoiceOption,
): PipeAiCollectedSlots {
  const next = { ...slots };
  switch (question.slot) {
    case 'group': {
      if (option.value === '__other__') break;
      const group = PIPELINE_GROUPS.find((g) => g.id === option.value);
      if (group) {
        next.groupId = group.id;
        next.groupName = group.name;
      }
      break;
    }
    case 'language':
      next.language = option.value;
      if (!next.buildTool) {
        const tools = BUILD_TOOL_BY_LANGUAGE[option.value];
        const recommended = tools?.find((t) => t.recommended) ?? tools?.[0];
        if (recommended) next.buildTool = recommended.value;
      }
      break;
    case 'build_tool':
      next.buildTool = option.value;
      break;
    case 'trigger':
      next.trigger = option.value as PipeAiCollectedSlots['trigger'];
      if ((option.value === 'push' || option.value === 'pr') && !next.branch) {
        next.branch = 'main';
      }
      break;
    case 'branch':
      next.branch = option.value;
      break;
    case 'plugin_type':
      next.pluginType = option.value;
      break;
  }
  return next;
}

/**
 * 解析用户对当前追问轮次的回答
 * 支持：A / 1A 2B / 随便 / 分组名
 */
export function applyFollowUpAnswers(
  input: string,
  draft: PipelineCreateDraft,
): { ok: true; draft: PipelineCreateDraft } | { ok: false; reason: string } {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      ok: false,
      reason: formatSlotFollowUpMessage(draft.pendingQuestions, '收到～再确认一下这几个选项就好：'),
    };
  }

  let slots = { ...draft.slots };
  const questions = draft.pendingQuestions;

  if (isDefaultReply(trimmed)) {
    for (const q of questions) {
      const recommended = q.options.find((o) => o.recommended) ?? q.options[0];
      if (recommended && recommended.value !== '__other__') {
        slots = applyChoiceToSlot(slots, q, recommended);
      }
    }
  } else {
    // 形如 1A 2B 或 A B
    const paired = [...trimmed.matchAll(/(\d)\s*[:：.]?\s*([A-Da-d])/g)];
    if (paired.length > 0) {
      for (const match of paired) {
        const idx = Number(match[1]) - 1;
        const letter = match[2].toUpperCase();
        const q = questions[idx];
        if (!q) continue;
        const opt = q.options.find((o) => o.key === letter);
        if (opt) slots = applyChoiceToSlot(slots, q, opt);
      }
    } else if (questions.length === 1) {
      const q = questions[0];
      const letter = trimmed.match(/^([A-Da-d])(?:[.、)）]|$)/)?.[1]?.toUpperCase();
      if (letter) {
        const opt = q.options.find((o) => o.key === letter);
        if (opt?.value === '__other__') {
          return {
            ok: false,
            reason: '好的，请直接告诉我分组名称，例如「YAML」或「研发一组」。',
          };
        }
        if (opt) {
          slots = applyChoiceToSlot(slots, q, opt);
        } else if (q.slot === 'group') {
          const parsed = parsePipelineGroupName(trimmed);
          if (!parsed.ok) return { ok: false, reason: parsed.reason };
          slots.groupId = parsed.group.id;
          slots.groupName = parsed.group.name;
        } else {
          return {
            ok: false,
            reason: formatSlotFollowUpMessage(questions, '没完全对上选项，我们再确认一下～'),
          };
        }
      } else if (q.slot === 'group') {
        const parsed = parsePipelineGroupName(trimmed);
        if (!parsed.ok) return { ok: false, reason: parsed.reason };
        slots.groupId = parsed.group.id;
        slots.groupName = parsed.group.name;
      } else {
        const opt = q.options.find((o) => o.label.includes(trimmed) || o.value === trimmed.toLowerCase());
        if (opt) slots = applyChoiceToSlot(slots, q, opt);
        else {
          return {
            ok: false,
            reason: formatSlotFollowUpMessage(questions, '没完全对上选项，回复字母即可～'),
          };
        }
      }
    } else {
      // 多个问题，按顺序吃字母：A B 或 AB
      const letters = trimmed.toUpperCase().match(/[A-D]/g) ?? [];
      if (letters.length > 0) {
        letters.forEach((letter, index) => {
          const q = questions[index];
          if (!q) return;
          const opt = q.options.find((o) => o.key === letter);
          if (opt && opt.value !== '__other__') slots = applyChoiceToSlot(slots, q, opt);
        });
      } else if (questions.some((q) => q.slot === 'group')) {
        const parsed = parsePipelineGroupName(trimmed);
        if (parsed.ok) {
          slots.groupId = parsed.group.id;
          slots.groupName = parsed.group.name;
        } else {
          return {
            ok: false,
            reason: formatSlotFollowUpMessage(questions, '可以按「1A 2B」这样回复，或说「随便」用推荐项～'),
          };
        }
      } else {
        return {
          ok: false,
          reason: formatSlotFollowUpMessage(questions, '可以按「1A 2B」这样回复，或说「随便」用推荐项～'),
        };
      }
    }
  }

  // 填默认：触发与分支（仅流水线）
  const kind = draft.followUpKind ?? 'pipeline';
  if (kind === 'pipeline') {
    if (!slots.trigger) slots.trigger = 'push';
    if (!slots.branch && (slots.trigger === 'push' || slots.trigger === 'pr')) {
      slots.branch = 'main';
    }
  }

  const pending = getPendingQuestions(slots, kind, draft.subtype);
  if (pending.length > 0) {
    return {
      ok: true,
      draft: {
        ...draft,
        slots,
        pendingQuestions: pending,
        phase: 'collect',
      },
    };
  }

  return {
    ok: true,
    draft: {
      ...draft,
      slots,
      pendingQuestions: [],
      phase: 'confirm',
    },
  };
}

export function applyPluginFollowUpAnswers(
  input: string,
  slots: PipeAiCollectedSlots,
  questions: SlotQuestion[],
  originalPrompt: string,
): { ok: true; slots: PipeAiCollectedSlots; phase: 'collect' | 'confirm'; pendingQuestions: SlotQuestion[] } | { ok: false; reason: string } {
  const draft: PipelineCreateDraft = {
    originalPrompt,
    subtype: 'build',
    slots,
    pendingQuestions: questions,
    phase: 'collect',
    followUpKind: 'plugin',
  };
  const result = applyFollowUpAnswers(input, draft);
  if (!result.ok) return result;

  return {
    ok: true,
    slots: result.draft.slots,
    phase: result.draft.phase,
    pendingQuestions: result.draft.pendingQuestions,
  };
}

export function formatPipelineConfirmMessage(
  draft: PipelineCreateDraft,
): string {
  const { slots, subtype, originalPrompt } = draft;
  const typeLabel =
    subtype === 'deploy'
      ? '部署'
      : subtype === 'quality'
        ? '质量'
        : subtype === 'release'
          ? '发布'
          : '构建';
  const triggerLabel =
    slots.trigger === 'pr'
      ? 'Pull Request'
      : slots.trigger === 'cron'
        ? '定时'
        : slots.trigger === 'manual'
          ? '手动运行'
          : 'Push';
  const langTool = [slots.language, slots.buildTool].filter(Boolean).join(' + ') || '按描述推断';

  return [
    `📋 ${typeLabel}流水线配置汇总：`,
    '',
    `🔹 分组：${slots.groupName ?? '未指定'}`,
    `🔹 基础信息：${langTool}`,
    `🔹 触发条件：${triggerLabel}${slots.branch ? ` → ${slots.branch}` : ''}`,
    `🔹 需求摘要：${originalPrompt.slice(0, 48)}${originalPrompt.length > 48 ? '…' : ''}`,
    `🔹 通知方式：失败时通知我（默认）`,
    '',
    '确认创建？',
    '→ 回复「确认」开始生成；或说「调整分组 / 调整触发」进行修改。',
  ].join('\n');
}

export function formatPluginConfirmMessage(
  prompt: string,
  slots: PipeAiCollectedSlots,
): string {
  const typeMap: Record<string, string> = {
    build: '代码编译 / 构建',
    test: '自动化测试',
    deploy: '部署 / 发布',
    scan: '代码扫描 / 安全检测',
  };
  return [
    '📋 插件配置汇总：',
    '',
    `🔹 用途：${typeMap[slots.pluginType ?? ''] ?? '按描述推断'}`,
    `🔹 需求摘要：${prompt.slice(0, 48)}${prompt.length > 48 ? '…' : ''}`,
    `🔹 运行环境：Docker 容器（推荐默认）`,
    '',
    '确认生成？',
    '→ 回复「确认」开始生成；或补充更多能力描述。',
  ].join('\n');
}

/** 将槽位拼回生成 Prompt，提升生成质量 */
export function enrichPromptWithSlots(prompt: string, slots: PipeAiCollectedSlots): string {
  const parts = [prompt];
  if (slots.groupName && !prompt.includes(slots.groupName)) {
    parts.push(`分组：${slots.groupName}`);
  }
  if (slots.language) parts.push(`语言：${slots.language}`);
  if (slots.buildTool) parts.push(`构建工具：${slots.buildTool}`);
  if (slots.trigger) {
    const t =
      slots.trigger === 'manual'
        ? '手动运行'
        : slots.trigger === 'pr'
          ? 'PR 触发'
          : slots.trigger === 'cron'
            ? '定时触发'
            : 'Push 触发';
    parts.push(`触发：${t}`);
  }
  if (slots.branch) parts.push(`分支：${slots.branch}`);
  if (slots.pluginType) parts.push(`插件类型：${slots.pluginType}`);
  return parts.join('，');
}

export function isConfirmReply(input: string): boolean {
  return /^(确认|确认创建|确认生成|好的|可以|开始|生成吧|创建吧|ok|yes)$/i.test(input.trim());
}

export function parseAdjustTarget(input: string): SlotKey | null {
  const t = input.trim();
  if (/分组|group/i.test(t)) return 'group';
  if (/语言|language/i.test(t)) return 'language';
  if (/构建工具|工具|maven|gradle/i.test(t)) return 'build_tool';
  if (/触发|trigger/i.test(t)) return 'trigger';
  if (/分支|branch/i.test(t)) return 'branch';
  if (/用途|类型|插件/i.test(t)) return 'plugin_type';
  return null;
}

export function createPipelineDraft(
  prompt: string,
  subtype: PipelineCreateSubtype,
): PipelineCreateDraft {
  const slots = extractSlotsFromPrompt(prompt);
  // 能默认的不问
  if (!slots.trigger && /流水线|构建|部署|创建/.test(prompt)) {
    // 描述较完整时默认 push；过短则留给追问
    if (prompt.length >= 12 && (slots.language || slots.groupId)) {
      slots.trigger = 'push';
      slots.branch = slots.branch ?? 'main';
    }
  }
  const pendingQuestions = getPendingQuestions(slots, 'pipeline', subtype);
  return {
    originalPrompt: prompt,
    subtype,
    slots,
    pendingQuestions,
    phase: pendingQuestions.length === 0 ? 'confirm' : 'collect',
  };
}

export function buildFollowUpExamples(questions: SlotQuestion[]): string[] {
  if (questions.length === 0) return ['确认', '调整分组'];
  if (questions.length === 1) {
    return ['A', '随便', questions[0].options[0]?.label.split('（')[0] ?? 'A'];
  }
  return ['1A 2B', '随便', 'A'];
}
