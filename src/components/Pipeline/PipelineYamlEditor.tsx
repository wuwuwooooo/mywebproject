import { useCallback, useRef, useState } from 'react';
import { Button, List } from 'antd';
import { EyeOutlined, RobotOutlined } from '@ant-design/icons';
import { getCompletionItems } from '../../utils/pipelineYamlCompletion';
import { highlightYamlLine } from '../../utils/pipelineYamlHighlight';
import type { YamlValidationError } from '../../utils/pipelineYamlValidator';

interface PipelineYamlEditorProps {
  value: string;
  errors: YamlValidationError[];
  onChange: (value: string) => void;
  onPreview: () => void;
  aiAssistOpen?: boolean;
  onAiAssistToggle?: () => void;
}

const LINE_HEIGHT = 20;

export function PipelineYamlEditor({
  value,
  errors,
  onChange,
  onPreview,
  aiAssistOpen,
  onAiAssistToggle,
}: PipelineYamlEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const [completions, setCompletions] = useState<ReturnType<typeof getCompletionItems>>([]);
  const [completionPos, setCompletionPos] = useState({ top: 0, left: 0 });
  const [showCompletions, setShowCompletions] = useState(false);

  const lines = value.split('\n');
  const errorLines = new Set(errors.map((e) => e.line));

  const syncScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const updateCompletions = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const pos = textarea.selectionStart;
    const textBefore = value.slice(0, pos);
    const wordMatch = textBefore.match(/[\w$-]*$/);
    const word = wordMatch?.[0] ?? '';
    const items = getCompletionItems(value, pos, word);
    if (items.length > 0) {
      const lineIndex = textBefore.split('\n').length - 1;
      setCompletionPos({ top: (lineIndex + 1) * LINE_HEIGHT + 40, left: 56 });
      setCompletions(items);
      setShowCompletions(true);
    } else {
      setShowCompletions(false);
    }
  }, [value]);

  const insertCompletion = (insertText: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const pos = textarea.selectionStart;
    const textBefore = value.slice(0, pos);
    const textAfter = value.slice(pos);
    const wordMatch = textBefore.match(/[\w$-]*$/);
    const word = wordMatch?.[0] ?? '';
    const newBefore = textBefore.slice(0, textBefore.length - word.length);
    onChange(newBefore + insertText + textAfter);
    setShowCompletions(false);
  };

  return (
    <div className="pipeline-yaml">
      {/* 编辑器工具条：文件标识 + 右侧动作，不再浮在代码首行之上 */}
      <div className="pipeline-yaml__toolbar">
        <span className="pipeline-yaml__file">
          <span className="pipeline-yaml__file-dot" />
          .gitee-pipe.yml
        </span>
        <div className="pipeline-yaml__toolbar-actions">
          {onAiAssistToggle && (
            <Button
              size="small"
              icon={<RobotOutlined />}
              className={`pipeline-yaml__ai-btn${
                aiAssistOpen ? ' pipeline-yaml__ai-btn--active' : ''
              }`}
              onClick={onAiAssistToggle}
            >
              AI 助手
            </Button>
          )}
          <Button size="small" icon={<EyeOutlined />} onClick={onPreview}>
            图形化预览
          </Button>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="pipeline-yaml__errors">
          {errors.map((err, idx) => (
            <div key={idx} className="pipeline-yaml__error-item">
              <span className="pipeline-yaml__error-line">行 {err.line}</span>
              <span>{err.message}</span>
              {err.helpLink && (
                <a href={err.helpLink.url} target="_blank" rel="noreferrer" className="pipeline-yaml__error-link">
                  {err.helpLink.label}
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="pipeline-yaml__editor-container">
        <div ref={gutterRef} className="pipeline-yaml__gutter">
          {lines.map((_, idx) => (
            <div
              key={idx}
              className={`pipeline-yaml__line-num${errorLines.has(idx + 1) ? ' pipeline-yaml__line-num--error' : ''}`}
            >
              {idx + 1}
            </div>
          ))}
        </div>
        <div className="pipeline-yaml__code-area">
          <div className="pipeline-yaml__highlight-layer" aria-hidden>
            {lines.map((line, idx) => (
              <div
                key={idx}
                className={`pipeline-yaml__line${errorLines.has(idx + 1) ? ' pipeline-yaml__line--error' : ''}`}
                dangerouslySetInnerHTML={{ __html: highlightYamlLine(line) }}
              />
            ))}
          </div>
          <textarea
            ref={textareaRef}
            className="pipeline-yaml__textarea"
            value={value}
            spellCheck={false}
            onChange={(e) => {
              onChange(e.target.value);
              updateCompletions();
            }}
            onKeyUp={updateCompletions}
            onScroll={syncScroll}
            onClick={() => setShowCompletions(false)}
          />
        </div>

        {showCompletions && completions.length > 0 && (
          <div
            className="pipeline-yaml__completion"
            style={{ top: completionPos.top, left: completionPos.left }}
          >
            <List
              size="small"
              dataSource={completions.slice(0, 8)}
              renderItem={(item) => (
                <List.Item
                  className="pipeline-yaml__completion-item"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insertCompletion(item.insertText);
                  }}
                >
                  <span className={`pipeline-yaml__completion-kind pipeline-yaml__completion-kind--${item.kind}`}>
                    {item.kind}
                  </span>
                  <span className="pipeline-yaml__completion-label">{item.label}</span>
                  {item.description && (
                    <span className="pipeline-yaml__completion-desc">{item.description}</span>
                  )}
                </List.Item>
              )}
            />
          </div>
        )}
      </div>
    </div>
  );
}
