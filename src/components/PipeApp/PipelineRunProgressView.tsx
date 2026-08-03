import { ExportOutlined } from '@ant-design/icons';
import type { PipelineRunProgressItem } from '../../utils/aiPipelineRunSimulator';

interface PipelineRunProgressViewProps {
  pipelineName: string;
  runNumber?: number;
  runDetailUrl?: string;
  items: PipelineRunProgressItem[];
  terminal?: boolean;
}

function statusIcon(status: PipelineRunProgressItem['status']): string {
  switch (status) {
    case 'success':
      return '✓';
    case 'running':
      return '⟳';
    case 'failed':
      return '✗';
    case 'skipped':
      return '—';
    default:
      return '○';
  }
}

export function PipelineRunProgressView({
  pipelineName,
  runNumber,
  runDetailUrl,
  items,
  terminal,
}: PipelineRunProgressViewProps) {
  const hasRunning = items.some((item) => item.status === 'running');
  const headIcon = terminal && !hasRunning ? '✓' : '⟳';
  const headLabel = runNumber ? `${pipelineName} #${runNumber}` : pipelineName;

  return (
    <pre className="pipe-ai-run__progress-plain">
      {runDetailUrl ? (
        <>
          {headIcon}{' '}
          <a href={runDetailUrl} target="_blank" rel="noreferrer" className="pipe-ai-run__progress-link">
            {headLabel}
          </a>
          {' '}
          <span className="pipe-ai-run__progress-link-hint">
            （点击名称可跳转查看详情 <ExportOutlined />）
          </span>
        </>
      ) : (
        <>
          {headIcon} {headLabel}
        </>
      )}
      {'\n'}
      {items.map((item) => {
        const lineClass =
          item.status === 'failed'
            ? 'pipe-ai-run__progress-line pipe-ai-run__progress-line--failed'
            : item.status === 'running'
              ? 'pipe-ai-run__progress-line pipe-ai-run__progress-line--running'
              : 'pipe-ai-run__progress-line';
        return (
          <span key={`${item.stageName}-${item.jobName}`} className={lineClass}>
            {statusIcon(item.status)} {item.stageName} · {item.jobName}
            {'\n'}
          </span>
        );
      })}
    </pre>
  );
}
