import {
  addUserContribution,
  approveKnowledgeRecord,
  getKnowledgePipelineRefs,
  getPendingKnowledgeCount,
  listPendingKnowledgeRecords,
  rejectKnowledgeRecord,
  type KnowledgePipelineRef,
  type PipelineKnowledgeRecord,
} from './pipelineKnowledgeStore';
import type { TroubleshootScenario } from './mockTroubleshootKnowledge';
import {
  formatKnowledgePipelineLabel,
  formatKnowledgeReviewer,
  formatKnowledgeSubmitter,
} from '../utils/troubleshootKnowledgeUtils';

/** @deprecated 请使用 pipelineKnowledgeStore，此处保留兼容导出 */
export type KnowledgeContributionStatus = 'pending_review' | 'published' | 'rejected';

export interface KnowledgeContributionItem {
  id: string;
  solutionId: string;
  scenarioLabel: string;
  pipelineName: string;
  pipelineDetail: string;
  status: KnowledgeContributionStatus;
  problemDescription: string;
  rootCause: string;
  solution: string;
  submittedBy: string;
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

function toContributionItem(record: PipelineKnowledgeRecord): KnowledgeContributionItem {
  const pipeline = getKnowledgePipelineRefs(record)[0];
  const pipelineLabel = pipeline ? formatKnowledgePipelineLabel(pipeline) : '—';

  return {
    id: record.id,
    solutionId: record.id,
    scenarioLabel: record.scenarioLabel,
    pipelineName: pipelineLabel,
    pipelineDetail: '—',
    status: record.status === 'published' ? 'published' : record.status === 'rejected' ? 'rejected' : 'pending_review',
    problemDescription: record.oneLineDiagnosis,
    rootCause: record.rootCause,
    solution: record.fixGuide,
    submittedBy: formatKnowledgeSubmitter(record),
    submittedAt: record.submittedAt ?? '—',
    reviewedBy: formatKnowledgeReviewer(record),
    reviewedAt: record.reviewedAt,
  };
}

export function listPendingKnowledgeContributions(): KnowledgeContributionItem[] {
  return listPendingKnowledgeRecords()
    .filter((item) => item.sourceType === 'user_contribution')
    .map(toContributionItem);
}

export function getPendingKnowledgeContributionCount(): number {
  return getPendingKnowledgeCount();
}

export function addKnowledgeContribution(item: {
  solutionId: string;
  scenario?: TroubleshootScenario;
  scenarioLabel?: string;
  pipelineRef: KnowledgePipelineRef;
  problemDescription: string;
  rootCause: string;
  solution: string;
}): KnowledgeContributionItem {
  const created = addUserContribution({
    solutionId: item.solutionId,
    scenario: item.scenario,
    scenarioLabel: item.scenarioLabel,
    pipelineRef: item.pipelineRef,
    problemDescription: item.problemDescription,
    rootCause: item.rootCause,
    solution: item.solution,
  });
  return toContributionItem(created);
}

export function approveKnowledgeContribution(id: string): KnowledgeContributionItem | undefined {
  const updated = approveKnowledgeRecord(id);
  return updated ? toContributionItem(updated) : undefined;
}

export function rejectKnowledgeContribution(id: string): KnowledgeContributionItem | undefined {
  const updated = rejectKnowledgeRecord(id);
  return updated ? toContributionItem(updated) : undefined;
}

export const KNOWLEDGE_CONTRIBUTION_STATUS_LABELS: Record<KnowledgeContributionStatus, string> = {
  pending_review: '待审核',
  published: '已通过',
  rejected: '已驳回',
};
