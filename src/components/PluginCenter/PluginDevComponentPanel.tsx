import { Form, Input, Switch, Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import type { PluginFormComponent } from '../../data/mockPluginDevConfig';
import { PLUGIN_COMPONENT_TYPE_LABELS } from '../../data/pluginComponentLibrary';

interface PluginDevComponentPanelProps {
  component: PluginFormComponent | null;
  onChange: (component: PluginFormComponent) => void;
  readonly?: boolean;
}

export function PluginDevComponentPanel({
  component,
  onChange,
  readonly,
}: PluginDevComponentPanelProps) {
  if (!component) {
    return (
      <aside className="plugin-dev__property-panel plugin-dev__property-panel--empty">
        <p>请选择组件进行配置</p>
      </aside>
    );
  }

  const patch = (p: Partial<PluginFormComponent>) => {
    if (readonly) return;
    onChange({ ...component, ...p });
  };

  if (component.type === 'customHtml') {
    return (
      <aside className="plugin-dev__property-panel">
        <h3 className="plugin-dev__property-title">自定义HTML 组件配置</h3>
        <Form layout="vertical" className="plugin-dev__property-form" disabled={readonly}>
          <Form.Item label="组件标题" required>
            <Input
              value={component.label}
              maxLength={20}
              showCount
              onChange={(e) => patch({ label: e.target.value })}
            />
          </Form.Item>
          <Form.Item
            label={
              <span>
                组件值{' '}
                <Tooltip title="填写后端参数引用（如 ${value}）。当参数值为 HTML 时，结果卡片将直接渲染该 HTML 内容。">
                  <QuestionCircleOutlined />
                </Tooltip>
              </span>
            }
          >
            <Input
              value={component.defaultValue}
              placeholder="支持 ${param} 引用后端 HTML 参数"
              onChange={(e) => patch({ defaultValue: e.target.value })}
            />
          </Form.Item>
        </Form>
      </aside>
    );
  }

  return (
    <aside className="plugin-dev__property-panel">
      <h3 className="plugin-dev__property-title">
        {PLUGIN_COMPONENT_TYPE_LABELS[component.type]} 组件配置
      </h3>
      <Form layout="vertical" className="plugin-dev__property-form" disabled={readonly}>
        <Form.Item label="组件标题" required>
          <Input
            value={component.label}
            maxLength={20}
            showCount
            onChange={(e) => patch({ label: e.target.value })}
          />
        </Form.Item>
        <Form.Item
          label={
            <span>
              组件唯一标识{' '}
              <Tooltip title="后端开发时可通过组件唯一标识获取组件值">
                <QuestionCircleOutlined />
              </Tooltip>
            </span>
          }
          required
        >
          <Input value={component.name} onChange={(e) => patch({ name: e.target.value })} />
        </Form.Item>
        <Form.Item label="是否必填" required>
          <Switch checked={component.required} onChange={(v) => patch({ required: v })} />
        </Form.Item>
        {component.type === 'input' && (
          <>
            <Form.Item label="组件默认值">
              <Input
                value={component.defaultValue}
                placeholder="请输入默认值"
                onChange={(e) => patch({ defaultValue: e.target.value })}
              />
            </Form.Item>
            <Form.Item label="placeholder">
              <Input
                value={component.placeholder}
                placeholder="请输入 placeholder"
                onChange={(e) => patch({ placeholder: e.target.value })}
              />
            </Form.Item>
            <Form.Item label="组件提示信息">
              <Input
                value={component.description}
                placeholder="请输入提示信息"
                onChange={(e) => patch({ description: e.target.value })}
              />
            </Form.Item>
            {!readonly && (
              <Form.Item label="校验规则">
                <div className="plugin-dev__property-add-link">+ 添加</div>
              </Form.Item>
            )}
            <Form.Item
              label={
                <span>
                  显示条件{' '}
                  <Tooltip title="当依赖字段满足条件时显示此组件">
                    <QuestionCircleOutlined />
                  </Tooltip>
                </span>
              }
            >
              <div className="plugin-dev__display-condition">
                <Input
                  placeholder="依赖字段"
                  value={component.displayField}
                  onChange={(e) => patch({ displayField: e.target.value })}
                />
                <Input
                  style={{ width: 72 }}
                  value={component.displayOperator ?? '='}
                  onChange={(e) => patch({ displayOperator: e.target.value })}
                />
                <Input
                  placeholder="值"
                  value={component.displayValue}
                  onChange={(e) => patch({ displayValue: e.target.value })}
                />
              </div>
            </Form.Item>
          </>
        )}
        {component.type === 'title' && (
          <Form.Item
            label={
              <span>
                标题{' '}
                <Tooltip title="结果页展示的标题文字">
                  <QuestionCircleOutlined />
                </Tooltip>
              </span>
            }
            required
          >
            <Input value={component.label} onChange={(e) => patch({ label: e.target.value })} />
          </Form.Item>
        )}
        {component.type === 'text' && (
          <Form.Item label="展示内容">
            <Input
              value={component.defaultValue}
              placeholder="支持 \${param} 引用后端参数"
              onChange={(e) => patch({ defaultValue: e.target.value })}
            />
          </Form.Item>
        )}
      </Form>
    </aside>
  );
}
