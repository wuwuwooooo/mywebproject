import { useState } from 'react';
import { Button, Input, message } from 'antd';
import {
  CheckCircleOutlined,
  DislikeOutlined,
  EditOutlined,
  LikeOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import type { PipelineRunResult } from '../../utils/aiPipelineRunSimulator';
import type { AiTroubleshootAnalysis } from '../../utils/aiPipelineRunTroubleshooter';
import { submitTroubleshootFeedback } from '../../utils/aiTroubleshootFeedback';
import { addKnowledgeContribution } from '../../data/mockKnowledgeContributions';
import '../../styles/troubleshoot.css';

interface AiTroubleshootFeedbackActionsProps {
  result: PipelineRunResult;
  analysis: AiTroubleshootAnalysis;
}

type SatisfactionFeedback = 'helpful' | 'not_helpful' | null;

export function AiTroubleshootFeedbackActions({ result, analysis }: AiTroubleshootFeedbackActionsProps) {
  const [satisfaction, setSatisfaction] = useState<SatisfactionFeedback>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [showContributionForm, setShowContributionForm] = useState(false);
  const [contributionSubmitting, setContributionSubmitting] = useState(false);
  const [problemDescription, setProblemDescription] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [solution, setSolution] = useState('');
  const [contributionDone, setContributionDone] = useState(false);

  const shareLabel =
    satisfaction === 'not_helpful' ? '分享我的排错方法' : '分享你的经验';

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
      const res = await submitTroubleshootFeedback({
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
      setFeedbackMessage(res.message);
      message.success('知识贡献已提交审核');
    } finally {
      setContributionSubmitting(false);
    }
  };

  if (contributionDone && feedbackMessage) {
    return (
      <div className="ai-troubleshoot-feedback">
        <span className="ai-troubleshoot-feedback__result">✅ {feedbackMessage}</span>
      </div>
    );
  }

  if (showContributionForm) {
    return (
      <div className="ai-troubleshoot-feedback">
        <div className="ai-troubleshoot-feedback__form-title">分享你的排错经验</div>
        <label className="ai-troubleshoot-feedback__form-label">问题描述</label>
        <Input.TextArea
          rows={3}
          size="small"
          value={problemDescription}
          onChange={(e) => setProblemDescription(e.target.value)}
          placeholder="描述故障现象与关键日志"
          disabled={contributionSubmitting}
        />
        <label className="ai-troubleshoot-feedback__form-label">根因分析</label>
        <Input.TextArea
          rows={3}
          size="small"
          value={rootCause}
          onChange={(e) => setRootCause(e.target.value)}
          placeholder="你认为的根本原因是什么"
          disabled={contributionSubmitting}
        />
        <label className="ai-troubleshoot-feedback__form-label">解决方案</label>
        <Input.TextArea
          rows={4}
          size="small"
          value={solution}
          onChange={(e) => setSolution(e.target.value)}
          placeholder="分步骤写出可操作的修复方案"
          disabled={contributionSubmitting}
        />
        <div className="ai-troubleshoot-feedback__form-actions">
          <Button size="small" onClick={() => setShowContributionForm(false)} disabled={contributionSubmitting}>
            取消
          </Button>
          <Button
            size="small"
            type="primary"
            loading={contributionSubmitting}
            onClick={() => void handleContributionSubmit()}
          >
            提交我的贡献
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="ai-troubleshoot-feedback">
      {feedbackMessage && satisfaction ? (
        <span className="ai-troubleshoot-feedback__result">
          {satisfaction === 'helpful' ? '✅' : '😔'} {feedbackMessage}
        </span>
      ) : (
        <>
          <span className="ai-troubleshoot-feedback__hint">这个分析对你有帮助吗？</span>
          <div className="ai-troubleshoot-feedback__actions">
            {!satisfaction && (
              <>
                <Button
                  size="small"
                  icon={feedbackLoading ? <LoadingOutlined spin /> : <LikeOutlined />}
                  disabled={feedbackLoading}
                  onClick={() => void handleSatisfaction('helpful')}
                >
                  解决了，感谢！
                </Button>
                <Button
                  size="small"
                  icon={feedbackLoading ? <LoadingOutlined spin /> : <DislikeOutlined />}
                  disabled={feedbackLoading}
                  onClick={() => void handleSatisfaction('not_helpful')}
                >
                  还是没搞定
                </Button>
              </>
            )}
            {satisfaction && !feedbackMessage && (
              <span className="ai-troubleshoot-feedback__result">
                <CheckCircleOutlined /> 感谢反馈
              </span>
            )}
            <Button
              size="small"
              type="link"
              icon={<EditOutlined />}
              className="ai-troubleshoot-feedback__share-btn"
              onClick={() => setShowContributionForm(true)}
            >
              {shareLabel}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
