import { Button } from 'antd';
import { PlayCircleOutlined } from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import type { PipelineRunConfig } from '../../utils/pipelineRunConfig';
import { buildRunConfigListItems, formatRunConfigListLine } from '../../utils/pipelineRunConfigList';

export function PipelineRunConfigPlainList({ config }: { config: PipelineRunConfig }) {
  const listItems = buildRunConfigListItems(config);
  return (
    <pre className="pipe-ai-run__config-plain-list">
      {listItems.map((item) => formatRunConfigListLine(item)).join('\n')}
    </pre>
  );
}

interface PipelineRunConfigPanelProps {
  pipeline: PipelineItem;
  config: PipelineRunConfig;
  disabled?: boolean;
  confirmed?: boolean;
  onConfirm: (config: PipelineRunConfig) => void;
}

export function PipelineRunConfigPanel({
  pipeline,
  config,
  disabled,
  confirmed,
  onConfirm,
}: PipelineRunConfigPanelProps) {
  return (
    <div className="pipe-ai-run__config">
      <p className="pipe-ai-run__config-intro">
        流水线「{pipeline.name}」默认配置如下。在对话中发送 key:value 将立即应用并运行；未调整时点击「确认运行」使用默认配置。
      </p>

      <PipelineRunConfigPlainList config={config} />

      {!confirmed && (
        <div className="pipe-ai-run__config-actions">
          <Button
            type="primary"
            icon={<PlayCircleOutlined />}
            disabled={disabled}
            onClick={() => onConfirm(config)}
          >
            确认运行
          </Button>
        </div>
      )}
    </div>
  );
}
