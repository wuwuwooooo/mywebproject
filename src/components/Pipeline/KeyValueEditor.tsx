import { Button, Input } from 'antd';
import { DeleteOutlined, InfoCircleOutlined, PlusOutlined } from '@ant-design/icons';
import {
  createEmptyKeyValueEntry,
  type PluginFormKeyValueEntry,
} from '../../data/mockPluginDevConfig';

/**
 * 参数键值对行编辑器（家族共用件）。
 *
 * 形态出处：后置调用的「参数」编辑器（原 `PipelinePostCallConfig` 内的 ParamEditor）先有这份实现。
 * iPipe-16645「触发流水线」的触发参数是**同一类对象**——一行一个 key=value、可增删、值可写变量，
 * 所以按 skill 信条 0「选型优先级：复用既有同构 > 参数化改造 > 新造」与纪律
 * 「1:1 复用是第一美学」，抽成一个组件传参复用，不再各写一份慢慢漂移。
 *
 * **默认形态与后置调用 1:1**：无列头、无变量提示、无行内报错。
 * 触发参数按需打开 `keyLabel` / `variableHint` / `rowIssues` 三个可选项，
 * 不改变后置调用的既有观感。
 *
 * 行的数据形状复用数据层的 `PluginFormKeyValueEntry`（一处定义），
 * 后置调用的 `{key,value}[]` 与之结构一致，可直接传入。
 */

/** 行内校验结果：下标与 `value` 对齐，两个字段各自独立报错，便于行内定位 */
export interface KeyValueRowIssue {
  key?: string;
  value?: string;
}

export interface KeyValueEditorProps {
  value?: PluginFormKeyValueEntry[];
  onChange?: (next: PluginFormKeyValueEntry[]) => void;
  disabled?: boolean;
  /** 键列标题；不传则完全不渲染列头行 */
  keyLabel?: string;
  /** 值列标题；仅在有 keyLabel 时渲染 */
  valueLabel?: string;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  /** 值下方的可用变量提示（触发参数用来讲清「传分支」怎么写） */
  variableHint?: string;
  /** 空列表时的引导文案；不传则空列表只显示「添加参数」按钮 */
  emptyText?: string;
  /** 最多可加多少行，不填不限制 */
  maxItems?: number;
  addLabel?: string;
  /**
   * 键列宽度（px）。默认 140，与后置调用现状 1:1；
   * 触发参数的键名例子（`BRANCH`）配着较长的占位文案，放宽到 200 才不被截断。
   */
  keyWidth?: number;
  /** 行级错误，由外部校验逻辑算好后传入 */
  rowIssues?: KeyValueRowIssue[];
}

export function KeyValueEditor({
  value,
  onChange,
  disabled,
  keyLabel,
  valueLabel,
  keyPlaceholder,
  valuePlaceholder,
  variableHint,
  emptyText,
  maxItems,
  addLabel,
  keyWidth,
  rowIssues,
}: KeyValueEditorProps) {
  const list = value ?? [];
  const canAdd = maxItems === undefined || list.length < maxItems;
  const keyCellStyle = keyWidth === undefined ? undefined : { width: keyWidth, flex: 'none' };

  const patchEntry = (index: number, patch: Partial<PluginFormKeyValueEntry>) => {
    onChange?.(list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  return (
    <div className="kv-editor">
      {list.length === 0 && emptyText && <p className="kv-editor__empty">{emptyText}</p>}

      {list.length > 0 && keyLabel && (
        <div className="kv-editor__head">
          <span className="kv-editor__cell--key" style={keyCellStyle}>
            {keyLabel}
          </span>
          <span className="kv-editor__head-value">{valueLabel}</span>
          <span className="kv-editor__head-tail" />
        </div>
      )}

      {list.map((item, index) => (
        <div key={index} className="kv-editor__row">
          <div className="kv-editor__cell kv-editor__cell--key" style={keyCellStyle}>
            <Input
              value={item.key}
              placeholder={keyPlaceholder ?? '参数名'}
              status={rowIssues?.[index]?.key ? 'error' : undefined}
              disabled={disabled}
              onChange={(e) => patchEntry(index, { key: e.target.value })}
            />
            {rowIssues?.[index]?.key && (
              <p className="kv-editor__error">{rowIssues[index].key}</p>
            )}
          </div>

          <div className="kv-editor__cell">
            <Input
              value={item.value}
              placeholder={valuePlaceholder ?? '参数值，可用 ${runNumber} 等变量'}
              status={rowIssues?.[index]?.value ? 'error' : undefined}
              disabled={disabled}
              onChange={(e) => patchEntry(index, { value: e.target.value })}
            />
            {rowIssues?.[index]?.value && (
              <p className="kv-editor__error">{rowIssues[index].value}</p>
            )}
          </div>

          <Button
            type="text"
            size="small"
            className="kv-editor__delete"
            icon={<DeleteOutlined />}
            disabled={disabled}
            title="删除该参数"
            onClick={() => onChange?.(list.filter((_, i) => i !== index))}
          />
        </div>
      ))}

      <Button
        type="link"
        size="small"
        className="kv-editor__add"
        icon={<PlusOutlined />}
        disabled={disabled || !canAdd}
        onClick={() => onChange?.([...list, createEmptyKeyValueEntry()])}
      >
        {addLabel ?? '添加参数'}
      </Button>

      {variableHint && (
        <p className="kv-editor__hint">
          <InfoCircleOutlined /> {variableHint}
        </p>
      )}
    </div>
  );
}
