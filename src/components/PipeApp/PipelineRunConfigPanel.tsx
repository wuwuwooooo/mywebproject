import { Button } from 'antd';
import { PlayCircleOutlined } from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import type { PipelineRunConfig } from '../../utils/pipelineRunConfig';
import { formatRunConfigAdjustHint, formatRunConfigPlainText } from '../../utils/aiPipelineRunConfigParser';

export function PipelineRunConfigPlainList({ config }: { config: PipelineRunConfig }) {
  return <pre className="pipe-ai-run__config-plain-list">{formatRunConfigPlainText(config)}</pre>;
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
        流水线「{pipeline.name}」默认运行配置如下。{formatRunConfigAdjustHint(config)}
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
