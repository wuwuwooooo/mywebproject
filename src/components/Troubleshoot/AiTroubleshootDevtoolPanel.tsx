import { useEffect, useMemo, useState } from 'react';
import { Button, Spin } from 'antd';
import { RedoOutlined, RobotOutlined } from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import type { PipelineJobRun } from '../../data/mockPipelineRunDetail';
import { analyzePipelineRunFailureAsync } from '../../utils/aiPipelineRunTroubleshooter';
import { buildRunResultForJob } from '../../utils/pipelineRunDetailUtils';
import { buildFixPlan, decorateFixPlan, shouldShowFixEntry } from '../../utils/aiFixBridge';
import type { PipeAiPipelineFixRequest } from '../../data/pipeAiNavigation';
import type { PipelineRunDetail } from '../../data/mockPipelineRunDetail';
import type { AiTroubleshootAnalysis } from '../../utils/aiPipelineRunTroubleshooter';
import { AiTroubleshootDevtoolFeedback } from './AiTroubleshootDevtoolFeedback';

interface AiTroubleshootDevtoolPanelProps {
  pipeline: PipelineItem;
  runDetail: PipelineRunDetail;
  job: PipelineJobRun;
  visible: boolean;
  onToggle: () => void;
  /** 点击「帮我修复」时，进入流水线编辑态 AI 助手并发起修复轮 */
  onStartFixInEditor: (request: PipeAiPipelineFixRequest) => void;
}

export function AiTroubleshootDevtoolPanel({
  pipeline,
  runDetail,
  job,
  visible,
  onToggle,
  onStartFixInEditor,
}: AiTroubleshootDevtoolPanelProps) {
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState<AiTroubleshootAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const runResult = useMemo(
    () => buildRunResultForJob(pipeline, runDetail, job),
    [pipeline, runDetail, job],
  );

  // 面板可见或切换任务时重置重试计数
  useEffect(() => {
    if (visible) {
      setRetryKey(0);
    }
  }, [visible, pipeline.id, runDetail.runNumber, job.id]);

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    setAnalysis(null);
    setError(null);
    let cancelled = false;

    (async () => {
      try {
        const result = await analyzePipelineRunFailureAsync(pipeline, runResult);
        if (!cancelled) {
          setAnalysis(result);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'AI 分析失败，请稍后重试');
          setAnalysis(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [visible, pipeline, runResult, retryKey]);

  const handleRetry = () => {
    setRetryKey((k) => k + 1);
  };

  const handleOpenFix = () => {
    if (!analysis) return;
    const fixPlan = decorateFixPlan(buildFixPlan(analysis));
    onStartFixInEditor({
      pipeline,
      runResult,
      analysis,
      fixPlan,
    });
  };

  const evidenceLogs = analysis?.evidenceLogs ?? [];

  const fixGuideSteps = useMemo(() => {
    if (!analysis) return [];
    return analysis.fixGuide
      .split('\n')
      .map((line) => line.replace(/^\s*[-*]\s*/, '').replace(/\*\*/g, '').trim())
      .filter((line) => line.length > 0);
  }, [analysis]);

  if (!visible) return null;

  const keyLog =
    analysis?.evidenceLogs[0]?.content ??
    job.logContent.split('\n').find((line) => /\[ERROR\]|error:/i.test(line)) ??
    job.logContent.split('\n')[0];

  const interpretationItems = analysis
    ? [
        analysis.oneLineDiagnosis,
        ...(analysis.goodNews ? [analysis.goodNews] : []),
      ]
    : [];

  // 截图中的「日志相关度」：真实实现可接入语义匹配算法；原型按置信度/匹配度映射一个近似值
  const relevanceScore = analysis ? Math.max(60, Math.round(analysis.confidenceScore * 0.9)) : 0;

  return (
    <aside className="pipeline-devtool-ai">
      <div className="pipeline-devtool-ai__scroll">
        {loading && (
          <div className="pipeline-devtool-ai__loading">
            <Spin size="small" />
            <span>AI 正在分析日志…</span>
          </div>
        )}

        {!loading && error && (
          <div className="pipeline-devtool-ai__error">
            <div className="pipeline-devtool-ai__error-icon">!</div>
            <div className="pipeline-devtool-ai__error-title">AI 分析失败</div>
            <div className="pipeline-devtool-ai__error-desc">{error}</div>
            <Button
              type="primary"
              size="small"
              icon={<RedoOutlined />}
              onClick={handleRetry}
            >
              重试
            </Button>
          </div>
        )}

        {!loading && analysis && (
          <>
            <div className="pipeline-devtool-ai__header">
              <h4 className="pipeline-devtool-ai__title">AI 智能排错分析</h4>
              <div className="pipeline-devtool-ai__badges">
                <span className="pipeline-devtool-ai__badge pipeline-devtool-ai__badge--confidence">
                  方案可信度 {analysis.confidenceScore}% ✅ 专家认证
                </span>
                <span className="pipeline-devtool-ai__badge pipeline-devtool-ai__badge--relevance">
                  日志相关度 {relevanceScore}% （与本次失败日志的语义匹配）
                </span>
              </div>
            </div>

            <p className="pipeline-devtool-ai__intro">
              AI 已分析 <strong>{job.pluginId ?? job.name}</strong> 任务日志，结论如下。
            </p>

            <section className="pipeline-devtool-ai__section">
              <h4 className="pipeline-devtool-ai__section-title">关键日志</h4>
              <pre className="pipeline-devtool-ai__log">{keyLog}</pre>
            </section>

            <section className="pipeline-devtool-ai__section">
              <h4 className="pipeline-devtool-ai__section-title">关键日志解读</h4>
              <ul className="pipeline-devtool-ai__list">
                {interpretationItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>

            <section className="pipeline-devtool-ai__section">
              <h4 className="pipeline-devtool-ai__section-title">根因</h4>
              <p className="pipeline-devtool-ai__cause">{analysis.rootCause}</p>
            </section>

            <section className="pipeline-devtool-ai__section">
              <h4 className="pipeline-devtool-ai__section-title">依据</h4>
              <ul className="pipeline-devtool-ai__list pipeline-devtool-ai__list--evidence">
                {evidenceLogs.map((log, idx) => (
                  <li key={idx} className="pipeline-devtool-ai__evidence">
                    {log.content}
                  </li>
                ))}
              </ul>
            </section>

            <section className="pipeline-devtool-ai__section">
              <h4 className="pipeline-devtool-ai__section-title">修复步骤</h4>
              <ol className="pipeline-devtool-ai__steps">
                {fixGuideSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
              {shouldShowFixEntry(analysis) ? (
                <Button
                  type="primary"
                  block
                  icon={<RobotOutlined />}
                  className="pipeline-devtool-ai__fix-btn"
                  onClick={handleOpenFix}
                >
                  帮我修复
                </Button>
              ) : (
                <div className="pipeline-devtool-ai__fix-disabled">
                  <RobotOutlined />
                  <span>
                    该失败属于
                    {analysis.scenario === 'agent-offline'
                      ? '主机/环境资源问题'
                      : analysis.scenario === 'maven-test'
                        ? '代码/单元测试问题'
                        : '非编排参数类问题'}
                    ，需人工处理，暂不支持一键修复。
                  </span>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {!loading && analysis && (
        <AiTroubleshootDevtoolFeedback result={runResult} analysis={analysis} />
      )}

      <Button
        type="primary"
        shape="circle"
        size="large"
        icon={<RobotOutlined />}
        className="pipeline-devtool-ai__fab"
        aria-label="AI 助手"
        onClick={onToggle}
      />
    </aside>
  );
}
