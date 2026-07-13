import { useEffect, useMemo, useState } from 'react';
import { Button, Spin } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import type { PipelineJobRun } from '../../data/mockPipelineRunDetail';
import { analyzePipelineRunFailure } from '../../utils/aiPipelineRunTroubleshooter';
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

  const runResult = useMemo(
    () => buildRunResultForJob(pipeline, runDetail, job),
    [pipeline, runDetail, job],
  );

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    setAnalysis(null);
    const timer = window.setTimeout(() => {
      setAnalysis(analyzePipelineRunFailure(pipeline, runResult));
      setLoading(false);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [pipeline, runResult, job.id, visible]);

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
