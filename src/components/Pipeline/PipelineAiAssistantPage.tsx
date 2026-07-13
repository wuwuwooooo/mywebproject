import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type KeyboardEvent, type SetStateAction } from 'react';
import { Button, Dropdown, Input, message } from 'antd';
import {
  AppstoreOutlined,
  BranchesOutlined,
  BulbOutlined,
  CheckCircleOutlined,
  DatabaseOutlined,
  DeleteOutlined,
  DownOutlined,
  LoadingOutlined,
  RobotOutlined,
  SendOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { CODE_PROJECTS, getCodeProjectBranches, getCodeProjectById } from '../../data/mockCodeProjects';
import type { PipelineAssistantMessage, PipelineAiAssistantSession } from '../../data/pipelineAiAssistantSession';
import { createPipelineMessageId } from '../../data/pipelineAiAssistantSession';
import {
  AI_PIPELINE_PROMPT_EXAMPLES,
  generatePipelineBlueprintAsync,
  type AiPipelineBlueprint,
} from '../../utils/aiPipelineGenerator';
import {
  applyAiPipelineModificationAsync,
  getAiPipelineModifySuggestions,
} from '../../utils/aiPipelineModifier';
import { validatePipelineYaml } from '../../utils/pipelineYamlValidator';
import { PipelineAiCreatePreviewView } from './PipelineAiCreatePreviewView';
import { PipelineAiModifyResultView } from './PipelineAiModifyResultView';
import '../../styles/pluginCenter.css';

interface PipelineAiAssistantPageProps {
  yamlText: string;
  session: PipelineAiAssistantSession;
  onSessionChange: Dispatch<SetStateAction<PipelineAiAssistantSession>>;
  onBack: () => void;
  onYamlChange: (yaml: string) => void;
  onClearSession: () => void;
  createMode?: boolean;
  onCreateComplete?: (blueprint: AiPipelineBlueprint) => void;
}

export function PipelineAiAssistantPage({
  yamlText,
  session,
  onSessionChange,
  onBack,
  onYamlChange,
  onClearSession,
  createMode,
  onCreateComplete,
}: PipelineAiAssistantPageProps) {
  const { messages, draft: input, selectedProjectId, selectedProjectBranch } = session;
  const [processing, setProcessing] = useState(false);
  const listEndRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(
    () => getAiPipelineModifySuggestions(yamlText).slice(0, 6),
    [yamlText],
  );

  const selectedProject = useMemo(
    () => (selectedProjectId ? getCodeProjectById(selectedProjectId) : undefined),
    [selectedProjectId],
  );

  const setMessages = useCallback(
    (updater: PipelineAssistantMessage[] | ((prev: PipelineAssistantMessage[]) => PipelineAssistantMessage[])) => {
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

  const setSelectedProjectId = useCallback(
    (value: string | undefined) => {
      onSessionChange((prev) => ({
        ...prev,
        selectedProjectId: value,
        selectedProjectBranch: undefined,
      }));
    },
    [onSessionChange],
  );

  const setSelectedProjectBranch = useCallback(
    (value: string | undefined) => {
      onSessionChange((prev) => ({ ...prev, selectedProjectBranch: value }));
    },
    [onSessionChange],
  );

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, processing]);

  const appendMessage = useCallback(
    (msg: PipelineAssistantMessage) => {
      setMessages((prev) => [...prev, msg]);
    },
    [setMessages],
  );

  const updateMessage = useCallback(
    (id: string, patch: Partial<Extract<PipelineAssistantMessage, { role: 'assistant' }>>) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === id && m.role === 'assistant' ? { ...m, ...patch } : m)),
      );
    },
    [setMessages],
  );

  const runCreateFlow = useCallback(
    async (prompt: string, projectId?: string, branch?: string) => {
      const project = projectId ? getCodeProjectById(projectId) : undefined;
      const workingId = createPipelineMessageId();
      appendMessage({
        id: workingId,
        role: 'assistant',
        kind: 'working',
        content: '正在根据您的描述生成流水线 YAML…',
        steps: [],
      });
      setProcessing(true);

      try {
        const blueprint = await generatePipelineBlueprintAsync(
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
          project ? { codeProject: project, codeProjectBranch: branch } : undefined,
        );

        onYamlChange(blueprint.yamlContent);
        onCreateComplete?.(blueprint);
        updateMessage(workingId, {
          kind: 'create-preview',
          content: '',
          previewBlueprint: blueprint,
          steps: undefined,
        });
        message.success('流水线已生成，YAML 已应用');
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
    [appendMessage, onCreateComplete, onYamlChange, setMessages, updateMessage],
  );

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || processing) return;

    if (createMode) {
      if (trimmed.length < 8) {
        message.warning('请至少用 8 个字描述您想创建的流水线');
        return;
      }
      if (selectedProjectId && !selectedProjectBranch) {
        message.warning('请选择代码库分支');
        return;
      }

      const userMsg = { id: createPipelineMessageId(), role: 'user' as const, content: trimmed };
      onSessionChange((prev) => ({
        ...prev,
        draft: '',
        messages: [...prev.messages, userMsg],
      }));
      await runCreateFlow(trimmed, selectedProjectId, selectedProjectBranch);
      return;
    }

    if (trimmed.length < 4) {
      message.warning('请至少用 4 个字描述需要修改的内容');
      return;
    }

    setInput('');
    appendMessage({ id: createPipelineMessageId(), role: 'user', content: trimmed });

    const workingId = createPipelineMessageId();
    appendMessage({
      id: workingId,
      role: 'assistant',
      kind: 'working',
      content: '正在处理您的修改请求…',
      steps: [],
    });

    setProcessing(true);
    const yamlBefore = yamlText;

    try {
      const result = await applyAiPipelineModificationAsync(trimmed, yamlText, (_idx, stepMsg) => {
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

      onYamlChange(result.yamlContent);
      const validationWarnings = validatePipelineYaml(result.yamlContent).length;

      updateMessage(workingId, {
        kind: 'success',
        content: result.summary,
        changes: result.changes,
        previewYaml: result.yamlContent,
        baseYaml: yamlBefore,
        validationWarnings,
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
  const canStartCreate = createMode;

  const projectMenuItems = useMemo(
    () => [
      ...(selectedProjectId
        ? [{ key: '__clear', label: '不关联工程' }]
        : []),
      ...CODE_PROJECTS.map((project) => ({
        key: project.id,
        label: (
          <div className="pipeline-ai-assistant__project-option">
            <span className="pipeline-ai-assistant__project-option-name">{project.name}</span>
            <span className="pipeline-ai-assistant__project-option-meta">{project.repoPath}</span>
          </div>
        ),
      })),
    ],
    [selectedProjectId],
  );

  const branchMenuItems = useMemo(() => {
    if (!selectedProject) return [];
    return getCodeProjectBranches(selectedProject).map((branch) => ({
      key: branch,
      label: branch,
    }));
  }, [selectedProject]);

  const sendDisabled = createMode
    ? processing ||
      !input.trim() ||
      input.trim().length < 8 ||
      (Boolean(selectedProjectId) && !selectedProjectBranch)
    : processing || !input.trim() || input.trim().length < 4;

  const composerHint = useMemo(() => {
    if (!canStartCreate) return 'Enter 发送 · Shift+Enter 换行';
    if (selectedProjectId && !selectedProjectBranch) return '请选择代码库分支';
    return '至少 8 个字描述需求';
  }, [canStartCreate, selectedProjectId, selectedProjectBranch]);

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
            流水线编排工作台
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
              msg.kind === 'create-preview' ||
              (msg.kind === 'success' && (msg.previewYaml || (msg.changes?.length ?? 0) > 0));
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
                      !msg.previewYaml &&
                      !msg.previewBlueprint &&
                      msg.kind !== 'success' &&
                      msg.content && (
                      <p className="plugin-ai-assistant__text">{msg.content}</p>
                    )}

                    {msg.steps && msg.steps.length > 0 && (
                      <ul className="plugin-ai-assistant__steps">
                        {msg.steps.map((step, index) => (
                          <li key={step}>
                            {index < msg.steps!.length - 1 ||
                            msg.kind === 'success' ||
                            msg.kind === 'create-preview' ? (
                              <CheckCircleOutlined className="plugin-ai-assistant__step-done" />
                            ) : (
                              <LoadingOutlined spin className="plugin-ai-assistant__step-active" />
                            )}
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {msg.kind === 'create-preview' && msg.previewBlueprint && (
                      <PipelineAiCreatePreviewView blueprint={msg.previewBlueprint} />
                    )}

                    {msg.kind === 'success' && msg.previewYaml && (
                      <PipelineAiModifyResultView
                        summary={msg.content}
                        yamlContent={msg.previewYaml}
                        baseYaml={msg.baseYaml}
                        changes={msg.changes ?? []}
                        validationWarnings={msg.validationWarnings}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={listEndRef} />
        </div>

        <div className="plugin-ai-assistant__footer">
          {canStartCreate && (
            <div className="plugin-ai-assistant__suggestions">
              <span className="plugin-ai-assistant__suggestions-label">
                <BulbOutlined /> 试试这些示例
              </span>
              <div className="plugin-ai-assistant__suggestion-tags">
                {AI_PIPELINE_PROMPT_EXAMPLES.map((example) => (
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

          {!createMode && suggestions.length > 0 && (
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
                  canStartCreate
                    ? '描述您想创建的流水线，例如 Java 构建、单元测试、镜像部署…'
                    : '描述您希望调整的内容，Enter 发送，Shift+Enter 换行'
                }
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={processing}
                maxLength={500}
                autoSize={{ minRows: 2, maxRows: 6 }}
              />
              <div className="plugin-ai-assistant__composer-bar">
                <div className="plugin-ai-assistant__composer-tools">
                  {canStartCreate && (
                    <div className="pipeline-ai-assistant__context-pills">
                      <Dropdown
                        menu={{
                          items: projectMenuItems,
                          selectable: true,
                          selectedKeys: selectedProjectId ? [selectedProjectId] : [],
                          onClick: ({ key }) => {
                            if (key === '__clear') {
                              setSelectedProjectId(undefined);
                            } else {
                              setSelectedProjectId(key);
                            }
                          },
                        }}
                        trigger={['click']}
                        disabled={processing}
                        placement="topLeft"
                      >
                        <button
                          type="button"
                          className={`pipeline-ai-assistant__context-pill${
                            selectedProject ? ' pipeline-ai-assistant__context-pill--active' : ''
                          }`}
                          disabled={processing}
                          title={
                            selectedProject
                              ? selectedProject.repoPath
                              : '可选：选择代码库工程，系统将自动识别并优化生成'
                          }
                        >
                          <DatabaseOutlined className="pipeline-ai-assistant__context-pill-icon" />
                          <span className="pipeline-ai-assistant__context-pill-label">
                            {selectedProject ? selectedProject.name : '代码库工程'}
                          </span>
                          <DownOutlined className="pipeline-ai-assistant__context-pill-caret" />
                        </button>
                      </Dropdown>
                      {selectedProject && (
                        <Dropdown
                          menu={{
                            items: branchMenuItems,
                            selectable: true,
                            selectedKeys: selectedProjectBranch ? [selectedProjectBranch] : [],
                            onClick: ({ key }) => setSelectedProjectBranch(key),
                          }}
                          trigger={['click']}
                          disabled={processing}
                          placement="topLeft"
                        >
                          <button
                            type="button"
                            className={`pipeline-ai-assistant__context-pill${
                              selectedProjectBranch ? ' pipeline-ai-assistant__context-pill--active' : ''
                            }${
                              !selectedProjectBranch ? ' pipeline-ai-assistant__context-pill--required' : ''
                            }`}
                            disabled={processing}
                            title={selectedProjectBranch ? `分支：${selectedProjectBranch}` : '请选择代码库分支'}
                          >
                            <BranchesOutlined className="pipeline-ai-assistant__context-pill-icon" />
                            <span className="pipeline-ai-assistant__context-pill-label">
                              {selectedProjectBranch ?? '分支'}
                            </span>
                            <DownOutlined className="pipeline-ai-assistant__context-pill-caret" />
                          </button>
                        </Dropdown>
                      )}
                    </div>
                  )}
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
