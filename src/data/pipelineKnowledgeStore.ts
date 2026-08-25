import { TROUBLESHOOT_KNOWLEDGE_ITEMS } from './mockTroubleshootKnowledge';
import type { TroubleshootScenario } from './mockTroubleshootKnowledge';
import { CURRENT_USER } from './mockCurrentUser';
import { PLUGINS, type PluginItem } from './mockPlugins';
import {
  compileLogPatterns,
  extractAutoDiscoverSignature,
  formatKnowledgePipelineLabel,
  getScenarioLabel,
  mapPluginToTroubleshootScenario,
  resolveKnowledgePlugin,
} from '../utils/troubleshootKnowledgeUtils';

export type KnowledgeSourceType = 'system' | 'custom' | 'auto_discovered' | 'user_contribution';
export type KnowledgeStatus = 'published' | 'pending_review' | 'rejected';

export interface KnowledgePipelineRef {
  pipelineName: string;
  taskName: string;
  runNumber: number;
}

/** 0904迭代：知识版本快照 */
export interface KnowledgeVersion {
  versionNumber: number;
  modifiedBy: string;
  modifiedByUsername: string;
  modifiedAt: string;
  action: string;
  snapshot: {
    scenarioLabel: string;
    pluginIdentifier?: string;
    oneLineDiagnosis: string;
    rootCause: string;
    fixGuide: string;
  };
}

export interface PipelineKnowledgeRecord {
  id: string;
  sourceType: KnowledgeSourceType;
  scenario: TroubleshootScenario;
  /** 场景展示名（任务名 / 自定义输入） */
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
  /** 类型：关联插件，用于 AI 排错按插件过滤匹配 */
  pluginId?: string;
  pluginName?: string;
  pluginIdentifier?: string;
  /** 关联流水线（含合并后的多条） */
  relatedPipelines?: KnowledgePipelineRef[];
  autoDiscoverSignature?: string;
  submittedByName?: string;
  submittedByUsername?: string;
  submittedAt?: string;
  reviewedByName?: string;
  reviewedByUsername?: string;
  reviewedAt?: string;
  /** 审批意见 */
  reviewOpinion?: string;
  updatedAt?: string;
  /** 0904迭代：版本历史 */
  versions?: KnowledgeVersion[];
}

export interface CustomKnowledgeInput {
  /** 场景名称（自由输入，通常对应任务名） */
  scenarioLabel: string;
  /** 类型：插件 id */
  pluginId: string;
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
  pluginId?: string;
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

function applyReviewMeta<T extends PipelineKnowledgeRecord>(
  item: T,
  reviewOpinion?: string,
): T {
  return {
    ...item,
    reviewedByName: CURRENT_USER.displayName,
    reviewedByUsername: CURRENT_USER.username,
    reviewedAt: nowString(),
    updatedAt: nowString(),
    reviewOpinion: reviewOpinion?.trim() || item.reviewOpinion,
  };
}

function buildAutoDiscoverOneLineDiagnosis(signature: string): string {
  return signature.startsWith('未命中已有知识：')
    ? signature
    : `未命中已有知识：${signature}`;
}

function seedSystemRecords(): PipelineKnowledgeRecord[] {
  return TROUBLESHOOT_KNOWLEDGE_ITEMS.map((item) => {
    const plugin = resolveDefaultPluginForScenario(item.scenario);
    return {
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
      pluginId: plugin?.id,
      pluginName: plugin?.name,
      pluginIdentifier: plugin?.identifier,
      updatedAt: '2026-01-01 00:00:00',
    };
  });
}

function resolveDefaultPluginForScenario(scenario: TroubleshootScenario): PluginItem | undefined {
  const byIdentifier: Partial<Record<TroubleshootScenario, string>> = {
    'maven-compile': 'maven_build',
    'maven-test': 'unit_test',
    'npm-install': 'npm_build',
    'artifact-upload': 'artifact_promotion',
    'agent-offline': 'shell_script',
    'git-clone': 'shell_script',
    generic: 'maven_build',
  };
  const identifier = byIdentifier[scenario];
  return identifier ? PLUGINS.find((item) => item.identifier === identifier) : undefined;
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
    submittedByName: '赵婷',
    submittedByUsername: 'zhaoting',
    submittedAt: '2026-05-26 15:40:00',
    updatedAt: '2026-05-26 15:40:00',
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
    submittedByName: '李昊',
    submittedByUsername: 'lihao',
    submittedAt: '2026-05-25 11:20:00',
    updatedAt: '2026-05-25 11:20:00',
  },
  {
    id: 'contrib-003',
    sourceType: 'user_contribution',
    scenario: 'artifact-upload',
    scenarioLabel: '制品发布',
    status: 'pending_review',
    oneLineDiagnosis: '灰度发布阶段制品库返回 401，流水线无法完成镜像推送。',
    rootCause: '制品库 Token 过期，或 settings 中 server id 与仓库配置不一致。',
    fixGuide: '更新凭证并核对 distributionManagement 与 settings.xml 的 server id 一致后重试。',
    tags: ['artifact', 'auth'],
    logPatternStrings: ['401 Unauthorized'],
    confidenceScore: 50,
    verifiedBySme: false,
    relatedPipelines: [
      { pipelineName: 'Pipe_灰度发布', taskName: '镜像推送', runNumber: 66 },
    ],
    submittedByName: '王倩',
    submittedByUsername: 'wangqian',
    submittedAt: '2026-05-24 09:12:00',
    updatedAt: '2026-05-24 09:12:00',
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
    submittedAt: '2026-05-23 18:20:11',
    updatedAt: '2026-05-23 18:20:11',
  },
  {
    id: 'contrib-004',
    sourceType: 'user_contribution',
    scenario: 'maven-test',
    scenarioLabel: 'Maven 单元测试',
    status: 'pending_review',
    oneLineDiagnosis: '接口用例执行失败，Surefire 报告显示断言与实际响应不一致。',
    rootCause: '接口契约变更后测试未同步更新，或测试环境依赖数据未就绪。',
    fixGuide: '对照最新接口文档更新断言；补充测试数据初始化后再执行 mvn test。',
    tags: ['test', 'api'],
    logPatternStrings: ['AssertionError|Tests run:'],
    confidenceScore: 50,
    verifiedBySme: false,
    relatedPipelines: [
      { pipelineName: 'Pipe_接口回归', taskName: '接口用例', runNumber: 301 },
    ],
    submittedByName: '陈晨',
    submittedByUsername: 'chenchen',
    submittedAt: '2026-05-22 16:05:00',
    updatedAt: '2026-05-22 16:05:00',
  },
];

/** 0904迭代：预置一条带版本历史的已发布自定义知识，用于演示版本管理入口 */
const INITIAL_PUBLISHED_WITH_VERSIONS: PipelineKnowledgeRecord = {
  id: 'custom-versioned-001',
  sourceType: 'custom',
  scenario: 'maven-compile',
  scenarioLabel: 'Maven 编译依赖冲突',
  status: 'published',
  oneLineDiagnosis: 'Maven 编译时报错 dependency conflict: com.google.guava:guava 版本不一致导致 NoSuchMethodError。',
  rootCause: '多个子模块引入了 guava 不同版本（20.0 / 31.1-jre），Maven 仲裁选择了低版本，高版本 API 缺失。',
  fixGuide: '在父 POM 的 <dependencyManagement> 中统一锁定 guava 版本为 31.1-jre；执行 mvn dependency:tree -Dverbose 确认无冲突后重新构建。',
  tags: ['maven', 'dependency'],
  logPatternStrings: ['NoSuchMethodError', 'dependency conflict'],
  confidenceScore: 85,
  verifiedBySme: true,
  pluginIdentifier: 'maven_build',
  submittedByName: 'osc-admin',
  submittedByUsername: 'osc-admin',
  submittedAt: '2026-06-01 10:00:00',
  updatedAt: '2026-08-15 14:30:00',
  versions: [
    {
      versionNumber: 1,
      modifiedBy: 'osc-admin',
      modifiedByUsername: 'osc-admin',
      modifiedAt: '2026-06-01 10:00:00',
      action: '审核通过首次发布',
      snapshot: {
        scenarioLabel: 'Maven 编译依赖冲突',
        pluginIdentifier: 'maven_build',
        oneLineDiagnosis: 'Maven 编译时报错 dependency conflict，guava 版本不一致。',
        rootCause: '多个子模块引入了 guava 不同版本，Maven 仲裁选择了低版本。',
        fixGuide: '在父 POM 中统一锁定 guava 版本。',
      },
    },
    {
      versionNumber: 2,
      modifiedBy: '张三',
      modifiedByUsername: 'zhangsan',
      modifiedAt: '2026-07-10 16:20:00',
      action: '编辑保存',
      snapshot: {
        scenarioLabel: 'Maven 编译依赖冲突',
        pluginIdentifier: 'maven_build',
        oneLineDiagnosis: 'Maven 编译时报错 dependency conflict: com.google.guava:guava 版本不一致导致 NoSuchMethodError。',
        rootCause: '多个子模块引入了 guava 不同版本（20.0 / 31.1-jre），Maven 仲裁选择了低版本，高版本 API 缺失。',
        fixGuide: '在父 POM 的 <dependencyManagement> 中统一锁定 guava 版本为 31.1-jre；执行 mvn dependency:tree 确认无冲突。',
      },
    },
    {
      versionNumber: 3,
      modifiedBy: 'osc-admin',
      modifiedByUsername: 'osc-admin',
      modifiedAt: '2026-08-15 14:30:00',
      action: '编辑保存',
      snapshot: {
        scenarioLabel: 'Maven 编译依赖冲突',
        pluginIdentifier: 'maven_build',
        oneLineDiagnosis: 'Maven 编译时报错 dependency conflict: com.google.guava:guava 版本不一致导致 NoSuchMethodError。',
        rootCause: '多个子模块引入了 guava 不同版本（20.0 / 31.1-jre），Maven 仲裁选择了低版本，高版本 API 缺失。',
        fixGuide: '在父 POM 的 <dependencyManagement> 中统一锁定 guava 版本为 31.1-jre；执行 mvn dependency:tree -Dverbose 确认无冲突后重新构建。',
      },
    },
  ],
};

let records: PipelineKnowledgeRecord[] = [
  ...seedSystemRecords(),
  ...INITIAL_CUSTOM_PENDING.map((item) => {
    const plugin = resolveDefaultPluginForScenario(item.scenario);
    return {
      ...item,
      pluginId: plugin?.id,
      pluginName: plugin?.name,
      pluginIdentifier: plugin?.identifier,
    };
  }),
  INITIAL_PUBLISHED_WITH_VERSIONS,
];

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
  const plugin = resolveKnowledgePlugin(input.pluginId);
  const scenario = mapPluginToTroubleshootScenario(plugin);
  const created: PipelineKnowledgeRecord = {
    id: `custom-${Date.now()}`,
    sourceType: 'custom',
    scenario,
    scenarioLabel: input.scenarioLabel.trim(),
    status: 'published',
    oneLineDiagnosis: input.oneLineDiagnosis,
    rootCause: input.rootCause,
    fixGuide: input.fixGuide,
    tags: input.tags ?? [],
    logPatternStrings: input.logPatternStrings ?? [],
    confidenceScore: 80,
    verifiedBySme: true,
    pluginId: plugin?.id,
    pluginName: plugin?.name,
    pluginIdentifier: plugin?.identifier,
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

  // 0904迭代：已发布记录保存时自动创建版本快照
  if (existing.status === 'published') {
    createKnowledgeVersion(id, '编辑保存');
  }

  const plugin = resolveKnowledgePlugin(input.pluginId);
  const scenario = mapPluginToTroubleshootScenario(plugin);
  const updated: PipelineKnowledgeRecord = {
    ...existing,
    scenario,
    scenarioLabel: input.scenarioLabel.trim(),
    oneLineDiagnosis: input.oneLineDiagnosis,
    rootCause: input.rootCause,
    fixGuide: input.fixGuide,
    tags: input.tags ?? existing.tags,
    logPatternStrings: input.logPatternStrings ?? existing.logPatternStrings,
    pluginId: plugin?.id,
    pluginName: plugin?.name,
    pluginIdentifier: plugin?.identifier,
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
  const plugin = resolveKnowledgePlugin(input.pluginId);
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
      pluginId: plugin?.id,
      pluginName: plugin?.name,
      pluginIdentifier: plugin?.identifier,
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

export function approveKnowledgeRecord(
  id: string,
  reviewOpinion?: string,
): PipelineKnowledgeRecord | undefined {
  records = records.map((item) =>
    item.id === id && item.status === 'pending_review'
      ? applyReviewMeta(
          {
            ...item,
            status: 'published',
            verifiedBySme: true,
            confidenceScore: Math.max(item.confidenceScore, 75),
          },
          reviewOpinion,
        )
      : item,
  );
  return records.find((item) => item.id === id);
}

export function rejectKnowledgeRecord(
  id: string,
  reviewOpinion?: string,
): PipelineKnowledgeRecord | undefined {
  records = records.map((item) =>
    item.id === id && item.status === 'pending_review'
      ? applyReviewMeta(
          {
            ...item,
            status: 'rejected',
          },
          reviewOpinion,
        )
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

// ===== 0904迭代：版本管理 =====

/** 为已发布记录创建版本快照（保存前调用） */
export function createKnowledgeVersion(
  recordId: string,
  action: string = '编辑保存',
): KnowledgeVersion | undefined {
  const record = records.find((item) => item.id === recordId);
  if (!record || record.status !== 'published') return undefined;

  const existingVersions = record.versions ?? [];
  const nextVersion = existingVersions.length > 0
    ? Math.max(...existingVersions.map((v) => v.versionNumber)) + 1
    : 1;

  const version: KnowledgeVersion = {
    versionNumber: nextVersion,
    modifiedBy: CURRENT_USER.displayName,
    modifiedByUsername: CURRENT_USER.username,
    modifiedAt: nowString(),
    action,
    snapshot: {
      scenarioLabel: record.scenarioLabel,
      pluginIdentifier: record.pluginIdentifier,
      oneLineDiagnosis: record.oneLineDiagnosis,
      rootCause: record.rootCause,
      fixGuide: record.fixGuide,
    },
  };

  records = records.map((item) =>
    item.id === recordId
      ? { ...item, versions: [...existingVersions, version] }
      : item,
  );
  return version;
}

/** 获取知识记录的全部版本 */
export function getKnowledgeVersions(recordId: string): KnowledgeVersion[] {
  const record = records.find((item) => item.id === recordId);
  return record?.versions ?? [];
}

/** 获取指定版本快照 */
export function getKnowledgeVersionSnapshot(
  recordId: string,
  versionNumber: number,
): KnowledgeVersion | undefined {
  const versions = getKnowledgeVersions(recordId);
  return versions.find((v) => v.versionNumber === versionNumber);
}
