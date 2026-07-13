import { useMemo, useState } from 'react';
import { Button, Input, Modal, Select, Tooltip } from 'antd';
import { PlusOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import type { PluginFormComponent } from '../../data/mockPluginDevConfig';
import {
  generateComponentName,
  getComponentsForPage,
} from '../../data/pluginComponentLibrary';
import { PluginDevComponentPanel } from './PluginDevComponentPanel';
import { PluginDevFormYamlPreview } from './PluginDevFormYamlPreview';

type FormConfigView = 'design' | 'yaml';

interface PluginDevFormConfigProps {
  pluginName: string;
  pluginIdentifier: string;
  version: string;
  components: PluginFormComponent[];
  onChange: (components: PluginFormComponent[]) => void;
}

export function PluginDevFormConfig({
  pluginName,
  pluginIdentifier,
  version,
  components,
  onChange,
}: PluginDevFormConfigProps) {
  const [view, setView] = useState<FormConfigView>('design');
  const [selectedId, setSelectedId] = useState<string | null>(components[0]?.id ?? null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newType, setNewType] = useState<string>('input');

  const selected = useMemo(
    () => components.find((c) => c.id === selectedId) ?? null,
    [components, selectedId],
  );

  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    components.forEach((c) => counts.set(c.name, (counts.get(c.name) ?? 0) + 1));
    return new Set([...counts.entries()].filter(([, n]) => n > 1).map(([name]) => name));
  }, [components]);

  const handleAdd = () => {
    const comp: PluginFormComponent = {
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
    setAddModalOpen(false);
  };

  const handleUpdate = (updated: PluginFormComponent) => {
    onChange(components.map((c) => (c.id === updated.id ? updated : c)));
  };

  return (
    <div className="plugin-dev__form-config">
      <div className="plugin-dev__form-config-tabs">
        <button
          type="button"
          className={`plugin-dev__form-config-tab${view === 'design' ? ' plugin-dev__form-config-tab--active' : ''}`}
          onClick={() => setView('design')}
        >
          表单设计
        </button>
        <button
          type="button"
          className={`plugin-dev__form-config-tab${view === 'yaml' ? ' plugin-dev__form-config-tab--active' : ''}`}
          onClick={() => setView('yaml')}
        >
          YAML 预览
        </button>
      </div>

      {view === 'yaml' ? (
        <div className="plugin-dev__form-config-yaml-wrap">
          <PluginDevFormYamlPreview
            pluginName={pluginName}
            pluginIdentifier={pluginIdentifier}
            version={version}
            components={components}
          />
        </div>
      ) : (
        <div className="plugin-dev__split-layout">
          <div className="plugin-dev__canvas">
            <div className="plugin-dev__canvas-inner">
              {components.map((comp) => {
                const isActive = comp.id === selectedId;
                const isDup = duplicateNames.has(comp.name);
                return (
                  <button
                    key={comp.id}
                    type="button"
                    className={`plugin-dev__form-preview-item${
                      isActive ? ' plugin-dev__form-preview-item--active' : ''
                    }${isDup ? ' plugin-dev__form-preview-item--error' : ''}`}
                    onClick={() => setSelectedId(comp.id)}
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
              <Button
                type="dashed"
                block
                icon={<PlusOutlined />}
                className="plugin-dev__canvas-add"
                onClick={() => setAddModalOpen(true)}
              >
                添加组件
              </Button>
            </div>
          </div>
          <PluginDevComponentPanel component={selected} onChange={handleUpdate} />
        </div>
      )}

      <Modal
        title="添加组件"
        open={addModalOpen}
        onCancel={() => setAddModalOpen(false)}
        onOk={handleAdd}
        okText="确定"
        cancelText="取消"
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
      </Modal>
    </div>
  );
}
