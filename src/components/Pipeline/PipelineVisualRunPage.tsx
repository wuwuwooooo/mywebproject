import { useMemo, useState } from 'react';
import { Alert, Button, Tabs, Tag, message } from 'antd';
import {
  ArrowLeftOutlined,
  CloseCircleFilled,
  ReloadOutlined,
  RightOutlined,
} from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import { PIPELINE_RUN_STATUS_LABELS } from '../../data/mockPipelines';
import { buildPipelineRunDetail, findJobRun, getFailedJobs } from '../../data/mockPipelineRunDetail';
import { simulatePipelineRunAsync } from '../../utils/aiPipelineRunSimulator';
import { PipelineRunGraphView } from './PipelineRunGraphView';
import { PipelineRunDevtoolPanel } from './PipelineRunDevtoolPanel';
import { PipelineCancelCallDemo } from './PipelineCancelCallDemo';
import type { PipeAiPipelineFixRequest } from '../../data/pipeAiNavigation';

interface PipelineVisualRunPageProps {
  pipeline: PipelineItem;
  onBack: () => void;
  /** 点击「帮我修复」时，进入流水线编辑态 AI 助手发起修复轮 */
  onStartFixInEditor?: (request: PipeAiPipelineFixRequest) => void;
}

type RunSubTab = 'overview' | 'execution' | 'artifacts' | 'reports' | 'params';

export function PipelineVisualRunPage({ pipeline, onBack, onStartFixInEditor }: PipelineVisualRunPageProps) {
  const runDetail = useMemo(() => buildPipelineRunDetail(pipeline), [pipeline]);
  const defaultFailedJob = useMemo(
    () => getFailedJobs(runDetail)[0] ?? findJobRun(runDetail, runDetail.failedJobId ?? ''),
    [runDetail],
  );

  const [activeSubTab, setActiveSubTab] = useState<RunSubTab>('execution');
  const [selectedJobId, setSelectedJobId] = useState<string | undefined>(defaultFailedJob?.id);
  const [devtoolOpen, setDevtoolOpen] = useState(Boolean(defaultFailedJob));
  const [showAiAnalysis, setShowAiAnalysis] = useState(Boolean(defaultFailedJob));

  const [running, setRunning] = useState(false);
  const [showCancelDemo, setShowCancelDemo] = useState(false);

  const selectedJob = selectedJobId ? findJobRun(runDetail, selectedJobId) : undefined;

  const handleSelectJob = (job: typeof runDetail.jobs[number], openAi = false) => {
    setSelectedJobId(job.id);
    setDevtoolOpen(true);
    setShowAiAnalysis(openAi || job.status === 'failed');
    setActiveSubTab('execution');
  };

  /** 真实模拟一次运行 */
  const handleRun = async () => {
    setRunning(true);
    try {
      const result = await simulatePipelineRunAsync(pipeline, undefined, undefined);
      if (result.status === 'success') {
        message.success(`流水线「${pipeline.name}」运行成功 #${result.runNumber}`);
      }
    } finally {
      setRunning(false);
    }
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
          <Button size="small" onClick={() => void handleRun()} loading={running}>
            重新运行
          </Button>
          <Button size="small" type="primary" onClick={() => void handleRun()} loading={running}>
            <ReloadOutlined /> 运行流水线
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

      {activeSubTab === 'execution' && (
        <div className="pipeline-visual-run__cancel-demo-bar" style={{ marginBottom: 12 }}>
          <Alert
            type="warning"
            showIcon
            message="本期新增：取消流水线任务时立即进入「已取消」状态，并异步发起「取消调用」HTTP 请求真实通知测试平台停止外部任务；开启取消调用的插件，其日志中新增「取消调用」步骤展示请求日志与结论。"
            action={
              <Button
                size="small"
                type="primary"
                onClick={() => setShowCancelDemo((v) => !v)}
              >
                {showCancelDemo ? '收起演示' : '体验取消即触发取消调用'}
              </Button>
            }
          />
          {showCancelDemo && (
            <div style={{ marginTop: 12 }}>
              <PipelineCancelCallDemo />
            </div>
          )}
        </div>
      )}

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
              onStartFixInEditor={onStartFixInEditor}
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
