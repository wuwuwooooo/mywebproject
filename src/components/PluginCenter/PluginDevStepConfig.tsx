import { useEffect, useMemo, useState } from 'react';
import { Button, Form, Input, Select } from 'antd';
import { CloseOutlined, PlusOutlined } from '@ant-design/icons';
import type { PluginBackendStep } from '../../data/mockPluginDevConfig';
import type { PluginScriptLanguage } from '../../data/mockPluginDevConfig';

interface PluginDevStepConfigProps {
  steps: PluginBackendStep[];
  onChange: (steps: PluginBackendStep[]) => void;
  readonly?: boolean;
}

export function PluginDevStepConfig({ steps, onChange, readonly }: PluginDevStepConfigProps) {
  const customSteps = steps.filter((s) => s.type === 'custom');
  const [editingId, setEditingId] = useState<string | null>(customSteps[0]?.id ?? null);
  const [form] = Form.useForm<{
    name: string;
    description?: string;
    language: PluginScriptLanguage;
    command: string;
  }>();

  const editingStep = useMemo(
    () => customSteps.find((s) => s.id === editingId) ?? null,
    [customSteps, editingId],
  );

  useEffect(() => {
    if (editingStep) {
      form.setFieldsValue({
        name: editingStep.name,
        description: editingStep.description,
        language: editingStep.language,
        command: editingStep.command,
      });
    }
  }, [editingStep, form]);

  const openPanel = (step?: PluginBackendStep) => {
    if (step) {
      setEditingId(step.id);
      return;
    }
    if (readonly) return;
    const newStep: PluginBackendStep = {
      id: `step_${Date.now()}`,
      type: 'custom',
      name: '自定义步骤',
      description: '',
      language: 'groovy',
      command: '',
    };
    onChange([...steps, newStep]);
    setEditingId(newStep.id);
  };

  const handleSave = async () => {
    if (readonly || !editingId) return;
    const values = await form.validateFields();
    const step: PluginBackendStep = {
      id: editingId,
      type: 'custom',
      name: values.name.trim(),
      description: values.description,
      language: values.language,
      command: values.command,
    };
    onChange(steps.map((s) => (s.id === editingId ? step : s)));
  };

  const panelTitle = Form.useWatch('name', form) || editingStep?.name || '新步骤';

  return (
    <div className="plugin-dev__step-layout">
      <div className="plugin-dev__step-canvas-wrap">
        <div className="plugin-dev__step-canvas">
          {customSteps.map((step, index) => (
            <div key={step.id} className="plugin-dev__step-flow">
              <button
                type="button"
                className={`plugin-dev__step-node${
                  editingId === step.id ? ' plugin-dev__step-node--active' : ''
                }`}
                onClick={() => openPanel(step)}
              >
                <span className="plugin-dev__step-node-label">步骤{index + 1}</span>
                <span className="plugin-dev__step-node-name">{step.name}</span>
              </button>
              <div className="plugin-dev__step-connector" />
            </div>
          ))}
          {!readonly && (
            <button type="button" className="plugin-dev__step-add" onClick={() => openPanel()}>
              <PlusOutlined />
              <span>添加步骤</span>
            </button>
          )}
        </div>
      </div>

      {editingId && (
        <aside className="plugin-dev__step-panel">
          <div className="plugin-dev__step-panel-head">
            <h3 className="plugin-dev__step-panel-title">配置步骤：{panelTitle}</h3>
            <button
              type="button"
              className="plugin-dev__step-panel-close"
              aria-label="关闭"
              onClick={() => setEditingId(null)}
            >
              <CloseOutlined />
            </button>
          </div>
          <Form form={form} layout="vertical" className="plugin-dev__step-panel-form" disabled={readonly}>
            <Form.Item label="步骤名称" name="name" rules={[{ required: true }]}>
              <Input placeholder="步骤名称" />
            </Form.Item>
            <Form.Item label="步骤说明" name="description">
              <Input.TextArea rows={3} maxLength={200} showCount placeholder="请输入步骤说明" />
            </Form.Item>
            <Form.Item label="步骤命令" required>
              <div className="plugin-dev__code-editor-wrap">
                <Form.Item name="language" noStyle>
                  <Select
                    className="plugin-dev__code-lang"
                    options={[
                      { value: 'groovy', label: 'groovy' },
                      { value: 'shell', label: 'shell' },
                    ]}
                  />
                </Form.Item>
                <Form.Item name="command" noStyle rules={[{ required: true, message: '请输入步骤命令' }]}>
                  <Input.TextArea
                    className="plugin-dev__code-editor plugin-dev__code-editor--dark"
                    rows={14}
                    placeholder={'def c = ${first} + ${second}\n\nparam.put("result", c)'}
                  />
                </Form.Item>
              </div>
            </Form.Item>
            {!readonly && (
              <div className="plugin-dev__step-panel-actions">
                <Button type="primary" onClick={handleSave}>
                  确定
                </Button>
              </div>
            )}
          </Form>
        </aside>
      )}
    </div>
  );
}
