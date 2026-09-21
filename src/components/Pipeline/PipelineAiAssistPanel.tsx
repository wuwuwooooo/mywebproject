import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input } from 'antd';
// antd v6：Input.TextArea 的 ref 类型由 HTMLTextAreaElement 改为 TextAreaRef（DOM 挂在 .nativeElement 上）
import type { TextAreaRef } from 'antd/es/input/TextArea';
import {
  CheckCircleOutlined,
  CloseOutlined,
  CodeOutlined,
  LoadingOutlined,
  RobotOutlined,
  SendOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { DEFAULT_YAML_PIPELINE_TEMPLATE } from '../../data/mockPipelines';
import {
  AI_PIPELINE_PROMPT_EXAMPLES,
  generatePipelineBlueprintAsync,
} from '../../utils/aiPipelineGenerator';
import {
  applyAiPipelineModificationAsync,
  getAiPipelineModifySuggestions,
} from '../../utils/aiPipelineModifier';
import { parseStagesFromYaml } from '../../utils/pipelineYamlUtils';
import { validatePipelineYaml } from '../../utils/pipelineYamlValidator';
import { PipelineYamlDiffPreview } from './PipelineYamlDiffPreview';

const AI_PANEL_WIDTH_KEY = 'pipeline-ai-panel-width';
const AI_PANEL_DEFAULT_WIDTH = 440;
const AI_PANEL_MIN_WIDTH = 320;
const AI_PANEL_MAX_WIDTH = 720;

function readStoredPanelWidth(): number {
  try {
    const saved = localStorage.getItem(AI_PANEL_WIDTH_KEY);
    if (!saved) return AI_PANEL_DEFAULT_WIDTH;
    const width = Number(saved);
    if (Number.isFinite(width) && width >= AI_PANEL_MIN_WIDTH && width <= AI_PANEL_MAX_WIDTH) {
      return width;
    }
  } catch {
    /* ignore */
  }
  return AI_PANEL_DEFAULT_WIDTH;
}

function clampPanelWidth(width: number): number {
  return Math.min(AI_PANEL_MAX_WIDTH, Math.max(AI_PANEL_MIN_WIDTH, width));
}

type AssistMode = 'create' | 'modify';

interface ChatResult {
  yamlContent: string;
  baseYaml?: string;
  assistMode: AssistMode;
  summary: string;
  changes: string[];
  validationWarnings: number;
  applied: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  status?: 'generating' | 'done' | 'error';
  steps?: string[];
  result?: ChatResult;
}

interface PipelineAiAssistPanelProps {
  open: boolean;
  currentYaml: string;
  pipelineName?: string;
  onClose: () => void;
  onApply: (yamlContent: string, summary: string) => void;
}

function uid(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function isStarterYaml(yaml: string): boolean {
  const trimmed = yaml.trim();
  if (!trimmed) return true;
  return trimmed === DEFAULT_YAML_PIPELINE_TEMPLATE.trim();
}

function inferAssistMode(yaml: string, prompt: string): AssistMode {
  const text = prompt.toLowerCase();
  if (/创建|新建|生成.*流水线|从零|空白/.test(text)) return 'create';
  if (/添加|修改|改为|改成|增加|删除|更新|调整|替换|开启|关闭/.test(text)) return 'modify';
  if (isStarterYaml(yaml) || parseStagesFromYaml(yaml).every((s) => s.jobs.length === 0)) {
    return 'create';
  }
  return 'modify';
}

export function PipelineAiAssistPanel({
  open,
  currentYaml,
  pipelineName,
  onClose,
  onApply,
}: PipelineAiAssistPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [expandedYaml, setExpandedYaml] = useState<Record<string, boolean>>({});
  const [panelWidth, setPanelWidth] = useState(readStoredPanelWidth);
  const [isResizing, setIsResizing] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<TextAreaRef>(null);
  const panelWidthRef = useRef(panelWidth);

  useEffect(() => {
    panelWidthRef.current = panelWidth;
  }, [panelWidth]);

  const suggestions = useMemo(() => {
    if (isStarterYaml(currentYaml)) return AI_PIPELINE_PROMPT_EXAMPLES.slice(0, 4);
    return getAiPipelineModifySuggestions(currentYaml).slice(0, 4);
  }, [currentYaml]);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      const el = listRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    if (open) {
      inputRef.current?.nativeElement?.focus();
    }
  }, [open]);

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isGenerating) return;

    const mode = inferAssistMode(currentYaml, trimmed);
    const baseYaml = mode === 'modify' ? currentYaml : undefined;
    const userMsg: ChatMessage = { id: uid(), role: 'user', content: trimmed };
    const assistantId = uid();
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: mode === 'create' ? '正在生成流水线配置…' : '正在分析并修改当前配置…',
      status: 'generating',
      steps: [],
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput('');
    setIsGenerating(true);

    const updateAssistant = (patch: Partial<ChatMessage>) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, ...patch } : m)),
      );
    };

    const appendStep = (step: string) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, steps: [...(m.steps ?? []), step] } : m,
        ),
      );
    };

    try {
      if (mode === 'create') {
        const result = await generatePipelineBlueprintAsync(trimmed, (_idx, msg) => appendStep(msg));
        const warnings = validatePipelineYaml(result.yamlContent).length;
        updateAssistant({
          status: 'done',
          content: result.summary,
          result: {
            yamlContent: result.yamlContent,
            assistMode: 'create',
            summary: result.summary,
            changes: result.suggestions,
            validationWarnings: warnings,
            applied: false,
          },
        });
      } else {
        const result = await applyAiPipelineModificationAsync(trimmed, currentYaml, (_idx, msg) =>
          appendStep(msg),
        );
        if (!result.ok) {
          updateAssistant({
            status: 'error',
            content: result.error ?? '无法理解修改意图，请换种方式描述',
          });
          return;
        }
        const warnings = validatePipelineYaml(result.yamlContent).length;
        updateAssistant({
          status: 'done',
          content: result.summary,
          result: {
            yamlContent: result.yamlContent,
            baseYaml,
            assistMode: 'modify',
            summary: result.summary,
            changes: result.changes,
            validationWarnings: warnings,
            applied: false,
          },
        });
      }
    } catch {
      updateAssistant({
        status: 'error',
        content: '处理失败，请稍后重试',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApply = (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.result || target.result.applied) return;

    onApply(target.result.yamlContent, target.result.summary);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.result
          ? { ...m, result: { ...m.result, applied: true } }
          : m,
      ),
    );
    setMessages((prev) => [
      ...prev,
      {
        id: uid(),
        role: 'assistant',
        content: '已应用到左侧编辑器，可继续描述下一步调整。',
        status: 'done',
      },
    ]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = panelWidthRef.current;

    setIsResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: MouseEvent) => {
      const next = clampPanelWidth(startWidth + (startX - ev.clientX));
      panelWidthRef.current = next;
      setPanelWidth(next);
    };

    const onUp = () => {
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      try {
        localStorage.setItem(AI_PANEL_WIDTH_KEY, String(panelWidthRef.current));
      } catch {
        /* ignore */
      }
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  if (!open) return null;

  return (
    <aside
      className={`pipeline-ai-panel pipeline-ai-panel--side${isResizing ? ' pipeline-ai-panel--resizing' : ''}`}
      style={{ width: panelWidth }}
      onWheel={(e) => e.stopPropagation()}
    >
      <div
        className="pipeline-ai-panel__resize-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label="调整 AI 助手宽度"
        onMouseDown={handleResizeStart}
        onDoubleClick={() => {
          const next = AI_PANEL_DEFAULT_WIDTH;
          panelWidthRef.current = next;
          setPanelWidth(next);
          try {
            localStorage.setItem(AI_PANEL_WIDTH_KEY, String(next));
          } catch {
            /* ignore */
          }
        }}
      />
      <header className="pipeline-ai-panel__header">
        <div className="pipeline-ai-panel__header-title">
          <RobotOutlined />
          <span>AI 助手</span>
          {pipelineName && <span className="pipeline-ai-panel__header-sub">{pipelineName}</span>}
        </div>
        <div className="pipeline-ai-panel__header-actions">
          <Button
            type="text"
            size="small"
            className="pipeline-ai-panel__clear-btn"
            disabled={messages.length === 0 || isGenerating}
            onClick={() => setMessages([])}
          >
            清空
          </Button>
          <CloseOutlined className="pipeline-ai-panel__close" onClick={onClose} />
        </div>
      </header>

      <div ref={listRef} className="pipeline-ai-panel__messages">
        {messages.length === 0 ? (
          <div className="pipeline-ai-panel__welcome">
            <div className="pipeline-ai-panel__welcome-icon">
              <RobotOutlined />
            </div>
            <div className="pipeline-ai-panel__welcome-body">
              <h4>YAML 编排助手</h4>
              <p>
                左侧编辑 YAML，右侧对话生成与预览；确认后一键写入编辑器。
              </p>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`pipeline-ai-panel__message pipeline-ai-panel__message--${msg.role}${
                msg.status === 'error' ? ' pipeline-ai-panel__message--error' : ''
              }`}
            >
              <div className="pipeline-ai-panel__avatar">
                {msg.role === 'user' ? <UserOutlined /> : <RobotOutlined />}
              </div>
              <div className="pipeline-ai-panel__bubble">
                <div className="pipeline-ai-panel__bubble-text">{msg.content}</div>

                {msg.status === 'generating' && (
                  <div className="pipeline-ai-panel__steps">
                    {(msg.steps ?? []).map((step, idx) => (
                      <div key={step} className="pipeline-ai-panel__step">
                        {idx < (msg.steps?.length ?? 0) - 1 ? (
                          <CheckCircleOutlined className="pipeline-ai-panel__step-done" />
                        ) : (
                          <LoadingOutlined spin className="pipeline-ai-panel__step-active" />
                        )}
                        <span>{step}</span>
                      </div>
                    ))}
                    {(msg.steps?.length ?? 0) === 0 && (
                      <div className="pipeline-ai-panel__step">
                        <LoadingOutlined spin className="pipeline-ai-panel__step-active" />
                        <span>思考中…</span>
                      </div>
                    )}
                  </div>
                )}

                {msg.status === 'done' && msg.result && (
                  <div className="pipeline-ai-panel__result">
                    {msg.result.changes.length > 0 && (
                      <ul className="pipeline-ai-panel__changes">
                        {msg.result.changes.map((change) => (
                          <li key={change}>
                            <CheckCircleOutlined />
                            <span>{change}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {msg.result.validationWarnings > 0 && (
                      <div className="pipeline-ai-panel__warn">
                        存在 {msg.result.validationWarnings} 处校验提示，应用后可在编辑器中继续调整
                      </div>
                    )}

                    <div className="pipeline-ai-panel__code-block">
                      <div className="pipeline-ai-panel__code-head">
                        <span>
                          <CodeOutlined /> YAML 预览
                        </span>
                        <button
                          type="button"
                          className="pipeline-ai-panel__code-toggle"
                          onClick={() =>
                            setExpandedYaml((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                        >
                          {expandedYaml[msg.id] ? '收起' : '展开'}
                        </button>
                      </div>
                      <PipelineYamlDiffPreview
                        baseYaml={msg.result.assistMode === 'modify' ? msg.result.baseYaml : undefined}
                        yamlContent={msg.result.yamlContent}
                        expanded={Boolean(expandedYaml[msg.id])}
                      />
                    </div>

                    <div className="pipeline-ai-panel__actions">
                      <Button
                        type="primary"
                        size="small"
                        disabled={msg.result.applied}
                        onClick={() => handleApply(msg.id)}
                      >
                        {msg.result.applied ? '已应用' : '应用'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <footer className="pipeline-ai-panel__composer">
        {messages.length === 0 && (
          <div className="pipeline-ai-panel__chips">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                className="pipeline-ai-panel__chip"
                onClick={() => setInput(s)}
              >
                {s.length > 28 ? `${s.slice(0, 28)}…` : s}
              </button>
            ))}
          </div>
        )}
        <div className="pipeline-ai-panel__input-row">
          <Input.TextArea
            ref={inputRef}
            className="pipeline-ai-panel__input"
            placeholder={
              isStarterYaml(currentYaml)
                ? '描述要创建的流水线，例如：Java 构建流水线，提交触发，JDK 17，单元测试，上传制品库'
                : '描述修改需求，例如：添加代码扫描阶段，分支改为 develop'
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            autoSize={{ minRows: 2, maxRows: 6 }}
            maxLength={800}
            disabled={isGenerating}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            className="pipeline-ai-panel__send"
            disabled={!input.trim() || isGenerating}
            onClick={handleSend}
          />
        </div>
        <div className="pipeline-ai-panel__hint">Enter 发送 · Shift+Enter 换行</div>
      </footer>
    </aside>
  );
}
