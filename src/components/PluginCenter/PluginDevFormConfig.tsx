import { useMemo, useState } from 'react';
import { Button, Input, Modal, Select, Tooltip } from 'antd';
import { EyeOutlined, PlusOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import type {
  ApprovalField,
  PluginFormComponent,
} from '../../data/mockPluginDevConfig';
import { createApprovalComponent, createSelectComponent } from '../../data/mockPluginDevConfig';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import {
  generateComponentName,
  getComponentsForPage,
} from '../../data/pluginComponentLibrary';
import {
  createDefaultOptionConfig,
  getValidOptionItems,
  parseParamOptions,
} from '../../data/optionConfig';
import { getRuntimeParamValue } from '../../data/mockPluginRuntimeParams';
import { PluginDevComponentPanel } from './PluginDevComponentPanel';
import { PluginDevApprovalConfig } from './PluginDevApprovalConfig';
import { PluginDevApprovalFieldPanel } from './PluginDevApprovalFieldPanel';
import { PluginSelectRuntimePreview } from './PluginSelectRuntimePreview';

interface PluginDevFormConfigProps {
  components: PluginFormComponent[];
  onChange: (components: PluginFormComponent[]) => void;
  readonly?: boolean;
}

export function PluginDevFormConfig({
  components,
  onChange,
  readonly,
}: PluginDevFormConfigProps) {
  const [selectedId, setSelectedId] = useState<string | null>(components[0]?.id ?? null);
  const [selectedApprovalFieldId, setSelectedApprovalFieldId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newType, setNewType] = useState<string>('input');
  const [runtimePreviewOpen, setRuntimePreviewOpen] = useState(false);

  const selected = useMemo(
    () => components.find((c) => c.id === selectedId) ?? null,
    [components, selectedId],
  );

  const selectedApprovalField = useMemo(() => {
    if (selected?.type !== 'approval' || !selectedApprovalFieldId) return null;
    return selected.approval?.fields.find((f) => f.id === selectedApprovalFieldId) ?? null;
  }, [selected, selectedApprovalFieldId]);

  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    components.forEach((c) => {
      counts.set(c.name, (counts.get(c.name) ?? 0) + 1);
      c.approval?.fields.forEach((f) => counts.set(f.name, (counts.get(f.name) ?? 0) + 1));
    });
    return new Set([...counts.entries()].filter(([, n]) => n > 1).map(([name]) => name));
  }, [components]);

  const handleAdd = () => {
    if (readonly) return;
    const comp: PluginFormComponent =
      newType === 'approval'
        ? createApprovalComponent()
        : newType === 'select'
          ? createSelectComponent()
          : {
              id: `cmp_${Date.now()}`,
              label: '新组件',
              name: generateComponentName(),
              type: newType as PluginFormComponent['type'],
              required: false,
              placeholder: '请输入',
              description: '',
            };
    onChange([...components, comp]);
    setSelectedId(comp.id);
    setSelectedApprovalFieldId(null);
    setAddModalOpen(false);
  };

  const handleUpdate = (updated: PluginFormComponent) => {
    if (readonly) return;
    onChange(components.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleApprovalFieldUpdate = (updatedField: ApprovalField) => {
    if (readonly || !selected || selected.type !== 'approval') return;
    const config = selected.approval;
    if (!config) return;
    handleUpdate({
      ...selected,
      approval: {
        ...config,
        fields: config.fields.map((f) => (f.id === updatedField.id ? updatedField : f)),
      },
    });
  };

  const selectComponent = (id: string) => {
    setSelectedId(id);
    setSelectedApprovalFieldId(null);
  };

  return (
    <div className="plugin-dev__form-config">
      <div className="plugin-dev__form-config-bar">
        <Button
          size="small"
          type="text"
          icon={<EyeOutlined />}
          onClick={() => setRuntimePreviewOpen(true)}
        >
          预览使用者填写效果
        </Button>
      </div>
      <div className="plugin-dev__split-layout">
        <div className="plugin-dev__canvas">
          <div className="plugin-dev__canvas-inner">
            {components.map((comp) => {
              const isActive = comp.id === selectedId;
              const isDup = duplicateNames.has(comp.name);
              const cls = `plugin-dev__form-preview-item${
                isActive ? ' plugin-dev__form-preview-item--active' : ''
              }${isDup ? ' plugin-dev__form-preview-item--error' : ''}`;

              if (comp.type === 'approval') {
                const dupFieldNames = (comp.approval?.fields ?? [])
                  .filter((f) => duplicateNames.has(f.name))
                  .map((f) => f.name);
                return (
                  <div
                    key={comp.id}
                    className={`${cls} plugin-dev__form-preview-item--approval${
                      dupFieldNames.length ? ' plugin-dev__form-preview-item--error' : ''
                    }`}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectComponent(comp.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') selectComponent(comp.id);
                    }}
                  >
                    <div className="plugin-dev__form-preview-label">
                      {comp.required && <span className="plugin-dev__form-preview-required">*</span>}
                      {comp.label}
                    </div>
                    <PluginDevApprovalConfig
                      component={comp}
                      onChange={handleUpdate}
                      selectedFieldId={selectedApprovalFieldId}
                      onSelectField={setSelectedApprovalFieldId}
                      readonly={readonly}
                    />
                    {dupFieldNames.length > 0 && (
                      <div className="plugin-dev__form-preview-dup">
                        审批弹窗字段存在重复标识：{dupFieldNames.join('、')}
                      </div>
                    )}
                  </div>
                );
              }

              /* 1010 迭代：选择器按单选 / 多选渲染真实选择器外观 */
              if (comp.type === 'select') {
                const optionConfig = comp.optionConfig ?? createDefaultOptionConfig();
                const options =
                  optionConfig.source === 'manual'
                    ? getValidOptionItems(optionConfig.options)
                    : optionConfig.source === 'param'
                      ? parseParamOptions(getRuntimeParamValue(optionConfig.param.paramName)).options
                      : (optionConfig.remote.fetchedOptions ?? []);
                const labelOf = (value: string) =>
                  options.find((opt) => opt.value === value)?.label || value;
                const multiple = Boolean(comp.multiple);
                const selected = multiple
                  ? (comp.defaultValues ?? [])
                  : comp.defaultValue
                    ? [comp.defaultValue]
                    : [];
                const emptyText = multiple
                  ? comp.placeholder || '请选择（可多选）'
                  : comp.placeholder || '请选择';
                const text =
                  selected.length > 0
                    ? selected.map(labelOf).join('、')
                    : options.length === 0 && optionConfig.source === 'api'
                      ? '运行时从接口加载选项'
                      : options.length === 0 && optionConfig.source === 'param'
                        ? '运行时从参数解析选项'
                        : emptyText;

                return (
                  <div
                    key={comp.id}
                    className={cls}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectComponent(comp.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') selectComponent(comp.id);
                    }}
                  >
                    <div className="plugin-dev__form-preview-label">
                      {comp.required && <span className="plugin-dev__form-preview-required">*</span>}
                      {comp.label}
                      {comp.description && (
                        <Tooltip title={comp.description}>
                          <QuestionCircleOutlined className="plugin-dev__form-preview-help" />
                        </Tooltip>
                      )}
                    </div>
                    <div
                      className={`plugin-dev__fake-select${
                        selected.length === 0 ? ' plugin-dev__fake-select--placeholder' : ''
                      }`}
                    >
                      <span className="plugin-dev__fake-select-text">{text}</span>
                      <span className="plugin-dev__fake-select-arrow" />
                    </div>
                  </div>
                );
              }

              return (
                <button
                  key={comp.id}
                  type="button"
                  className={cls}
                  onClick={() => selectComponent(comp.id)}
                >
                  <label className="plugin-dev__form-preview-label">
                    {comp.required && <span className="plugin-dev__form-preview-required">*</span>}
                    {comp.label}
                    {comp.description && (
                      <Tooltip title={comp.description}>
                        <QuestionCircleOutlined className="plugin-dev__form-preview-help" />
                      </Tooltip>
                    )}
                  </label>
                  <Input
                    readOnly
                    placeholder={comp.placeholder || '请输入'}
                    value={comp.defaultValue}
                    className="plugin-dev__form-preview-input"
                  />
                </button>
              );
            })}
            {!readonly && (
              <Button
                type="dashed"
                block
                icon={<PlusOutlined />}
                className="plugin-dev__canvas-add"
                onClick={() => setAddModalOpen(true)}
              >
                添加组件
              </Button>
            )}
          </div>
        </div>
        {selected?.type === 'approval' && selectedApprovalField ? (
          <PluginDevApprovalFieldPanel
            field={selectedApprovalField}
            prefix={selected.name}
            onChange={handleApprovalFieldUpdate}
            readonly={readonly}
          />
        ) : (
          <PluginDevComponentPanel component={selected} onChange={handleUpdate} readonly={readonly} />
        )}
      </div>

      <Modal
        title="添加组件"
        open={addModalOpen}
        centered
        onCancel={() => setAddModalOpen(false)}
        onOk={handleAdd}
        okText="添加组件"
        cancelText="取消"
        width={MODAL_WIDTH.confirm}
      >
        <Select
          style={{ width: '100%', marginTop: 16 }}
          value={newType}
          onChange={setNewType}
          options={getComponentsForPage('config').map((c) => ({
            value: c.type,
            label: c.label,
          }))}
        />
        <div className="plugin-dev__add-modal-note">
          选择「人工审批」后，画布中将出现「审批弹窗」配置区，可继续添加审批弹窗内的字段。
        </div>
      </Modal>

      <PluginSelectRuntimePreview
        open={runtimePreviewOpen}
        components={components}
        onClose={() => setRuntimePreviewOpen(false)}
      />
    </div>
  );
}
