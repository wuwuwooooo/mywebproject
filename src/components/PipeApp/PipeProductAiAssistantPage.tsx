import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Button, Input, message } from 'antd';
import {
  BulbOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  LoadingOutlined,
  RobotOutlined,
  SendOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { PLUGINS } from '../../data/mockPlugins';
import { PIPELINES, type PipelineItem } from '../../data/mockPipelines';
import {
  createPipeProductAssistantSession,
  createPipeProductMessageId,
  PIPE_PRODUCT_AI_PROMPT_EXAMPLES,
  type PipeProductAiAssistantSession,
  type PipeProductAssistantMessage,
} from '../../data/pipeProductAiAssistantSession';
import {
  getPipeAiPluginIdentifiers,
  registerPipeAiPipeline,
  registerPipeAiPlugin,
} from '../../data/pipeAiAssetRegistry';
import { analyzePipelineRunIntent, searchPipelinesForRun } from '../../utils/aiPipelineRunIntentAnalyzer';
import {
  analyzePipeAiIntent,
  getPipeAiMinPromptLength,
} from '../../utils/pipeAiIntentAnalyzer';
import { simulatePipelineRunAsync } from '../../utils/aiPipelineRunSimulator';
import { analyzePipelineRunFailure } from '../../utils/aiPipelineRunTroubleshooter';
import { buildDefaultPipelineRunConfig, type PipelineRunConfig } from '../../utils/pipelineRunConfig';
import {
  applyRunConfigUpdates,
  parseRunConfigUserMessage,
  RUN_CONFIG_ADJUST_EXAMPLES,
} from '../../utils/aiPipelineRunConfigParser';
import {
  buildPipelineSelectionExamples,
  parsePipelineSelection,
} from '../../utils/aiPipelineSelectionParser';
import {
  buildPipelineGroupNameExamples,
  extractPipelineGroupFromPrompt,
  formatPipelineGroupGuidanceMessage,
  parsePipelineGroupName,
} from '../../utils/pipeAiPipelineGroupParser';
import {
  buildPipelineItemFromBlueprint,
  buildPluginBundleFromBlueprint,
} from '../../utils/pipeAiAssetFactory';
import {
  generatePipelineBlueprintAsync,
  type AiPipelineBlueprint,
} from '../../utils/aiPipelineGenerator';
import {
  generatePluginBlueprintAsync,
  shouldSkipPluginIdentifierConfirm,
  type AiPluginBlueprint,
} from '../../utils/aiPluginGenerator';
import { parsePluginIdentifierAdjustment, validatePluginIdentifier } from '../../utils/pluginUtils';
import { PipelineRunCandidateList } from './PipelineRunCandidateList';
import { PipelineRunConfigPanel, PipelineRunConfigPlainList } from './PipelineRunConfigPanel';
import { PipelineRunSuccessView } from './PipelineRunSuccessView';
import { PipelineRunTroubleshootView } from './PipelineRunTroubleshootView';
import { AiTroubleshootFeedbackActions } from '../Troubleshoot/AiTroubleshootFeedbackActions';
import { PipelineAiCreatePreviewView } from '../Pipeline/PipelineAiCreatePreviewView';
import { PluginAiCreatePreviewView } from '../PluginCenter/PluginAiCreatePreviewView';
import { PluginAiCreateIdentifierConfirm } from '../PluginCenter/PluginAiCreateIdentifierConfirm';
import { PipeAiCreateLocationFooter } from './PipeAiCreateLocationFooter';
import { buildPipelineEditUrl, buildPluginEditUrl } from '../../utils/pipeAiDeepLink';
import '../../styles/pluginCenter.css';
import '../../styles/pipeline.css';

interface PendingRunConfig {
  messageId: string;
  pipeline: PipelineItem;
  runConfig: PipelineRunConfig;
}

interface PendingPipelineSelection {
  messageId: string;
  candidates: PipelineItem[];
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
      msg.kind === 'run-config' &&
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
  const [session, setSession] = useState<PipeProductAiAssistantSession>(() => createPipeProductAssistantSession());
  const [processing, setProcessing] = useState(false);
  const listEndRef = useRef<HTMLDivElement>(null);

  const { messages, draft: input } = session;

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, processing]);

  const appendMessage = useCallback((msg: PipeProductAssistantMessage) => {
    setSession((prev) => ({ ...prev, messages: [...prev.messages, msg] }));
  }, []);

  const updateMessage = useCallback(
    (id: string, patch: Partial<Extract<PipeProductAssistantMessage, { role: 'assistant' }>>) => {
      setSession((prev) => ({
        ...prev,
        messages: prev.messages.map((m) =>
          m.id === id && m.role === 'assistant' ? { ...m, ...patch } : m,
        ),
      }));
    },
    [],
  );

  const finalizePluginCreate = useCallback(
    (messageId: string, blueprint: AiPluginBlueprint) => {
      const bundle = buildPluginBundleFromBlueprint(blueprint);
      registerPipeAiPlugin(bundle);
      updateMessage(messageId, {
        kind: 'plugin-create-preview',
        content: `插件「${bundle.plugin.name}」已创建完成。`,
        pendingBlueprint: undefined,
        previewBlueprint: blueprint,
        createdPlugin: bundle.plugin,
        createdPluginVersionId: bundle.version.id,
        steps: undefined,
      });
      message.success(`插件「${bundle.plugin.name}」已创建`);
    },
    [updateMessage],
  );

  const handleCreatePipeline = useCallback(
    async (prompt: string, groupId: string) => {
      const workingId = createPipeProductMessageId();
      appendMessage({
        id: workingId,
        role: 'assistant',
        kind: 'working',
        content: '正在根据您的描述生成流水线…',
        steps: [],
      });
      setProcessing(true);

      try {
        const blueprint = await generatePipelineBlueprintAsync(prompt, (_idx, stepMsg) => {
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

        const createdPipeline = buildPipelineItemFromBlueprint(blueprint, groupId);
        registerPipeAiPipeline(createdPipeline);

        updateMessage(workingId, {
          kind: 'pipeline-create-preview',
          content: `流水线「${createdPipeline.name}」已创建完成。`,
          previewBlueprint: blueprint,
          createdPipeline,
          steps: undefined,
        });
        message.success(`流水线「${createdPipeline.name}」已创建`);
      } catch {
        updateMessage(workingId, {
          kind: 'error',
          content: '流水线生成失败，请稍后重试或补充更具体的场景描述',
          steps: undefined,
        });
      } finally {
        setProcessing(false);
      }
    },
    [appendMessage, updateMessage],
  );

  const handlePipelineGroupSelection = useCallback(
    async (selection: string, pending: PendingPipelineGroupSelection) => {
      const result = parsePipelineGroupName(selection);

      if (!result.ok) {
        appendMessage({
          id: createPipeProductMessageId(),
          role: 'assistant',
          kind: 'pipeline-group-select',
          content: result.reason,
          pendingCreatePrompt: pending.prompt,
          awaitingGroupSelection: true,
        });
        return;
      }

      updateMessage(pending.messageId, { awaitingGroupSelection: false });
      await handleCreatePipeline(pending.prompt, result.group.id);
    },
    [appendMessage, handleCreatePipeline, updateMessage],
  );

  const handleCreatePlugin = useCallback(
    async (prompt: string) => {
      const existingIdentifiers = getExistingPluginIdentifiers();
      const workingId = createPipeProductMessageId();
      appendMessage({
        id: workingId,
        role: 'assistant',
        kind: 'working',
        content: '正在根据您的描述生成插件配置…',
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
          finalizePluginCreate(workingId, blueprint);
          return;
        }

        updateMessage(workingId, {
          kind: 'plugin-identifier-confirm',
          content: '插件配置已生成，请确认插件名称与标识。',
          pendingBlueprint: blueprint,
          steps: undefined,
        });
      } catch {
        updateMessage(workingId, {
          kind: 'error',
          content: '插件生成失败，请稍后重试或补充更具体的能力描述',
          steps: undefined,
        });
      } finally {
        setProcessing(false);
      }
    },
    [appendMessage, finalizePluginCreate, updateMessage],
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
      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'run-config',
        content: `已选择流水线「${result.pipeline.name}」，默认运行配置如下。在对话中发送 key:value 将立即应用并运行；也可直接确认默认配置。`,
        selectedPipeline: result.pipeline,
        runConfig: buildDefaultPipelineRunConfig(result.pipeline),
        configConfirmed: false,
      });
    },
    [appendMessage, updateMessage],
  );

  const handleRunPipeline = useCallback(
    async (pipeline: PipelineItem, runConfig: PipelineRunConfig, configMessageId?: string) => {
      if (configMessageId) {
        updateMessage(configMessageId, { configConfirmed: true });
      }

      const progressId = createPipeProductMessageId();
      appendMessage({
        id: progressId,
        role: 'assistant',
        kind: 'run-progress',
        content: `正在运行流水线「${pipeline.name}」…`,
        selectedPipeline: pipeline,
        runConfig,
        steps: [],
      });

      setProcessing(true);

      try {
        const result = await simulatePipelineRunAsync(pipeline, runConfig, (_idx, stepMsg) => {
          setSession((prev) => ({
            ...prev,
            messages: prev.messages.map((m) => {
              if (m.id !== progressId || m.role !== 'assistant') return m;
              const steps = [...(m.steps ?? [])];
              if (!steps.includes(stepMsg)) steps.push(stepMsg);
              return { ...m, steps, content: stepMsg };
            }),
          }));
        });

        if (result.status === 'success') {
          updateMessage(progressId, {
            kind: 'run-success',
            content: `流水线「${pipeline.name}」运行成功`,
            runResult: result,
            runConfig,
            steps: undefined,
          });
          message.success('流水线运行成功');
        } else {
          const troubleshoot = analyzePipelineRunFailure(pipeline, result);
          updateMessage(progressId, {
            kind: 'run-failure',
            content: `流水线「${pipeline.name}」运行失败，已进入智能排错`,
            runResult: result,
            runConfig,
            troubleshoot,
            steps: undefined,
          });
          message.error('流水线运行失败，已生成排错建议');
        }
      } catch {
        updateMessage(progressId, {
          kind: 'error',
          content: '运行触发失败，请稍后重试',
          steps: undefined,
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
        await handleRunPipeline(pending.pipeline, nextConfig, pending.messageId);
        return;
      }

      appendMessage({
        id: createPipeProductMessageId(),
        role: 'assistant',
        kind: 'error',
        content:
          '未能识别配置调整项。请使用 key:value 格式，例如 branch: release、JDK_VERSION: 11，发送后将立即按新配置运行；使用默认配置可发送「确认运行」。',
      });
    },
    [appendMessage, handleRunPipeline],
  );

  const handleSearchPipelines = useCallback(
    async (prompt: string) => {
      const intent = analyzePipelineRunIntent(prompt);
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

      const candidates = searchPipelinesForRun(intent, PIPELINES);

      if (candidates.length === 0) {
        updateMessage(workingId, {
          kind: 'error',
          content: `未在${intent.groupName ? `「${intent.groupName}」` : '当前空间'}找到匹配的流水线，请补充流水线名称或更换分组后重试。`,
          steps: undefined,
        });
        setProcessing(false);
        return;
      }

      if (candidates.length === 1) {
        updateMessage(workingId, {
          kind: 'run-config',
          content: '已找到 1 条匹配流水线，默认运行配置如下。在对话中发送 key:value 将立即应用并运行；也可直接确认默认配置。',
          intent,
          selectedPipeline: candidates[0],
          runConfig: buildDefaultPipelineRunConfig(candidates[0]),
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

  const handleDiagnoseIntent = useCallback(() => {
    appendMessage({
      id: createPipeProductMessageId(),
      role: 'assistant',
      kind: 'error',
      content:
        '智能排错需在流水线运行失败后查看。你可以先发送「运行 xxx 流水线」触发一次运行；若失败，我将自动给出根因分析与修复建议。也可在图形化运行详情页的 Devtool 中查看 AI 排错侧栏。',
    });
  }, [appendMessage]);

  const handleUserPrompt = useCallback(
    async (prompt: string) => {
      const intent = analyzePipeAiIntent(prompt);

      switch (intent.action) {
        case 'create_pipeline': {
          const group = extractPipelineGroupFromPrompt(prompt);
          if (!group) {
            appendMessage({
              id: createPipeProductMessageId(),
              role: 'assistant',
              kind: 'pipeline-group-select',
              content: formatPipelineGroupGuidanceMessage(),
              pendingCreatePrompt: prompt,
              awaitingGroupSelection: true,
            });
            return;
          }
          await handleCreatePipeline(prompt, group.id);
          return;
        }
        case 'create_plugin':
          await handleCreatePlugin(prompt);
          return;
        case 'run':
          await handleSearchPipelines(prompt);
          return;
        case 'diagnose':
          handleDiagnoseIntent();
          return;
        default:
          appendMessage({
            id: createPipeProductMessageId(),
            role: 'assistant',
            kind: 'error',
            content:
              '暂未理解你的意图。你可以尝试：「创建一条 Java 构建流水线」「创建一个 Maven 构建插件」，或「运行 Pipe 项目的 Java 编译构建流水线」。',
          });
      }
    },
    [
      appendMessage,
      handleCreatePipeline,
      handleCreatePlugin,
      handleDiagnoseIntent,
      handleSearchPipelines,
    ],
  );

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || processing) return;

    const pendingConfig = findPendingRunConfig(messages);
    const pendingSelection = findPendingPipelineSelection(messages);
    const pendingGroupSelection = findPendingPipelineGroupSelection(messages);
    const pendingPluginId = findPendingPluginIdentifier(messages);
    const minLength =
      pendingConfig || pendingSelection || pendingGroupSelection || pendingPluginId
        ? 1
        : getPipeAiMinPromptLength(analyzePipeAiIntent(trimmed));

    if (trimmed.length < minLength) {
      if (minLength === 8) {
        message.warning('请至少用 8 个字描述要创建的流水线或插件');
      }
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

    if (pendingGroupSelection) {
      await handlePipelineGroupSelection(trimmed, pendingGroupSelection);
      return;
    }

    if (pendingConfig) {
      await handleRunConfigMessage(trimmed, pendingConfig);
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

  const pendingRunConfig = useMemo(() => findPendingRunConfig(messages), [messages]);
  const pendingPipelineSelection = useMemo(() => findPendingPipelineSelection(messages), [messages]);
  const pendingPipelineGroupSelection = useMemo(
    () => findPendingPipelineGroupSelection(messages),
    [messages],
  );
  const pendingPluginIdentifier = useMemo(() => findPendingPluginIdentifier(messages), [messages]);
  const hasConversation = messages.length > 1;
  const minInputLength = useMemo(() => {
    if (
      pendingRunConfig ||
      pendingPipelineSelection ||
      pendingPipelineGroupSelection ||
      pendingPluginIdentifier
    ) {
      return 1;
    }
    const trimmed = input.trim();
    if (!trimmed) return 6;
    return getPipeAiMinPromptLength(analyzePipeAiIntent(trimmed));
  }, [
    input,
    pendingPipelineGroupSelection,
    pendingPipelineSelection,
    pendingPluginIdentifier,
    pendingRunConfig,
  ]);
  const sendDisabled = processing || !input.trim() || input.trim().length < minInputLength;

  const suggestions = useMemo(() => {
    if (pendingRunConfig) return RUN_CONFIG_ADJUST_EXAMPLES;
    if (pendingPipelineSelection) {
      return buildPipelineSelectionExamples(pendingPipelineSelection.candidates);
    }
    if (pendingPipelineGroupSelection) {
      return buildPipelineGroupNameExamples();
    }
    return PIPE_PRODUCT_AI_PROMPT_EXAMPLES;
  }, [pendingPipelineGroupSelection, pendingPipelineSelection, pendingRunConfig]);

  const composerPlaceholder = pendingRunConfig
    ? '以 key:value 调整并运行，例如 branch: release、JDK_VERSION: 11；默认配置发送「确认运行」'
    : pendingPipelineSelection
      ? '输入序号或流水线名称，例如 1 或 Pipe_Java_编译构建-日常'
      : pendingPipelineGroupSelection
        ? '补充分组名，例如 Pipe项目 或 在 Pipe项目 分组下创建…'
        : pendingPluginIdentifier
          ? '输入标识调整，例如：标识改为 maven_custom_build'
          : '描述你的 DevOps 目标，例如：创建流水线、创建插件、触发运行…';

  const composerHint = pendingRunConfig
    ? 'Enter 发送 · key:value 发送即应用并运行'
    : pendingPipelineSelection
      ? 'Enter 发送 · 输入序号或名称选择流水线'
      : pendingPipelineGroupSelection
        ? 'Enter 发送 · 在对话中补充分组名'
        : pendingPluginIdentifier
          ? 'Enter 发送 · 仅可调整插件标识'
          : 'Enter 发送 · Shift+Enter 换行 · 创建场景至少 8 字';

  const suggestionsLabel = pendingRunConfig
    ? '可以继续说'
    : pendingPipelineSelection || pendingPipelineGroupSelection
      ? '选择示例'
      : '试试这些示例';

  return (
    <div className="plugin-ai-assistant pipe-product-ai-assistant">
      <header className="plugin-ai-assistant__topbar">
        <div className="plugin-ai-assistant__topbar-left">
          <div className="plugin-ai-assistant__brand">
            <div className="plugin-ai-assistant__brand-icon">
              <RobotOutlined />
            </div>
            <span className="plugin-ai-assistant__title">Pipe AI</span>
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
              清空会话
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
              msg.kind === 'run-progress' ||
              msg.kind === 'run-success' ||
              msg.kind === 'run-failure' ||
              msg.kind === 'pipeline-create-preview' ||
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
                    <span className="plugin-ai-assistant__sender">Pipe AI</span>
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
                    {msg.kind === 'run-progress' && (
                      <>
                        <p className="plugin-ai-assistant__text">已按以下配置触发运行：</p>
                        {msg.runConfig && <PipelineRunConfigPlainList config={msg.runConfig} />}
                        <div className="plugin-ai-assistant__working-head pipe-ai-run__progress-head">
                          <LoadingOutlined spin />
                          <span>{msg.content}</span>
                        </div>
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
                        'pipeline-create-preview',
                        'plugin-create-preview',
                        'plugin-identifier-confirm',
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

                    {msg.kind === 'run-success' && msg.runResult && (
                      <>
                        {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                        {msg.runConfig && <PipelineRunConfigPlainList config={msg.runConfig} />}
                        <PipelineRunSuccessView result={msg.runResult} />
                      </>
                    )}

                    {msg.kind === 'run-failure' && msg.runResult && msg.troubleshoot && (
                      <>
                        {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                        {msg.runConfig && <PipelineRunConfigPlainList config={msg.runConfig} />}
                        <PipelineRunTroubleshootView result={msg.runResult} report={msg.troubleshoot} />
                      </>
                    )}

                    {msg.kind === 'pipeline-create-preview' && msg.previewBlueprint && (
                      <>
                        {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                        <PipelineAiCreatePreviewView
                          blueprint={msg.previewBlueprint as AiPipelineBlueprint}
                          showFooter={false}
                        />
                        {msg.createdPipeline && (
                          <PipeAiCreateLocationFooter
                            location={`侧栏「流水线」> 分组「${msg.createdPipeline.groupName}」> 流水线列表`}
                            linkLabel={`前往编辑「${msg.createdPipeline.name}」`}
                            href={buildPipelineEditUrl(msg.createdPipeline.id)}
                          />
                        )}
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
                          onConfirm={(values) => {
                            const finalBlueprint = {
                              ...msg.pendingBlueprint!,
                              name: values.name,
                              identifier: values.identifier,
                            };
                            finalizePluginCreate(msg.id, finalBlueprint);
                          }}
                        />
                      </>
                    )}

                    {msg.kind === 'plugin-create-preview' && msg.previewBlueprint && (
                      <>
                        {msg.content && <p className="plugin-ai-assistant__text">{msg.content}</p>}
                        <PluginAiCreatePreviewView
                          blueprint={msg.previewBlueprint as AiPluginBlueprint}
                          showFooter={false}
                        />
                        {msg.createdPlugin && msg.createdPluginVersionId && (
                          <PipeAiCreateLocationFooter
                            location={`左下角「产品配置」> 插件开发平台 > 插件「${msg.createdPlugin.name}」`}
                            linkLabel={`前往编辑「${msg.createdPlugin.name}」`}
                            href={buildPluginEditUrl(msg.createdPlugin.id, msg.createdPluginVersionId)}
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
                rows={2}
                value={input}
                onChange={(e) => setSession((prev) => ({ ...prev, draft: e.target.value }))}
                onKeyDown={handleKeyDown}
                disabled={processing}
                maxLength={500}
                autoSize={{ minRows: 2, maxRows: 6 }}
              />
              <div className="plugin-ai-assistant__composer-bar">
                <div className="plugin-ai-assistant__composer-tools">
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
    </div>
  );
}
