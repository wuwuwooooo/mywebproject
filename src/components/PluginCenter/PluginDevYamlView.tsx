import { Alert, Button, Input, Tooltip, message } from 'antd';
import {
  AlignLeftOutlined,
  CopyOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { PLUGIN_DEV_YAML_SAMPLE } from '../../utils/pluginDevYaml';

interface PluginDevYamlViewProps {
  yamlText: string;
  error: string | null;
  readonly?: boolean;
  onChange: (text: string) => void;
  onFormat: () => void;
}

export function PluginDevYamlView({
  yamlText,
  error,
  readonly,
  onChange,
  onFormat,
}: PluginDevYamlViewProps) {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(yamlText);
      message.success('已复制到剪贴板');
    } catch {
      message.warning('复制失败');
    }
  };

  return (
    <div className="plugin-dev-yaml">
      <div className="plugin-dev-yaml__toolbar">
        <div className="plugin-dev-yaml__toolbar-left">
          <span className="plugin-dev-yaml__title">YAML 配置</span>
          <Tooltip title="编辑 YAML 后点击保存，或切换回图形化自动同步">
            <QuestionCircleOutlined className="plugin-dev-yaml__help" />
          </Tooltip>
        </div>
        <div className="plugin-dev-yaml__toolbar-actions">
          <Button size="small" icon={<AlignLeftOutlined />} onClick={onFormat} disabled={readonly}>
            格式化
          </Button>
          <Button size="small" icon={<CopyOutlined />} onClick={handleCopy}>
            复制
          </Button>
        </div>
      </div>

      {error && (
        <Alert
          className="plugin-dev-yaml__error"
          type="error"
          showIcon
          message="YAML 解析失败"
          description={error}
        />
      )}

      <div className="plugin-dev-yaml__editor-wrap">
        <Input.TextArea
          className="plugin-dev-yaml__editor"
          value={yamlText}
          onChange={(e) => onChange(e.target.value)}
          readOnly={readonly}
          spellCheck={false}
        />
      </div>

      <details className="plugin-dev-yaml__sample">
        <summary>YAML 结构说明与示例</summary>
        <pre className="plugin-dev-yaml__sample-code">{PLUGIN_DEV_YAML_SAMPLE}</pre>
      </details>
    </div>
  );
}
