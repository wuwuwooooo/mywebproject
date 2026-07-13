import type { ReactNode } from 'react';
import { Button, message, Tooltip } from 'antd';
import { CopyOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import type { PluginFormComponent } from '../../data/mockPluginDevConfig';
import { generatePluginPipelineYaml } from '../../utils/pluginPipelineYaml';

interface PluginDevFormYamlPreviewProps {
  pluginName: string;
  pluginIdentifier: string;
  version: string;
  components: PluginFormComponent[];
}

export function PluginDevFormYamlPreview({
  pluginName,
  pluginIdentifier,
  version,
  components,
}: PluginDevFormYamlPreviewProps) {
  const yamlText = generatePluginPipelineYaml({
    pluginIdentifier,
    pluginName,
    version,
    components,
  });

  const lines = yamlText.split('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(yamlText);
      message.success('已复制到剪贴板');
    } catch {
      message.warning('复制失败');
    }
  };

  const displayVersion = version.startsWith('v') ? version : `v${version}`;

  return (
    <div className="plugin-dev-form-yaml">
      <div className="plugin-dev-form-yaml__header">
        <div className="plugin-dev-form-yaml__header-left">
          <span className="plugin-dev-form-yaml__title">插件示例</span>
          <Tooltip title="展示在流水线 YAML 编排中引用本插件时的配置示例，随表单组件实时更新">
            <QuestionCircleOutlined className="plugin-dev-form-yaml__help" />
          </Tooltip>
        </div>
        <div className="plugin-dev-form-yaml__header-right">
          <span className="plugin-dev-form-yaml__version">版本 {displayVersion}</span>
          <Button size="small" icon={<CopyOutlined />} onClick={handleCopy}>
            复制
          </Button>
        </div>
      </div>

      <div className="plugin-dev-form-yaml__editor">
        <div className="plugin-dev-form-yaml__gutter" aria-hidden="true">
          {lines.map((_, index) => (
            <span key={index} className="plugin-dev-form-yaml__line-num">
              {index + 1}
            </span>
          ))}
        </div>
        <pre className="plugin-dev-form-yaml__code">
          <code>
            {lines.map((line, index) => (
              <span key={index} className="plugin-dev-form-yaml__line">
                {highlightYamlLine(line)}
                {'\n'}
              </span>
            ))}
          </code>
        </pre>
      </div>

      <p className="plugin-dev-form-yaml__hint">
        将上述片段粘贴到流水线 <code>stages</code> 下的任务配置中即可通过 YAML 形态使用本插件。
      </p>
    </div>
  );
}

function highlightYamlLine(line: string): ReactNode {
  if (line.trim().startsWith('#')) {
    return <span className="plugin-dev-form-yaml__comment">{line}</span>;
  }

  const commentIndex = line.indexOf(' #');
  const main = commentIndex >= 0 ? line.slice(0, commentIndex) : line;
  const comment = commentIndex >= 0 ? line.slice(commentIndex) : '';

  const colonIndex = main.indexOf(':');
  if (colonIndex < 0) {
    return line;
  }

  const key = main.slice(0, colonIndex);
  const value = main.slice(colonIndex + 1);

  return (
    <>
      <span className="plugin-dev-form-yaml__key">{key}</span>
      <span className="plugin-dev-form-yaml__colon">:</span>
      <span className="plugin-dev-form-yaml__value">{value}</span>
      {comment && <span className="plugin-dev-form-yaml__comment">{comment}</span>}
    </>
  );
}
