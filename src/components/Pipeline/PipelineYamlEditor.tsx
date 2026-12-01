import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, List } from 'antd';
import { AiSparkIcon } from '../Shared/AiSparkIcon';
import { PIPELINE_BUILTIN_TIMING_MARKS } from '../../data/mockPipelineGlobalVariables';
import { getCompletionItems } from '../../utils/pipelineYamlCompletion';
import { highlightYamlLine } from '../../utils/pipelineYamlHighlight';
import type { YamlValidationError } from '../../utils/pipelineYamlValidator';

interface PipelineYamlEditorProps {
  value: string;
  errors: YamlValidationError[];
  onChange: (value: string) => void;
  aiAssistOpen?: boolean;
  onAiAssistToggle?: () => void;
}

const LINE_HEIGHT = 20;

export function PipelineYamlEditor({
  value,
  errors,
  onChange,
  aiAssistOpen,
  onAiAssistToggle,
}: PipelineYamlEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const [completions, setCompletions] = useState<ReturnType<typeof getCompletionItems>>([]);
  const [completionPos, setCompletionPos] = useState({ top: 0, left: 0 });
  const [showCompletions, setShowCompletions] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const lines = value.split('\n');
  const errorLines = new Set(errors.map((e) => e.line));

  const syncScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  /**
   * 判定当前光标位置该弹什么。
   *
   * 一律从 textarea.value 读当前文本，不用 value 这个 prop。
   * onChange 触发的瞬间，prop 还是上一次渲染的旧值，拿旧值判断永远慢一个字 ——
   * 用户敲下 $ 的那一刻，旧值里根本没有 $，浮层就不会出现。
   * DOM 上的 value 在输入发生时已经是新内容，读它才是用户眼前看到的文本。
   */
  const updateCompletions = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const current = textarea.value;
    const pos = textarea.selectionStart;
    const textBefore = current.slice(0, pos);
    const wordMatch = textBefore.match(/[\w$<>.{}]*$/);
    const word = wordMatch?.[0] ?? '';
    const items = getCompletionItems(current, pos, word);
    if (items.length > 0) {
      /*
       * 定位到光标所在行的下一行，用视口坐标。
       *
       * 浮层刻意挂在 body 上（见 render 里的 createPortal），不放在编辑器容器里：
       * 容器是 overflow:hidden，浮层放进去会被裁掉。
       *
       * 下移量取「贴光标」与「贴窗口底」两者较小值：只在真的放不下时才上移，
       * 且上移到刚好露全为止。若一律翻到光标上方，1 条提示和 4 条提示的位置会差两百像素 ——
       * 用户每打一个字浮层就跳一次，眼睛要重新找一遍。
       */
      const rect = textarea.getBoundingClientRect();
      const lineIndex = textBefore.split('\n').length - 1;
      const caretY = rect.top + 12 + (lineIndex + 1) * LINE_HEIGHT - textarea.scrollTop;
      const popupHeight = 44 + items.length * 44;
      const top = Math.max(8, Math.min(caretY + 4, window.innerHeight - 8 - popupHeight));
      setCompletionPos({ top, left: rect.left + 16 });
      setCompletions(items);
      setActiveIndex(0);
      setShowCompletions(true);
    } else {
      setShowCompletions(false);
    }
  }, []);

  /**
   * 插入补全项。
   *
   * 参数补全与关键字补全的替换起点不同：
   * - 关键字（如 plugin:）替换的是当前这个词
   * - 参数（如 ${{pipeline.…}}）要从 $ 开始整段替换，否则会留下一个多余的 $
   *   变成 $${{…}}，而这句话在运行时根本不成立
   */
  const insertCompletion = (item: (typeof completions)[number]) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const pos = textarea.selectionStart;
    /* 与 updateCompletions 同理，取 DOM 上的当前文本，不用可能还没刷新的 prop */
    const current = textarea.value;
    const textBefore = current.slice(0, pos);
    const textAfter = current.slice(pos);

    let replaceFrom = pos;
    if (item.kind === 'variable') {
      const dollarIdx = textBefore.lastIndexOf('$');
      replaceFrom = dollarIdx >= 0 ? dollarIdx : pos;
    } else {
      const wordMatch = textBefore.match(/[\w$-]*$/);
      const word = wordMatch?.[0] ?? '';
      replaceFrom = pos - word.length;
    }

    onChange(textBefore.slice(0, replaceFrom) + item.insertText + textAfter);
    setShowCompletions(false);
    /* 光标落到刚插入内容的末尾，用户可以接着往后写 */
    const nextPos = replaceFrom + item.insertText.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextPos, nextPos);
    });
  };

  /**
   * 键盘操作：上下切、回车选中、Esc 关闭。
   * 浮层只是提示，不阻断输入 —— 没开浮层时所有按键都维持 textarea 的原生行为。
   */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const item = completions[activeIndex];
    if (showCompletions && completions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % completions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (i - 1 + completions.length) % completions.length);
        return;
      }
      if (e.key === 'Enter' && item && !item.disabled) {
        e.preventDefault();
        insertCompletion(item);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowCompletions(false);
        return;
      }
    }
    /* 非补全场景下，回车结束一次输入后重新判定，避免浮层停留在旧位置 */
    if (e.key === 'Enter') {
      setShowCompletions(false);
    }
  };

  return (
    <div className="pipeline-yaml">
      {/* 编辑器工具条：文件标识 + 右侧动作，不再浮在代码首行之上
          图形化效果改由页头的配置方式切换器承担，这里不再重复提供预览入口 */}
      <div className="pipeline-yaml__toolbar">
        <span className="pipeline-yaml__file">
          <span className="pipeline-yaml__file-dot" />
          .gitee-pipe.yml
        </span>
        {onAiAssistToggle && (
          <div className="pipeline-yaml__toolbar-actions">
            <Button
              size="small"
              icon={<AiSparkIcon size={15} />}
              className={`pipeline-yaml__ai-btn${
                aiAssistOpen ? ' pipeline-yaml__ai-btn--active' : ''
              }`}
              onClick={onAiAssistToggle}
            >
              AI 助手
            </Button>
          </div>
        )}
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
            onKeyDown={handleKeyDown}
            onKeyUp={(e) => {
              /* 方向键与回车由 handleKeyDown 处理，keyUp 不再重置浮层，避免选完又弹回来 */
              if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) return;
              updateCompletions();
            }}
            onScroll={syncScroll}
            onClick={() => setShowCompletions(false)}
          />
        </div>
      </div>

      {/*
       * 补全浮层挂到 body 上，不用编辑器容器做定位父级。
       * 容器是 overflow:hidden，浮层留在里面会被裁；挂到 body 后
       * 既不会被裁，也不需要为躲避裁剪而在底部翻到光标上方。
       */}
      {showCompletions &&
        completions.length > 0 &&
        createPortal(
          <div
            className="pipeline-yaml__completion"
            style={{ top: completionPos.top, left: completionPos.left }}
          >
            <List
              size="small"
              dataSource={completions.slice(0, 8)}
              renderItem={(item, index) => (
                <List.Item
                  className={`pipeline-yaml__completion-item${
                    index === activeIndex ? ' pipeline-yaml__completion-item--active' : ''
                  }${item.disabled ? ' pipeline-yaml__completion-item--disabled' : ''}`}
                  onMouseDown={(e) => {
                    /* 空态提示不可插入：它是一句话，不是参数 */
                    e.preventDefault();
                    if (!item.disabled) insertCompletion(item);
                  }}
                  onMouseEnter={() => setActiveIndex(index)}
                >
                  <div className="pipeline-yaml__completion-main">
                    {!item.disabled && (
                      <span
                        className={`pipeline-yaml__completion-kind pipeline-yaml__completion-kind--${item.kind}`}
                      >
                        {item.kind}
                      </span>
                    )}
                    <span className="pipeline-yaml__completion-label">{item.label}</span>
                    {item.timing && (
                      <span
                        className={`pipeline-yaml__completion-timing pipeline-yaml__completion-timing--${item.timing}`}
                      >
                        {PIPELINE_BUILTIN_TIMING_MARKS[item.timing]}
                      </span>
                    )}
                  </div>
                  {item.description && (
                    <span className="pipeline-yaml__completion-desc">{item.description}</span>
                  )}
                </List.Item>
              )}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}
