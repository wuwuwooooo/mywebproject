import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Space,
  Switch,
  Tooltip,
} from 'antd';
import { DeleteOutlined, PlusOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import type {
  PluginCancelCallbackConfig,
  CancelCallHeader,
} from '../../data/mockPluginDevConfig';

interface PluginDevCancelCallbackConfigProps {
  enabled: boolean;
  config: PluginCancelCallbackConfig;
  onChange: (
    next: { cancelCallbackEnabled: boolean; cancelCallbackConfig: PluginCancelCallbackConfig },
  ) => void;
  readonly?: boolean;
}

export function PluginDevCancelCallbackConfig({
  enabled,
  config,
  onChange,
  readonly,
}: PluginDevCancelCallbackConfigProps) {
  const patch = (p: Partial<PluginCancelCallbackConfig>) =>
    onChange({
      cancelCallbackEnabled: enabled,
      cancelCallbackConfig: { ...config, ...p },
    });

  const setHeaders = (headers: CancelCallHeader[]) => patch({ headers });

  const showPreview = () => {
    const sampleId = 'TASK-20260907-8842';
    const resolve = (s: string) => s.replace(/\$\{externalTaskId\}/g, sampleId);
    const headerLines = config.headers
      .filter((h) => h.key.trim())
      .map((h) => `  ${h.key}: ${h.value}`)
      .join('\n');
    const bodyLines = config.body.trim() ? `\n\n${config.body.trim()}` : '';
    Modal.info({
      title: '取消调用请求示例（平台在取消时发起）',
      width: 640,
      content: (
        <pre className="plugin-dev__callback-preview">{`POST ${resolve(config.url)}

${headerLines}${bodyLines}

# 平台在任务被取消时异步发起上述请求，真实通知外部系统停止任务；
# 地址与请求体中的 \${externalTaskId} 在执行时由平台替换为运行上下文中的外部任务句柄。`}</pre>
      ),
    });
  };

  const bodyVisible = true;

  return (
    <div className="plugin-dev__panel plugin-dev__panel--callback">
      <div className="plugin-dev__callback-header">
        <h3 className="plugin-dev__section-title">
          取消调用{' '}
          <Tooltip title="任务被取消时，平台立即将流水线置为取消状态，并异步发起此 HTTP 请求，用于真实通知外部系统（如测试平台）停止任务；地址与请求体支持变量 ${externalTaskId} 引用运行上下文中的外部任务句柄。">
            <QuestionCircleOutlined className="plugin-dev__help-icon" />
          </Tooltip>
        </h3>
        <Button
          className="plugin-detail__outline-btn plugin-detail__outline-btn--primary"
          onClick={showPreview}
        >
          预览请求示例
        </Button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '8px 0 16px' }}>
        <span style={{ color: 'var(--pipe-text-secondary)' }}>启用取消调用</span>
        <Switch
          checked={enabled}
          disabled={readonly}
          onChange={(checked) =>
            onChange({ cancelCallbackEnabled: checked, cancelCallbackConfig: config })
          }
        />
      </div>

      {enabled && (
        <Form
          layout="vertical"
          className="plugin-dev__form plugin-dev__form--wide plugin-dev__callback-form"
        >
          <Form.Item label="接口地址" required>
            <Input
              value={config.url}
              disabled={readonly}
              placeholder="https://test-platform.example.com/api/v1/tasks/${externalTaskId}/abort"
              onChange={(e) => patch({ url: e.target.value })}
              addonBefore={<span style={{ fontWeight: 600 }}>POST</span>}
            />
          </Form.Item>

          <Form.Item label="请求头">
            <div className="plugin-dev__kv-list">
              {config.headers.map((h, idx) => (
                <Space.Compact key={idx} style={{ display: 'flex', marginBottom: 8 }}>
                  <Input
                    style={{ width: '40%' }}
                    placeholder="Header 名称"
                    value={h.key}
                    disabled={readonly}
                    onChange={(e) => {
                      const next = [...config.headers];
                      next[idx] = { ...h, key: e.target.value };
                      setHeaders(next);
                    }}
                  />
                  <Input
                    style={{ width: '60%' }}
                    placeholder="Header 值（可含 ${externalTaskId}）"
                    value={h.value}
                    disabled={readonly}
                    onChange={(e) => {
                      const next = [...config.headers];
                      next[idx] = { ...h, value: e.target.value };
                      setHeaders(next);
                    }}
                  />
                  <Button
                    icon={<DeleteOutlined />}
                    disabled={readonly || config.headers.length <= 1}
                    onClick={() => setHeaders(config.headers.filter((_, i) => i !== idx))}
                  />
                </Space.Compact>
              ))}
              <Button
                type="dashed"
                icon={<PlusOutlined />}
                disabled={readonly}
                onClick={() => setHeaders([...config.headers, { key: '', value: '' }])}
              >
                添加请求头
              </Button>
            </div>
          </Form.Item>

          {bodyVisible && (
            <Form.Item
              label="请求体"
            >
              <Input.TextArea
                className="plugin-dev__code-editor plugin-dev__code-editor--dark"
                rows={8}
                value={config.body}
                disabled={readonly}
                onChange={(e) => patch({ body: e.target.value })}
              />
            </Form.Item>
          )}

          <Form.Item label="请求超时（秒）">
            <InputNumber
              min={1}
              max={120}
              value={config.timeout}
              disabled={readonly}
              onChange={(v) => patch({ timeout: v ?? 15 })}
              style={{ width: 160 }}
            />
          </Form.Item>
        </Form>
      )}
    </div>
  );
}
