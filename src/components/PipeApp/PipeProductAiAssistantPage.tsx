import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Input, message, Modal, Select } from 'antd';
import {
  BulbOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  LoadingOutlined,
  RedoOutlined,
  RobotOutlined,
  SendOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { PLUGINS } from '../../data/mockPlugins';
import { CODE_PROJECTS } from '../../data/mockCodeProjects';
import { type PipelineItem } from '../../data/mockPipelines';
import { PIPELINE_GROUPS } from '../../data/mockPipelineGroups';
import {
  createPipeProductAssistantSession,
  createPipeProductMessageId,
  PIPE_PRODUCT_AI_PROMPT_EXAMPLES,
  type PipeProductAiAssistantSession,
  type PipeProductAssistantMessage,
} from '../../data/pipeProductAiAssistantSession';
import {
  createBlankConversation,
  deriveConversationTitle,
  loadPipeAiConversations,
  savePipeAiConversations,
  upsertConversation,
  type PipeAiConversationRecord,
} from '../../data/pipeAiConversationStore';
import { CURRENT_USER } from '../../data/mockCurrentUser';
import {
  applyPipeAiPipelineNewVersion,
  ensurePipeAiPipelineTracked,
  getAllPipelinesForAi,
  getPipeAiPluginIdentifiers,
  peekNextPipelineVersion,
  registerPipeAiPipeline,
  registerPipeAiPlugin,
} from '../../data/pipeAiAssetRegistry';
import { analyzePipelineRunIntent, findSessionContextPipeline, searchPipelinesForRun } from '../../utils/aiPipelineRunIntentAnalyzer';
import {
  analyzePipeAiIntent,
  getPipeAiMinPromptLength,
  needsIntentClarify,
  type PipelineCreateSubtype,
} from '../../utils/pipeAiIntentAnalyzer';
import { simulatePipelineRunAsync, buildPipelineRunProgressItems, type PipelineRunResult } from '../../utils/aiPipelineRunSimulator';
import { analyzePipelineRunFailureAsync, type AiTroubleshootAnalysis } from '../../utils/aiPipelineRunTroubleshooter';
import { invokePipeAiModel, PIPE_AI_SYSTEM_PROMPT } from '../../utils/aiModelClient';
import { ensureAiModelConfigured, formatAiModelConfigError } from '../../utils/aiModelStore';
import {
  classifyPipelineFixability,
  FIX_CATEGORY_LABELS,
} from '../../utils/aiPipelineFixabilityClassifier';
import { type AiFixPlan, type AiFixChange } from '../../utils/aiFixBridge';
import { buildDefaultPipelineRunConfig, type PipelineRunConfig } from '../../utils/pipelineRunConfig';
import {
  applyRunConfigUpdates,
  parseFixOfferReply,
  parseRerunReply,
  parseRunConfigUserMessage,
  RUN_CONFIG_ADJUST_EXAMPLES,
} from '../../utils/aiPipelineRunConfigParser';
import {
  buildPipelineSelectionExamples,
  parsePipelineSelection,
} from '../../utils/aiPipelineSelectionParser';
import {
  formatIntentClarifyMessage,
  parseIntentClarifyChoice,
} from '../../utils/pipeAiPipelineGroupParser';
import {
  applyFollowUpAnswers,
  applyPluginFollowUpAnswers,
  buildFollowUpExamples,
  buildSlotQuestion,
  createPipelineDraft,
  enrichPromptWithSlots,
  extractSlotsFromPrompt,
  formatSlotFollowUpMessage,
  getPendingQuestions,
  isConfirmReply,
  type PipeAiCollectedSlots,
  type PipelineCreateDraft,
} from '../../utils/pipeAiFollowUpEngine';
import {
  buildPipelineItemFromBlueprint,
  buildPluginBundleFromBlueprint,
} from '../../utils/pipeAiAssetFactory';
import {
  generatePipelineBlueprintAsync,
  type AiPipelineBlueprint,
} from '../../utils/aiPipelineGenerator';
import {
  applyAiPipelineModificationAsync,
} from '../../utils/aiPipelineModifier';
import {
  generatePluginBlueprintAsync,
  shouldSkipPluginIdentifierConfirm,
  type AiPluginBlueprint,
} from '../../utils/aiPluginGenerator';
import { parsePluginIdentifierAdjustment, validatePluginIdentifier } from '../../utils/pluginUtils';
import { PipelineRunCandidateList } from './PipelineRunCandidateList';
import { PipelineRunConfigPanel } from './PipelineRunConfigPanel';
import { PipelineRunProgressView } from './PipelineRunProgressView';
import { PipelineRunSuccessView } from './PipelineRunSuccessView';
import { PipelineRunTroubleshootView } from './PipelineRunTroubleshootView';
import { AiTroubleshootFeedbackActions } from '../Troubleshoot/AiTroubleshootFeedbackActions';
import { PipeAiOutcomeCard, buildPipelineOutcomeMeta, buildPluginOutcomeMeta } from './PipeAiOutcomeCard';
import { PluginAiCreateIdentifierConfirm } from '../PluginCenter/PluginAiCreateIdentifierConfirm';
import { PipeAiSessionSidebar } from './PipeAiSessionSidebar';
import { buildPipelineEditUrl, buildPluginEditUrl } from '../../utils/pipeAiDeepLink';
import '../../styles/pluginCenter.css';
import '../../styles/pipeline.css';
/* Pipe AI 会话交互对齐 DSH：必须排在页面既有样式之后 */
import '../../styles/pipeAiAssistant.css';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

interface PendingRunConfig {
  messageId: string;
  pipeline: PipelineItem;
  runConfig: PipelineRunConfig;
}

interface PendingPipelineSelection {
  messageId: string;
  candidates: PipelineItem[];
  purpose: 'run' | 'modify';
  modifyPrompt?: string;
}

interface PendingFixOffer {
  messageId: string;
  pipeline: PipelineItem;
  runConfig?: PipelineRunConfig;
  runResult: PipelineRunResult;
  troubleshoot: AiTroubleshootAnalysis;
}

interface PendingRerunOffer {
  messageId: string;
  pipeline: PipelineItem;
  runConfig: PipelineRunConfig;
}

interface PendingPluginIdentifier {
  messageId: string;
  blueprint: AiPluginBlueprint;
}

function findPendingPipelineSelection(
  messages: PipeProductAssistantMessage[],
): PendingPipelineSelection | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (
      msg.role === 'assistant' &&
      msg.kind === 'pipeline-candidates' &&
      msg.awaitingPipelineSelection &&
      msg.candidates &&
      msg.candidates.length > 0
    ) {
      return {
        messageId: msg.id,
        candidates: msg.candidates,
        purpose: msg.pendingCreatePrompt ? 'modify' : 'run',
        modifyPrompt: msg.pendingCreatePrompt,
      };
    }
  }
  return null;
}

function findPendingFixOffer(messages: PipeProductAssistantMessage[]): PendingFixOffer | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (
      msg.role === 'assistant' &&
      msg.kind === 'fix-offer' &&
      msg.awaitingFixOffer &&
      msg.selectedPipeline &&
      msg.runResult &&
      msg.troubleshoot
    ) {
      return {
        messageId: msg.id,
        pipeline: msg.selectedPipeline,
        runConfig: msg.runConfig,
        runResult: msg.runResult,
        troubleshoot: msg.troubleshoot,
      };
    }
  }
  return null;
}

function findPendingRerunOffer(messages: PipeProductAssistantMessage[]): PendingRerunOffer | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (
      msg.role === 'assistant' &&
      msg.kind === 'rerun-offer' &&
      msg.awaitingRerunOffer &&
      msg.selectedPipeline &&
      msg.runConfig
    ) {
      return {
        messageId: msg.id,
        pipeline: msg.selectedPipeline,
        runConfig: msg.runConfig,
      };
    }
  }
  return null;
}

function findPendingRunConfig(messages: PipeProductAssistantMessage[]): PendingRunConfig | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (
      msg.role === 'assistant' &&
      (msg.kind === 'run-config' || msg.kind === 'config-updated') &&
      !msg.configConfirmed &&
      msg.selectedPipeline &&
      msg.runConfig
    ) {
      return {
        messageId: msg.id,
        pipeline: msg.selectedPipeline,
        runConfig: msg.runConfig,
      };
    }
  }
  return null;
}

interface PendingPipelineGroupSelection {
  messageId: string;
  prompt: string;
}

function findPendingPipelineGroupSelection(
  messages: PipeProductAssistantMessage[],
): PendingPipelineGroupSelection | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (
      msg.role === 'assistant' &&
      msg.kind === 'pipeline-group-select' &&
      msg.awaitingGroupSelection &&
      msg.pendingCreatePrompt
    ) {
      return {
        messageId: msg.id,
        prompt: msg.pendingCreatePrompt,
      };
    }
  }
  return null;
}

interface PendingSlotFollowUp {
  messageId: string;
  kind: 'pipeline' | 'plugin';
  draft?: PipelineCreateDraft;
  prompt: string;
}

function findPendingSlotFollowUp(messages: PipeProductAssistantMessage[]): PendingSlotFollowUp | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (msg.role === 'assistant' && msg.kind === 'slot-follow-up' && msg.awaitingSlotFollowUp) {
      const draft =
        msg.createDraft ??
        (msg.followUpKind === 'plugin'
          ? {
              originalPrompt: msg.pendingCreatePrompt ?? '',
              subtype: 'build' as const,
              slots: msg.collectedSlots ?? {},
              pendingQuestions: msg.followUpQuestions ?? [],
              phase: 'collect' as const,
              followUpKind: 'plugin' as const,
            }
          : undefined);
      return {
        messageId: msg.id,
        kind: msg.followUpKind ?? 'pipeline',
        draft,
        prompt: msg.pendingCreatePrompt ?? msg.createDraft?.originalPrompt ?? '',
      };
    }
  }
  return null;
}

interface PendingCreateConfirm {
  messageId: string;
  kind: 'pipeline' | 'plugin';
}

function findPendingCreateConfirm(messages: PipeProductAssistantMessage[]): PendingCreateConfirm | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (
      msg.role === 'assistant' &&
      msg.awaitingCreateConfirm &&
      (msg.kind === 'pipeline-create-preview' || msg.kind === 'plugin-create-preview') &&
      msg.previewBlueprint
    ) {
      return {
        messageId: msg.id,
        kind: msg.kind === 'plugin-create-preview' ? 'plugin' : 'pipeline',
      };
    }
  }
  return null;
}

interface PendingPipelineDraft {
  messageId: string;
  blueprint: AiPipelineBlueprint;
  groupId: string;
  groupName?: string;
  slots?: PipeAiCollectedSlots;
  prompt: string;
}

function findPendingPipelineDraft(messages: PipeProductAssistantMessage[]): PendingPipelineDraft | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (
      msg.role === 'assistant' &&
      msg.kind === 'pipeline-create-preview' &&
      msg.awaitingCreateConfirm &&
      msg.previewBlueprint &&
      msg.pendingGroupId
    ) {
      return {
        messageId: msg.id,
        blueprint: msg.previewBlueprint as AiPipelineBlueprint,
        groupId: msg.pendingGroupId,
        groupName: msg.pendingGroupName,
        slots: msg.collectedSlots ?? msg.createDraft?.slots,
        prompt: msg.pendingCreatePrompt ?? '',
      };
    }
  }
  return null;
}

interface PendingApplyConfirm {
  messageId: string;
  blueprint: AiPipelineBlueprint;
  basePipelineId: string;
  changes: string[];
}

function findPendingApplyConfirm(messages: PipeProductAssistantMessage[]): PendingApplyConfirm | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (
      msg.role === 'assistant' &&
      msg.kind === 'pipeline-modify-preview' &&
      msg.awaitingApplyConfirm &&
      msg.previewBlueprint &&
      msg.basePipelineId
    ) {
      return {
        messageId: msg.id,
        blueprint: msg.previewBlueprint as AiPipelineBlueprint,
        basePipelineId: msg.basePipelineId,
        changes: msg.modifyChanges ?? [],
      };
    }
  }
  return null;
}

function findPipelineCandidatesByPrompt(prompt: string): PipelineItem[] {
  const all = getAllPipelinesForAi();
  const intent = analyzePipelineRunIntent(prompt);
  const fromRun = searchPipelinesForRun(intent, all);
  if (fromRun.length > 0) return fromRun;

  const keyword = prompt
    .replace(/改一下|修改|调整|更新|加个|加上|给|的|流水线|配置|步骤/g, ' ')
    .trim()
    .toLowerCase();
  if (!keyword) return all.slice(0, 8);
  return all.filter((item) => item.name.toLowerCase().includes(keyword)).slice(0, 8);
}

function blueprintFromYaml(
  yamlContent: string,
  pipelineName: string,
  summary: string,
  suggestions: string[] = [],
  validationPassed = true,
): AiPipelineBlueprint {
  return {
    pipelineName,
    yamlContent,
    summary,
    suggestions,
    scenario: 'host_script',
    validationPassed,
  };
}

function findPendingIntentClarify(
  messages: PipeProductAssistantMessage[],
): { messageId: string } | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (msg.role === 'assistant' && msg.kind === 'intent-clarify' && msg.awaitingIntentClarify) {
      return { messageId: msg.id };
    }
  }
  return null;
}

function findPendingPluginIdentifier(
  messages: PipeProductAssistantMessage[],
): PendingPluginIdentifier | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (
      msg.role === 'assistant' &&
      msg.kind === 'plugin-identifier-confirm' &&
      msg.pendingBlueprint
    ) {
      return {
        messageId: msg.id,
        blueprint: msg.pendingBlueprint,
      };
    }
  }
  return null;
}

function getExistingPluginIdentifiers(): string[] {
  return [...PLUGINS.map((plugin) => plugin.identifier), ...getPipeAiPluginIdentifiers()];
}

export function PipeProductAiAssistantPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedRepoId, setSelectedRepoId] = useState<string | undefined>();
  const selectedRepoIdRef = useRef(selectedRepoId);
  selectedRepoIdRef.current = selectedRepoId;
  const [conversations, setConversations] = useState<PipeAiConversationRecord[]>(() =>
    loadPipeAiConversations(CURRENT_USER.username),
  );
  const [activeId, setActiveId] = useState(() => {
    const list = loadPipeAiConversations(CURRENT_USER.username);
    return list[0]?.id ?? createBlankConversation().id;
  });
  const [processing, setProcessing] = useState(false);
  /** 修复计划确认 Modal 的暂存状态 */
  const [confirmFix, setConfirmFix] = useState<{
    messageId: string;
    plan: AiFixPlan;
    pipeline: PipelineItem;
    runConfig?: PipelineRunConfig;
  } | null>(null);
  /** 是否正在应用配置修复（进度动画期间） */
  const [fixApplying, setFixApplying] = useState(false);
  const listEndRef = useRef<HTMLDivElement>(null);
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  const activeConversation =
    conversations.find((item) => item.id === activeId) ?? conversations[0] ?? createBlankConversation();
  const session = activeConversation.session;
  const { messages, draft: input } = session;

  const persistConversations = useCallback((next: PipeAiConversationRecord[]) => {
    const sorted = [...next].sort((a, b) => b.updatedAt - a.updatedAt);
    setConversations(sorted);
    savePipeAiConversations(sorted, CURRENT_USER.username);
  }, []);

  const setSession = useCallback(
    (
      updater:
        | PipeProductAiAssistantSession
        | ((prev: PipeProductAiAssistantSession) => PipeProductAiAssistantSession),
    ) => {
      const targetId = activeIdRef.current;
      setConversations((prev) => {
        const list = prev.length > 0 ? prev : [createBlankConversation()];
        const next = list.map((item) => {
          if (item.id !== targetId) return item;
          const nextSession = typeof updater === 'function' ? updater(item.session) : updater;
          return {
            ...item,
            session: nextSession,
            title: deriveConversationTitle(nextSession.messages),
            updatedAt: Date.now(),
          };
        });
        const sorted = [...next].sort((a, b) => b.updatedAt - a.updatedAt);
        savePipeAiConversations(sorted, CURRENT_USER.username);
        return sorted;
      });
    },
    [],
  );

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, processing, activeId]);

  const appendMessage = useCallback(
    (msg: PipeProductAssistantMessage) => {
      setSession((prev) => ({ ...prev, messages: [...prev.messages, msg] }));
    },
    [setSession],
  );

  const updateMessage = useCallback(
    (id: string, patch: Partial<Extract<PipeProductAssistantMessage, { role: 'assistant' }>>) => {
      setSession((prev) => ({
        ...prev,
        messages: prev.messages.map((m) =>
          m.id === id && m.role === 'assistant' ? { ...m, ...patch } : m,
        ),
      }));
    },
    [setSession],
  );

  const confirmPluginSave = useCallback(
    (messageId: string, blueprint: AiPluginBlueprint) => {
      const bundle = buildPluginBundleFromBlueprint(blueprint);
      registerPipeAiPlugin(bundle);
      updateMessage(messageId, {
        kind: 'plugin-create-preview',
        content: '已确认保存。',
        pendingBlueprint: undefined,
        previewBlueprint: blueprint,
        createdPlugin: bundle.plugin,
        createdPluginVersionId: bundle.version.id,
        awaitingCreateConfirm: false,
        steps: undefined,
      });
      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'create-saved',
        content: '下一步可以：前往插件开发页完善配置，或继续告诉我你想调整的能力。',
        createdPlugin: bundle.plugin,
        createdPluginVersionId: bundle.version.id,
      });
      message.success(`插件「${bundle.plugin.name}」已创建`);
    },
    [appendMessage, updateMessage],
  );

  const showPluginPreview = useCallback(
    (messageId: string, blueprint: AiPluginBlueprint) => {
      updateMessage(messageId, {
        kind: 'plugin-create-preview',
        content: '已生成插件草稿，确认后才会保存到插件中心。',
        pendingBlueprint: undefined,
        previewBlueprint: blueprint,
        createdPlugin: undefined,
        createdPluginVersionId: undefined,
        awaitingCreateConfirm: true,
        followUpKind: 'plugin',
        steps: undefined,
      });
    },
    [updateMessage],
  );

  const confirmPipelineSave = useCallback(
    (messageId: string, blueprint: AiPipelineBlueprint, groupId: string) => {
      const createdPipeline = buildPipelineItemFromBlueprint(blueprint, groupId);
      registerPipeAiPipeline(createdPipeline);
      updateMessage(messageId, {
        kind: 'pipeline-create-preview',
        content: '已确认保存。',
        previewBlueprint: blueprint,
        createdPipeline,
        pendingGroupId: undefined,
        awaitingCreateConfirm: false,
        steps: undefined,
      });
      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'create-saved',
        content: '下一步可以：前往编排页完善配置，或告诉我「运行这条流水线」试跑一次。',
        createdPipeline,
      });
      message.success(`流水线「${createdPipeline.name}」已创建`);
    },
    [appendMessage, updateMessage],
  );

  const confirmPipelineApply = useCallback(
    (pending: PendingApplyConfirm) => {
      const source = getAllPipelinesForAi().find((item) => item.id === pending.basePipelineId);
      if (!source) {
        message.error('应用失败：未找到目标流水线');
        return;
      }
      ensurePipeAiPipelineTracked(source);
      const updated = applyPipeAiPipelineNewVersion(
        pending.basePipelineId,
        pending.blueprint.yamlContent,
        pending.changes.join('；') || pending.blueprint.summary,
        pending.blueprint.pipelineName,
      );
      if (!updated) {
        message.error('应用失败：未能写入新版本');
        return;
      }
      updateMessage(pending.messageId, {
        kind: 'pipeline-modify-preview',
        content: '已应用修改。',
        previewBlueprint: pending.blueprint,
        createdPipeline: updated,
        awaitingApplyConfirm: false,
        basePipelineVersion: updated.version,
        nextPipelineVersion: undefined,
        steps: undefined,
      });
      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'create-saved',
        content: '下一步可以：前往编排页查看新版本，或继续描述要调整的内容。',
        createdPipeline: updated,
      });
      message.success(`已保存流水线新版本 v${updated.version}`);
    },
    [appendMessage, updateMessage],
  );

  const handleCreatePipeline = useCallback(
    async (prompt: string, groupId: string, slots?: PipeAiCollectedSlots) => {
      const groupName = PIPELINE_GROUPS.find((g) => g.id === groupId)?.name;
      const codeProject = selectedRepoIdRef.current
        ? CODE_PROJECTS.find((p) => p.id === selectedRepoIdRef.current)
        : undefined;
      const workingId = createPipeProductMessageId();
      appendMessage({
        id: workingId,
        role: 'assistant',
        kind: 'working',
        content: '正在生成流水线草稿预览…',
        steps: [],
      });
      setProcessing(true);

      try {
        const blueprint = await generatePipelineBlueprintAsync(
          prompt,
          (_idx, stepMsg) => {
            setSession((prev) => ({
              ...prev,
              messages: prev.messages.map((m) => {
                if (m.id !== workingId || m.role !== 'assistant') return m;
                const steps = [...(m.steps ?? [])];
                if (!steps.includes(stepMsg)) steps.push(stepMsg);
                return { ...m, steps, content: stepMsg };
              }),
            }));
          },
          codeProject
            ? {
                codeProject,
                codeProjectBranch: codeProject.defaultBranch,
              }
            : {},
        );

        updateMessage(workingId, {
          kind: 'pipeline-create-preview',
          content: '已生成配置草稿（尚未保存）。可继续对话修改，点击「确认」后才会真实创建。',
          previewBlueprint: blueprint,
          pendingGroupId: groupId,
          pendingGroupName: groupName,
          pendingCreatePrompt: prompt,
          collectedSlots: slots,
          awaitingCreateConfirm: true,
          followUpKind: 'pipeline',
          steps: undefined,
        });
      } catch (error) {
        updateMessage(workingId, {
          kind: 'error',
          content: formatAiModelConfigError(error),
          steps: undefined,
        });
      } finally {
        setProcessing(false);
      }
    },
    [appendMessage, setSession, updateMessage],
  );

  const beginPipelineFromDraft = useCallback(
    async (draft: PipelineCreateDraft) => {
      const groupId = draft.slots.groupId;
      if (!groupId) {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'slot-follow-up',
          content: formatSlotFollowUpMessage([buildSlotQuestion('group', draft.slots)]),
          createDraft: {
            ...draft,
            phase: 'collect',
            pendingQuestions: [buildSlotQuestion('group', draft.slots)],
          },
          followUpKind: 'pipeline',
          pendingCreatePrompt: draft.originalPrompt,
          awaitingSlotFollowUp: true,
        });
        return;
      }
      const enriched = enrichPromptWithSlots(draft.originalPrompt, draft.slots);
      await handleCreatePipeline(enriched, groupId, draft.slots);
    },
    [appendMessage, handleCreatePipeline],
  );

  const handleModifyPipelineDraft = useCallback(
    async (prompt: string, pending: PendingPipelineDraft) => {
      updateMessage(pending.messageId, { awaitingCreateConfirm: false });
      const workingId = createPipeProductMessageId();
      appendMessage({
        id: workingId,
        role: 'assistant',
        kind: 'working',
        content: '正在按你的说明更新草稿…',
        steps: [],
      });
      setProcessing(true);

      try {
        const result = await applyAiPipelineModificationAsync(
          prompt,
          pending.blueprint.yamlContent,
          (_idx, stepMsg) => {
            setSession((prev) => ({
              ...prev,
              messages: prev.messages.map((m) => {
                if (m.id !== workingId || m.role !== 'assistant') return m;
                const steps = [...(m.steps ?? [])];
                if (!steps.includes(stepMsg)) steps.push(stepMsg);
                return { ...m, steps, content: stepMsg };
              }),
            }));
          },
        );

        if (!result.ok) {
          updateMessage(workingId, {
            kind: 'error',
            content: result.error ?? '未能更新草稿，请换种方式描述',
            steps: undefined,
          });
          updateMessage(pending.messageId, { awaitingCreateConfirm: true });
          return;
        }

        const nextBlueprint = blueprintFromYaml(
          result.yamlContent,
          pending.blueprint.pipelineName,
          result.summary,
          pending.blueprint.suggestions,
          result.validationPassed,
        );

        updateMessage(workingId, {
          kind: 'pipeline-create-preview',
          content:
            '草稿已更新（仍未保存）。可继续对话修改，或点击「确认」真实创建流水线。',
          previewBlueprint: nextBlueprint,
          pendingGroupId: pending.groupId,
          pendingGroupName: pending.groupName,
          pendingCreatePrompt: pending.prompt,
          collectedSlots: pending.slots,
          modifyChanges: result.changes,
          baseYaml: pending.blueprint.yamlContent,
          awaitingCreateConfirm: true,
          followUpKind: 'pipeline',
          steps: undefined,
        });
      } catch {
        updateMessage(workingId, {
          kind: 'error',
          content: '更新草稿失败，请稍后重试。',
          steps: undefined,
        });
        updateMessage(pending.messageId, { awaitingCreateConfirm: true });
      } finally {
        setProcessing(false);
      }
    },
    [appendMessage, setSession, updateMessage],
  );

  const handleModifyExistingPipeline = useCallback(
    async (prompt: string, pipeline: PipelineItem) => {
      const tracked = ensurePipeAiPipelineTracked(pipeline);
      const yaml = tracked.yamlContent;
      if (!yaml) {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'error',
          content: `流水线「${tracked.name}」暂无 YAML 配置，无法在对话中修改。请先到编排页完善配置。`,
        });
        return;
      }

      const workingId = createPipeProductMessageId();
      appendMessage({
        id: workingId,
        role: 'assistant',
        kind: 'working',
        content: `正在修改流水线「${tracked.name}」…`,
        steps: [],
      });
      setProcessing(true);

      try {
        const result = await applyAiPipelineModificationAsync(prompt, yaml, (_idx, stepMsg) => {
          setSession((prev) => ({
            ...prev,
            messages: prev.messages.map((m) => {
              if (m.id !== workingId || m.role !== 'assistant') return m;
              const steps = [...(m.steps ?? [])];
              if (!steps.includes(stepMsg)) steps.push(stepMsg);
              return { ...m, steps, content: stepMsg };
            }),
          }));
        });

        if (!result.ok) {
          updateMessage(workingId, {
            kind: 'error',
            content: result.error ?? '未能完成修改，请换种方式描述',
            steps: undefined,
          });
          return;
        }

        const nextBlueprint = blueprintFromYaml(
          result.yamlContent,
          tracked.name,
          result.summary,
          [],
          result.validationPassed,
        );
        const nextVersion = peekNextPipelineVersion(tracked.id);

        updateMessage(workingId, {
          kind: 'pipeline-modify-preview',
          content: `已生成修改预览（尚未写入）。点击「应用」将保存为新版本 v${nextVersion}；不应用则不会保存修改。`,
          previewBlueprint: nextBlueprint,
          basePipelineId: tracked.id,
          basePipelineVersion: tracked.version ?? '1.0.0',
          nextPipelineVersion: nextVersion,
          modifyChanges: result.changes,
          baseYaml: yaml,
          awaitingApplyConfirm: true,
          selectedPipeline: tracked,
          steps: undefined,
        });
      } catch {
        updateMessage(workingId, {
          kind: 'error',
          content: '修改失败，请稍后重试。',
          steps: undefined,
        });
      } finally {
        setProcessing(false);
      }
    },
    [appendMessage, setSession, updateMessage],
  );

  const startModifyPipelineFlow = useCallback(
    async (prompt: string) => {
      const candidates = findPipelineCandidatesByPrompt(prompt);
      if (candidates.length === 0) {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'error',
          content:
            '没有找到可修改的流水线。请补充名称，例如「给 Pipe_Java_编译构建-日常 加一个单元测试步骤」。',
        });
        return;
      }
      if (candidates.length === 1) {
        await handleModifyExistingPipeline(prompt, candidates[0]);
        return;
      }
      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'pipeline-candidates',
        content: `找到 ${candidates.length} 条可能要修改的流水线，请先选择：`,
        intent: analyzePipelineRunIntent(prompt),
        candidates,
        awaitingPipelineSelection: true,
        pendingCreatePrompt: prompt,
        followUpKind: 'pipeline',
      });
    },
    [appendMessage, handleModifyExistingPipeline],
  );

  const startPipelineFollowUp = useCallback(
    (prompt: string, subtype: PipelineCreateSubtype = 'build') => {
      const draft = createPipelineDraft(prompt, subtype);
      if (draft.phase === 'confirm') {
        void beginPipelineFromDraft(draft);
        return;
      }
      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'slot-follow-up',
        content: formatSlotFollowUpMessage(draft.pendingQuestions),
        createDraft: draft,
        followUpQuestions: draft.pendingQuestions,
        followUpKind: 'pipeline',
        pendingCreatePrompt: prompt,
        awaitingSlotFollowUp: true,
      });
    },
    [appendMessage, beginPipelineFromDraft],
  );

  const handleCreatePlugin = useCallback(
    async (prompt: string) => {
      const existingIdentifiers = getExistingPluginIdentifiers();
      const workingId = createPipeProductMessageId();
      appendMessage({
        id: workingId,
        role: 'assistant',
        kind: 'working',
        content: '正在根据你的描述生成插件预览…',
        steps: [],
      });
      setProcessing(true);

      try {
        const blueprint = await generatePluginBlueprintAsync(
          prompt,
          (_idx, stepMsg) => {
            setSession((prev) => ({
              ...prev,
              messages: prev.messages.map((m) => {
                if (m.id !== workingId || m.role !== 'assistant') return m;
                const steps = [...(m.steps ?? [])];
                if (!steps.includes(stepMsg)) steps.push(stepMsg);
                return { ...m, steps, content: stepMsg };
              }),
            }));
          },
          { existingIdentifiers },
        );

        if (shouldSkipPluginIdentifierConfirm(prompt, blueprint, existingIdentifiers)) {
          showPluginPreview(workingId, blueprint);
          return;
        }

        updateMessage(workingId, {
          kind: 'plugin-identifier-confirm',
          content: '插件配置已生成，请先确认名称与标识，确认后即可保存。',
          pendingBlueprint: blueprint,
          steps: undefined,
        });
      } catch (error) {
        updateMessage(workingId, {
          kind: 'error',
          content: formatAiModelConfigError(error),
          steps: undefined,
        });
      } finally {
        setProcessing(false);
      }
    },
    [appendMessage, showPluginPreview, updateMessage],
  );

  const startPluginFollowUp = useCallback(
    (prompt: string) => {
      const slots = extractSlotsFromPrompt(prompt);
      const pending = getPendingQuestions(slots, 'plugin');
      if (pending.length === 0) {
        void handleCreatePlugin(enrichPromptWithSlots(prompt, slots));
        return;
      }
      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'slot-follow-up',
        content: formatSlotFollowUpMessage(pending, '好的，我们来创建插件。先确认一下用途～'),
        collectedSlots: slots,
        followUpQuestions: pending,
        followUpKind: 'plugin',
        pendingCreatePrompt: prompt,
        awaitingSlotFollowUp: true,
      });
    },
    [appendMessage, handleCreatePlugin],
  );

  const handlePipelineGroupSelection = useCallback(
    async (selection: string, pending: PendingPipelineGroupSelection) => {
      updateMessage(pending.messageId, { awaitingGroupSelection: false });
      const draft = createPipelineDraft(pending.prompt, 'build');
      const withGroupQuestion =
        draft.pendingQuestions.length > 0
          ? draft
          : {
              ...draft,
              pendingQuestions: [buildSlotQuestion('group', draft.slots)],
              phase: 'collect' as const,
            };
      const result = applyFollowUpAnswers(selection, {
        ...withGroupQuestion,
        pendingQuestions:
          withGroupQuestion.pendingQuestions[0]?.slot === 'group'
            ? withGroupQuestion.pendingQuestions
            : [buildSlotQuestion('group', withGroupQuestion.slots), ...withGroupQuestion.pendingQuestions].slice(
                0,
                3,
              ),
      });

      if (!result.ok) {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'slot-follow-up',
          content: result.reason,
          createDraft: withGroupQuestion,
          followUpQuestions: withGroupQuestion.pendingQuestions,
          followUpKind: 'pipeline',
          pendingCreatePrompt: pending.prompt,
          awaitingSlotFollowUp: true,
        });
        return;
      }

      if (result.draft.phase === 'collect') {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'slot-follow-up',
          content: formatSlotFollowUpMessage(result.draft.pendingQuestions),
          createDraft: result.draft,
          followUpQuestions: result.draft.pendingQuestions,
          followUpKind: 'pipeline',
          pendingCreatePrompt: pending.prompt,
          awaitingSlotFollowUp: true,
        });
        return;
      }

      await beginPipelineFromDraft(result.draft);
    },
    [appendMessage, beginPipelineFromDraft, updateMessage],
  );

  const handleSlotFollowUp = useCallback(
    async (selection: string, pending: PendingSlotFollowUp) => {
      updateMessage(pending.messageId, { awaitingSlotFollowUp: false });

      if (pending.kind === 'plugin') {
        const slots = pending.draft?.slots ?? extractSlotsFromPrompt(pending.prompt);
        const questions =
          pending.draft?.pendingQuestions ??
          getPendingQuestions(slots, 'plugin');
        const result = applyPluginFollowUpAnswers(selection, slots, questions, pending.prompt);
        if (!result.ok) {
          appendMessage({
            id: createPipeProductMessageId(),
            role: 'assistant',
            kind: 'slot-follow-up',
            content: result.reason,
            collectedSlots: slots,
            followUpQuestions: questions,
            followUpKind: 'plugin',
            pendingCreatePrompt: pending.prompt,
            awaitingSlotFollowUp: true,
          });
          return;
        }
        if (result.phase === 'collect') {
          appendMessage({
            id: createPipeProductMessageId(),
            role: 'assistant',
            kind: 'slot-follow-up',
            content: formatSlotFollowUpMessage(result.pendingQuestions),
            collectedSlots: result.slots,
            followUpQuestions: result.pendingQuestions,
            followUpKind: 'plugin',
            pendingCreatePrompt: pending.prompt,
            awaitingSlotFollowUp: true,
          });
          return;
        }
        await handleCreatePlugin(enrichPromptWithSlots(pending.prompt, result.slots));
        return;
      }

      const draft = pending.draft ?? createPipelineDraft(pending.prompt, 'build');
      const result = applyFollowUpAnswers(selection, draft);
      if (!result.ok) {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'slot-follow-up',
          content: result.reason,
          createDraft: draft,
          followUpQuestions: draft.pendingQuestions,
          followUpKind: 'pipeline',
          pendingCreatePrompt: pending.prompt,
          awaitingSlotFollowUp: true,
        });
        return;
      }

      if (result.draft.phase === 'collect') {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'slot-follow-up',
          content: formatSlotFollowUpMessage(result.draft.pendingQuestions),
          createDraft: result.draft,
          followUpQuestions: result.draft.pendingQuestions,
          followUpKind: 'pipeline',
          pendingCreatePrompt: pending.prompt,
          awaitingSlotFollowUp: true,
        });
        return;
      }

      await beginPipelineFromDraft(result.draft);
    },
    [appendMessage, beginPipelineFromDraft, handleCreatePlugin, updateMessage],
  );

  const handlePreviewConfirm = useCallback(
    (pending: PendingCreateConfirm) => {
      const target = messages.find((m) => m.id === pending.messageId && m.role === 'assistant');
      if (!target || target.role !== 'assistant' || !target.previewBlueprint) return;

      if (pending.kind === 'pipeline') {
        const groupId = target.pendingGroupId;
        if (!groupId) {
          message.warning('缺少目标分组，请重新创建');
          return;
        }
        confirmPipelineSave(
          pending.messageId,
          target.previewBlueprint as AiPipelineBlueprint,
          groupId,
        );
        return;
      }

      confirmPluginSave(pending.messageId, target.previewBlueprint as AiPluginBlueprint);
    },
    [confirmPipelineSave, confirmPluginSave, messages],
  );

  const handleCreateConfirm = useCallback(
    async (selection: string, pending: PendingCreateConfirm) => {
      if (isConfirmReply(selection)) {
        handlePreviewConfirm(pending);
        return;
      }

      if (pending.kind === 'pipeline') {
        const draft = findPendingPipelineDraft(messages);
        if (draft) {
          await handleModifyPipelineDraft(selection, draft);
          return;
        }
      }

      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'error',
        content:
          '草稿模式下可直接描述要改的内容；确认保存请点击「确认」或回复「确认」。',
      });
    },
    [appendMessage, handleModifyPipelineDraft, handlePreviewConfirm, messages],
  );

  const handleApplyConfirm = useCallback(
    async (selection: string, pending: PendingApplyConfirm) => {
      if (isConfirmReply(selection) || /^(应用|应用修改|保存版本)$/i.test(selection.trim())) {
        confirmPipelineApply(pending);
        return;
      }

      // 继续对话修改：基于当前修改预览再改一版，仍需应用
      updateMessage(pending.messageId, { awaitingApplyConfirm: false });
      const source = getAllPipelinesForAi().find((item) => item.id === pending.basePipelineId);
      if (!source) {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'error',
          content: '未找到原流水线，无法继续修改。',
        });
        return;
      }
      await handleModifyExistingPipeline(selection, {
        ...source,
        yamlContent: pending.blueprint.yamlContent,
      });
    },
    [appendMessage, confirmPipelineApply, handleModifyExistingPipeline, updateMessage],
  );

  const handlePluginIdentifierAdjustment = useCallback(
    (prompt: string, pending: PendingPluginIdentifier) => {
      const nextIdentifier = parsePluginIdentifierAdjustment(prompt);
      if (!nextIdentifier) {
        message.warning('请在输入框中描述要修改的插件标识，例如：标识改为 maven_custom_build');
        return;
      }

      const idValidation = validatePluginIdentifier(nextIdentifier);
      if (idValidation) {
        message.warning(idValidation);
        return;
      }
      if (getExistingPluginIdentifiers().includes(nextIdentifier)) {
        message.warning('插件标识已存在，请更换后重试');
        return;
      }

      const nextBlueprint = {
        ...pending.blueprint,
        identifier: nextIdentifier,
      };
      updateMessage(pending.messageId, {
        pendingBlueprint: nextBlueprint,
        content: `已更新插件标识为「${nextIdentifier}」。请核对后点击「确认并应用配置」。`,
      });
    },
    [updateMessage],
  );

  const handlePipelineSelection = useCallback(
    async (prompt: string, pending: PendingPipelineSelection) => {
      const result = parsePipelineSelection(prompt, pending.candidates);

      if (!result.ok) {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'error',
          content: result.reason,
        });
        return;
      }

      updateMessage(pending.messageId, { awaitingPipelineSelection: false });

      if (pending.purpose === 'modify') {
        await handleModifyExistingPipeline(
          pending.modifyPrompt ?? prompt,
          result.pipeline,
        );
        return;
      }

      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'run-config',
        content: `已选择流水线「${result.pipeline.name}」，默认运行配置如下。调整配置后将回显新值，确认无误后发送「确认运行」或点击按钮触发。`,
        selectedPipeline: result.pipeline,
        runConfig: buildDefaultPipelineRunConfig(result.pipeline),
        configConfirmed: false,
      });
    },
    [appendMessage, handleModifyExistingPipeline, updateMessage],
  );

  const handleRunPipeline = useCallback(
    async (
      pipeline: PipelineItem,
      runConfig: PipelineRunConfig,
      configMessageId?: string,
      forceOutcome?: 'success' | 'failed',
    ) => {
      if (configMessageId) {
        updateMessage(configMessageId, { configConfirmed: true });
      }

      const runNumber = (pipeline.lastRunNumber ?? 0) + 1;
      const runDetailUrl = `https://pipe.dev.gitee.work/pipelines/${pipeline.id}/runs/${runNumber}`;
      const progressId = createPipeProductMessageId();
      const initialProgress = buildPipelineRunProgressItems(pipeline);

      appendMessage({
        id: progressId,
        role: 'assistant',
        kind: 'run-progress',
        content: `已开始运行 #${runNumber}`,
        selectedPipeline: pipeline,
        runConfig,
        runProgressItems: initialProgress,
        runDetailUrl,
        runNumberPreview: runNumber,
      });

      setProcessing(true);

      try {
        const result = await simulatePipelineRunAsync(
          pipeline,
          runConfig,
          (items) => {
            setSession((prev) => ({
            ...prev,
            messages: prev.messages.map((m) => {
              if (m.id !== progressId || m.role !== 'assistant') return m;
              return { ...m, runProgressItems: items.map((item) => ({ ...item })) };
            }),
          }));
          },
          forceOutcome ? { forceOutcome } : undefined,
        );

        if (result.status === 'success') {
          updateMessage(progressId, {
            kind: 'run-success',
            content: `流水线「${pipeline.name}」运行成功`,
            runResult: result,
            runConfig,
            runProgressItems: result.progressItems,
          });
          message.success('流水线运行成功');
        } else {
          const troubleshoot = await analyzePipelineRunFailureAsync(pipeline, result);
          updateMessage(progressId, {
            kind: 'run-failure',
            content: `流水线「${pipeline.name}」运行失败，已进入智能排错`,
            runResult: result,
            runConfig,
            troubleshoot,
            runProgressItems: result.progressItems,
          });

          const fixability = classifyPipelineFixability(pipeline, result, troubleshoot);
          const failedStageLabel = result.failedStage ?? result.failedJob ?? '未知';

          if (fixability.fixable) {
            appendMessage({
              id: createPipeProductMessageId(),
              role: 'assistant',
              kind: 'diagnosis-enter',
              content: `已进入 AI 诊断流程。判定为 **${FIX_CATEGORY_LABELS[fixability.fixCategory]}**，${fixability.summary}`,
              selectedPipeline: pipeline,
              runConfig,
              runResult: result,
              troubleshoot,
            });
            appendMessage({
              id: createPipeProductMessageId(),
              role: 'assistant',
              kind: 'fix-offer',
              content: `本次构建在「${failedStageLabel}」阶段失败。是否需要我根据上述分析帮你修复流水线配置？回复「需要修复」继续，或「暂不需要」结束。`,
              awaitingFixOffer: true,
              selectedPipeline: pipeline,
              runConfig,
              runResult: result,
              troubleshoot,
            });
          } else if (fixability.hint) {
            appendMessage({
              id: createPipeProductMessageId(),
              role: 'assistant',
              kind: 'diagnosis-enter',
              content: `已进入 AI 诊断流程。${fixability.hint}`,
              selectedPipeline: pipeline,
              runResult: result,
              troubleshoot,
            });
          }

          message.error('流水线运行失败，已生成排错建议');
        }
      } catch {
        updateMessage(progressId, {
          kind: 'error',
          content: '运行触发失败，请稍后重试',
          runProgressItems: undefined,
        });
      } finally {
        setProcessing(false);
      }
    },
    [appendMessage, updateMessage],
  );

  const handleRunConfigMessage = useCallback(
    async (prompt: string, pending: PendingRunConfig) => {
      const parsed = parseRunConfigUserMessage(prompt, pending.runConfig);

      if (parsed.type === 'confirm') {
        await handleRunPipeline(pending.pipeline, pending.runConfig, pending.messageId);
        return;
      }

      if (parsed.type === 'adjust') {
        const nextConfig = applyRunConfigUpdates(pending.runConfig, parsed.updates);
        updateMessage(pending.messageId, {
          kind: 'config-updated',
          runConfig: nextConfig,
          content: parsed.summary,
          configConfirmed: false,
        });
        return;
      }

      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'error',
        content:
          parsed.reason ??
          '未能识别配置调整项。请使用 key:value 格式，例如 branch: release、JDK_VERSION: 11、pr: 128；调整后将回显新配置，发送「确认运行」后才会触发。',
      });
    },
    [appendMessage, handleRunPipeline, updateMessage],
  );

  const handleFixOfferMessage = useCallback(
    (prompt: string, pending: PendingFixOffer) => {
      const reply = parseFixOfferReply(prompt);
      updateMessage(pending.messageId, { awaitingFixOffer: false });

      if (reply === 'decline') {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'error',
          content: '好的，已保留排错结论与运行详情链接。如需修复可随时告诉我。',
        });
        return;
      }

      if (reply === 'accept') {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'fix-diagnosis',
          content: [
            `**问题复述**：${pending.troubleshoot.failedLocation} — ${pending.troubleshoot.oneLineDiagnosis}`,
            '',
            '**建议变更**：',
            pending.troubleshoot.fixGuide.split('\n').slice(0, 5).join('\n'),
            '',
            `可在编排页应用修改：[前往编辑「${pending.pipeline.name}」](${buildPipelineEditUrl(pending.pipeline.id)})`,
          ].join('\n'),
          selectedPipeline: pending.pipeline,
          runResult: pending.runResult,
          troubleshoot: pending.troubleshoot,
        });

        if (pending.runConfig) {
          appendMessage({
            id: createPipeProductMessageId(),
            role: 'assistant',
            kind: 'rerun-offer',
            content: `是否使用相同参数重新运行「${pending.pipeline.name}」？回复「重新运行」继续，或「暂不运行」结束。`,
            awaitingRerunOffer: true,
            selectedPipeline: pending.pipeline,
            runConfig: pending.runConfig,
          });
        }
        return;
      }

      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'fix-offer',
        content: '请回复「需要修复」或「暂不需要」。',
        awaitingFixOffer: true,
        selectedPipeline: pending.pipeline,
        runResult: pending.runResult,
        troubleshoot: pending.troubleshoot,
      });
    },
    [appendMessage, updateMessage],
  );

  const handleRerunOfferMessage = useCallback(
    async (prompt: string, pending: PendingRerunOffer) => {
      const reply = parseRerunReply(prompt);
      updateMessage(pending.messageId, { awaitingRerunOffer: false });

      if (reply === 'decline') {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'error',
          content: '好的，已保留修复建议与编排链接。需要运行时可随时告诉我。',
        });
        return;
      }

      if (reply === 'accept') {
        const rerunConfigId = createPipeProductMessageId();
        appendMessage({
          id: rerunConfigId,
          role: 'assistant',
          kind: 'run-config',
          content: `已准备重新运行「${pending.pipeline.name}」，沿用上次的运行配置。确认无误后发送「确认运行」。`,
          selectedPipeline: pending.pipeline,
          runConfig: pending.runConfig,
          configConfirmed: false,
        });
        return;
      }

      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'rerun-offer',
        content: '请回复「重新运行」或「暂不运行」。',
        awaitingRerunOffer: true,
        selectedPipeline: pending.pipeline,
        runConfig: pending.runConfig,
      });
    },
    [appendMessage, updateMessage],
  );

  const handleApplyFix = useCallback(
    async (payload: {
      messageId: string;
      plan: AiFixPlan;
      pipeline: PipelineItem;
      runConfig?: PipelineRunConfig;
    }) => {
      const configChanges = payload.plan.changes.filter((c) => c.category !== 'credential');
      const credentialChanges = payload.plan.changes.filter((c) => c.category === 'credential');
      setConfirmFix(null);
      setFixApplying(true);
      updateMessage(payload.messageId, { awaitingFixOffer: false });

      const progressId = createPipeProductMessageId();
      appendMessage({
        id: progressId,
        role: 'assistant',
        kind: 'run-progress',
        content: `正在应用 ${configChanges.length} 项配置调整…`,
        selectedPipeline: payload.pipeline,
        runConfig: payload.runConfig,
        runProgressItems: [
          { stageName: '应用配置修复', jobName: 'AI 自动修复', status: 'running' },
        ],
      });

      await new Promise((resolve) => setTimeout(resolve, 1200));

      updateMessage(progressId, {
        kind: 'config-updated',
        content: `已应用 ${configChanges.length} 项配置调整${
          credentialChanges.length > 0
            ? `，${credentialChanges.length} 项凭证类变更需你人工去凭证页处理`
            : ''
        }。`,
        selectedPipeline: payload.pipeline,
        runConfig: payload.runConfig,
        runProgressItems: [
          { stageName: '应用配置修复', jobName: 'AI 自动修复', status: 'success' },
        ],
      });
      setFixApplying(false);

      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'rerun-offer',
        content: `配置已更新。是否重新运行「${payload.pipeline.name}」验证修复效果？点击「重新运行」即可，或回复「重新运行」。`,
        awaitingRerunOffer: true,
        selectedPipeline: payload.pipeline,
        runConfig: payload.runConfig,
      });
    },
    [appendMessage, updateMessage],
  );

  const handleDeclineFix = useCallback(
    (messageId: string) => {
      updateMessage(messageId, { awaitingFixOffer: false });
      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'error',
        content: '好的，已保留修复方案。需要修复时可随时点击「应用修复」。',
      });
    },
    [appendMessage, updateMessage],
  );

  const handleRerunNow = useCallback(
    async (pipeline: PipelineItem, runConfig?: PipelineRunConfig) => {
      if (!runConfig) return;
      await handleRunPipeline(pipeline, runConfig, undefined, 'success');
    },
    [handleRunPipeline],
  );

  const handleSearchPipelines = useCallback(
    async (prompt: string, sessionMessages: PipeProductAssistantMessage[]) => {
      const contextPipeline = findSessionContextPipeline(sessionMessages);
      const intent = analyzePipelineRunIntent(prompt, { contextPipelineId: contextPipeline?.id });
      const workingId = createPipeProductMessageId();
      appendMessage({
        id: workingId,
        role: 'assistant',
        kind: 'working',
        content: '正在检索匹配的流水线…',
        steps: ['解析运行意图', '检索分组与流水线', '整理候选列表'],
      });
      setProcessing(true);

      await new Promise((resolve) => setTimeout(resolve, 600));

      const candidates = searchPipelinesForRun(intent, getAllPipelinesForAi());

      if (candidates.length === 0) {
        updateMessage(workingId, {
          kind: 'error',
          content: `在${intent.groupName ? `「${intent.groupName}」` : '当前空间'}里暂时没找到匹配的流水线。\n可以换个更完整的名称再试，或先说一下分组，例如「运行 Pipe项目 的 Java 编译构建流水线」。`,
          steps: undefined,
        });
        setProcessing(false);
        return;
      }

      if (candidates.length === 1) {
        const hit = candidates[0];
        const contextHint =
          intent.contextPipelineId && hit.id === intent.contextPipelineId
            ? `检测到会话中刚保存的流水线「${hit.name}」，`
            : '';
        updateMessage(workingId, {
          kind: 'run-config',
          content: `${contextHint}已找到 1 条匹配流水线，默认运行配置如下。调整后将回显新配置，确认无误后发送「确认运行」。`,
          intent,
          selectedPipeline: hit,
          runConfig: buildDefaultPipelineRunConfig(hit),
          steps: ['解析运行意图', '检索分组与流水线', '整理候选列表'],
        });
        setProcessing(false);
        return;
      }

      updateMessage(workingId, {
        kind: 'pipeline-candidates',
        content: `找到 ${candidates.length} 条匹配流水线：`,
        intent,
        candidates,
        awaitingPipelineSelection: true,
        steps: ['解析运行意图', '检索分组与流水线', '整理候选列表'],
      });
      setProcessing(false);
    },
    [appendMessage, updateMessage],
  );

  const handleDiagnoseIntent = useCallback(
    (primary?: string) => {
      if (primary === 'troubleshoot.slow') {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'error',
          content:
            '好的，我来帮你看耗时问题～\n目前可以先「运行 xxx 流水线」收集一次完整日志；跑完后告诉我卡在哪个阶段，我会给出加速建议。也可以在运行详情页的 Devtool 中查看 AI 排错侧栏。',
        });
        return;
      }
      if (primary === 'troubleshoot.deploy') {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'error',
          content:
            '收到，我先帮你看部署失败～\n你可以发「运行 xxx 流水线」复现一次；失败后我会分析部署阶段日志。也可以直接打开最近失败的运行详情页查看 AI 排错。',
        });
        return;
      }
      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'error',
        content:
          '好的，我先帮你排查问题～\n智能排错会在流水线运行失败后自动出现。你可以先发「运行 xxx 流水线」试跑一次；若失败，我会给出根因分析与修复建议。',
      });
    },
    [appendMessage],
  );

  const handleUserPrompt = useCallback(
    async (prompt: string) => {
      try {
        ensureAiModelConfigured();
      } catch (error) {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'error',
          content: formatAiModelConfigError(error),
        });
        return;
      }

      const intent = analyzePipeAiIntent(prompt);

      if (intent.deferredHint && intent.action !== 'diagnose') {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'error',
          content: `${intent.deferredHint}。`,
        });
      }

      if (needsIntentClarify(intent)) {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'intent-clarify',
          content: formatIntentClarifyMessage(),
          awaitingIntentClarify: true,
        });
        return;
      }

      switch (intent.action) {
        case 'create_pipeline':
          startPipelineFollowUp(prompt, intent.subtype ?? 'build');
          return;
        case 'create_plugin':
          startPluginFollowUp(prompt);
          return;
        case 'run':
          await handleSearchPipelines(prompt, messages);
          return;
        case 'diagnose':
          if (intent.deferredHint) {
            appendMessage({
              id: createPipeProductMessageId(),
              role: 'assistant',
              kind: 'error',
              content: `${intent.deferredHint}。\n你可以先发「运行 xxx 流水线」复现问题；失败后我会给出根因与修复建议。`,
            });
          } else {
            handleDiagnoseIntent(intent.primary);
          }
          return;
        case 'modify_pipeline':
          await startModifyPipelineFlow(prompt);
          return;
        case 'delete_pipeline':
          appendMessage({
            id: createPipeProductMessageId(),
            role: 'assistant',
            kind: 'error',
            content:
              '删除流水线需要二次确认，且不可恢复。请回复完整流水线名称，例如「确认删除流水线 Pipe_Java_编译构建-日常」。',
          });
          return;
        case 'modify_plugin':
          appendMessage({
            id: createPipeProductMessageId(),
            role: 'assistant',
            kind: 'error',
            content:
              '好的。请描述要改的插件与改动点，例如「给 Maven 构建插件加一个跳过测试的开关」。也可在插件开发页打开 AI 助手继续改。',
          });
          return;
        case 'search_plugin':
          appendMessage({
            id: createPipeProductMessageId(),
            role: 'assistant',
            kind: 'error',
            content:
              '我可以帮你找插件～请补充关键词，例如「有没有 Maven 构建插件」或「找个 Sonar 扫描插件」。也可直接去插件中心搜索。',
          });
          return;
        case 'query':
          appendMessage({
            id: createPipeProductMessageId(),
            role: 'assistant',
            kind: 'error',
            content:
              intent.primary === 'query.history'
                ? '好的。可以说「最近跑了什么」或指定流水线名称；也可以先「运行 xxx 流水线」后再看结果摘要。'
                : '好的。可以说「看看某某流水线状态」，或直接「运行 xxx 流水线」查看最新运行结果。',
          });
          return;
        case 'knowledge':
          appendMessage({
            id: createPipeProductMessageId(),
            role: 'assistant',
            kind: 'error',
            content: [
              '我可以帮你：',
              'A. 创建构建 / 部署 / 质量流水线',
              'B. 创建或查找插件',
              'C. 触发运行并排错',
              'D. 查询流水线状态 / 历史',
              '',
              '直接说出目标即可，例如「在 Pipe项目 分组下创建一条 Java 构建流水线」。',
            ].join('\n'),
          });
          return;
        default: {
          const workingId = createPipeProductMessageId();
          appendMessage({
            id: workingId,
            role: 'assistant',
            kind: 'working',
            content: '正在思考…',
          });
          try {
            const reply = await invokePipeAiModel(prompt, PIPE_AI_SYSTEM_PROMPT);
            updateMessage(workingId, {
              kind: 'error',
              content: reply,
            });
          } catch (error) {
            updateMessage(workingId, {
              kind: 'error',
              content: formatAiModelConfigError(error),
            });
          }
        }
      }
    },
    [
      appendMessage,
      handleDiagnoseIntent,
      handleSearchPipelines,
      messages,
      startModifyPipelineFlow,
      startPipelineFollowUp,
      startPluginFollowUp,
      updateMessage,
    ],
  );

  const handleIntentClarify = useCallback(
    async (selection: string, pending: { messageId: string }) => {
      const clarified = parseIntentClarifyChoice(selection);
      updateMessage(pending.messageId, { awaitingIntentClarify: false });

      if (!clarified) {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'intent-clarify',
          content: formatIntentClarifyMessage(),
          awaitingIntentClarify: true,
        });
        return;
      }

      if (clarified === 'create_pipeline') {
        startPipelineFollowUp('创建一条构建流水线', 'build');
        return;
      }

      if (clarified === 'create_plugin') {
        startPluginFollowUp('创建一个插件');
        return;
      }

      if (clarified === 'diagnose') {
        handleDiagnoseIntent();
        return;
      }

      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'error',
        content:
          '好的。你可以告诉我流水线名称来触发运行，例如「运行 Pipe 项目的 Java 编译构建流水线」；也可以说「看看最近构建状态」。',
      });
    },
    [appendMessage, handleDiagnoseIntent, startPipelineFollowUp, startPluginFollowUp, updateMessage],
  );

  // 处理 URL action 参数：来自「AI 创建流水线」「AI 创建插件」按钮的跳转
  useEffect(() => {
    const action = searchParams.get('action');
    if (!action || processing || messages.length > 1) return;

    if (action === 'create_pipeline') {
      setSession((prev) => ({ ...prev, draft: '创建一条流水线' }));
      // 消费掉 action 参数，避免刷新页面时重复触发
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    } else if (action === 'create_plugin') {
      setSession((prev) => ({ ...prev, draft: '创建一个插件' }));
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || processing) return;

    const pendingConfig = findPendingRunConfig(messages);
    const pendingFixOffer = findPendingFixOffer(messages);
    const pendingRerunOffer = findPendingRerunOffer(messages);
    const pendingSelection = findPendingPipelineSelection(messages);
    const pendingGroupSelection = findPendingPipelineGroupSelection(messages);
    const pendingSlotFollowUp = findPendingSlotFollowUp(messages);
    const pendingCreateConfirm = findPendingCreateConfirm(messages);
    const pendingApplyConfirm = findPendingApplyConfirm(messages);
    const pendingIntentClarify = findPendingIntentClarify(messages);
    const pendingPluginId = findPendingPluginIdentifier(messages);
    const minLength =
      pendingConfig ||
      pendingFixOffer ||
      pendingRerunOffer ||
      pendingSelection ||
      pendingGroupSelection ||
      pendingSlotFollowUp ||
      pendingCreateConfirm ||
      pendingApplyConfirm ||
      pendingIntentClarify ||
      pendingPluginId
        ? 1
        : getPipeAiMinPromptLength(analyzePipeAiIntent(trimmed));

    if (trimmed.length < minLength) {
      message.warning('再多写几个字描述一下目标会更准确～');
      return;
    }

    setSession((prev) => ({
      ...prev,
      draft: '',
      messages: [...prev.messages, { id: createPipeProductMessageId(), role: 'user', content: trimmed }],
    }));

    if (pendingPluginId) {
      handlePluginIdentifierAdjustment(trimmed, pendingPluginId);
      return;
    }

    if (pendingSlotFollowUp) {
      await handleSlotFollowUp(trimmed, pendingSlotFollowUp);
      return;
    }

    if (pendingCreateConfirm) {
      await handleCreateConfirm(trimmed, pendingCreateConfirm);
      return;
    }

    if (pendingApplyConfirm) {
      await handleApplyConfirm(trimmed, pendingApplyConfirm);
      return;
    }

    if (pendingGroupSelection) {
      await handlePipelineGroupSelection(trimmed, pendingGroupSelection);
      return;
    }

    if (pendingIntentClarify) {
      await handleIntentClarify(trimmed, pendingIntentClarify);
      return;
    }

    if (pendingConfig) {
      await handleRunConfigMessage(trimmed, pendingConfig);
      return;
    }

    if (pendingFixOffer) {
      handleFixOfferMessage(trimmed, pendingFixOffer);
      return;
    }

    if (pendingRerunOffer) {
      await handleRerunOfferMessage(trimmed, pendingRerunOffer);
      return;
    }

    if (pendingSelection) {
      await handlePipelineSelection(trimmed, pendingSelection);
      return;
    }

    await handleUserPrompt(trimmed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleClearSession = () => {
    setSession(createPipeProductAssistantSession());
  };

  const handleCreateConversation = () => {
    if (processing) {
      message.warning('请等待当前回复完成后再新建会话');
      return;
    }
    const blank = createBlankConversation();
    persistConversations(upsertConversation(conversations, blank));
    setActiveId(blank.id);
  };

  const handleSelectConversation = (id: string) => {
    if (id === activeId) return;
    if (processing) {
      message.warning('请等待当前回复完成后再切换会话');
      return;
    }
    setActiveId(id);
  };

  const handleDeleteConversation = (id: string) => {
    if (processing && id === activeId) {
      message.warning('请等待当前回复完成后再删除');
      return;
    }
    const remaining = conversations.filter((item) => item.id !== id);
    if (remaining.length === 0) {
      const blank = createBlankConversation();
      persistConversations([blank]);
      setActiveId(blank.id);
      return;
    }
    persistConversations(remaining);
    if (id === activeId) {
      setActiveId(remaining[0].id);
    }
  };

  const pendingRunConfig = useMemo(() => findPendingRunConfig(messages), [messages]);
  const pendingPipelineSelection = useMemo(() => findPendingPipelineSelection(messages), [messages]);
  const pendingPipelineGroupSelection = useMemo(
    () => findPendingPipelineGroupSelection(messages),
    [messages],
  );
  const pendingSlotFollowUp = useMemo(() => findPendingSlotFollowUp(messages), [messages]);
  const pendingCreateConfirm = useMemo(() => findPendingCreateConfirm(messages), [messages]);
  const pendingApplyConfirm = useMemo(() => findPendingApplyConfirm(messages), [messages]);
  const pendingIntentClarify = useMemo(() => findPendingIntentClarify(messages), [messages]);
  const pendingPluginIdentifier = useMemo(() => findPendingPluginIdentifier(messages), [messages]);
  const hasConversation = messages.length > 1;
  const minInputLength = useMemo(() => {
    if (
      pendingRunConfig ||
      pendingPipelineSelection ||
      pendingPipelineGroupSelection ||
      pendingSlotFollowUp ||
      pendingCreateConfirm ||
      pendingApplyConfirm ||
      pendingIntentClarify ||
      pendingPluginIdentifier
    ) {
      return 1;
    }
    const trimmed = input.trim();
    if (!trimmed) return 4;
    return getPipeAiMinPromptLength(analyzePipeAiIntent(trimmed));
  }, [
    input,
    pendingApplyConfirm,
    pendingCreateConfirm,
    pendingIntentClarify,
    pendingPipelineGroupSelection,
    pendingPipelineSelection,
    pendingPluginIdentifier,
    pendingRunConfig,
    pendingSlotFollowUp,
  ]);
  const sendDisabled = processing || !input.trim() || input.trim().length < minInputLength;

  const suggestions = useMemo(() => {
    if (pendingRunConfig) return RUN_CONFIG_ADJUST_EXAMPLES;
    if (pendingPipelineSelection) {
      return buildPipelineSelectionExamples(pendingPipelineSelection.candidates);
    }
    if (pendingSlotFollowUp) {
      const questions =
        pendingSlotFollowUp.draft?.pendingQuestions ??
        (messages.find((m) => m.id === pendingSlotFollowUp.messageId && m.role === 'assistant') as
          | Extract<PipeProductAssistantMessage, { role: 'assistant' }>
          | undefined)?.followUpQuestions ??
        [];
      return buildFollowUpExamples(questions);
    }
    if (pendingCreateConfirm) {
      return ['确认', '加一个单元测试步骤', '触发改成手动'];
    }
    if (pendingApplyConfirm) {
      return ['应用', '再加一个通知步骤'];
    }
    if (pendingPipelineGroupSelection) {
      return ['A', '随便', 'Pipe项目'];
    }
    if (pendingIntentClarify) {
      return ['A', 'B', 'C', 'D'];
    }
    return PIPE_PRODUCT_AI_PROMPT_EXAMPLES;
  }, [
    messages,
    pendingApplyConfirm,
    pendingCreateConfirm,
    pendingIntentClarify,
    pendingPipelineGroupSelection,
    pendingPipelineSelection,
    pendingRunConfig,
    pendingSlotFollowUp,
  ]);

  const composerPlaceholder = pendingRunConfig
    ? '以 key:value 调整并运行，例如 branch: release、JDK_VERSION: 11；默认配置发送「确认运行」'
    : pendingPipelineSelection
      ? '输入序号或流水线名称，例如 1 或 Pipe_Java_编译构建-日常'
      : pendingSlotFollowUp
        ? '回复字母（如 A 或 1A 2B），或说「随便」'
        : pendingCreateConfirm
          ? '草稿可继续修改，例如「加单元测试」；保存请回复「确认」'
          : pendingApplyConfirm
            ? '可继续描述修改，或回复「应用」保存为新版本'
            : pendingPipelineGroupSelection
              ? '回复 A / 分组名，或说「随便」使用推荐项'
              : pendingIntentClarify
                ? '回复 A / B / C / D，或直接说出具体需求'
                : pendingPluginIdentifier
                  ? '输入标识调整，例如：标识改为 maven_custom_build'
                  : '描述你的目标，例如：创建流水线、创建插件、触发运行…';

  const composerHint = pendingRunConfig
    ? 'Enter 发送 · key:value 发送即应用并运行'
    : pendingPipelineSelection
      ? 'Enter 发送 · 输入序号或名称选择流水线'
      : pendingSlotFollowUp
        ? 'Enter 发送 · 选择题回复即可'
        : pendingCreateConfirm
          ? 'Enter 发送 · 确认后真实创建，否则保持草稿'
          : pendingApplyConfirm
            ? 'Enter 发送 · 应用后保存新版本'
            : pendingPipelineGroupSelection
              ? 'Enter 发送 · 选择题回复即可'
              : pendingIntentClarify
                ? 'Enter 发送 · 回复字母即可'
                : pendingPluginIdentifier
                  ? 'Enter 发送 · 仅可调整插件标识'
                  : 'Enter 发送 · Shift+Enter 换行';

  const suggestionsLabel = pendingRunConfig
    ? '可以继续说'
    : pendingPipelineSelection ||
        pendingPipelineGroupSelection ||
        pendingSlotFollowUp ||
        pendingCreateConfirm ||
        pendingApplyConfirm ||
        pendingIntentClarify
      ? '快捷选项'
      : '试试这些示例';

  return (
    <div className="plugin-ai-assistant pipe-product-ai-assistant">
      <div className="pipe-product-ai-assistant__layout">
        <PipeAiSessionSidebar
          conversations={conversations}
          activeId={activeConversation.id}
          onSelect={handleSelectConversation}
          onCreate={handleCreateConversation}
          onDelete={handleDeleteConversation}
        />

        <div className="pipe-product-ai-assistant__main">
          <header className="plugin-ai-assistant__topbar">
            <div className="plugin-ai-assistant__topbar-left">
              <div className="plugin-ai-assistant__brand">
                <div className="plugin-ai-assistant__brand-icon">
                  <RobotOutlined />
                </div>
                <div className="pipe-product-ai-assistant__title-wrap">
                  <span className="plugin-ai-assistant__title">Pipe AI</span>
                  <span className="pipe-product-ai-assistant__subtitle" title={activeConversation.title}>
                    {activeConversation.title}
                  </span>
                </div>
              </div>
            </div>
            <div className="plugin-ai-assistant__topbar-right">
              {hasConversation && (
                <Button
                  size="small"
                  type="text"
                  className="plugin-ai-assistant__clear-btn"
                  icon={<DeleteOutlined />}
                  onClick={handleClearSession}
                >
                  清空当前会话
                </Button>
              )}
            </div>
          </header>

          <div className="plugin-ai-assistant__body">
            <div className="plugin-ai-assistant__chat">
              {messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="plugin-ai-assistant__row plugin-ai-assistant__row--user">
                  <div className="plugin-ai-assistant__bubble plugin-ai-assistant__bubble--user">
                    {msg.content}
                  </div>
                  <div className="plugin-ai-assistant__avatar plugin-ai-assistant__avatar--user" aria-hidden>
                    <UserOutlined />
                  </div>
                </div>
              );
            }

            const isWide =
              msg.kind === 'pipeline-candidates' ||
              msg.kind === 'run-config' ||
              msg.kind === 'config-updated' ||
              msg.kind === 'run-progress' ||
              msg.kind === 'run-success' ||
              msg.kind === 'run-failure' ||
              msg.kind === 'diagnosis-enter' ||
              msg.kind === 'fix-offer' ||
              msg.kind === 'fix-diagnosis' ||
              msg.kind === 'rerun-offer' ||
              msg.kind === 'pipeline-create-preview' ||
              msg.kind === 'pipeline-modify-preview' ||
              msg.kind === 'plugin-create-preview' ||
              msg.kind === 'plugin-identifier-confirm';
            const isWelcome = msg.kind === 'welcome';
            const isError = msg.kind === 'error';

            return (
              <div
                key={msg.id}
                className={`plugin-ai-assistant__row plugin-ai-assistant__row--assistant${
                  isWide ? ' plugin-ai-assistant__row--wide' : ''
                }${isWelcome ? ' plugin-ai-assistant__row--welcome' : ''}`}
              >
                <div className="plugin-ai-assistant__avatar plugin-ai-assistant__avatar--assistant" aria-hidden>
                  <RobotOutlined />
                </div>
                <div className="plugin-ai-assistant__message">
                  {!isWelcome && !isWide && (
                    <span className="plugin-ai-assistant__sender">Gitee Pipe 智能助手</span>
                  )}
                  <div
                    className={`plugin-ai-assistant__bubble plugin-ai-assistant__bubble--assistant${
                      isWide ? ' plugin-ai-assistant__bubble--wide' : ''
                    }${isWelcome ? ' plugin-ai-assistant__bubble--welcome' : ''}${
                      isError ? ' plugin-ai-assistant__bubble--error' : ''
                    }`}
                  >
                    {msg.kind === 'working' && (
                      <div className="plugin-ai-assistant__working-head">
                        <LoadingOutlined spin />
                        <span>{msg.content}</span>
                      </div>
                    )}
                    {msg.kind === 'run-progress' && msg.selectedPipeline && msg.runProgressItems && (
                      <>
                        <p className="plugin-ai-assistant__text">{msg.content}</p>
                        <PipelineRunProgressView
                          pipelineName={msg.selectedPipeline.name}
                          runNumber={msg.runNumberPreview ?? msg.runResult?.runNumber}
                          runDetailUrl={msg.runDetailUrl ?? msg.runResult?.runDetailUrl}
                          items={msg.runProgressItems}
                        />
                      </>
                    )}
                    {isWelcome && (
                      <>
                        <div className="plugin-ai-assistant__welcome-icon" aria-hidden>
                          <RobotOutlined />
                        </div>
                        <h4 className="plugin-ai-assistant__welcome-title">{msg.content}</h4>
                        {msg.welcomeLead && (
                          <p className="plugin-ai-assistant__text plugin-ai-assistant__welcome-lead">
                            {msg.welcomeLead}
                          </p>
                        )}
                        {msg.welcomeCapabilities && msg.welcomeCapabilities.length > 0 && (
                          <ul className="plugin-ai-assistant__welcome-capabilities">
                            {msg.welcomeCapabilities.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        )}
                        {msg.welcomeHint && (
                          <p className="plugin-ai-assistant__welcome-hint">{msg.welcomeHint}</p>
                        )}
                      </>
                    )}
                    {!isWelcome &&
                      ![
                        'working',
                        'run-progress',
                        'pipeline-candidates',
                        'run-config',
                        'config-updated',
                        'run-success',
                        'run-failure',
                        'diagnosis-enter',
                        'fix-offer',
                        'fix-diagnosis',
                        'rerun-offer',
                        'pipeline-create-preview',
                        'pipeline-modify-preview',
                        'plugin-create-preview',
                        'plugin-identifier-confirm',
                        'create-saved',
                      ].includes(msg.kind) &&
                      msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}

                    {msg.steps && msg.steps.length > 0 && (
                      <ul className="plugin-ai-assistant__steps">
                        {msg.steps.map((step, index) => (
                          <li key={step}>
                            {index < msg.steps!.length - 1 ||
                            [
                              'pipeline-candidates',
                              'run-config',
                              'run-success',
                              'run-failure',
                              'pipeline-create-preview',
                              'pipeline-modify-preview',
                              'plugin-create-preview',
                            ].includes(msg.kind) ? (
                              <CheckCircleOutlined className="plugin-ai-assistant__step-done" />
                            ) : (
                              <LoadingOutlined spin className="plugin-ai-assistant__step-active" />
                            )}
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {msg.kind === 'pipeline-candidates' && msg.intent && msg.candidates && (
                      <>
                        {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                        <PipelineRunCandidateList intent={msg.intent} candidates={msg.candidates} />
                      </>
                    )}

                    {msg.kind === 'run-config' && msg.selectedPipeline && msg.runConfig && (
                      <>
                        {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                        <PipelineRunConfigPanel
                          pipeline={msg.selectedPipeline}
                          config={msg.runConfig}
                          disabled={processing}
                          confirmed={msg.configConfirmed}
                          onConfirm={(next) =>
                            void handleRunPipeline(msg.selectedPipeline!, next, msg.id)
                          }
                        />
                      </>
                    )}

                    {msg.kind === 'config-updated' && msg.selectedPipeline && msg.runConfig && (
                      <>
                        {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                        <PipelineRunConfigPanel
                          pipeline={msg.selectedPipeline}
                          config={msg.runConfig}
                          disabled={processing}
                          confirmed={msg.configConfirmed}
                          onConfirm={(next) =>
                            void handleRunPipeline(msg.selectedPipeline!, next, msg.id)
                          }
                        />
                      </>
                    )}

                    {msg.kind === 'run-success' && msg.runResult && (
                      <>
                        {msg.runProgressItems && msg.selectedPipeline && (
                          <PipelineRunProgressView
                            pipelineName={msg.selectedPipeline.name}
                            runNumber={msg.runResult.runNumber}
                            runDetailUrl={msg.runResult.runDetailUrl}
                            items={msg.runProgressItems}
                            terminal
                          />
                        )}
                        <PipelineRunSuccessView result={msg.runResult} />
                      </>
                    )}

                    {msg.kind === 'run-failure' && msg.runResult && msg.troubleshoot && (
                      <>
                        {msg.runProgressItems && msg.selectedPipeline && (
                          <PipelineRunProgressView
                            pipelineName={msg.selectedPipeline.name}
                            runNumber={msg.runResult.runNumber}
                            runDetailUrl={msg.runResult.runDetailUrl}
                            items={msg.runProgressItems}
                            terminal
                          />
                        )}
                        <PipelineRunTroubleshootView result={msg.runResult} report={msg.troubleshoot} />
                      </>
                    )}

                    {msg.kind === 'diagnosis-enter' && msg.content && (
                      <p className="plugin-ai-assistant__text pipe-ai-run__diagnosis-enter">{msg.content}</p>
                    )}

                    {msg.kind === 'rerun-offer' && msg.content && (
                      <div className="pipe-ai-run__rerun-offer">
                        <p className="plugin-ai-assistant__text">{msg.content}</p>
                        {msg.awaitingRerunOffer && msg.selectedPipeline && msg.runConfig && (
                          <div className="pipe-ai-run__rerun-actions">
                            <Button
                              type="primary"
                              size="small"
                              icon={<RedoOutlined />}
                              disabled={processing || fixApplying}
                              onClick={() =>
                                handleRerunNow(msg.selectedPipeline!, msg.runConfig)
                              }
                            >
                              重新运行
                            </Button>
                            <Button
                              size="small"
                              disabled={processing}
                              onClick={() =>
                                appendMessage({
                                  id: createPipeProductMessageId(),
                                  role: 'user',
                                  content: '暂不运行',
                                })
                              }
                            >
                              暂不运行
                            </Button>
                          </div>
                        )}
                      </div>
                    )}

                    {msg.kind === 'fix-offer' && msg.content && (
                      <div className="pipe-ai-run__fix-offer">
                        <p className="plugin-ai-assistant__text">{msg.content}</p>
                        {msg.fixPlan && (
                          <div className="pipe-ai-fix-card">
                            <div className="pipe-ai-fix-card__title">{msg.fixPlan.title}</div>
                            <div className="pipe-ai-fix-card__summary">{msg.fixPlan.summary}</div>
                            <ul className="pipe-ai-fix-card__changes">
                              {msg.fixPlan.changes
                                .filter((c: AiFixChange) => c.category !== 'credential')
                                .map((c, i) => (
                                  <li key={i} className="pipe-ai-fix-change">
                                    <div className="pipe-ai-fix-change__field">{c.field}</div>
                                    <div className="pipe-ai-fix-change__diff">
                                      <span className="pipe-ai-fix-change__before">{c.before}</span>
                                      <span className="pipe-ai-fix-change__arrow">→</span>
                                      <span className="pipe-ai-fix-change__after">{c.after}</span>
                                    </div>
                                    <div className="pipe-ai-fix-change__reason">{c.reason}</div>
                                  </li>
                                ))}
                            </ul>
                            {msg.fixPlan.changes.some((c) => c.category === 'credential') && (
                              <div className="pipe-ai-fix-card__credential">
                                <div className="pipe-ai-fix-card__credential-title">
                                  ⚠️ 以下凭证类变更需你人工去凭证页处理：
                                </div>
                                <ul className="pipe-ai-fix-card__credential-list">
                                  {msg.fixPlan.changes
                                    .filter((c: AiFixChange) => c.category === 'credential')
                                    .map((c, i) => (
                                      <li key={i}>{c.field}</li>
                                    ))}
                                </ul>
                                <Button size="small" type="link">
                                  去凭证管理
                                </Button>
                              </div>
                            )}
                            <div className="pipe-ai-fix-card__actions">
                              <Button
                                type="primary"
                                size="small"
                                icon={<RobotOutlined />}
                                disabled={fixApplying}
                                onClick={() =>
                                  setConfirmFix({
                                    messageId: msg.id,
                                    plan: msg.fixPlan!,
                                    pipeline: msg.selectedPipeline!,
                                    runConfig: msg.runConfig,
                                  })
                                }
                              >
                                应用修复
                              </Button>
                              <Button
                                size="small"
                                disabled={fixApplying}
                                onClick={() => handleDeclineFix(msg.id)}
                              >
                                暂不需要
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {msg.kind === 'fix-diagnosis' && msg.content && (
                      <pre className="pipe-ai-run__config-plain-list">{msg.content}</pre>
                    )}

                    {/* 创建流水线：只回摘要 + 确认；YAML / 任务图去编排页看 */}
                    {msg.kind === 'pipeline-create-preview' &&
                      msg.previewBlueprint &&
                      msg.awaitingCreateConfirm && (
                        <>
                          {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                          <PipeAiOutcomeCard
                            kindLabel="流水线"
                            title={(msg.previewBlueprint as AiPipelineBlueprint).pipelineName}
                            tone={
                              (msg.previewBlueprint as AiPipelineBlueprint).validationPassed
                                ? 'draft'
                                : 'warning'
                            }
                            badge="草稿"
                            meta={buildPipelineOutcomeMeta({
                              blueprint: msg.previewBlueprint as AiPipelineBlueprint,
                              slots: msg.collectedSlots ?? msg.createDraft?.slots,
                              groupName: msg.pendingGroupName ?? msg.createdPipeline?.groupName,
                            })}
                            changes={msg.modifyChanges}
                            warning={
                              (msg.previewBlueprint as AiPipelineBlueprint).fallbackTaskCount
                                ? `${(msg.previewBlueprint as AiPipelineBlueprint).fallbackTaskCount} 个任务使用主机脚本兜底`
                                : undefined
                            }
                            suggestions={(msg.previewBlueprint as AiPipelineBlueprint).suggestions}
                            confirm={{
                              label: '确认创建',
                              disabled: processing,
                              onConfirm: () =>
                                handlePreviewConfirm({ messageId: msg.id, kind: 'pipeline' }),
                            }}
                            footnote="草稿可继续对话修改；确认后才会真实创建，不确认则不保存。"
                          />
                        </>
                      )}

                    {/* 修改流水线：只回变更摘要 + 应用 + 跳转；diff 去编排页看 */}
                    {msg.kind === 'pipeline-modify-preview' &&
                      msg.previewBlueprint &&
                      msg.awaitingApplyConfirm &&
                      msg.basePipelineId && (
                        <>
                          {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                          <PipeAiOutcomeCard
                            kindLabel="流水线"
                            title={(msg.previewBlueprint as AiPipelineBlueprint).pipelineName}
                            tone={
                              (msg.previewBlueprint as AiPipelineBlueprint).validationPassed
                                ? 'draft'
                                : 'warning'
                            }
                            badge={
                              msg.nextPipelineVersion ? `待应用 v${msg.nextPipelineVersion}` : '待应用'
                            }
                            meta={buildPipelineOutcomeMeta({
                              blueprint: msg.previewBlueprint as AiPipelineBlueprint,
                              mode: 'modify',
                              baseVersion: msg.basePipelineVersion,
                              nextVersion: msg.nextPipelineVersion,
                              groupName:
                                msg.selectedPipeline?.groupName ?? msg.createdPipeline?.groupName,
                            })}
                            changes={msg.modifyChanges}
                            suggestions={(msg.previewBlueprint as AiPipelineBlueprint).suggestions}
                            href={buildPipelineEditUrl(msg.basePipelineId)}
                            linkLabel="查看当前版本"
                            confirm={{
                              label: '应用修改',
                              disabled: processing,
                              onConfirm: () =>
                                confirmPipelineApply({
                                  messageId: msg.id,
                                  blueprint: msg.previewBlueprint as AiPipelineBlueprint,
                                  basePipelineId: msg.basePipelineId!,
                                  changes: msg.modifyChanges ?? [],
                                }),
                            }}
                            footnote="应用后才会写入新版本；也可继续对话调整后再应用。"
                          />
                        </>
                      )}

                    {msg.kind === 'plugin-identifier-confirm' && msg.pendingBlueprint && (
                      <>
                        {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                        <PluginAiCreateIdentifierConfirm
                          blueprint={msg.pendingBlueprint}
                          versionLabel="v1.0.0"
                          existingIdentifiers={getExistingPluginIdentifiers()}
                          disabled={processing}
                          confirmLabel="确认标识"
                          onConfirm={(values) => {
                            const finalBlueprint = {
                              ...msg.pendingBlueprint!,
                              name: values.name,
                              identifier: values.identifier,
                            };
                            showPluginPreview(msg.id, finalBlueprint);
                          }}
                        />
                      </>
                    )}

                    {/* 创建插件：只回摘要 + 确认；开发配置去插件开发页看 */}
                    {msg.kind === 'plugin-create-preview' &&
                      msg.previewBlueprint &&
                      msg.awaitingCreateConfirm && (
                        <>
                          {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                          <PipeAiOutcomeCard
                            kindLabel="插件"
                            title={(msg.previewBlueprint as AiPluginBlueprint).name}
                            badge="草稿"
                            summary={(msg.previewBlueprint as AiPluginBlueprint).summary}
                            meta={buildPluginOutcomeMeta(msg.previewBlueprint as AiPluginBlueprint)}
                            suggestions={(msg.previewBlueprint as AiPluginBlueprint).suggestions}
                            confirm={{
                              label: '确认并保存',
                              disabled: processing,
                              onConfirm: () =>
                                handlePreviewConfirm({ messageId: msg.id, kind: 'plugin' }),
                            }}
                            footnote="确认后才会保存到插件中心；也可直接回复「确认」。"
                          />
                        </>
                      )}

                    {/* 保存成功：摘要 + 跳转，不再重复渲染配置 */}
                    {msg.kind === 'create-saved' && (
                      <>
                        {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                        {msg.createdPipeline && (
                          <PipeAiOutcomeCard
                            kindLabel="流水线"
                            tone="saved"
                            badge="已保存"
                            title={msg.createdPipeline.name}
                            meta={[
                              `v${msg.createdPipeline.version ?? '1.0.0'}`,
                              `分组 ${msg.createdPipeline.groupName}`,
                              '侧栏「流水线」',
                            ]}
                            href={buildPipelineEditUrl(msg.createdPipeline.id)}
                            linkLabel="前往编排页"
                          />
                        )}
                        {msg.createdPlugin && msg.createdPluginVersionId && (
                          <PipeAiOutcomeCard
                            kindLabel="插件"
                            tone="saved"
                            badge="已保存"
                            title={msg.createdPlugin.name}
                            meta={['左下角「产品配置」› 插件开发平台']}
                            href={buildPluginEditUrl(msg.createdPlugin.id, msg.createdPluginVersionId)}
                            linkLabel="前往插件开发页"
                          />
                        )}
                      </>
                    )}
                  </div>
                  {msg.kind === 'run-failure' && msg.runResult && msg.troubleshoot && (
                    <AiTroubleshootFeedbackActions result={msg.runResult} analysis={msg.troubleshoot} />
                  )}
                </div>
              </div>
            );
          })}
          <div ref={listEndRef} />
        </div>

        <div className="plugin-ai-assistant__footer">
          <div className="plugin-ai-assistant__suggestions">
            <span className="plugin-ai-assistant__suggestions-label">
              <BulbOutlined /> {suggestionsLabel}
            </span>
            <div className="plugin-ai-assistant__suggestion-tags">
              {suggestions.map((example) => (
                <button
                  key={example}
                  type="button"
                  className="plugin-ai-assistant__chip"
                  disabled={processing}
                  onClick={() =>
                    !processing &&
                    setSession((prev) => ({ ...prev, draft: example }))
                  }
                >
                  {example.length > 36 ? `${example.slice(0, 36)}…` : example}
                </button>
              ))}
            </div>
          </div>

          <div className="plugin-ai-assistant__composer">
            <div className="plugin-ai-assistant__composer-card">
              <Input.TextArea
                className="plugin-ai-assistant__input"
                placeholder={composerPlaceholder}
                rows={1}
                value={input}
                onChange={(e) => setSession((prev) => ({ ...prev, draft: e.target.value }))}
                onKeyDown={handleKeyDown}
                disabled={processing}
                maxLength={500}
                autoSize={{ minRows: 1, maxRows: 10 }}
              />
              <div className="plugin-ai-assistant__composer-bar">
                <div className="plugin-ai-assistant__composer-tools">
                  <Select
                    className="pipe-product-ai-assistant__repo-select"
                    placeholder="选择代码库（可选）"
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    value={selectedRepoId}
                    onChange={(v) => setSelectedRepoId(v)}
                    options={CODE_PROJECTS.map((p) => ({
                      value: p.id,
                      label: p.name,
                    }))}
                    popupMatchSelectWidth={false}
                  />
                  <span className="plugin-ai-assistant__composer-hint">{composerHint}</span>
                </div>
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  className="plugin-ai-assistant__send-btn"
                  disabled={sendDisabled}
                  onClick={() => void handleSend()}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      <Modal centered width={MODAL_WIDTH.form}
        title="确认应用修复"
        open={Boolean(confirmFix)}
        onCancel={() => setConfirmFix(null)}
        okText="确认并应用"
        cancelText="再看看"
        okButtonProps={{ disabled: fixApplying }}
        onOk={() => confirmFix && handleApplyFix(confirmFix)}
      >
        {confirmFix && (
          <div className="pipe-ai-fix-confirm">
            <p className="pipe-ai-fix-confirm__hint">
              即将修改「{confirmFix.pipeline.name}」的以下配置项，确认后 AI 将自动应用并重新运行验证：
            </p>
            <ul className="pipe-ai-fix-confirm__list">
              {confirmFix.plan.changes
                .filter((c) => c.category !== 'credential')
                .map((c, i) => (
                  <li key={i}>
                    <span className="pipe-ai-fix-confirm__field">{c.field}</span>
                    <span className="pipe-ai-fix-confirm__diff">
                      <span className="pipe-ai-fix-confirm__before">{c.before}</span>
                      <span className="pipe-ai-fix-confirm__arrow">→</span>
                      <span className="pipe-ai-fix-confirm__after">{c.after}</span>
                    </span>
                  </li>
                ))}
            </ul>
            {confirmFix.plan.changes.some((c) => c.category === 'credential') && (
              <p className="pipe-ai-fix-confirm__credential">
                ⚠️ 另有{' '}
                {confirmFix.plan.changes.filter((c) => c.category === 'credential').length}{' '}
                项凭证类变更不会自动应用，需你人工去凭证页处理。
              </p>
            )}
          </div>
        )}
      </Modal>
        </div>
      </div>
    </div>
  );
}
