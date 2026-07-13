import { Form, Input } from 'antd';
import type { PluginDevConfig } from '../../data/mockPluginDevConfig';

interface PluginDevVersionInfoProps {
  config: PluginDevConfig;
  onChange: (patch: Partial<PluginDevConfig>) => void;
  readonly?: boolean;
}

export function PluginDevVersionInfo({ config, onChange, readonly }: PluginDevVersionInfoProps) {
  return (
    <div className="plugin-dev__panel plugin-dev__panel--narrow">
      <Form layout="vertical" className="plugin-dev__form">
        <Form.Item label="版本号" required>
          <Input
            className="plugin-dev__version-input"
            value={config.version.startsWith('v') ? config.version : `v${config.version}`}
            disabled={readonly}
            placeholder="v1.0.0"
            onChange={(e) => onChange({ version: e.target.value.replace(/^v/, '') })}
          />
        </Form.Item>
        <Form.Item label="版本说明" required>
          <Input.TextArea
            value={config.description}
            disabled={readonly}
            rows={6}
            maxLength={300}
            showCount
            placeholder="请输入版本说明"
            onChange={(e) => onChange({ description: e.target.value })}
          />
        </Form.Item>
      </Form>
    </div>
  );
}
