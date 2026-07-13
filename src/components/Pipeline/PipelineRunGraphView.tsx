import { Fragment } from 'react';
import { Button } from 'antd';
import {
  CheckCircleFilled,
  CloseCircleFilled,
  LoadingOutlined,
  MinusCircleFilled,
  RedoOutlined,
  RobotOutlined,
} from '@ant-design/icons';
import type { PipelineItem, StageRunStatus } from '../../data/mockPipelines';
import type { PipelineJobRun, PipelineRunDetail } from '../../data/mockPipelineRunDetail';

interface PipelineRunGraphViewProps {
  pipeline: PipelineItem;
  runDetail: PipelineRunDetail;
  selectedJobId?: string;
  onSelectJob: (job: PipelineJobRun, openAi?: boolean) => void;
}

const JOB_STATUS_ICON = {
  success: <CheckCircleFilled className="pipeline-run-graph__node-icon pipeline-run-graph__node-icon--success" />,
  failed: <CloseCircleFilled className="pipeline-run-graph__node-icon pipeline-run-graph__node-icon--failed" />,
  running: <LoadingOutlined spin className="pipeline-run-graph__node-icon pipeline-run-graph__node-icon--running" />,
  pending: <MinusCircleFilled className="pipeline-run-graph__node-icon pipeline-run-graph__node-icon--pending" />,
  skipped: <MinusCircleFilled className="pipeline-run-graph__node-icon pipeline-run-graph__node-icon--skipped" />,
};

function stageBarClass(status?: StageRunStatus): string {
  if (status === 'success') return 'pipeline-run-graph__stage-bar--success';
  if (status === 'failed') return 'pipeline-run-graph__stage-bar--failed';
  return 'pipeline-run-graph__stage-bar--pending';
}

export function PipelineRunGraphView({
  pipeline,
  runDetail,
  selectedJobId,
  onSelectJob,
}: PipelineRunGraphViewProps) {
  const jobMap = new Map(runDetail.jobs.map((job) => [job.id, job]));

  return (
    <div className="pipeline-run-graph">
      <div className="pipeline-run-graph__stage-bars">
        {pipeline.stages.map((stage, index) => (
          <div
            key={stage.id}
            className={`pipeline-run-graph__stage-bar ${stageBarClass(pipeline.stageRunStatuses[index])}`}
          >
            {stage.name}
          </div>
        ))}
      </div>

      <div className="pipeline-run-graph__canvas">
        {pipeline.stages.map((stage, stageIdx) => (
          <Fragment key={stage.id}>
            {stageIdx > 0 && <div className="pipeline-run-graph__edge" aria-hidden />}
            <div className="pipeline-run-graph__stage-column">
              {stage.jobs.map((jobDef, jobIdx) => {
                const job = jobMap.get(jobDef.id);
                if (!job) return null;
                const isSelected = selectedJobId === job.id;
                const isFailed = job.status === 'failed';

                return (
                  <Fragment key={job.id}>
                    {jobIdx > 0 && <div className="pipeline-run-graph__edge pipeline-run-graph__edge--short" aria-hidden />}
                    <div className="pipeline-run-graph__node-wrap">
                      <button
                        type="button"
                        className={`pipeline-run-graph__node${
                          isSelected ? ' pipeline-run-graph__node--selected' : ''
                        }${isFailed ? ' pipeline-run-graph__node--failed' : ''}${
                          job.status === 'success' ? ' pipeline-run-graph__node--success' : ''
                        }`}
                        onClick={() => onSelectJob(job, false)}
                      >
                        {JOB_STATUS_ICON[job.status]}
                        <span className="pipeline-run-graph__node-name">{job.name}</span>
                      </button>

                      {isSelected && isFailed && (
                        <div className="pipeline-run-graph__popover">
                          <div className="pipeline-run-graph__popover-head">
                            <CloseCircleFilled className="pipeline-run-graph__popover-icon" />
                            <span className="pipeline-run-graph__popover-name">{job.name}</span>
                            <span className="pipeline-run-graph__popover-duration">{job.duration ?? '8s'}</span>
                            <Button type="text" size="small" icon={<RedoOutlined />} className="pipeline-run-graph__popover-retry" />
                          </div>
                          <div className="pipeline-run-graph__popover-actions">
                            <Button
                              size="small"
                              type="link"
                              className="pipeline-run-graph__popover-log"
                              onClick={() => onSelectJob(job, false)}
                            >
                              日志
                            </Button>
                            <Button
                              type="primary"
                              size="small"
                              shape="circle"
                              icon={<RobotOutlined />}
                              className="pipeline-run-graph__popover-ai"
                              onClick={() => onSelectJob(job, true)}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </Fragment>
                );
              })}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
