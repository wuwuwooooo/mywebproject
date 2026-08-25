import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Tabs, Tag, message } from 'antd';
import {
  ArrowLeftOutlined,
  CloseCircleFilled,
  ReloadOutlined,
  RightOutlined,
  RobotOutlined,
} from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import { PIPELINE_RUN_STATUS_LABELS } from '../../data/mockPipelines';
import { buildPipelineRunDetail, findJobRun, getFailedJobs } from '../../data/mockPipelineRunDetail';
import { analyzePipelineRunFailure } from '../../utils/aiPipelineRunTroubleshooter';
import {
  buildDemoFailureResult,
  simulatePipelineRunAsync,
  type PipelineRunResult,
} from '../../utils/aiPipelineRunSimulator';
import {
  buildFixPlan,
  type AiFixPlan,
} from '../../utils/aiFixBridge';
import { seedPipeAiFixConversation } from '../../data/pipeAiConversationStore';
import { buildDefaultPipelineRunConfig } from '../../utils/pipelineRunConfig';
import type { AiTroubleshootAnalysis } from '../../utils/aiPipelineRunTroubleshooter';
import { PipelineRunGraphView } from './PipelineRunGraphView';
import { PipelineRunDevtoolPanel } from './PipelineRunDevtoolPanel';
import { PipelineRunFailureFixModal } from '../Troubleshoot/PipelineRunFailureFixModal';

interface PipelineVisualRunPageProps {
  pipeline: PipelineItem;
  onBack: () => void;
  /** 跳转到 Pipe AI 修复页（由失败修复弹窗触发） */
  onOpenAiFix?: () => void;
}

type RunSubTab = 'overview' | 'execution' | 'artifacts' | 'reports' | 'params';

export function PipelineVisualRunPage({ pipeline, onBack, onOpenAiFix }: PipelineVisualRunPageProps) {
  const runDetail = useMemo(() => buildPipelineRunDetail(pipeline), [pipeline]);
  const defaultFailedJob = useMemo(
    () => getFailedJobs(runDetail)[0] ?? findJobRun(runDetail, runDetail.failedJobId ?? ''),
    [runDetail],
  );

  const [activeSubTab, setActiveSubTab] = useState<RunSubTab>('execution');
  const [selectedJobId, setSelectedJobId] = useState<string | undefined>(defaultFailedJob?.id);
  const [devtoolOpen, setDevtoolOpen] = useState(Boolean(defaultFailedJob));
  const [showAiAnalysis, setShowAiAnalysis] = useState(Boolean(defaultFailedJob));

  // ===== AI 智能排错 / 失败修复弹窗状态 =====
  const [running, setRunning] = useState(false);
  const [fixModalOpen, setFixModalOpen] = useState(false);
  const [failedResult, setFailedResult] = useState<PipelineRunResult | null>(null);
  const [analysis, setAnalysis] = useState<AiTroubleshootAnalysis | null>(null);
  const [fixPlan, setFixPlan] = useState<AiFixPlan | null>(null);
  const autoOpenedFor = useRef<string>('');

  const selectedJob = selectedJobId ? findJobRun(runDetail, selectedJobId) : undefined;

  const handleSelectJob = (job: typeof runDetail.jobs[number], openAi = false) => {
    setSelectedJobId(job.id);
    setDevtoolOpen(true);
    setShowAiAnalysis(openAi || job.status === 'failed');
    setActiveSubTab('execution');
  };

  /** 根据失败运行结果生成 AI 排错结论 + 知识库修复方案，并弹出修复弹窗 */
  const openFixModal = (runResult: PipelineRunResult) => {
    const report = analyzePipelineRunFailure(pipeline, runResult);
    const plan = buildFixPlan(report);
    setFailedResult(runResult);
    setAnalysis(report);
    setFixPlan(plan);
    setFixModalOpen(true);
  };

  /** 真实模拟一次运行：失败则进入 AI 排错弹窗，成功则提示 */
  const handleRun = async () => {
    setRunning(true);
    try {
      const result = await simulatePipelineRunAsync(pipeline, undefined, undefined);
      if (result.status === 'failed') {
        openFixModal(result);
      } else {
        message.success(`流水线「${pipeline.name}」运行成功 #${result.runNumber}`);
      }
    } finally {
      setRunning(false);
    }
  };

  /** 演示入口：强制构造一次失败运行并弹出 AI 排错弹窗（mock 失败数据） */
  const handleDemoFailure = () => {
    openFixModal(buildDemoFailureResult(pipeline));
  };

  /** 弹窗「帮我修复」：把诊断+修复建议种入 Pipe AI 对话，并跳转到 Pipe AI 对话页 */
  const handleFix = () => {
    if (!failedResult || !analysis) return;
    seedPipeAiFixConversation({
      pipeline,
      runResult: failedResult,
      analysis,
      runConfig: buildDefaultPipelineRunConfig(pipeline),
    });
    setFixModalOpen(false);
    onOpenAiFix?.();
  };

  // 进入运行页时，若该流水线最近一次运行失败，自动弹出 AI 排错弹窗（mock 失败场景演示）
  useEffect(() => {
    if (pipeline.lastRunStatus === 'failed' && autoOpenedFor.current !== pipeline.id) {
      autoOpenedFor.current = pipeline.id;
      openFixModal(buildDemoFailureResult(pipeline));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pipeline.id]);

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
          <Button size="small" onClick={handleDemoFailure} icon={<RobotOutlined />}>
            AI 排错演示
          </Button>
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

      {analysis && fixPlan && (
        <PipelineRunFailureFixModal
          open={fixModalOpen}
          pipeline={pipeline}
          analysis={analysis}
          fixPlan={fixPlan}
          onCancel={() => setFixModalOpen(false)}
          onFix={handleFix}
        />
      )}
    </div>
  );
}
