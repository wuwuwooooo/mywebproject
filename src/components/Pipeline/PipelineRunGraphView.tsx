import { Fragment } from 'react';
import { Tooltip } from 'antd';
import {
  ArrowRightOutlined,
  CheckCircleFilled,
  ClockCircleFilled,
  CloseCircleFilled,
  CloseCircleOutlined,
  CodeOutlined,
  LoadingOutlined,
  MinusCircleFilled,
  RedoOutlined,
} from '@ant-design/icons';
import type { CSSProperties } from 'react';
import type { PipelineItem, StageRunStatus } from '../../data/mockPipelines';
import type { PipelineJobRun, PipelineRunDetail, JobRunStatus } from '../../data/mockPipelineRunDetail';

interface PipelineRunGraphViewProps {
  pipeline: PipelineItem;
  runDetail: PipelineRunDetail;
  selectedJobId?: string;
  onSelectJob: (job: PipelineJobRun, openAi?: boolean) => void;
  /** 演示：重试阶段 / 任务 */
  onRetry?: (label: string) => void;
  /** 演示：打开任务报告 */
  onPreview?: (job: PipelineJobRun) => void;
  /** 演示：打开任务产物 */
  onArtifacts?: (job: PipelineJobRun) => void;
  /** 演示：运行中任务取消 */
  onCancel?: (job: PipelineJobRun) => void;
  /** 演示：运行中任务跳过 */
  onSkip?: (job: PipelineJobRun) => void;
}

const JOB_STATUS_ICON: Record<JobRunStatus, React.ReactNode> = {
  success: <CheckCircleFilled />,
  failed: <CloseCircleFilled />,
  running: <LoadingOutlined spin />,
  pending: <MinusCircleFilled />,
  skipped: <MinusCircleFilled />,
  cancelled: <MinusCircleFilled />,
  waiting_approval: <ClockCircleFilled />,
};

const STAGE_STATUS_ICON: Record<StageRunStatus, React.ReactNode> = {
  success: <CheckCircleFilled />,
  failed: <CloseCircleFilled />,
  cancelled: <MinusCircleFilled />,
  skipped: <MinusCircleFilled />,
  pending: <ClockCircleFilled />,
};

/** 连线 / 竖向分支线颜色：跟状态走 */
const LINE_COLOR: Record<StageRunStatus | JobRunStatus, string> = {
  success: 'var(--pipe-success)',
  failed: 'var(--pipe-danger)',
  running: 'var(--pipe-primary)',
  pending: '#d9d9d9',
  skipped: '#d9d9d9',
  cancelled: '#d9d9d9',
  // 等待审批用警告色：它既不是成功也不是失败，但**需要人动手**
  waiting_approval: 'var(--pipe-warning)',
};

function parseDurationToSeconds(duration?: string): number {
  if (!duration) return 0;
  let total = 0;
  const minutePart = duration.match(/(\d+)\s*m(?:in)?(?:\s*(\d+)\s*s?)?/i);
  if (minutePart) {
    total += Number(minutePart[1]) * 60;
    if (minutePart[2]) total += Number(minutePart[2]);
  } else {
    const secondPart = duration.match(/(\d+(?:\.\d+)?)\s*s/i);
    if (secondPart) total += Number(secondPart[1]);
  }
  return total;
}

function formatDuration(seconds: number): string {
  if (!seconds) return '--';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  return `${Math.floor(seconds / 60)}m ${String(Math.round(seconds % 60)).padStart(2, '0')}s`;
}

function stageSubtitle(status: StageRunStatus, done: number, total: number, seconds: number): string {
  if (status === 'success' || status === 'failed') {
    return `${done}/${total}个任务完成 · ${formatDuration(seconds)}`;
  }
  return `0/${total}个任务运行 · --`;
}

function JobCard({
  job,
  selected,
  onSelectJob,
  onRetry,
  onArtifacts,
  onPreview,
  onSkip,
  onCancel,
}: {
  job: PipelineJobRun;
  selected: boolean;
  onSelectJob: PipelineRunGraphViewProps['onSelectJob'];
  onRetry: PipelineRunGraphViewProps['onRetry'];
  onArtifacts: PipelineRunGraphViewProps['onArtifacts'];
  onPreview: PipelineRunGraphViewProps['onPreview'];
  onSkip: PipelineRunGraphViewProps['onSkip'];
  onCancel: PipelineRunGraphViewProps['onCancel'];
}) {
  const stop = (fn: () => void) => (event: React.MouseEvent) => {
    event.stopPropagation();
    fn();
  };

  const openLogs = () => onSelectJob(job, false);
  const openArtifacts = () => onArtifacts?.(job);
  const openPreview = () => onPreview?.(job);
  const retry = () => onRetry?.(`重试任务「${job.name}」`);

  /** 第一行右侧操作按钮：按任务状态决定 */
  const headActions: { key: string; icon: React.ReactNode; title: string; onClick: () => void; danger?: boolean }[] = [];
  switch (job.status) {
    case 'failed':
    case 'cancelled':
      headActions.push({ key: 'retry', icon: <RedoOutlined />, title: '重试', onClick: retry });
      break;
    case 'running':
      headActions.push(
        { key: 'skip', icon: <ArrowRightOutlined />, title: '跳过', onClick: () => onSkip?.(job) },
        { key: 'cancel', icon: <CloseCircleOutlined />, title: '取消', danger: true, onClick: () => onCancel?.(job) },
      );
      break;
    default:
      break;
  }

  return (
    <div
      className={`pipeline-run-graph__item${selected ? ' is-selected' : ''}`}
      style={{ '--line': LINE_COLOR[job.status] } as CSSProperties}
    >
      {/* 合并行：左 = 结论 icon + 任务名称；右 = 操作按钮（按状态） */}
      <div className="pipeline-run-graph__card-head" onClick={openLogs}>
        <span className="pipeline-run-graph__card-title">
          <span className={`pipeline-run-graph__card-icon pipeline-run-graph__card-icon--${job.status}`}>
            {JOB_STATUS_ICON[job.status]}
          </span>
          <span className="pipeline-run-graph__card-name" title={job.name}>
            {job.name}
          </span>
        </span>
        <span className="pipeline-run-graph__card-tools">
          {headActions.map((action) => (
            <Tooltip key={action.key} title={action.title}>
              <button
                type="button"
                className={`pipeline-run-graph__card-action${action.danger ? ' is-danger' : ''}`}
                onClick={stop(action.onClick)}
              >
                {action.icon}
              </button>
            </Tooltip>
          ))}
        </span>
      </div>

      {/* 第二行：运行耗时（左）+ 日志 / 产物文本按钮（右） */}
      <div className="pipeline-run-graph__card-foot">
        <span className="pipeline-run-graph__card-duration">{job.duration ?? '--'}</span>
        <span className="pipeline-run-graph__card-links">
          <button
            type="button"
            className="pipeline-run-graph__card-text-action"
            onClick={stop(openArtifacts)}
          >
            产物
          </button>
          {job.status === 'success' && (
            <button
              type="button"
              className="pipeline-run-graph__card-text-action"
              onClick={stop(openPreview)}
            >
              报告
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

export function PipelineRunGraphView({
  pipeline,
  runDetail,
  selectedJobId,
  onSelectJob,
  onRetry,
  onArtifacts,
  onPreview,
  onCancel,
  onSkip,
}: PipelineRunGraphViewProps) {
  const lastStageStatus = pipeline.stageRunStatuses[pipeline.stageRunStatuses.length - 1] ?? 'pending';

  return (
    <div className="pipeline-run-graph">
      <div className="pipeline-run-graph__canvas">
        {/* 代码源信息卡 */}
        <div className="pipeline-run-graph__lane">
          <div className="pipeline-run-graph__lane-spacer" aria-hidden />
          <div className="pipeline-run-graph__source">
            <div className="pipeline-run-graph__source-head">
              <span className="pipeline-run-graph__source-logo">
                <CodeOutlined />
              </span>
              <span className="pipeline-run-graph__source-name" title={pipeline.sourceRepo}>
                {pipeline.sourceRepo}
              </span>
              <span className="pipeline-run-graph__source-badge">默认源</span>
            </div>
            <div className="pipeline-run-graph__source-meta">
              <div className="pipeline-run-graph__source-row">
                <span className="pipeline-run-graph__source-label">分支</span>
                <span className="pipeline-run-graph__source-value" title={pipeline.sourceBranch}>
                  {pipeline.sourceBranch || '--'}
                </span>
              </div>
              <div className="pipeline-run-graph__source-row">
                <span className="pipeline-run-graph__source-label">提交</span>
                <span className="pipeline-run-graph__source-value" title={pipeline.sourceInfo}>
                  {pipeline.sourceInfo || '--'}
                </span>
              </div>
              <div className="pipeline-run-graph__source-row">
                <span className="pipeline-run-graph__source-label">文件</span>
                <span className="pipeline-run-graph__source-value">1 个</span>
              </div>
              <div className="pipeline-run-graph__source-row">
                <span className="pipeline-run-graph__source-label">事项</span>
                <span className="pipeline-run-graph__source-value">0 个</span>
              </div>
            </div>
          </div>
        </div>

        {pipeline.stages.map((stage, stageIndex) => {
          const status = pipeline.stageRunStatuses[stageIndex] ?? 'pending';
          const stageJobs = runDetail.jobs.filter((job) => job.stageId === stage.id);
          const done = stageJobs.filter((job) => job.status === 'success').length;
          const seconds = stageJobs.reduce((sum, job) => sum + parseDurationToSeconds(job.duration), 0);

          return (
            <Fragment key={stage.id}>
              <div
                className="pipeline-run-graph__link"
                style={{ '--link-c': LINE_COLOR[status] } as CSSProperties}
                aria-hidden
              />
              <div className="pipeline-run-graph__lane">
                <div className={`pipeline-run-graph__stage pipeline-run-graph__stage--${status}`}>
                  <div className="pipeline-run-graph__stage-name">
                    {STAGE_STATUS_ICON[status]}
                    {stage.name}
                  </div>
                  <div className="pipeline-run-graph__stage-sub">
                    {stageSubtitle(status, done, stageJobs.length, seconds)}
                  </div>
                </div>
                <div className="pipeline-run-graph__track">
                  {stageJobs.map((job) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      selected={selectedJobId === job.id}
                      onSelectJob={onSelectJob}
                      onRetry={onRetry}
                      onArtifacts={onArtifacts}
                      onPreview={onPreview}
                      onCancel={onCancel}
                      onSkip={onSkip}
                    />
                  ))}
                </div>
              </div>
            </Fragment>
          );
        })}

        <div
          className="pipeline-run-graph__link"
          style={{ '--link-c': LINE_COLOR[lastStageStatus] } as CSSProperties}
          aria-hidden
        />
        <div className="pipeline-run-graph__end">
          <span className="pipeline-run-graph__end-dot" aria-hidden />
          结束
        </div>
      </div>
    </div>
  );
}
