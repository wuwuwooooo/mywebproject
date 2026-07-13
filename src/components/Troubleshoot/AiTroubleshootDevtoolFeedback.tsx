import { useState } from 'react';
import { Button, Input, message } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';
import type { PipelineRunResult } from '../../utils/aiPipelineRunSimulator';
import type { AiTroubleshootAnalysis } from '../../utils/aiPipelineRunTroubleshooter';
import { submitTroubleshootFeedback } from '../../utils/aiTroubleshootFeedback';
import { addKnowledgeContribution } from '../../data/mockKnowledgeContributions';

interface AiTroubleshootDevtoolFeedbackProps {
  result: PipelineRunResult;
  analysis: AiTroubleshootAnalysis;
}

type SatisfactionFeedback = 'helpful' | 'not_helpful' | null;

export function AiTroubleshootDevtoolFeedback({ result, analysis }: AiTroubleshootDevtoolFeedbackProps) {
  const [satisfaction, setSatisfaction] = useState<SatisfactionFeedback>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [showContributionForm, setShowContributionForm] = useState(false);
  const [contributionSubmitting, setContributionSubmitting] = useState(false);
  const [problemDescription, setProblemDescription] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [solution, setSolution] = useState('');
  const [contributionDone, setContributionDone] = useState(false);

  const handleSatisfaction = async (type: 'helpful' | 'not_helpful') => {
    if (feedbackLoading || satisfaction) return;
    setFeedbackLoading(true);
    try {
      const res = await submitTroubleshootFeedback({
        solutionId: analysis.solutionId,
        feedbackType: type,
        runId: result.runId,
        pipelineName: analysis.pipelineName,
      });
      setSatisfaction(type);
      setFeedbackMessage(res.message);
    } finally {
      setFeedbackLoading(false);
    }
  };

  const handleContributionSubmit = async () => {
    if (!problemDescription.trim() || !rootCause.trim() || !solution.trim()) {
      message.warning('请完整填写问题描述、根因分析与解决方案');
      return;
    }
    setContributionSubmitting(true);
    try {
      await submitTroubleshootFeedback({
        solutionId: analysis.solutionId,
        feedbackType: 'suggestion',
        runId: result.runId,
        pipelineName: analysis.pipelineName,
        suggestion: { problemDescription, rootCause, solution },
      });
      addKnowledgeContribution({
        solutionId: analysis.solutionId,
        scenario: analysis.scenario,
        scenarioLabel: analysis.scenarioLabel,
        pipelineRef: {
          pipelineName: analysis.pipelineName,
          taskName: analysis.failedLocation.split(' / ').pop()?.trim() ?? '未知任务',
          runNumber: analysis.runNumber,
        },
        problemDescription,
        rootCause,
        solution,
      });
      setContributionDone(true);
      setShowContributionForm(false);
      message.success('知识贡献已提交审核');
    } finally {
      setContributionSubmitting(false);
    }
  };

  if (contributionDone) {
    return (
      <div className="pipeline-devtool-ai__feedback pipeline-devtool-ai__feedback--done">
        感谢分享，你的经验已提交审核
      </div>
    );
  }

  if (showContributionForm) {
    return (
      <div className="pipeline-devtool-ai__feedback-form">
        <Input.TextArea rows={2} size="small" placeholder="问题描述" value={problemDescription} onChange={(e) => setProblemDescription(e.target.value)} />
        <Input.TextArea rows={2} size="small" placeholder="根因分析" value={rootCause} onChange={(e) => setRootCause(e.target.value)} />
        <Input.TextArea rows={2} size="small" placeholder="解决方案" value={solution} onChange={(e) => setSolution(e.target.value)} />
        <div className="pipeline-devtool-ai__feedback-form-actions">
          <Button size="small" onClick={() => setShowContributionForm(false)} disabled={contributionSubmitting}>
            取消
          </Button>
          <Button size="small" type="primary" loading={contributionSubmitting} onClick={() => void handleContributionSubmit()}>
            提交
          </Button>
        </div>
      </div>
    );
  }

  if (feedbackMessage && satisfaction) {
    return (
      <div className="pipeline-devtool-ai__feedback pipeline-devtool-ai__feedback--done">
        {satisfaction === 'helpful' ? '感谢反馈，很高兴帮到你' : '感谢反馈，我们会继续改进'}
      </div>
    );
  }

  return (
    <div className="pipeline-devtool-ai__feedback">
      <Button size="small" className="pipeline-devtool-ai__feedback-btn" disabled={feedbackLoading || Boolean(satisfaction)} onClick={() => void handleSatisfaction('helpful')}>
        {feedbackLoading ? <LoadingOutlined spin /> : '👍'} 解决了，感谢！
      </Button>
      <Button size="small" className="pipeline-devtool-ai__feedback-btn" disabled={feedbackLoading || Boolean(satisfaction)} onClick={() => void handleSatisfaction('not_helpful')}>
        👎 还是没搞定
      </Button>
      <Button size="small" className="pipeline-devtool-ai__feedback-btn" onClick={() => setShowContributionForm(true)}>
        💡 我有更好的想法
      </Button>
    </div>
  );
}
