import type { AiTroubleshootAnalysis } from '../utils/aiPipelineRunTroubleshooter';
import type { PipelineRunResult } from '../utils/aiPipelineRunSimulator';
import type { AiFixPlan } from '../utils/aiFixBridge';
import type { PipelineItem } from '../data/mockPipelines';

/** 点击「帮我修复」时携带的修复上下文，用于在流水线编辑态 AI 助手发起一轮修复 */
export interface PipeAiPipelineFixRequest {
  pipeline: PipelineItem;
  runResult: PipelineRunResult;
  analysis: AiTroubleshootAnalysis;
  fixPlan: AiFixPlan;
}

export interface PipeAiPipelineEditRequest {
  pipelineId: string;
  /** 携带修复上下文时，进入编辑态并自动在 AI 助手发起修复轮 */
  fixRequest?: PipeAiPipelineFixRequest;
}

export interface PipeAiPluginEditRequest {
  pluginId: string;
  versionId: string;
}
