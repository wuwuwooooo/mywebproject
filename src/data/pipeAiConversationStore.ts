import { CURRENT_USER } from './mockCurrentUser';
import {
  createPipeProductAssistantSession,
  createPipeProductMessageId,
  type PipeProductAiAssistantSession,
  type PipeProductAssistantMessage,
} from './pipeProductAiAssistantSession';
import type { PipelineItem } from './mockPipelines';
import type { PipelineRunResult } from '../utils/aiPipelineRunSimulator';
import type { PipelineRunConfig } from '../utils/pipelineRunConfig';
import type { AiTroubleshootAnalysis } from '../utils/aiPipelineRunTroubleshooter';
import { buildFixPlan, decorateFixPlan } from '../utils/aiFixBridge';

export interface PipeAiConversationRecord {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  session: PipeProductAiAssistantSession;
}

const STORAGE_PREFIX = 'gitee-pipe-ai-conversations';

function storageKey(username = CURRENT_USER.username): string {
  return `${STORAGE_PREFIX}:${username}`;
}

function uid(): string {
  return `conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function deriveConversationTitle(messages: PipeProductAssistantMessage[]): string {
  const firstUser = messages.find((m) => m.role === 'user');
  if (!firstUser?.content.trim()) return '新对话';
  const text = firstUser.content.trim().replace(/\s+/g, ' ');
  return text.length > 28 ? `${text.slice(0, 28)}…` : text;
}

function buildSeedConversations(): PipeAiConversationRecord[] {
  const now = Date.now();
  const mk = (
    title: string,
    hoursAgo: number,
    extraMessages: PipeProductAssistantMessage[],
  ): PipeAiConversationRecord => {
    const base = createPipeProductAssistantSession();
    return {
      id: uid(),
      title,
      createdAt: now - hoursAgo * 3600_000,
      updatedAt: now - hoursAgo * 3600_000,
      session: {
        ...base,
        messages: [...base.messages, ...extraMessages],
      },
    };
  };

  return [
    mk('在 Pipe项目 分组下创建 Java 构建流水线', 2, [
      {
        id: createPipeProductMessageId(),
        role: 'user',
        content: '在 Pipe项目 分组下创建一条 Java 构建流水线',
      },
      {
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'error',
        content: '已为你生成预览并完成确认保存（历史会话示例）。',
      },
    ]),
    mk('创建一个 Maven 构建插件', 26, [
      {
        id: createPipeProductMessageId(),
        role: 'user',
        content: '创建一个 Maven 构建插件',
      },
      {
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'error',
        content: '插件预览已生成（历史会话示例）。',
      },
    ]),
    mk('运行 Pipe 项目的 Java 编译构建流水线', 72, [
      {
        id: createPipeProductMessageId(),
        role: 'user',
        content: '运行 Pipe 项目的 Java 编译构建流水线',
      },
    ]),
  ];
}

export function loadPipeAiConversations(
  username = CURRENT_USER.username,
): PipeAiConversationRecord[] {
  if (typeof window === 'undefined') return buildSeedConversations();
  try {
    const raw = window.localStorage.getItem(storageKey(username));
    if (!raw) {
      const seeded = buildSeedConversations();
      savePipeAiConversations(seeded, username);
      return seeded;
    }
    const parsed = JSON.parse(raw) as PipeAiConversationRecord[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const seeded = buildSeedConversations();
      savePipeAiConversations(seeded, username);
      return seeded;
    }
    return parsed.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return buildSeedConversations();
  }
}

export function savePipeAiConversations(
  conversations: PipeAiConversationRecord[],
  username = CURRENT_USER.username,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(username), JSON.stringify(conversations));
  } catch {
    // ignore quota errors in prototype
  }
}

export function createBlankConversation(): PipeAiConversationRecord {
  const now = Date.now();
  return {
    id: uid(),
    title: '新对话',
    createdAt: now,
    updatedAt: now,
    session: createPipeProductAssistantSession(),
  };
}

export function upsertConversation(
  list: PipeAiConversationRecord[],
  conversation: PipeAiConversationRecord,
): PipeAiConversationRecord[] {
  const next = list.filter((item) => item.id !== conversation.id);
  next.unshift(conversation);
  return next.sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * 把「AI 智能排错 → 修复建议」对话种入当前（最新的）Pipe AI 会话。
 * 在用户点击「帮我修复」时调用（而非对话页 mount），以规避 StrictMode 下
 * mount 副作用被丢弃导致种入丢失的问题。
 */
export function seedPipeAiFixConversation(input: {
  pipeline: PipelineItem;
  runResult: PipelineRunResult;
  analysis: AiTroubleshootAnalysis;
  runConfig?: PipelineRunConfig;
}): void {
  if (typeof window === 'undefined') return;
  const list = loadPipeAiConversations();
  if (list.length === 0) return;

  const failedStageLabel = input.runResult.failedStage ?? input.runResult.failedJob ?? '未知';

  const seedMessages: PipeProductAssistantMessage[] = [
    {
      id: createPipeProductMessageId(),
      role: 'assistant',
      kind: 'diagnosis-enter',
      content: `已进入 AI 智能修复流程。本次运行在「${failedStageLabel}」阶段失败。\n根因：${input.analysis.rootCause}`,
      selectedPipeline: input.pipeline,
      runResult: input.runResult,
      troubleshoot: input.analysis,
    },
    {
      id: createPipeProductMessageId(),
      role: 'assistant',
      kind: 'fix-offer',
      content: `已根据知识库《${input.analysis.scenarioLabel}》为你生成修复方案。点击下方「应用修复」可自动调整配置；凭证类变更需你人工去凭证页处理。`,
      awaitingFixOffer: true,
      fixPlan: decorateFixPlan(buildFixPlan(input.analysis)),
      selectedPipeline: input.pipeline,
      runConfig: input.runConfig,
      runResult: input.runResult,
      troubleshoot: input.analysis,
    },
  ];

  // 新建一个专用的修复会话，而不是把诊断消息追加到历史会话（list[0]）。
  // 这样切到 AI 助手后，当前会话直接就是干净的「诊断 → 修复方案」，避免污染旧对话导致「看起来没反应」。
  const fixConversation: PipeAiConversationRecord = {
    id: uid(),
    title: `修复「${input.pipeline.name}」运行失败`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    session: {
      ...createPipeProductAssistantSession(),
      messages: seedMessages,
    },
  };

  savePipeAiConversations(upsertConversation(list, fixConversation));
}

export function formatConversationTime(ts: number): string {
  const diff = Date.now() - ts;
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return '刚刚';
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`;
  if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`;
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export type ConversationGroupKey = 'today' | 'yesterday' | 'earlier';

export function groupConversations(
  conversations: PipeAiConversationRecord[],
): { key: ConversationGroupKey; label: string; items: PipeAiConversationRecord[] }[] {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayStart = startOfToday.getTime();
  const yesterdayStart = todayStart - 24 * 3600_000;

  const today: PipeAiConversationRecord[] = [];
  const yesterday: PipeAiConversationRecord[] = [];
  const earlier: PipeAiConversationRecord[] = [];

  for (const item of conversations) {
    if (item.updatedAt >= todayStart) today.push(item);
    else if (item.updatedAt >= yesterdayStart) yesterday.push(item);
    else earlier.push(item);
  }

  return (
    [
      { key: 'today' as const, label: '今天', items: today },
      { key: 'yesterday' as const, label: '昨天', items: yesterday },
      { key: 'earlier' as const, label: '更早', items: earlier },
    ] as { key: ConversationGroupKey; label: string; items: PipeAiConversationRecord[] }[]
  ).filter((group) => group.items.length > 0);
}
