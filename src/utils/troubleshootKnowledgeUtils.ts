import type { TroubleshootKnowledgeItem, TroubleshootScenario } from '../data/mockTroubleshootKnowledge';
import type { PipelineKnowledgeRecord } from '../data/pipelineKnowledgeStore';

export const SCENARIO_OPTIONS: { value: TroubleshootScenario; label: string }[] = [
  { value: 'maven-compile', label: 'Maven 编译' },
  { value: 'maven-test', label: 'Maven 单元测试' },
  { value: 'git-clone', label: '源码拉取' },
  { value: 'npm-install', label: 'NPM 依赖安装' },
  { value: 'artifact-upload', label: '制品发布' },
  { value: 'agent-offline', label: '主机 Agent' },
  { value: 'generic', label: '通用排错' },
];

export function getScenarioLabel(scenario: TroubleshootScenario): string {
  return SCENARIO_OPTIONS.find((opt) => opt.value === scenario)?.label ?? scenario;
}

export function formatSubmitterLabel(
  name?: string,
  username?: string,
): string | undefined {
  if (name && username) return `${name}（${username}）`;
  if (name) return name;
  if (username) return username;
  return undefined;
}

export function formatKnowledgeSubmitter(record: {
  submittedByName?: string;
  submittedByUsername?: string;
}): string {
  return formatSubmitterLabel(record.submittedByName, record.submittedByUsername) ?? '—';
}

export function formatKnowledgeReviewer(record: {
  reviewedByName?: string;
  reviewedByUsername?: string;
}): string {
  return formatSubmitterLabel(record.reviewedByName, record.reviewedByUsername) ?? '—';
}

export function formatKnowledgePipelineLabel(ref: {
  pipelineName: string;
  taskName: string;
  runNumber: number;
}): string {
  return `${ref.pipelineName}（${ref.taskName}） #${ref.runNumber}`;
}

export function compileLogPatterns(patternStrings: string[]): RegExp[] {
  return patternStrings
    .map((source) => {
      try {
        return new RegExp(source, 'i');
      } catch {
        return null;
      }
    })
    .filter((pattern): pattern is RegExp => pattern !== null);
}

export function toTroubleshootKnowledgeItem(record: PipelineKnowledgeRecord): TroubleshootKnowledgeItem {
  return {
    id: record.id,
    scenario: record.scenario,
    scenarioLabel: record.scenarioLabel,
    status: record.status === 'rejected' ? 'rejected' : record.status,
    confidenceScore: record.confidenceScore,
    verifiedBySme: record.verifiedBySme,
    tags: record.tags,
    logPatterns: compileLogPatterns(record.logPatternStrings),
    intro: record.intro ?? `你好，AI 分析了你的「${record.scenarioLabel}」日志。`,
    oneLineDiagnosis: record.oneLineDiagnosis,
    goodNews: record.goodNews,
    rootCause: record.rootCause,
    fixGuide: record.fixGuide,
    quickVerify: record.quickVerify,
    errorQuickRef: record.errorQuickRef,
  };
}

export function extractAutoDiscoverSignature(logExcerpt: string): string {
  const errorLine =
    logExcerpt
      .split('\n')
      .find((line) => /\[ERROR\]|error:|failed|failure|cannot|denied/i.test(line))
      ?.trim()
      .slice(0, 120) ?? logExcerpt.trim().slice(0, 120);
  return errorLine || 'empty-log';
}
