import { useEffect, useMemo, useState } from 'react';
import { Button, Spin } from 'antd';
import { RedoOutlined, RobotOutlined } from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import type { PipelineJobRun } from '../../data/mockPipelineRunDetail';
import { analyzePipelineRunFailureAsync } from '../../utils/aiPipelineRunTroubleshooter';
import { buildRunResultForJob } from '../../utils/pipelineRunDetailUtils';
import type { PipelineRunDetail } from '../../data/mockPipelineRunDetail';
import type { AiTroubleshootAnalysis } from '../../utils/aiPipelineRunTroubleshooter';
import { AiTroubleshootDevtoolFeedback } from './AiTroubleshootDevtoolFeedback';

interface AiTroubleshootDevtoolPanelProps {
  pipeline: PipelineItem;
  runDetail: PipelineRunDetail;
  job: PipelineJobRun;
  visible: boolean;
  onToggle: () => void;
}

function firstRootCauseLine(rootCause: string): string {
  const line = rootCause
    .split('\n')
    .map((item) => item.replace(/^\d+\.\s*/, '').replace(/\*\*/g, '').trim())
    .find(Boolean);
  return line ?? rootCause;
}

export function AiTroubleshootDevtoolPanel({
  pipeline,
  runDetail,
  job,
  visible,
  onToggle,
}: AiTroubleshootDevtoolPanelProps) {
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState<AiTroubleshootAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const runResult = useMemo(
    () => buildRunResultForJob(pipeline, runDetail, job),
    [pipeline, runDetail, job],
  );

  // 面板可见或切换任务时重置重试计数，确保每次进入都能演示「AI 不稳定 → 重试」流程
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
        // 原型演示：首次调用模拟 AI 模型不稳定导致的失败
        if (retryKey === 0) {
          await new Promise((_, reject) =>
            window.setTimeout(
              () => reject(new Error('AI 模型响应超时，请稍后重试')),
              600,
            ),
          );
        }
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
              <p className="pipeline-devtool-ai__text">{firstRootCauseLine(analysis.rootCause)}</p>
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
