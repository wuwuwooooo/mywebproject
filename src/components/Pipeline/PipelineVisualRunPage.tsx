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
import { ApprovalDialogPreview } from '../PluginCenter/ApprovalDialogPreview';
import { getRunReleaseApprovalComponent } from '../../data/mockApprovalCandidates';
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
  const [showApprovalDemo, setShowApprovalDemo] = useState(false);

  /* 执行中选择镜像：用运行态演示的发布审批组件 + 本次运行的真实上下文 */
  const releaseApprovalComponent = useMemo(() => getRunReleaseApprovalComponent(), []);
  const runContext = useMemo(
    () => [
      { label: '流水线', value: `${pipeline.name} #${runDetail.runNumber}` },
      { label: '任务', value: '人工卡位（发布审批）· 等待人工处理' },
      { label: '提交人', value: runDetail.triggeredBy },
      { label: '提交时间', value: runDetail.triggeredAt },
      { label: '上游产出', value: 'imagelist：3 个镜像待选择' },
    ],
    [pipeline.name, runDetail],
  );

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
        <div style={{ marginBottom: 12 }}>
          <Alert
            type="info"
            showIcon
            message="本期新增：流水线执行到「人工卡位」任务时挂起，审批人可在弹窗中直接从上游产出的镜像列表里选择本次要发布的镜像——候选项来自引用参数（imagelist），选择结果以「人工审批组件标识_字段标识」作为参数供插件脚本与下游任务使用。该弹窗对应插件开放平台已配置的「镜像发布审批」插件（人工审批组件），可前往开发台查看配置侧。"
            action={
              <Button size="small" type="primary" onClick={() => setShowApprovalDemo(true)}>
                体验执行中选择镜像
              </Button>
            }
          />
        </div>
      )}

      <ApprovalDialogPreview
        open={showApprovalDemo}
        onClose={() => setShowApprovalDemo(false)}
        component={releaseApprovalComponent}
        pluginLabel="镜像发布 · 发布审批"
        runContext={runContext}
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
