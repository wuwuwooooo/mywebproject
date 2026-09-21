import { Form, Input, Radio, Select, Switch, Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import type { PluginFormComponent } from '../../data/mockPluginDevConfig';
import { PLUGIN_COMPONENT_TYPE_LABELS } from '../../data/pluginComponentLibrary';
import {
  createDefaultOptionConfig,
  getValidOptionItems,
  sanitizeMultiOptionDefault,
  sanitizeSingleOptionDefault,
  type OptionConfig,
} from '../../data/optionConfig';
import { buildApprovalParams, buildApprovalResultParams } from '../../utils/approvalSchema';
import { OptionConfigEditor } from '../Shared/OptionConfigEditor';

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

  if (component.type === 'approval') {
    const approvalFields = component.approval?.fields ?? [];
    const approvalParams = buildApprovalParams(approvalFields);
    const approvalResultParams = buildApprovalResultParams(component.name || 'manualApproval');

    /* 人工审批组件标识变化时，同步刷新弹窗字段标识的前缀 */
    const handleApprovalNameChange = (nextName: string) => {
      const oldPrefix = component.name ? `${component.name}_` : '';
      const fields = approvalFields.map((f) =>
        oldPrefix && f.name.startsWith(oldPrefix)
          ? { ...f, name: `${nextName}_${f.name.slice(oldPrefix.length)}` }
          : f,
      );
      patch({
        name: nextName,
        ...(component.approval ? { approval: { ...component.approval, fields } } : {}),
      });
    };

    return (
      <aside className="plugin-dev__property-panel">
        <h3 className="plugin-dev__property-title">人工审批 组件配置</h3>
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
                <Tooltip title="作为审批弹窗内所有字段标识的前缀，步骤配置中可通过「人工审批组件标识_弹窗字段标识」使用审批人填写的内容">
                  <QuestionCircleOutlined />
                </Tooltip>
              </span>
            }
            required
          >
            <Input value={component.name} onChange={(e) => handleApprovalNameChange(e.target.value)} />
          </Form.Item>
        </Form>

        <div className="approval-panel__param-block">
          <div className="approval-panel__param-title">数据结构说明</div>
          <div className="approval-panel__param-hint">
            审批结果与弹窗字段的值，统一以「人工审批组件标识_参数标识」作为使用参数名，
            步骤配置中按参数名引用即可拿到对应内容。
          </div>

          <div className="approval-panel__param-group">
            <div className="approval-panel__param-group-title">
              审批结果参数
              <span className="approval-panel__param-group-hint">平台固定提供，无需配置</span>
            </div>
            <div className="approval-panel__params">
              {approvalResultParams.filter((item) => !item.hidden).map((item) => (
                <div className="approval-panel__param" key={item.name}>
                  <div className="approval-panel__param-head">
                    <code className="approval-panel__param-name">{item.name}</code>
                    <span className="approval-panel__param-type">{item.valueType}</span>
                  </div>
                  <div className="approval-panel__param-desc">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="approval-panel__param-group">
            <div className="approval-panel__param-group-title">
              弹窗字段参数
              <span className="approval-panel__param-group-hint">由本插件的审批弹窗配置决定</span>
            </div>
            {approvalParams.length === 0 ? (
              <div className="approval-panel__param-empty">暂未添加字段</div>
            ) : (
              <div className="approval-panel__params">
                {approvalParams.map((item) => (
                  <div className="approval-panel__param" key={item.name}>
                    <div className="approval-panel__param-head">
                      <code className="approval-panel__param-name">{item.name}</code>
                      <span className="approval-panel__param-type">{item.valueType}</span>
                    </div>
                    <div className="approval-panel__param-desc">{item.desc}</div>
                    {item.note && <div className="approval-panel__param-note">{item.note}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    );
  }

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

  /* 1010 迭代：选择器组件专属配置（选项来源、单选/多选、默认值） */
  if (component.type === 'select') {
    const optionConfig = component.optionConfig ?? createDefaultOptionConfig();
    const manualOptions = getValidOptionItems(optionConfig.options);
    const isManual = optionConfig.source === 'manual';
    const multiple = Boolean(component.multiple);

    /** 选项变化后同步清理失效的默认值 */
    const patchOptionConfig = (next: OptionConfig) => {
      if (readonly) return;
      if (next.source === 'manual') {
        const valid = getValidOptionItems(next.options);
        if (multiple) {
          patch({
            optionConfig: next,
            defaultValues: sanitizeMultiOptionDefault(component.defaultValues ?? [], valid),
          });
        } else {
          patch({
            optionConfig: next,
            defaultValue: sanitizeSingleOptionDefault(component.defaultValue ?? '', valid),
          });
        }
        return;
      }
      patch({ optionConfig: next });
    };

    const handleModeChange = (value: 'single' | 'multiple') => {
      const nextMultiple = value === 'multiple';
      if (nextMultiple === multiple) return;
      patch({ multiple: nextMultiple, defaultValue: undefined, defaultValues: undefined });
    };

    const optionSelectOptions = manualOptions.map((opt) => ({
      value: opt.value,
      label: opt.label || opt.value,
    }));

    return (
      <aside className="plugin-dev__property-panel">
        <h3 className="plugin-dev__property-title">选择器 组件配置</h3>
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
                <Tooltip title="多选时该参数以数组形式传递给插件脚本；单选时为字符串">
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

          <div className="plugin-dev__option-config-field">
            <OptionConfigEditor
              value={optionConfig}
              onChange={patchOptionConfig}
              readonly={readonly}
              sourceLabel="选项配置方式"
              hiddenSources={['param']}
              urlPlaceholder="请输入可返回选项列表的接口地址"
              urlHint="填写可返回选项列表的 HTTP 接口地址；支持通过 ${} 方式引用插件表单参数与系统参数"
            />
          </div>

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
            {!isManual ? (
              <div className="option-config__hint option-config__hint--inline">
                {optionConfig.source === 'api'
                  ? '选项由接口在运行时返回，不支持配置默认值。'
                  : '选项由参数在运行时解析，不支持配置默认值。'}
              </div>
            ) : multiple ? (
              <Select
                mode="multiple"
                allowClear
                style={{ width: '100%' }}
                placeholder={manualOptions.length > 0 ? '请选择默认值（可多选）' : '请先配置选项'}
                disabled={manualOptions.length === 0}
                value={component.defaultValues ?? []}
                options={optionSelectOptions}
                onChange={(v) => patch({ defaultValues: v })}
              />
            ) : (
              <Select
                allowClear
                style={{ width: '100%' }}
                placeholder={manualOptions.length > 0 ? '请选择默认值' : '请先配置选项'}
                disabled={manualOptions.length === 0}
                value={component.defaultValue || undefined}
                options={optionSelectOptions}
                onChange={(v) => patch({ defaultValue: v })}
              />
            )}
          </Form.Item>

          <Form.Item label="placeholder">
            <Input
              value={component.placeholder}
              placeholder="未选择时展示的提示文案"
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
