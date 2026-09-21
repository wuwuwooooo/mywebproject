import { Form, Input, Radio, Select, Switch, Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { needValueSource } from '../../data/pluginComponentLibrary';
import type { ApprovalField } from '../../data/mockPluginDevConfig';
import { resolveFieldOptionConfig } from '../../utils/approvalSchema';
import {
  getValidOptionItems,
  sanitizeMultiOptionDefault,
  sanitizeSingleOptionDefault,
  type OptionConfig,
} from '../../data/optionConfig';
import { OptionConfigEditor } from '../Shared/OptionConfigEditor';

interface PluginDevApprovalFieldPanelProps {
  field: ApprovalField;
  /** 人工审批组件的唯一标识，作为弹窗字段标识的前缀 */
  prefix: string;
  onChange: (field: ApprovalField) => void;
  readonly?: boolean;
}

/**
 * 审批弹窗 · 字段配置面板
 *
 * 选择类字段（尤以「选择器」为代表）的配置项与插件表单里的选择器组件**完全一致**：
 * 组件标题 / 组件唯一标识 / 是否必填 / 选择模式 / 选项配置方式 / 组件默认值 / placeholder / 组件提示信息 / 显示条件。
 * 选项配置方式同为三选一（手动录入 / 调用接口获取 / 引用参数），不存在独立的「内置数据源」。
 */
export function PluginDevApprovalFieldPanel({
  field,
  prefix,
  onChange,
  readonly,
}: PluginDevApprovalFieldPanelProps) {
  const patch = (p: Partial<ApprovalField>) => {
    if (readonly) return;
    onChange({ ...field, ...p });
  };

  const isSelect = field.type === 'select';
  const multiple = Boolean(field.multiple);

  const optionConfig = resolveFieldOptionConfig(field);
  const isManual = optionConfig.source === 'manual';
  const manualOptions = getValidOptionItems(optionConfig.options);

  /* 唯一标识 = 人工审批组件标识 + "_" + 本字段标识 */
  const fieldPrefix = prefix ? `${prefix}_` : '';
  const suffix =
    fieldPrefix && field.name.startsWith(fieldPrefix)
      ? field.name.slice(fieldPrefix.length)
      : field.name;

  const handleSuffixChange = (next: string) => {
    patch({ name: fieldPrefix ? `${fieldPrefix}${next}` : next });
  };

  /**
   * 选项配置变化：清理已失效的默认值（与表单选择器规则一致）。
   * 候选值来源以选项配置的 source 为准，无需额外维护第二份来源状态。
   */
  const handleOptionConfigChange = (next: OptionConfig) => {
    if (readonly) return;
    if (next.source !== 'manual') {
      patch({ optionConfig: next });
      return;
    }
    const valid = getValidOptionItems(next.options);
    patch({
      optionConfig: next,
      ...(multiple
        ? { defaultValues: sanitizeMultiOptionDefault(field.defaultValues ?? [], valid) }
        : { defaultValue: sanitizeSingleOptionDefault(field.defaultValue ?? '', valid) }),
    });
  };

  const handleModeChange = (value: 'single' | 'multiple') => {
    const nextMultiple = value === 'multiple';
    if (nextMultiple === multiple) return;
    patch({ multiple: nextMultiple, defaultValue: undefined, defaultValues: undefined });
  };

  /** 组件默认值：仅手动录入的选项支持配置 */
  const renderDefaultValue = () => {
    const selectOptions = manualOptions.map((opt) => ({
      value: opt.value,
      label: opt.label || opt.value,
    }));
    if (!isManual) {
      return (
        <div className="option-config__hint option-config__hint--inline">
          {optionConfig.source === 'api'
            ? '选项由接口在运行时返回，不支持配置默认值。'
            : '选项由参数在运行时解析，不支持配置默认值。'}
        </div>
      );
    }
    if (multiple) {
      return (
        <Select
          mode="multiple"
          allowClear
          style={{ width: '100%' }}
          placeholder={manualOptions.length > 0 ? '请选择默认值（可多选）' : '请先配置选项'}
          disabled={manualOptions.length === 0}
          value={field.defaultValues ?? []}
          options={selectOptions}
          onChange={(v) => patch({ defaultValues: v })}
        />
      );
    }
    return (
      <Select
        allowClear
        style={{ width: '100%' }}
        placeholder={manualOptions.length > 0 ? '请选择默认值' : '请先配置选项'}
        disabled={manualOptions.length === 0}
        value={field.defaultValue || undefined}
        options={selectOptions}
        onChange={(v) => patch({ defaultValue: v })}
      />
    );
  };

  return (
    <aside className="plugin-dev__property-panel">
      <h3 className="plugin-dev__property-title">审批弹窗 · 字段配置</h3>
      <div className="approval-panel__note">
        此处配置的是审批人填写的字段，不影响插件被引用时的参数表单。
      </div>
      <Form layout="vertical" className="plugin-dev__property-form" disabled={readonly}>
        <Form.Item label="组件标题" required>
          <Input
            value={field.label}
            maxLength={20}
            showCount
            onChange={(e) => patch({ label: e.target.value })}
          />
        </Form.Item>

        <Form.Item
          label={
            <span>
              组件唯一标识{' '}
              <Tooltip
                title={`以人工审批组件的标识为前缀，多选时该参数以数组形式传给插件脚本；步骤配置中可通过「人工审批组件标识_弹窗字段标识」使用审批人填写的内容`}
              >
                <QuestionCircleOutlined />
              </Tooltip>
            </span>
          }
          required
        >
          <Input
            className="approval-panel__id-input"
            prefix={fieldPrefix || undefined}
            value={suffix}
            placeholder="请输入弹窗字段标识"
            onChange={(e) => handleSuffixChange(e.target.value)}
          />
        </Form.Item>

        <Form.Item label="是否必填" required>
          <Switch checked={field.required} onChange={(v) => patch({ required: v })} />
        </Form.Item>

        {isSelect && (
          <Form.Item
            label={
              <span>
                选择模式{' '}
                <Tooltip title="单选时只能选择一项；多选时可勾选多项，组件值以数组形式传递">
                  <QuestionCircleOutlined />
                </Tooltip>
              </span>
            }
            required
          >
            <Radio.Group
              value={multiple ? 'multiple' : 'single'}
              onChange={(e) => handleModeChange(e.target.value as 'single' | 'multiple')}
            >
              <Radio value="single">单选</Radio>
              <Radio value="multiple">多选</Radio>
            </Radio.Group>
          </Form.Item>
        )}

        {needValueSource(field.type) && (
          <div className="plugin-dev__option-config-field">
            <OptionConfigEditor
              value={optionConfig}
              onChange={handleOptionConfigChange}
              readonly={readonly}
              sourceLabel="选项配置方式"
              urlPlaceholder="请输入可返回选项列表的接口地址"
              urlHint="填写可返回选项列表的 HTTP 接口地址；支持通过 ${} 方式引用插件表单参数与系统参数"
            />
          </div>
        )}

        {isSelect && (
          <Form.Item
            label={
              <span>
                组件默认值{' '}
                <Tooltip title="仅手动录入的选项支持配置默认值；调用接口获取、引用参数时选项在运行时才确定">
                  <QuestionCircleOutlined />
                </Tooltip>
              </span>
            }
          >
            {renderDefaultValue()}
          </Form.Item>
        )}

        <Form.Item label="placeholder">
          <Input
            value={field.placeholder}
            placeholder={isSelect ? '未选择时展示的提示文案' : '请输入 placeholder'}
            onChange={(e) => patch({ placeholder: e.target.value })}
          />
        </Form.Item>

        <Form.Item label="组件提示信息">
          <Input
            value={field.description}
            placeholder="请输入提示信息"
            onChange={(e) => patch({ description: e.target.value })}
          />
        </Form.Item>

        <Form.Item
          label={
            <span>
              显示条件{' '}
              <Tooltip title="当同一弹窗内其他字段满足条件时，才显示当前字段">
                <QuestionCircleOutlined />
              </Tooltip>
            </span>
          }
        >
          <div className="plugin-dev__display-condition">
            <Input
              placeholder="依赖字段"
              value={field.displayField}
              onChange={(e) => patch({ displayField: e.target.value })}
            />
            <Input
              style={{ width: 72 }}
              value={field.displayOperator ?? '='}
              onChange={(e) => patch({ displayOperator: e.target.value })}
            />
            <Input
              placeholder="值"
              value={field.displayValue}
              onChange={(e) => patch({ displayValue: e.target.value })}
            />
          </div>
        </Form.Item>
      </Form>
    </aside>
  );
}
