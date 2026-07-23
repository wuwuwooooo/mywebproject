import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type KeyboardEvent, type SetStateAction } from 'react';
import { Button, Input, message } from 'antd';
import {
  AppstoreOutlined,
  BulbOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  LoadingOutlined,
  RobotOutlined,
  SendOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { PluginItem } from '../../data/mockPlugins';
import type { PluginVersionItem } from '../../data/mockPluginVersions';
import type { PluginDevConfig } from '../../data/mockPluginDevConfig';
import type { AssistantMessage, PluginAiAssistantSession } from '../../data/pluginAiAssistantSession';
import { createMessageId } from '../../data/pluginAiAssistantSession';
import {
  applyAiModificationAsync,
  getAiModifySuggestions,
} from '../../utils/aiPluginModifier';
import {
  AI_PROMPT_EXAMPLES,
  blueprintToDevConfig,
  devConfigToBlueprint,
  generatePluginBlueprintAsync,
  shouldSkipPluginIdentifierConfirm,
  type AiPluginBlueprint,
} from '../../utils/aiPluginGenerator';
import { parsePluginIdentifierAdjustment, validatePluginIdentifier } from '../../utils/pluginUtils';
import { buildAiModifyDiffReport } from '../../utils/aiModifyDiffReport';
import { PluginAiModifyResultView } from './PluginAiModifyResultView';
import { PluginAiCreateIdentifierConfirm } from './PluginAiCreateIdentifierConfirm';
import { PluginAiCreatePreviewView } from './PluginAiCreatePreviewView';

interface PluginAiAssistantPageProps {
  plugin: PluginItem;
  version: PluginVersionItem;
  config: PluginDevConfig;
  session: PluginAiAssistantSession;
  onSessionChange: Dispatch<SetStateAction<PluginAiAssistantSession>>;
  onBack: () => void;
  onConfigChange: (config: PluginDevConfig) => void;
  onClearSession: () => void;
  readonly?: boolean;
  /** 首次 AI 创建：用户在会话中输入 prompt 后触发生成 */
  createMode?: boolean;
  existingPluginIdentifiers?: string[];
  onCreateComplete?: (blueprint: AiPluginBlueprint) => void;
}

export function PluginAiAssistantPage({
  plugin,
  version,
  config,
  session,
  onSessionChange,
  onBack,
  onConfigChange,
  onClearSession,
  readonly,
  createMode,
  existingPluginIdentifiers = [],
  onCreateComplete,
}: PluginAiAssistantPageProps) {
  const { messages, draft: input } = session;
  const [processing, setProcessing] = useState(false);
  const listEndRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(() => getAiModifySuggestions(config), [config]);

  const displayVersion = config.version.startsWith('v') ? config.version : `v${config.version}`;

  const setMessages = useCallback(
    (updater: AssistantMessage[] | ((prev: AssistantMessage[]) => AssistantMessage[])) => {
      onSessionChange((prev) => ({
        ...prev,
        messages: typeof updater === 'function' ? updater(prev.messages) : updater,
      }));
    },
    [onSessionChange],
  );

  const setInput = useCallback(
    (value: string) => {
      onSessionChange((prev) => ({ ...prev, draft: value }));
    },
    [onSessionChange],
  );

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, processing]);

  const appendMessage = useCallback(
    (msg: AssistantMessage) => {
      setMessages((prev) => [...prev, msg]);
    },
    [setMessages],
  );

  const updateMessage = useCallback(
    (id: string, patch: Partial<Extract<AssistantMessage, { role: 'assistant' }>>) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === id && m.role === 'assistant' ? { ...m, ...patch } : m)),
      );
    },
    [setMessages],
  );

  const handleConfirmPluginInfo = useCallback(
    (
      messageId: string,
      values: { name: string; identifier: string },
      blueprint: AiPluginBlueprint,
    ) => {
      const finalBlueprint = { ...blueprint, name: values.name, identifier: values.identifier };
      const newConfig = blueprintToDevConfig(
        version.id,
        version.version.replace(/^v/, ''),
        finalBlueprint,
      );
      onConfigChange(newConfig);
      onCreateComplete?.(finalBlueprint);
      updateMessage(messageId, {
        kind: 'create-preview',
        content: '',
        pendingBlueprint: undefined,
        previewBlueprint: finalBlueprint,
        steps: undefined,
      });
      message.success('插件信息已确认，配置已应用');
    },
    [onConfigChange, onCreateComplete, updateMessage, version.id, version.version],
  );

  const runCreateFlow = useCallback(
    async (prompt: string) => {
      const workingId = createMessageId();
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
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== workingId || m.role !== 'assistant') return m;
                const steps = [...(m.steps ?? [])];
                if (!steps.includes(stepMsg)) steps.push(stepMsg);
                return { ...m, steps, content: stepMsg };
              }),
            );
          },
          { existingIdentifiers: existingPluginIdentifiers },
        );

        if (shouldSkipPluginIdentifierConfirm(prompt, blueprint, existingPluginIdentifiers)) {
          handleConfirmPluginInfo(
            workingId,
            { name: blueprint.name, identifier: blueprint.identifier },
            blueprint,
          );
          return;
        }

        updateMessage(workingId, {
          kind: 'create-identifier-confirm',
          content: '插件配置已生成。请确认插件名称与标识。',
          pendingBlueprint: blueprint,
          steps: undefined,
        });
      } catch {
        updateMessage(workingId, {
          kind: 'error',
          content: '生成失败，请稍后重试或重新描述需求',
          steps: undefined,
        });
      } finally {
        setProcessing(false);
      }
    },
    [appendMessage, existingPluginIdentifiers, handleConfirmPluginInfo, setMessages, updateMessage],
  );

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || processing || readonly) return;

    if (createMode) {
      if (awaitingIdentifierConfirm) {
        const confirmMsg = messages.find(
          (m) => m.role === 'assistant' && m.kind === 'create-identifier-confirm',
        );
        if (!confirmMsg || confirmMsg.role !== 'assistant' || !confirmMsg.pendingBlueprint) {
          return;
        }

        const nextIdentifier = parsePluginIdentifierAdjustment(trimmed);
        if (!nextIdentifier) {
          message.warning('请在输入框中描述要修改的插件标识，例如：标识改为 maven_custom_build');
          return;
        }

        const idValidation = validatePluginIdentifier(nextIdentifier);
        if (idValidation) {
          message.warning(idValidation);
          return;
        }
        if (existingPluginIdentifiers.includes(nextIdentifier)) {
          message.warning('插件标识已存在，请更换后重试');
          return;
        }

        const userMsg = { id: createMessageId(), role: 'user' as const, content: trimmed };
        const nextBlueprint = {
          ...confirmMsg.pendingBlueprint,
          identifier: nextIdentifier,
        };
        const confirmMsgId = confirmMsg.id;
        onSessionChange((prev) => ({
          ...prev,
          draft: '',
          messages: prev.messages.map((m) =>
            m.id === confirmMsgId && m.role === 'assistant'
              ? { ...m, pendingBlueprint: nextBlueprint }
              : m,
          ).concat(userMsg),
        }));
        appendMessage({
          id: createMessageId(),
          role: 'assistant',
          kind: 'success',
          content: `已更新插件标识为「${nextIdentifier}」。请核对后点击「确认并应用配置」。`,
        });
        return;
      }
      if (trimmed.length < 8) {
        message.warning('请至少用 8 个字描述您想创建的插件');
        return;
      }
      const userMsg = { id: createMessageId(), role: 'user' as const, content: trimmed };
      onSessionChange((prev) => ({
        ...prev,
        draft: '',
        messages: [...prev.messages, userMsg],
      }));
      await runCreateFlow(trimmed);
      return;
    }

    if (trimmed.length < 4) {
      message.warning('请至少用 4 个字描述需要修改的内容');
      return;
    }

    setInput('');
    appendMessage({ id: createMessageId(), role: 'user', content: trimmed });

    const workingId = createMessageId();
    appendMessage({
      id: workingId,
      role: 'assistant',
      kind: 'working',
      content: '正在处理您的修改请求…',
      steps: [],
    });

    setProcessing(true);
    const configBefore = config;

    try {
      const result = await applyAiModificationAsync(trimmed, config, (_idx, stepMsg) => {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== workingId || m.role !== 'assistant') return m;
            const steps = [...(m.steps ?? [])];
            if (!steps.includes(stepMsg)) steps.push(stepMsg);
            return { ...m, steps, content: stepMsg };
          }),
        );
      });

      if (!result.ok) {
        updateMessage(workingId, {
          kind: 'error',
          content: result.error ?? '未能完成修改，请换一种描述方式',
          steps: undefined,
        });
        return;
      }

      onConfigChange(result.config);

      const diffReport = buildAiModifyDiffReport(configBefore, result.config, result.changes);
      const previewBlueprint = devConfigToBlueprint(plugin, result.config, diffReport.summary);

      updateMessage(workingId, {
        kind: 'success',
        content: '',
        changes: result.changes,
        diffReport,
        previewBlueprint,
        steps: undefined,
      });
    } catch {
      updateMessage(workingId, {
        kind: 'error',
        content: '修改失败，请稍后重试',
        steps: undefined,
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const hasConversation = messages.length > 1;
  const awaitingIdentifierConfirm = messages.some(
    (m) => m.role === 'assistant' && m.kind === 'create-identifier-confirm',
  );
  const canStartCreate = createMode && !awaitingIdentifierConfirm;

  return (
    <div className="plugin-ai-assistant">
      <header className="plugin-ai-assistant__topbar">
        <div className="plugin-ai-assistant__topbar-left">
          <div className="plugin-ai-assistant__brand">
            <div className="plugin-ai-assistant__brand-icon">
              <RobotOutlined />
            </div>
            <span className="plugin-ai-assistant__title">AI 助手</span>
          </div>
        </div>
        <div className="plugin-ai-assistant__topbar-right">
          {hasConversation && (
            <Button
              size="small"
              type="text"
              className="plugin-ai-assistant__clear-btn"
              icon={<DeleteOutlined />}
              onClick={onClearSession}
            >
              清空会话
            </Button>
          )}
          <Button
            type="primary"
            className="plugin-ai-assistant__workspace-btn"
            icon={<AppstoreOutlined />}
            onClick={onBack}
          >
            插件开发工作台
          </Button>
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
              msg.kind === 'create-identifier-confirm' ||
              msg.kind === 'create-preview' ||
              (msg.kind === 'success' && (msg.diffReport || msg.previewBlueprint));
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
                    <span className="plugin-ai-assistant__sender">AI 助手</span>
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
                  {isWelcome && (
                    <div className="plugin-ai-assistant__welcome-icon" aria-hidden>
                      <RobotOutlined />
                    </div>
                  )}
                  {msg.kind !== 'working' &&
                    !msg.diffReport &&
                    !msg.previewBlueprint &&
                    msg.kind !== 'create-identifier-confirm' &&
                    msg.content && (
                    <p className="plugin-ai-assistant__text">{msg.content}</p>
                  )}

                  {msg.kind === 'create-identifier-confirm' && msg.content && (
                    <p className="plugin-ai-assistant__text plugin-ai-assistant__text--lead">{msg.content}</p>
                  )}

                  {msg.steps &&
                    msg.steps.length > 0 &&
                    msg.kind !== 'create-preview' &&
                    msg.kind !== 'create-identifier-confirm' && (
                    <ul className="plugin-ai-assistant__steps">
                      {msg.steps.map((step, index) => (
                        <li key={step}>
                          {index < msg.steps!.length - 1 ||
                          msg.kind === 'success' ||
                          msg.kind === 'create-preview' ||
                          msg.kind === 'create-identifier-confirm' ? (
                            <CheckCircleOutlined className="plugin-ai-assistant__step-done" />
                          ) : (
                            <LoadingOutlined spin className="plugin-ai-assistant__step-active" />
                          )}
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {msg.kind === 'create-identifier-confirm' && msg.pendingBlueprint && (
                    <PluginAiCreateIdentifierConfirm
                      key={`${msg.pendingBlueprint.name}-${msg.pendingBlueprint.identifier}`}
                      blueprint={msg.pendingBlueprint}
                      versionLabel={displayVersion.replace(/^v/, '')}
                      existingIdentifiers={existingPluginIdentifiers}
                      disabled={processing}
                      onConfirm={(values) =>
                        handleConfirmPluginInfo(msg.id, values, msg.pendingBlueprint!)
                      }
                    />
                  )}

                  {msg.kind === 'create-preview' && msg.previewBlueprint && (
                    <PluginAiCreatePreviewView blueprint={msg.previewBlueprint} />
                  )}

                  {msg.kind === 'success' && msg.diffReport && msg.previewBlueprint && (
                    <PluginAiModifyResultView report={msg.diffReport} blueprint={msg.previewBlueprint} />
                  )}

                  {msg.kind === 'success' && !msg.diffReport && msg.changes && msg.changes.length > 0 && (
                    <div className="plugin-ai-assistant__changes">
                      <div className="plugin-ai-assistant__changes-title">变更明细</div>
                      <ul>
                        {msg.changes.map((change) => (
                          <li key={change}>
                            <CheckCircleOutlined />
                            <span>{change}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="plugin-ai-assistant__applied-hint">以上修改已同步至插件开发页配置</p>
                    </div>
                  )}
                </div>
                </div>
              </div>
            );
          })}
          <div ref={listEndRef} />
        </div>

        <div className="plugin-ai-assistant__footer">
        {!readonly && canStartCreate && (
          <div className="plugin-ai-assistant__suggestions">
            <span className="plugin-ai-assistant__suggestions-label">
              <BulbOutlined /> 试试这些示例
            </span>
            <div className="plugin-ai-assistant__suggestion-tags">
              {AI_PROMPT_EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  className="plugin-ai-assistant__chip"
                  disabled={processing}
                  onClick={() => !processing && setInput(example)}
                >
                  {example.length > 32 ? `${example.slice(0, 32)}…` : example}
                </button>
              ))}
            </div>
          </div>
        )}

        {!readonly && !createMode && suggestions.length > 0 && (
          <div className="plugin-ai-assistant__suggestions">
            <span className="plugin-ai-assistant__suggestions-label">
              <BulbOutlined /> 优化建议
            </span>
            <div className="plugin-ai-assistant__suggestion-tags">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="plugin-ai-assistant__chip"
                  disabled={processing}
                  onClick={() => !processing && setInput(s)}
                >
                  {s.length > 36 ? `${s.slice(0, 36)}…` : s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="plugin-ai-assistant__composer">
          <div className="plugin-ai-assistant__composer-card">
            <Input.TextArea
              className="plugin-ai-assistant__input"
              placeholder={
                readonly
                  ? version.status === 'published'
                    ? '当前版本已发布，不可修改，请先取消发布'
                    : '当前版本审核中，不可修改，请先撤回审核'
                  : canStartCreate
                    ? '描述您想创建的插件，例如 HTTP API 调用、表单字段与执行步骤…'
                    : awaitingIdentifierConfirm
                      ? '修改插件标识，例如：标识改为 maven_custom_build'
                      : '描述您希望调整的内容，Enter 发送，Shift+Enter 换行'
              }
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={readonly || processing}
              maxLength={500}
              autoSize={{ minRows: 2, maxRows: 6 }}
            />
            <div className="plugin-ai-assistant__composer-bar">
              <span className="plugin-ai-assistant__composer-hint">
                {canStartCreate
                  ? '至少 8 个字描述需求'
                  : awaitingIdentifierConfirm
                    ? 'Enter 应用标识调整'
                    : 'Enter 发送 · Shift+Enter 换行'}
              </span>
              <Button
                type="primary"
                icon={<SendOutlined />}
                onClick={() => void handleSend()}
                disabled={readonly || processing || !input.trim()}
                className="plugin-ai-assistant__send"
              >
                {canStartCreate ? '开始创建' : awaitingIdentifierConfirm ? '应用调整' : '发送'}
              </Button>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
