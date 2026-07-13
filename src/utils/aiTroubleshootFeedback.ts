export type TroubleshootFeedbackType = 'helpful' | 'not_helpful' | 'suggestion';

export interface TroubleshootFeedbackPayload {
  solutionId: string;
  feedbackType: TroubleshootFeedbackType;
  runId?: string;
  pipelineName?: string;
  suggestion?: {
    problemDescription: string;
    rootCause: string;
    solution: string;
  };
}

export interface TroubleshootFeedbackResult {
  ok: boolean;
  message: string;
  contributionId?: string;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function submitTroubleshootFeedback(
  payload: TroubleshootFeedbackPayload,
): Promise<TroubleshootFeedbackResult> {
  await delay(480);

  if (payload.feedbackType === 'helpful') {
    return { ok: true, message: '太棒了！很高兴能帮到您。您的反馈会让 AI 变得更聪明。' };
  }

  if (payload.feedbackType === 'not_helpful') {
    return {
      ok: true,
      message:
        '很抱歉未能解决您的问题。AI 已记录本次失败，以便持续改进。如果您最终找到了解决方案，欢迎随时回来贡献您的智慧！',
    };
  }

  const contributionId = `contrib-${Date.now()}`;
  return {
    ok: true,
    message: '非常感谢您的贡献！您的宝贵知识已提交给领域专家审核。您的分享会让整个团队受益！',
    contributionId,
  };
}
