import { TROUBLESHOOT_KNOWLEDGE_ITEMS } from './mockTroubleshootKnowledge';
import type { TroubleshootScenario } from './mockTroubleshootKnowledge';
import { CURRENT_USER } from './mockCurrentUser';
import {
  compileLogPatterns,
  extractAutoDiscoverSignature,
  formatKnowledgePipelineLabel,
  getScenarioLabel,
} from '../utils/troubleshootKnowledgeUtils';

export type KnowledgeSourceType = 'system' | 'custom' | 'auto_discovered' | 'user_contribution';
export type KnowledgeStatus = 'published' | 'pending_review' | 'rejected';

export interface KnowledgePipelineRef {
  pipelineName: string;
  taskName: string;
  runNumber: number;
}

export interface PipelineKnowledgeRecord {
  id: string;
  sourceType: KnowledgeSourceType;
  scenario: TroubleshootScenario;
  scenarioLabel: string;
  status: KnowledgeStatus;
  oneLineDiagnosis: string;
  rootCause: string;
  fixGuide: string;
  intro?: string;
  goodNews?: string;
  quickVerify?: string;
  errorQuickRef?: { keyword: string; diagnosis: string; checkItems: string }[];
  tags: string[];
  logPatternStrings: string[];
  confidenceScore: number;
  verifiedBySme: boolean;
  /** 关联流水线（含合并后的多条） */
  relatedPipelines?: KnowledgePipelineRef[];
  autoDiscoverSignature?: string;
  submittedByName?: string;
  submittedByUsername?: string;
  submittedAt?: string;
  reviewedByName?: string;
  reviewedByUsername?: string;
  reviewedAt?: string;
  updatedAt?: string;
}

export interface CustomKnowledgeInput {
  scenario: TroubleshootScenario;
  oneLineDiagnosis: string;
  rootCause: string;
  fixGuide: string;
  logPatternStrings?: string[];
  tags?: string[];
}

export interface UserContributionInput {
  solutionId: string;
  scenario?: TroubleshootScenario;
  scenarioLabel?: string;
  pipelineRef: KnowledgePipelineRef;
  problemDescription: string;
  rootCause: string;
  solution: string;
}

export interface AutoDiscoverInput {
  scenario: TroubleshootScenario;
  pipelineRef: KnowledgePipelineRef;
  logExcerpt: string;
}

export const KNOWLEDGE_SOURCE_LABELS: Record<KnowledgeSourceType, string> = {
  system: '系统预置',
  custom: '自定义',
  auto_discovered: '未命中自动发现',
  user_contribution: '用户贡献',
};

export const KNOWLEDGE_STATUS_LABELS: Record<KnowledgeStatus, string> = {
  pending_review: '待审核',
  published: '已发布',
  rejected: '已驳回',
};

function nowString(): string {
  return new Date().toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-');
}

function pipelineRefKey(ref: KnowledgePipelineRef): string {
  return `${ref.pipelineName}::${ref.taskName}::${ref.runNumber}`;
}

export function getKnowledgePipelineRefs(record: PipelineKnowledgeRecord): KnowledgePipelineRef[] {
  return record.relatedPipelines ?? [];
}

export function formatKnowledgePipelineRefs(record: PipelineKnowledgeRecord): string {
  const refs = getKnowledgePipelineRefs(record);
  if (refs.length === 0) return '—';
  return refs.map(formatKnowledgePipelineLabel).join('；');
}

function mergePipelineRef(
  existing: KnowledgePipelineRef[],
  incoming: KnowledgePipelineRef,
): KnowledgePipelineRef[] {
  const key = pipelineRefKey(incoming);
  if (existing.some((ref) => pipelineRefKey(ref) === key)) return existing;
  return [...existing, incoming];
}

function syncPrimaryPipeline(
  record: PipelineKnowledgeRecord,
  relatedPipelines: KnowledgePipelineRef[],
): PipelineKnowledgeRecord {
  return {
    ...record,
    relatedPipelines,
  };
}

function applyReviewMeta<T extends PipelineKnowledgeRecord>(item: T): T {
  return {
    ...item,
    reviewedByName: CURRENT_USER.displayName,
    reviewedByUsername: CURRENT_USER.username,
    reviewedAt: nowString(),
    updatedAt: nowString(),
  };
}

function buildAutoDiscoverOneLineDiagnosis(signature: string): string {
  return signature.startsWith('未命中已有知识：')
    ? signature
    : `未命中已有知识：${signature}`;
}

function seedSystemRecords(): PipelineKnowledgeRecord[] {
  return TROUBLESHOOT_KNOWLEDGE_ITEMS.map((item) => ({
    id: item.id,
    sourceType: 'system' as const,
    scenario: item.scenario,
    scenarioLabel: item.scenarioLabel,
    status: 'published' as const,
    oneLineDiagnosis: item.oneLineDiagnosis,
    rootCause: item.rootCause,
    fixGuide: item.fixGuide,
    intro: item.intro,
    goodNews: item.goodNews,
    quickVerify: item.quickVerify,
    errorQuickRef: item.errorQuickRef,
    tags: item.tags,
    logPatternStrings: item.logPatterns.map((pattern) => pattern.source),
    confidenceScore: item.confidenceScore,
    verifiedBySme: item.verifiedBySme,
    updatedAt: '2026-01-01 00:00:00',
  }));
}

const INITIAL_CUSTOM_PENDING: PipelineKnowledgeRecord[] = [
  {
    id: 'contrib-001',
    sourceType: 'user_contribution',
    scenario: 'maven-compile',
    scenarioLabel: 'Maven 编译',
    status: 'pending_review',
    oneLineDiagnosis:
      'Maven 编译时 UserService 调用 getProfile() 报错 cannot find symbol，原因是 User 模型类缺少 getter。',
    rootCause:
      '业务代码引用了未定义的 getProfile() 方法，与模型类字段不一致；Lombok @Data 未生效或未重新编译。',
    fixGuide:
      '在 User 模型中补充 getProfile() 方法，或改用已有的 getUserProfile()；本地执行 mvn clean compile 验证后再触发流水线。',
    tags: ['maven', 'compile'],
    logPatternStrings: ['cannot find symbol'],
    confidenceScore: 50,
    verifiedBySme: false,
    relatedPipelines: [
      { pipelineName: 'Pipe_Java_编译构建-日常', taskName: 'Maven 编译', runNumber: 1284 },
    ],
    submittedByName: '张伟',
    submittedByUsername: 'zhangwei',
    submittedAt: '2026-07-02 14:30:00',
    updatedAt: '2026-07-02 14:30:00',
  },
  {
    id: 'contrib-002',
    sourceType: 'user_contribution',
    scenario: 'agent-offline',
    scenarioLabel: '主机 Agent',
    status: 'pending_review',
    oneLineDiagnosis:
      '流水线在「前端构建」阶段长时间等待，日志提示 Agent 离线或心跳超时，任务无法分配到执行节点。',
    rootCause:
      '目标 Agent 进程异常退出或网络抖动导致心跳中断；主机资源满载时 Agent 无法及时响应调度请求。',
    fixGuide:
      '在主机管理页确认 Agent 在线并重启 pipe-agent 服务；检查主机 CPU/内存占用，必要时扩容或迁移到其他资源池节点。',
    tags: ['agent', 'offline'],
    logPatternStrings: ['Agent离线|Agent offline'],
    confidenceScore: 50,
    verifiedBySme: false,
    relatedPipelines: [
      { pipelineName: 'Pipe_Frontend_构建发布', taskName: '前端构建', runNumber: 892 },
    ],
    submittedByName: '李四',
    submittedByUsername: 'lisi',
    submittedAt: '2026-07-05 09:15:22',
    updatedAt: '2026-07-05 09:15:22',
  },
  {
    id: 'auto-disc-001',
    sourceType: 'auto_discovered',
    scenario: 'generic',
    scenarioLabel: '通用排错',
    status: 'pending_review',
    oneLineDiagnosis: 'Docker 镜像构建阶段报错：failed to solve with frontend dockerfile.v0',
    rootCause:
      'Dockerfile 中 COPY/ADD 路径不存在，或构建上下文未包含所需文件；也可能是基础镜像拉取失败。',
    fixGuide:
      '检查 Dockerfile 中 COPY 源路径是否在构建上下文内；确认 .dockerignore 未误排除必要文件；本地 docker build 复现后修正。',
    tags: ['docker', 'build'],
    logPatternStrings: ['failed to solve with frontend dockerfile'],
    confidenceScore: 45,
    verifiedBySme: false,
    relatedPipelines: [
      { pipelineName: 'pipe测试环境部署', taskName: '镜像拉取任务', runNumber: 2 },
      { pipelineName: 'pipe生产环境部署', taskName: '镜像拉取任务', runNumber: 8 },
    ],
    autoDiscoverSignature: 'failed to solve with frontend dockerfile.v0',
    submittedByName: '系统',
    submittedByUsername: 'system',
    submittedAt: '2026-07-07 18:20:11',
    updatedAt: '2026-07-07 18:20:11',
  },
];

let records: PipelineKnowledgeRecord[] = [...seedSystemRecords(), ...INITIAL_CUSTOM_PENDING];

export function listAllKnowledgeRecords(): PipelineKnowledgeRecord[] {
  return [...records];
}

export function listPublishedKnowledgeRecords(): PipelineKnowledgeRecord[] {
  return records.filter((item) => item.status === 'published');
}

export function listPendingKnowledgeRecords(): PipelineKnowledgeRecord[] {
  return records.filter((item) => item.status === 'pending_review');
}

export function getPendingKnowledgeCount(): number {
  return records.filter((item) => item.status === 'pending_review').length;
}

export function getKnowledgeRecordById(id: string): PipelineKnowledgeRecord | undefined {
  return records.find((item) => item.id === id);
}

export function isKnowledgeEditable(record: PipelineKnowledgeRecord): boolean {
  return record.sourceType !== 'system';
}

export function isKnowledgeDeletable(record: PipelineKnowledgeRecord): boolean {
  return record.sourceType !== 'system';
}

export function addCustomKnowledge(input: CustomKnowledgeInput): PipelineKnowledgeRecord {
  const ts = nowString();
  const created: PipelineKnowledgeRecord = {
    id: `custom-${Date.now()}`,
    sourceType: 'custom',
    scenario: input.scenario,
    scenarioLabel: getScenarioLabel(input.scenario),
    status: 'published',
    oneLineDiagnosis: input.oneLineDiagnosis,
    rootCause: input.rootCause,
    fixGuide: input.fixGuide,
    tags: input.tags ?? [],
    logPatternStrings: input.logPatternStrings ?? [],
    confidenceScore: 80,
    verifiedBySme: true,
    submittedByName: CURRENT_USER.displayName,
    submittedByUsername: CURRENT_USER.username,
    submittedAt: ts,
    updatedAt: ts,
  };
  records = [created, ...records];
  return created;
}

export function updateKnowledgeRecord(
  id: string,
  input: CustomKnowledgeInput,
): PipelineKnowledgeRecord | undefined {
  const existing = records.find((item) => item.id === id);
  if (!existing || existing.sourceType === 'system') return undefined;

  const updated: PipelineKnowledgeRecord = {
    ...existing,
    scenario: input.scenario,
    scenarioLabel: getScenarioLabel(input.scenario),
    oneLineDiagnosis: input.oneLineDiagnosis,
    rootCause: input.rootCause,
    fixGuide: input.fixGuide,
    tags: input.tags ?? existing.tags,
    logPatternStrings: input.logPatternStrings ?? existing.logPatternStrings,
    updatedAt: nowString(),
  };
  records = records.map((item) => (item.id === id ? updated : item));
  return updated;
}

export function addUserContribution(input: UserContributionInput): PipelineKnowledgeRecord {
  const ts = nowString();
  const scenario = input.scenario ?? 'generic';
  const created: PipelineKnowledgeRecord = {
    id: `contrib-${Date.now()}`,
    sourceType: 'user_contribution',
    scenario,
    scenarioLabel: input.scenarioLabel ?? getScenarioLabel(scenario),
    status: 'pending_review',
    oneLineDiagnosis: input.problemDescription,
    rootCause: input.rootCause,
    fixGuide: input.solution,
    tags: [],
    logPatternStrings: [],
    confidenceScore: 50,
    verifiedBySme: false,
    relatedPipelines: [input.pipelineRef],
    submittedByName: CURRENT_USER.displayName,
    submittedByUsername: CURRENT_USER.username,
    submittedAt: ts,
    updatedAt: ts,
  };
  records = [created, ...records];
  return created;
}

export function addAutoDiscoveredKnowledge(input: AutoDiscoverInput): PipelineKnowledgeRecord | null {
  const signature = extractAutoDiscoverSignature(input.logExcerpt);
  const incomingPipeline = input.pipelineRef;

  const publishedMatch = records.some(
    (item) =>
      item.status === 'published' &&
      item.scenario === input.scenario &&
      compileLogPatterns(item.logPatternStrings).some((pattern) => pattern.test(input.logExcerpt)),
  );
  if (publishedMatch) return null;

  const existing = records.find(
    (item) =>
      item.sourceType === 'auto_discovered' &&
      item.status === 'pending_review' &&
      item.scenario === input.scenario &&
      item.autoDiscoverSignature === signature,
  );

  if (existing) {
    const relatedPipelines = mergePipelineRef(getKnowledgePipelineRefs(existing), incomingPipeline);
    if (relatedPipelines.length === getKnowledgePipelineRefs(existing).length) {
      return existing;
    }
    const merged = syncPrimaryPipeline(
      { ...existing, updatedAt: nowString() },
      relatedPipelines,
    );
    records = records.map((item) => (item.id === existing.id ? merged : item));
    return merged;
  }

  const ts = nowString();
  const created = syncPrimaryPipeline(
    {
      id: `auto-${Date.now()}`,
      sourceType: 'auto_discovered',
      scenario: input.scenario,
      scenarioLabel: getScenarioLabel(input.scenario),
      status: 'pending_review',
      oneLineDiagnosis: buildAutoDiscoverOneLineDiagnosis(signature),
      rootCause: `日志片段：${signature}\n\n系统未能匹配到已发布的场景知识，请管理员补充根因分析与修复指南后审核入库。`,
      fixGuide:
        '1. 查看完整运行日志，定位首个 ERROR。\n2. 对照场景补充可操作的修复步骤。\n3. 审核通过后条目将用于后续同类失败自动诊断。',
      tags: [input.scenario],
      logPatternStrings: [signature.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 80)],
      confidenceScore: 45,
      verifiedBySme: false,
      autoDiscoverSignature: signature,
      submittedByName: '系统',
      submittedByUsername: 'system',
      submittedAt: ts,
      updatedAt: ts,
    },
    [incomingPipeline],
  );
  records = [created, ...records];
  return created;
}

export function approveKnowledgeRecord(id: string): PipelineKnowledgeRecord | undefined {
  records = records.map((item) =>
    item.id === id && item.status === 'pending_review'
      ? applyReviewMeta({
          ...item,
          status: 'published',
          verifiedBySme: true,
          confidenceScore: Math.max(item.confidenceScore, 75),
        })
      : item,
  );
  return records.find((item) => item.id === id);
}

export function rejectKnowledgeRecord(id: string): PipelineKnowledgeRecord | undefined {
  records = records.map((item) =>
    item.id === id && item.status === 'pending_review'
      ? applyReviewMeta({
          ...item,
          status: 'rejected',
        })
      : item,
  );
  return records.find((item) => item.id === id);
}

export function deleteKnowledgeRecord(id: string): boolean {
  const target = records.find((item) => item.id === id);
  if (!target || target.sourceType === 'system') return false;
  records = records.filter((item) => item.id !== id);
  return true;
}

export function batchApproveKnowledgeRecords(ids: string[]): number {
  const idSet = new Set(ids);
  let count = 0;
  records = records.map((item) => {
    if (!idSet.has(item.id) || item.status !== 'pending_review') return item;
    count += 1;
    return applyReviewMeta({
      ...item,
      status: 'published' as const,
      verifiedBySme: true,
      confidenceScore: Math.max(item.confidenceScore, 75),
    });
  });
  return count;
}

export function batchRejectKnowledgeRecords(ids: string[]): number {
  const idSet = new Set(ids);
  let count = 0;
  records = records.map((item) => {
    if (!idSet.has(item.id) || item.status !== 'pending_review') return item;
    count += 1;
    return applyReviewMeta({
      ...item,
      status: 'rejected' as const,
    });
  });
  return count;
}

export function batchDeleteKnowledgeRecords(ids: string[]): number {
  const idSet = new Set(ids);
  const before = records.length;
  records = records.filter((item) => !(idSet.has(item.id) && item.sourceType !== 'system'));
  return before - records.length;
}
