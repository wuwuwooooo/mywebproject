import { useState } from 'react';
import { Button, Checkbox, Input, Popover, Radio, Select, Switch, Tooltip } from 'antd';
import {
  CaretDownOutlined,
  DeleteOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { MOCK_APPROVAL_CANDIDATES } from '../../data/mockApprovalCandidates';
import {
  PLUGIN_COMPONENT_TYPE_LABELS,
  getApprovalFieldTypes,
  needValueSource,
} from '../../data/pluginComponentLibrary';
import type { ApprovalField, PluginFormComponent } from '../../data/mockPluginDevConfig';
import { createDefaultOptionConfig } from '../../data/optionConfig';
import { resolveFieldOptionConfig, resolveFieldSource } from '../../utils/approvalSchema';

interface PluginDevApprovalConfigProps {
  component: PluginFormComponent;
  onChange: (component: PluginFormComponent) => void;
  selectedFieldId: string | null;
  onSelectField: (id: string | null) => void;
  readonly?: boolean;
}

/** 按字段类型渲染与插件表单一致的组件样式（仅作展示，不可操作） */
function renderFieldPreview(field: ApprovalField) {
  const source = resolveFieldSource(field);
  const options =
    source === 'manual'
      ? resolveFieldOptionConfig(field).options.filter((o) => o.label || o.value)
      : [];
  const sourceHint =
    source === 'api'
      ? `运行时由「${resolveFieldOptionConfig(field).remote.url || '插件接口'}」返回候选值`
      : source === 'param'
        ? `运行时解析参数「${resolveFieldOptionConfig(field).param.paramName || '未指定参数'}」作为候选值`
        : '';

  if (needValueSource(field.type) && options.length === 0) {
    return <div className="approval-config__placeholder">{sourceHint || '未配置候选项'}</div>;
  }

  switch (field.type) {
    case 'textarea':
      return (
        <Input.TextArea
          readOnly
          autoSize={{ minRows: 3, maxRows: 4 }}
          placeholder={field.placeholder || '请输入'}
        />
      );
    case 'select':
    case 'remoteSelect':
      return (
        <div className="approval-config__fake-select">
          <span className="approval-config__fake-text">
            {options[0]?.label || field.placeholder || '请选择'}
          </span>
          <CaretDownOutlined className="approval-config__fake-caret" />
        </div>
      );
    case 'radio':
      return (
        <Radio.Group
          options={options.map((o) => ({ label: o.label, value: o.value }))}
          className="approval-config__radio-group"
        />
      );
    case 'checkbox':
      return (
        <div className="approval-config__checkbox-list">
          {options.map((o) => (
            <Checkbox key={o.value}>{o.label}</Checkbox>
          ))}
        </div>
      );
    case 'switch':
      return <Switch />;
    case 'autoList':
      return <Input readOnly placeholder={field.placeholder || '请输入'} />;
    default:
      return <Input readOnly placeholder={field.placeholder || '请输入'} />;
  }
}

export function PluginDevApprovalConfig({
  component,
  onChange,
  selectedFieldId,
  onSelectField,
  readonly,
}: PluginDevApprovalConfigProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const config = component.approval ?? {
    examineType: 'all' as const,
    examineUsers: [],
    fields: [],
  };
  const fields = config.fields;

  const patchConfig = (patch: Partial<typeof config>) => {
    if (readonly) return;
    onChange({ ...component, approval: { ...config, ...patch } });
  };

  const addField = (type: ApprovalField['type']) => {
    const id = `af_${Date.now()}`;
    const next: ApprovalField = {
      id,
      label: PLUGIN_COMPONENT_TYPE_LABELS[type],
      name: `field_${Math.random().toString(36).slice(2, 8)}`,
      type,
      required: false,
      placeholder: '请输入',
      description: '',
      ...(needValueSource(type)
        ? { optionConfig: createDefaultOptionConfig() }
        : {}),
    };
    patchConfig({ fields: [...fields, next] });
    onSelectField(id);
    setPickerOpen(false);
  };

  const removeField = (id: string) => {
    if (readonly) return;
    patchConfig({ fields: fields.filter((f) => f.id !== id) });
    if (selectedFieldId === id) onSelectField(null);
  };

  const pickerContent = (
    <div className="approval-picker">
      <div className="approval-picker__group">基础组件</div>
      {getApprovalFieldTypes().map((t) => (
        <div
          key={t.type}
          className="approval-picker__item"
          role="button"
          tabIndex={0}
          onClick={() => addField(t.type as ApprovalField['type'])}
          onKeyDown={(e) => {
            if (e.key === 'Enter') addField(t.type as ApprovalField['type']);
          }}
        >
          {t.label}
        </div>
      ))}
    </div>
  );

  return (
    <div className="approval-config" onClick={() => onSelectField(null)}>
      <div className="approval-config__field">
        <label className="approval-config__label">审批方式</label>
        <Radio.Group
          value={config.examineType}
          disabled={readonly}
          onChange={(e) => patchConfig({ examineType: e.target.value })}
        >
          <Radio value="all">会签</Radio>
          <Radio value="any">或签</Radio>
        </Radio.Group>
      </div>

      <div className="approval-config__field">
        <label className="approval-config__label">
          <span className="approval-config__required">*</span>审批人
        </label>
        <Select
          mode="multiple"
          style={{ width: '100%' }}
          placeholder="请选择人员"
          disabled={readonly}
          value={config.examineUsers.map((u) => u.id)}
          optionFilterProp="label"
          onChange={(ids: string[]) =>
            patchConfig({
              examineUsers: ids.map((id) => {
                const person = MOCK_APPROVAL_CANDIDATES.find((c) => c.id === id);
                return {
                  id,
                  name: person?.name ?? id,
                  nickname: person?.name,
                  department: person?.department,
                };
              }),
            })
          }
          options={MOCK_APPROVAL_CANDIDATES.map((c) => ({
            value: c.id,
            label: `${c.name}（${c.department}）`,
          }))}
        />
      </div>

      <div className="approval-config__split">
        <span className="approval-config__split-title">审批弹窗</span>
      </div>

      <div className="approval-config__fields">
        {fields.map((field) => {
          const isActive = field.id === selectedFieldId;
          return (
            <div
              key={field.id}
              role="button"
              tabIndex={0}
              className={`approval-config__field-row${isActive ? ' approval-config__field-row--active' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelectField(field.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSelectField(field.id);
              }}
            >
              <div className="approval-config__field-main">
                <div className="approval-config__field-title">
                  {field.required && <span className="approval-config__required">*</span>}
                  {field.label}
                  {field.description && (
                    <Tooltip title={field.description}>
                      <QuestionCircleOutlined className="approval-config__help" />
                    </Tooltip>
                  )}
                </div>
                <div className="approval-config__preview">{renderFieldPreview(field)}</div>
              </div>
              <div className="approval-config__field-ops">
                {!readonly && (
                  <DeleteOutlined
                    className="approval-config__row-del"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeField(field.id);
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {!readonly && (
        <Popover
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          trigger="click"
          placement="bottomLeft"
          content={pickerContent}
        >
          <Button type="dashed" block icon={<PlusOutlined />} className="approval-config__add-field">
            添加组件
          </Button>
        </Popover>
      )}
    </div>
  );
}
