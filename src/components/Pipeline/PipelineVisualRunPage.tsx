import { useMemo, useState } from 'react';
import { Button, Tabs, Tag } from 'antd';
import {
  ArrowLeftOutlined,
  CloseCircleFilled,
  RightOutlined,
} from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import { PIPELINE_RUN_STATUS_LABELS } from '../../data/mockPipelines';
import { buildPipelineRunDetail, findJobRun, getFailedJobs } from '../../data/mockPipelineRunDetail';
import { PipelineRunGraphView } from './PipelineRunGraphView';
import { PipelineRunDevtoolPanel } from './PipelineRunDevtoolPanel';

interface PipelineVisualRunPageProps {
  pipeline: PipelineItem;
  onBack: () => void;
}

type RunSubTab = 'overview' | 'execution' | 'artifacts' | 'reports' | 'params';

export function PipelineVisualRunPage({ pipeline, onBack }: PipelineVisualRunPageProps) {
  const runDetail = useMemo(() => buildPipelineRunDetail(pipeline), [pipeline]);
  const defaultFailedJob = useMemo(
    () => getFailedJobs(runDetail)[0] ?? findJobRun(runDetail, runDetail.failedJobId ?? ''),
    [runDetail],
  );

  const [activeSubTab, setActiveSubTab] = useState<RunSubTab>('execution');
  const [selectedJobId, setSelectedJobId] = useState<string | undefined>(defaultFailedJob?.id);
  const [devtoolOpen, setDevtoolOpen] = useState(Boolean(defaultFailedJob));
  const [showAiAnalysis, setShowAiAnalysis] = useState(Boolean(defaultFailedJob));

  const selectedJob = selectedJobId ? findJobRun(runDetail, selectedJobId) : undefined;

  const handleSelectJob = (job: typeof runDetail.jobs[number], openAi = false) => {
    setSelectedJobId(job.id);
    setDevtoolOpen(true);
    setShowAiAnalysis(openAi || job.status === 'failed');
    setActiveSubTab('execution');
  };

  return (
    <div className="pipeline-visual-run">
      <div className="pipeline-visual-run__breadcrumb">
        <button type="button" className="pipeline-visual-run__back" onClick={onBack}>
          <ArrowLeftOutlined /> 流水线列表
        </button>
        <span className="pipeline-visual-run__breadcrumb-sep">&gt;</span>
        <span>流水线</span>
        <span className="pipeline-visual-run__breadcrumb-sep">&gt;</span>
        <span>
          #{runDetail.runNumber} {runDetail.triggeredAt}
        </span>
      </div>

      <div className="pipeline-visual-run__hero">
        <div className="pipeline-visual-run__hero-main">
          <h1 className="pipeline-visual-run__title">{pipeline.name}</h1>
          <div className="pipeline-visual-run__hero-meta">
            <Tag
              icon={<CloseCircleFilled />}
              color={pipeline.lastRunStatus === 'failed' ? 'error' : 'success'}
              className="pipeline-visual-run__status-tag"
            >
              {PIPELINE_RUN_STATUS_LABELS[pipeline.lastRunStatus]}
            </Tag>
            <span>{runDetail.duration}</span>
            <span>
              {runDetail.triggeredBy} 手动触发于 {runDetail.triggeredAt}
            </span>
          </div>
        </div>
        <div className="pipeline-visual-run__hero-actions">
          <Button size="small">终止</Button>
          <Button size="small" type="primary">
            重新运行
          </Button>
        </div>
      </div>

      <Tabs
        size="small"
        activeKey={activeSubTab}
        onChange={(key) => setActiveSubTab(key as RunSubTab)}
        className="pipeline-visual-run__subtabs"
        items={[
          { key: 'overview', label: '概览' },
          { key: 'execution', label: '执行详情' },
          { key: 'artifacts', label: '制品 (3)' },
          { key: 'reports', label: '测试报告' },
          { key: 'params', label: '参数' },
        ]}
      />

      {activeSubTab === 'execution' ? (
        <div className={`pipeline-visual-run__execution${devtoolOpen ? ' pipeline-visual-run__execution--split' : ''}`}>
          <div className="pipeline-visual-run__graph-area">
            <PipelineRunGraphView
              pipeline={pipeline}
              runDetail={runDetail}
              selectedJobId={selectedJobId}
              onSelectJob={handleSelectJob}
            />
          </div>

          {devtoolOpen && selectedJob && (
            <PipelineRunDevtoolPanel
              pipeline={pipeline}
              runDetail={runDetail}
              job={selectedJob}
              showAiAnalysis={showAiAnalysis}
              onSelectJob={(jobId) => {
                const nextJob = findJobRun(runDetail, jobId);
                if (nextJob) handleSelectJob(nextJob, nextJob.status === 'failed');
              }}
              onClose={() => {
                setDevtoolOpen(false);
                setShowAiAnalysis(false);
              }}
              onToggleAi={() => setShowAiAnalysis((prev) => !prev)}
            />
          )}
        </div>
      ) : (
        <div className="pipeline-visual-run__placeholder-panel">
          <RightOutlined /> {activeSubTab} 内容开发中
        </div>
      )}
    </div>
  );
}
