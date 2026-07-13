import { Tooltip } from 'antd';
import {
  CheckCircleFilled,
  CloseCircleFilled,
  MinusCircleFilled,
  ClockCircleFilled,
} from '@ant-design/icons';
import type { StageRunStatus } from '../../data/mockPipelines';

const STATUS_ICON: Record<StageRunStatus, { icon: React.ReactNode; className: string }> = {
  success: { icon: <CheckCircleFilled />, className: 'pipeline-run-stage__dot--success' },
  failed: { icon: <CloseCircleFilled />, className: 'pipeline-run-stage__dot--failed' },
  cancelled: { icon: <MinusCircleFilled />, className: 'pipeline-run-stage__dot--cancelled' },
  skipped: { icon: <MinusCircleFilled />, className: 'pipeline-run-stage__dot--skipped' },
  pending: { icon: <ClockCircleFilled />, className: 'pipeline-run-stage__dot--pending' },
};

interface PipelineRunStageIconsProps {
  statuses: StageRunStatus[];
  stageNames?: string[];
}

export function PipelineRunStageIcons({ statuses, stageNames }: PipelineRunStageIconsProps) {
  if (!statuses.length) {
    return <span className="pipeline-run-stage__empty">-</span>;
  }

  return (
    <div className="pipeline-run-stage">
      {statuses.map((status, idx) => {
        const cfg = STATUS_ICON[status];
        return (
          <div key={idx} className="pipeline-run-stage__item">
            {idx > 0 && <span className="pipeline-run-stage__line" />}
            <Tooltip title={stageNames?.[idx] ?? `阶段 ${idx + 1}`}>
              <span className={`pipeline-run-stage__dot ${cfg.className}`}>{cfg.icon}</span>
            </Tooltip>
          </div>
        );
      })}
    </div>
  );
}
