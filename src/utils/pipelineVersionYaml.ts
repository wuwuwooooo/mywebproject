import { parse, stringify } from 'yaml';
import type { NotifyMethod, NotifyTargetType, PipelineItem } from '../data/mockPipelines';
import { notifyMethodValuesOf } from '../data/mockPipelineAdvancedConfig';
import type { PipelineChangeItem, PipelineVersionItem } from '../data/mockPipelineVersions';
import { DEFAULT_STAGE_TRIGGER, type StageExecutionMode } from '../data/mockPipelineOrchestration';
import { DEFAULT_PIPELINE_ADVANCED_CONFIG } from '../data/mockPipelineAdvancedConfig';
import {
  DEFAULT_PIPELINE_GLOBAL_VARIABLES,
  ENCRYPTED_VALUE_MASK,
  type PipelineGlobalVariable,
  type PipelineGlobalVariableType,
} from '../data/mockPipelineGlobalVariables';
import { buildCredentialRef, buildSecretRef } from './pipelineVariablesYaml';

/**
 * 版本记录 → YAML 快照
 *
 * 「版本记录」的「修改内容」以 YAML 形态对比上一次版本，因此需要把每个版本还原成
 * 一份 YAML 文本。做法：
 * 1. 以当前流水线结构为底，先把「后续版本新增」的阶段 / 任务摘掉，得到最早版本的编排雏形；
 * 2. 把所有 modified 变更的 before 值写进底稿（即最早版本的取值）；
 * 3. 按版本从旧到新重放变更（新增→补节点、删除→摘节点、修改→写 after 值），
 *    每重放一版渲染一次 YAML，前一版渲染结果即本版本的 diff 基线。
 *
 * 这样不需要在数据层为每个版本额外存 YAML，变更记录仍是唯一事实来源。
 */

interface JobDoc {
  name: string;
  plugin?: string;
  /** 插件版本（YAML 里是 `plugin: IDENTIFIER@VERSION`，拆开存是为了变更对比时能区分） */
  pluginVersion?: string;
  image?: string;
  timeout?: number;
  retries?: number;
  dependsOn?: string[];
  /** 执行命令（脚本类任务的 command 段） */
  command?: string;
  /** 质量门禁 */
  qualityGate?: boolean;
  /** 任务类型 */
  taskType?: string;
  /* ── 以下取自流水线当前 YAML，重放时整体沿用（不会被某条变更单独改写） ── */
  /** 插件表单填写的值（YAML 里的 with 段） */
  withValues?: Record<string, string | string[] | boolean>;
  /** 失败处理：阻断 / 不阻断 */
  failureStrategy?: 'abort' | 'ignore';
  /** 执行条件表达式 */
  runCondition?: string;
  /** 跳过本任务 */
  skip?: boolean;
  /** 超时开关关闭（timeout: 0 的显式写法） */
  timeoutDisabled?: boolean;
  /** 重试间隔（秒） */
  retryInterval?: number;
  /** 执行节点架构 */
  arch?: string;
  /** 资源规格 */
  resourceSpec?: string;
  /** 构建缓存 */
  cache?: { enabled: boolean; scope?: string; paths?: string[] };
  /** 任务级通知：纯自定义，只认运行态四个场景 */
  notify?: {
    enabled: boolean;
    onEvents?: string[];
    methods?: NotifyMethod[];
    target?: string;
    members?: string[];
    groupRobotKind?: string;
    groupWebhook?: string;
    content?: string;
  };
}

interface StageDoc {
  name: string;
  executionMode: StageExecutionMode;
  jobs: Record<string, JobDoc>;
  /** 阶段参数：本阶段内新增 / 覆盖的变量 */
  params?: { key: string; value: string }[];
  /** 触发策略（缺省按平台默认） */
  trigger?: { auto: boolean; manual: boolean };
  /** 跳过本阶段 */
  skip?: boolean;
  /** 执行条件表达式 */
  runCondition?: string;
  /** 与前一个阶段的关系：serial 默认不写，parallel 显式声明 */
  linkMode?: StageExecutionMode;
  /** 需要人工审批才能通过 */
  needsApproval?: boolean;
}

interface SourceDoc {
  repo: string;
  branch: string;
  trigger?: string;
}

interface DocState {
  pipelineName: string;
  sources: Record<string, SourceDoc>;
  /**
   * 全局参数：按参数名索引的完整定义。
   *
   * 为什么不再只存「名称 → 值」：版本页要回答的是「这个版本当时参数是怎么配的」，
   * 只有名称和值答不出类型、必填、是否运行参数。重放时变更记录改的是取值，
   * 其余字段沿用种子里的定义。
   */
  variables: Record<string, PipelineVersionVariable>;
  stages: Record<string, StageDoc>;
  /** 平台侧运行控制（不在 YAML 里，但属于版本配置的一部分） */
  run: {
    cron: string;
    webhookUrl: string;
    concurrency: number;
    timeoutMinutes: number;
    templateAutoSync: boolean;
    templateId?: string;
  };
  /** 通知规则：按 id 索引，重放时增删改 */
  notifyRules: Record<string, VersionNotifyRule>;
  /**
   * 通知的当前取值快照。
   * 「新增一条通知」这条变更只记了名称，而早期版本里这条通知的其它字段
   * 并没有被单独记录；从这份种子取真实取值，避免重放出空场景 / 空内容的通知。
   */
  notifySeed: Record<string, VersionNotifyRule>;
  /**
   * 阶段 / 任务的完整配置种子（按名称索引）。
   *
   * 重放时「后续版本才新增」的阶段与任务会先被摘掉、轮到那一版再补回来。
   * 变更记录里只记了名称，光靠它补回来会只剩一个空壳 —— 参数、触发策略、
   * 命令、插件表单值全丢。补回时从这份种子取配置。
   */
  stageSeed: Record<string, StageDoc>;
  /** 任务种子：键是 `阶段名/任务名` */
  jobSeed: Record<string, JobDoc>;
  /**
   * 阶段名 → 它在 YAML 里的原始键（如 构建 → build）。
   *
   * 重放时所有阶段 / 任务都会先被摘掉、再按版本逐条补回，补回那一刻只剩名字。
   * 若按名字现推 key，中文名会被规范化成 `stage_1` 这类占位键，
   * 而 `dependsOn` 引用的是原始 YAML 键 —— 两边对不上，依赖链就整条断掉。
   * 因此把原始键存下来，补回时照原样还原。
   */
  stageKeySeed: Record<string, string>;
  /** `阶段名/任务名` → 任务在 YAML 里的原始键（如 单元测试 → unit_test） */
  jobKeySeed: Record<string, string>;
  /**
   * `阶段名/任务名` → 任务在阶段内的原始次序。
   *
   * 任务集合用对象存，删掉再补回会排到末尾。重放时每个任务都会先被摘掉、
   * 再按版本逐条补回，于是「灰度发布 → 全量发布」这类先后关系会被打乱成
   * 「全量发布 → 灰度发布」—— 而 `dependsOn` 写的还是灰度在前，两处自相矛盾。
   * 按这份原序重排，补回多少次都保持阶段内的真实次序。
   */
  jobOrderSeed: Record<string, number>;
}

/** 一条通知规则在某个版本里的形态 */
export interface VersionNotifyRule {
  id: string;
  name: string;
  enabled: boolean;
  /** 通知场景：编辑 / 成功 / 失败 / 取消 */
  scenes: string[];
  /** 通知方式：站内信 / 飞书 / 微信 / 邮箱；通知到群时为空 */
  methods: NotifyMethod[];
  targetType: NotifyTargetType;
  targetIds: string[];
  /** 通知到群时的群机器人 Webhook 地址 */
  groupWebhook?: string;
  content: string;
}

/**
 * 一个版本里的一个全局参数。
 *
 * 不只给「名称 + 值」：类型、是否必填、是否为运行参数、是否加密、选项来源
 * 都是参数配置的一部分 —— 只显示名称和值，等于让人以为这些设置当年不存在。
 * 取值口径与配置页「参数设计」表格一致。
 */
export interface PipelineVersionVariable {
  name: string;
  /** 参数类型：文本 / 多行文本 / 单选 / 多选 / 凭证 */
  type: PipelineGlobalVariableType;
  /** 必填 */
  required: boolean;
  /**
   * 是否为运行参数。
   * 凭证类型恒为可覆盖（取值在运行弹窗里按人切换），不看这个开关 ——
   * 与 `pipelineGlobalVariableUtils` 的判定口径保持一致。
   */
  runtimeParam: boolean;
  /** 默认值；加密参数显示占位掩码，不出现明文 */
  value: string;
  /** 是否加密存储 */
  encrypted: boolean;
  description?: string;
  /** 单选 / 多选的选项来源 */
  optionSource?: 'manual' | 'api';
  /** 选项个数，单选多选才有；只报数量，不铺开整张选项表 */
  optionCount?: number;
}

/**
 * 一个版本的完整配置（结构化）。
 *
 * 之所以不直接拿 YAML 当唯一真相：通知、并发、超时这些是平台侧设置，
 * 写不进 `.gitee-pipe.yml`，但用户看「某版本的配置」时必须能看到它们。
 */
export interface PipelineVersionConfig {
  /** 基础信息 */
  basic: {
    name: string;
    groupName: string;
    sourceRepo: string;
    sourceBranch: string;
    /** 触发方式文案，如「手动触发」「代码提交」 */
    triggerInfo: string;
    /** 触发规则，来自 YAML 的 source.trigger */
    triggerRule?: string;
  };
  /** 全局参数 */
  variables: PipelineVersionVariable[];
  /** 流程编排 */
  stages: PipelineVersionStage[];
  /** 触发与运行 */
  run: {
    cron: string;
    webhookUrl: string;
    concurrency: number;
    timeoutMinutes: number;
    /** 模板自动同步 */
    templateAutoSync: boolean;
    templateId?: string;
  };
  /** 通知及高级配置 */
  notifyRules: VersionNotifyRule[];
}

/**
 * 一个版本里的一个阶段。
 *
 * 阶段 / 任务的字段口径与「阶段配置」「任务配置」两个抽屉保持一致 ——
 * 版本记录里点进去看到的就是当时那份配置，少一个字段就会让人怀疑
 * 「这个版本到底是不是运行用的那一版」。
 */
export interface PipelineVersionStage {
  id: string;
  name: string;
  /** 阶段内任务的编排方式。画布上不再展示它，但抽屉里要说清怎么跑 */
  executionMode: StageExecutionMode;
  /** 与前一个阶段的关系（首个阶段不生效） */
  linkMode?: StageExecutionMode;
  params: { key: string; value: string }[];
  trigger: { auto: boolean; manual: boolean };
  /** 跳过本阶段 */
  skipped?: boolean;
  /** 执行条件表达式 */
  runCondition?: string;
  /** 需要人工审批 */
  needsApproval?: boolean;
  jobs: PipelineVersionJob[];
}

/** 一个版本里的一个任务 */
export interface PipelineVersionJob {
  id: string;
  name: string;
  /** 插件标识（不带版本后缀） */
  plugin?: string;
  /** 插件版本，与 plugin 合成 `IDENTIFIER@VERSION` 展示 */
  pluginVersion?: string;
  image?: string;
  timeout?: number;
  retries?: number;
  dependsOn?: string[];
  command?: string;
  /** 任务类型 */
  taskType?: string;
  /** 质量门禁 */
  qualityGate?: boolean;
  /** 插件表单填写的值 */
  withValues?: Record<string, string | string[] | boolean>;
  /** 失败处理 */
  failureStrategy?: 'abort' | 'ignore';
  /** 执行条件表达式 */
  runCondition?: string;
  /** 跳过本任务 */
  skipped?: boolean;
  /** 「超时终止」开关是否打开（关闭时任务不限时长） */
  timeoutDisabled?: boolean;
  /** 重试间隔（秒） */
  retryInterval?: number;
  /** 执行节点架构 */
  arch?: string;
  /** 资源规格 */
  resourceSpec?: string;
  cache?: { enabled: boolean; scope?: string; paths?: string[] };
  notify?: {
    enabled: boolean;
    onEvents?: string[];
    methods?: NotifyMethod[];
    target?: string;
    members?: string[];
    groupRobotKind?: string;
    groupWebhook?: string;
    content?: string;
  };
}

export interface PipelineVersionYamlSnapshot {
  /** 该版本的完整 YAML；两版对比时各取一份做逐行 diff */
  yaml: string;
  /** 只含流程编排（stages）的 YAML，供版本对比聚焦编排差异 */
  stagesYaml: string;
  /** 该版本的结构化配置，供「配置详情」逐块展示 */
  config: PipelineVersionConfig;
}

/** 变更字段 → YAML 任务属性 */
const FIELD_YAML_KEY: Record<string, 'image' | 'timeout' | 'retries' | 'plugin'> = {
  运行镜像: 'image',
  超时时间: 'timeout',
  失败重试: 'retries',
  使用插件: 'plugin',
};

function splitSourceInfo(sourceInfo: string): { repo: string; branch: string } {
  const [repo, branch] = sourceInfo.split('·').map((part) => part.trim());
  return {
    repo: repo && repo !== '-' ? repo : 'demo-repo',
    branch: branch && branch !== '-' ? branch : 'master',
  };
}

function slugifyId(raw: string, fallback: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return /^[a-z]/.test(cleaned) ? cleaned : fallback;
}

/** 从「阶段「构建」」这类 scope 文案取对象名 */
function parseScopeName(scope?: string): string | undefined {
  if (!scope) return undefined;
  return scope.match(/「([^」]+)」/)?.[1];
}

function toYamlValue(field: string | undefined, raw?: string): string | number | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (field === '超时时间') {
    const num = raw.match(/\d+/);
    return num ? Number(num[0]) : raw;
  }
  if (field === '失败重试') {
    if (raw.includes('不重试')) return 0;
    const num = raw.match(/\d+/);
    return num ? Number(num[0]) : 0;
  }
  // 「prod（文本，必填）」→ prod
  return raw.replace(/（[^）]*）/g, '').trim();
}

function toExecutionMode(raw?: string): StageExecutionMode | undefined {
  if (!raw) return undefined;
  if (raw.includes('串行')) return 'serial';
  if (raw.includes('并行')) return 'parallel';
  return undefined;
}

function findStage(state: DocState, stageName?: string): StageDoc | undefined {
  if (!stageName) return undefined;
  return Object.values(state.stages).find((stage) => stage.name === stageName);
}

function ensureStage(state: DocState, stageName: string): StageDoc {
  const hit = findStage(state, stageName);
  if (hit) return hit;
  /*
   * 补回被摘掉的阶段时优先用种子里的完整配置（参数 / 触发策略 / 跳过 / 执行条件），
   * 否则重放出来的这个阶段只剩名字，抽屉里一片空。
   */
  const seed = state.stageSeed[stageName];
  const stage: StageDoc = seed
    ? { ...seed, jobs: {} }
    : { name: stageName, executionMode: 'serial', jobs: {} };
  /*
   * 键必须还原成 YAML 里的原始键，不能按名字现推：
   * 中文阶段名规范化后只剩占位键（stage_1），而 `dependsOn` 引用的是原始键，
   * 对不上就整条依赖链断开。种子缺失时才退回占位键。
   */
  const key = state.stageKeySeed[stageName] ?? slugifyId(stageName, `stage_${Object.keys(state.stages).length + 1}`);
  state.stages[key] = stage;
  return stage;
}

function ensureJob(state: DocState, stageName: string | undefined, jobName: string): JobDoc {
  const stage = ensureStage(state, stageName ?? '默认阶段');
  const hitEntry = Object.entries(stage.jobs).find(([, job]) => job.name === jobName);
  if (hitEntry) return hitEntry[1];
  const seed = state.jobSeed[`${stage.name}/${jobName}`];
  const job: JobDoc = seed ? { ...seed } : { name: jobName, plugin: 'BUILTIN_SCRIPT' };
  /*
   * 同 ensureStage：键还原成 YAML 原始键。任务名多为中文，
   * 现推的键会退化成 `job_2`，而 `dependsOn` 写的是 `compile` 这类原始键 ——
   * 版本页的依赖链正是靠这个键匹配的，错了就一条链都聚不起来。
   */
  const key = state.jobKeySeed[`${stage.name}/${jobName}`] ?? slugifyId(jobName, `job_${Object.keys(stage.jobs).length + 1}`);
  stage.jobs[key] = job;
  reorderJobs(state, stage);
  return job;
}

/**
 * 按原始次序重排阶段内的任务。
 *
 * 任务集合是普通对象，删掉再补回会排到末尾，阶段内的先后关系就乱了 ——
 * 「灰度发布 → 全量发布」会被读成「全量发布 → 灰度发布」，
 * 与 `dependsOn` 自己写的方向相反，编排区看起来像依赖写错了。
 * 每次补回后按原序重排一遍，顺序就与 YAML 里的一致。
 */
function reorderJobs(state: DocState, stage: StageDoc): void {
  const ordered = Object.entries(stage.jobs).sort(([keyA, jobA], [keyB, jobB]) => {
    const orderA = state.jobOrderSeed[`${stage.name}/${jobA.name}`];
    const orderB = state.jobOrderSeed[`${stage.name}/${jobB.name}`];
    // 找不到原序的（历史补回的空壳）按当前顺序排，别打乱它们
    if (orderA === undefined && orderB === undefined) return 0;
    if (orderA === undefined) return 1;
    if (orderB === undefined) return -1;
    return orderA - orderB || (keyA < keyB ? -1 : 1);
  });
  stage.jobs = Object.fromEntries(ordered);
}

function removeJob(state: DocState, stageName: string | undefined, jobName: string): void {
  const stage = findStage(state, stageName);
  if (!stage) return;
  const entry = Object.entries(stage.jobs).find(([, job]) => job.name === jobName);
  if (entry) delete stage.jobs[entry[0]];
}

function removeStage(state: DocState, stageName: string): void {
  const entry = Object.entries(state.stages).find(([, stage]) => stage.name === stageName);
  if (entry) delete state.stages[entry[0]];
}

/** 变更对象此刻是否存在（修改类变更不能凭空创建对象） */

/**
 * 流水线当前 YAML 里的阶段 / 任务细节。
 *
 * 版本变更记录只记「改了什么」，不记「本来就有什么」——命令、插件表单值、
 * 触发与运行策略这些没人改过的字段，只能从当前 YAML 里取。
 * 取不到（这条流水线没有 yamlContent）时返回空表，由调用侧兜底默认值。
 */
interface PipelineYamlDetail {
  stages: Record<string, Record<string, unknown>>;
  jobs: Record<string, Record<string, unknown>>;
}

function readYamlDetail(pipeline: PipelineItem): PipelineYamlDetail {
  const text = pipeline.yamlContent;
  if (!text) return { stages: {}, jobs: {} };
  let doc: Record<string, unknown> | null = null;
  try {
    doc = parse(text) as Record<string, unknown> | null;
  } catch {
    return { stages: {}, jobs: {} };
  }
  const rawStages = doc?.stages;
  if (!rawStages || typeof rawStages !== 'object' || Array.isArray(rawStages)) {
    return { stages: {}, jobs: {} };
  }
  const stages: Record<string, Record<string, unknown>> = {};
  const jobs: Record<string, Record<string, unknown>> = {};
  for (const [stageKey, stage] of Object.entries(rawStages as Record<string, unknown>)) {
    if (!stage || typeof stage !== 'object' || Array.isArray(stage)) continue;
    const stageDoc = stage as Record<string, unknown>;
    stages[stageKey] = stageDoc;
    const stageJobs = stageDoc.jobs;
    if (!stageJobs || typeof stageJobs !== 'object' || Array.isArray(stageJobs)) continue;
    for (const [jobKey, job] of Object.entries(stageJobs as Record<string, unknown>)) {
      if (!job || typeof job !== 'object' || Array.isArray(job)) continue;
      jobs[`${stageKey}/${jobKey}`] = job as Record<string, unknown>;
    }
  }
  return { stages, jobs };
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' ? value : undefined;
}

/** 任务卡片 / 抽屉里的插件标识：YAML 里可能带 `@v1.0.0` 版本后缀 */
function splitPluginRef(ref?: string): { plugin?: string; version?: string } {
  if (!ref) return {};
  const at = ref.lastIndexOf('@');
  if (at <= 0) return { plugin: ref };
  return { plugin: ref.slice(0, at), version: ref.slice(at + 1) };
}

/**
 * 阶段内任务的编排方式。
 *
 * 判据与编排画布一致：显式写了 `executionMode` 就用它，
 * 没写时「任务之间有 dependsOn 串联」视为串行，否则并行。
 */
function readStageExecutionMode(stageYaml: Record<string, unknown>, jobs: Record<string, JobDoc>) {
  if (stageYaml.executionMode === 'serial' || stageYaml.executionMode === 'parallel') {
    return stageYaml.executionMode;
  }
  return Object.values(jobs).some((job) => job.dependsOn?.length) ? 'serial' : 'parallel';
}

/** 以当前流水线结构为底稿（含阶段 / 任务 / 源），供版本重放使用 */
function createInitialState(pipeline: PipelineItem): DocState {
  const { repo, branch } = splitSourceInfo(pipeline.sourceInfo);
  const advanced = pipeline.advancedConfig ?? DEFAULT_PIPELINE_ADVANCED_CONFIG;
  const stages: Record<string, StageDoc> = {};
  const detail = readYamlDetail(pipeline);
  /** 阶段名 → 原始 YAML 键、`阶段名/任务名` → 原始 YAML 键，供重放补回时还原 */
  const stageKeySeed: Record<string, string> = {};
  const jobKeySeed: Record<string, string> = {};
  const jobOrderSeed: Record<string, number> = {};

  pipeline.stages.forEach((stage) => {
    const stageKey = slugifyId(stage.id, slugifyId(stage.name, 'stage'));
    const stageYaml = detail.stages[stage.id] ?? detail.stages[stageKey] ?? {};
    const jobs: Record<string, JobDoc> = {};
    /*
     * 阶段键优先取 YAML 里的原文：`pipeline.stages`（列表摘要）的 id 是页面自己的
     * 稳定性标识，跟 YAML 的键不一定同名；`dependsOn` 认的是 YAML 键。
     */
    const resolvedStageKey = detail.stages[stage.id]
      ? stage.id
      : detail.stages[stageKey]
        ? stageKey
        : stageKey;
    stageKeySeed[stage.name] = resolvedStageKey;

    stage.jobs.forEach((job, position) => {
      const jobKey = slugifyId(job.id, slugifyId(job.name, 'job'));
      const jobYaml = detail.jobs[`${stage.id}/${job.id}`] ?? detail.jobs[`${stageKey}/${jobKey}`] ?? {};
      const resolvedJobKey = detail.jobs[`${stage.id}/${job.id}`]
        ? job.id
        : detail.jobs[`${stageKey}/${jobKey}`]
          ? jobKey
          : jobKey;
      jobKeySeed[`${stage.name}/${job.name}`] = resolvedJobKey;
      jobOrderSeed[`${stage.name}/${job.name}`] = position;
      const pluginRef = str(jobYaml.plugin) ?? job.plugin;
      const { plugin, version: pluginVersion } = splitPluginRef(pluginRef);
      jobs[jobKey] = {
        name: job.name,
        plugin: plugin ?? 'BUILTIN_SCRIPT',
        pluginVersion,
        ...(job.dependsOn?.length ? { dependsOn: job.dependsOn } : {}),
        // 以下取自当前 YAML：版本变更记录里没人改这些字段，重放时整体沿用
        command: str(jobYaml.command),
        image: str(jobYaml.image),
        timeout: num(jobYaml.timeout),
        retries: num(jobYaml.retries),
        qualityGate: jobYaml.qualityGate === true ? true : undefined,
        taskType: str(jobYaml.taskType),
        withValues:
          jobYaml.with && typeof jobYaml.with === 'object' && !Array.isArray(jobYaml.with)
            ? (jobYaml.with as Record<string, string | string[] | boolean>)
            : undefined,
        failureStrategy: jobYaml.continueOnError === true ? 'ignore' : 'abort',
        runCondition: str(jobYaml.runCondition),
        skip: jobYaml.skip === true ? true : undefined,
        timeoutDisabled: jobYaml.timeout === 0 ? true : undefined,
        retryInterval: num(jobYaml.retryInterval),
        arch: str(jobYaml.arch),
        resourceSpec: str(jobYaml.resourceSpec),
        cache:
          jobYaml.cache && typeof jobYaml.cache === 'object' && !Array.isArray(jobYaml.cache)
            ? {
                enabled: (jobYaml.cache as Record<string, unknown>).enabled !== false,
                scope: str((jobYaml.cache as Record<string, unknown>).scope),
                paths: Array.isArray((jobYaml.cache as Record<string, unknown>).paths)
                  ? ((jobYaml.cache as Record<string, unknown>).paths as unknown[]).map(String)
                  : undefined,
              }
            : undefined,
      };
    });

    stages[stageKey] = {
      name: stage.name,
      /*
       * 执行方式以当前配置为准，不再一律写「串行」。
       * 画布上要点出「哪些任务在同一条并行链路里」，判据必须是真实编排方式；
       * 而 v3 把某个阶段改成并行、v5 又改回串行这类变更，仍由变更记录重放出来。
       */
      executionMode: readStageExecutionMode(stageYaml, jobs),
      jobs,
      params: buildStageParamsFromYaml(stageYaml.parameters),
      trigger: buildStageTriggerFromYaml(stageYaml.trigger),
      skip: stageYaml.skip === true ? true : undefined,
      runCondition: str(stageYaml.runCondition),
      linkMode: stageYaml.stageLinkMode === 'parallel' ? 'parallel' : undefined,
      needsApproval: stageYaml.approval === 'required' ? true : undefined,
    };
  });

  const variableSeed = buildVariableSeed(pipeline);

  return {
    pipelineName: pipeline.name,
    sources: { [slugifyId(repo, 'source')]: { repo, branch } },
    /*
     * 参数以流水线的真实定义为底稿。
     * 变更记录里被删除的历史参数（如 v4 删掉的 BUILD_CACHE）不在这份定义里，
     * 由「删除」那条变更的 before 值补回，删除那一刻才形成 diff ——
     * 原来在这里写死一条 BUILD_CACHE 的做法会让版本页显示流水线根本没有的参数。
     */
    variables: variableSeed,
    stages,
    // 运行控制与通知取当前值作为「最新状态」，早期版本的差异由变更记录倒推
    run: {
      cron: advanced.cron ?? '',
      webhookUrl: advanced.webhookUrl ?? '',
      concurrency: advanced.concurrency ?? 1,
      timeoutMinutes: advanced.timeoutMinutes ?? 60,
      templateAutoSync: advanced.templateAutoSync ?? false,
      templateId: advanced.templateId,
    },
    notifyRules: Object.fromEntries(
      (advanced.notifyRules ?? []).map((rule) => [rule.id, { ...rule }]),
    ),
    notifySeed: Object.fromEntries(
      (advanced.notifyRules ?? []).map((rule) => [rule.id, { ...rule }]),
    ),
    /*
     * 阶段 / 任务种子按名称索引：重放时补回被摘掉的对象用的是「名称」，
     * 而 state.stages 的键是规范化后的 id，两套键在这里各存一份。
     */
    stageSeed: Object.fromEntries(
      Object.values(stages).map((stage) => [stage.name, { ...stage, jobs: { ...stage.jobs } }]),
    ),
    jobSeed: Object.fromEntries(
      Object.values(stages).flatMap((stage) =>
        Object.values(stage.jobs).map(
          (job) => [`${stage.name}/${job.name}`, { ...job }] as const,
        ),
      ),
    ),
    stageKeySeed,
    jobKeySeed,
    jobOrderSeed,
  };
}

/**
 * 流水线的当前参数定义 → 版本重放用的参数种子。
 *
 * 原来这里只有一条写死的 `BUILD_CACHE`，于是版本页「参数设计」显示的是假参数，
 * 流水线真实的全局参数一个都看不到 —— 比不显示更糟，因为看着像真的。
 * 改成以 `pipeline.globalVariables` 为准，没有定义时才退回平台默认那套演示参数。
 */
function buildVariableSeed(pipeline: PipelineItem): Record<string, PipelineVersionVariable> {
  const source = pipeline.globalVariables ?? DEFAULT_PIPELINE_GLOBAL_VARIABLES;
  const seed: Record<string, PipelineVersionVariable> = {};

  source.forEach((variable) => {
    const name = variable.name.trim();
    if (!name) return;
    seed[name] = {
      name,
      type: variable.type,
      required: variable.required,
      /* 凭证类型的值在运行时可按人替换，恒为可覆盖，不看开关 —— 与配置页同一口径 */
      runtimeParam: variable.type === 'credential' ? true : Boolean(variable.runtimeParam),
      value: variable.defaultValue,
      encrypted: Boolean(variable.encrypted),
      description: variable.description,
      ...(variable.type === 'select' || variable.type === 'multiSelect'
        ? {
            optionSource: variable.optionSource ?? 'manual',
            optionCount: countVariableOptions(variable),
          }
        : {}),
    };
  });

  return seed;
}

/** 选项个数：接口来源按最近一次成功拉取的缓存算，手动来源按列表长度算 */
function countVariableOptions(variable: PipelineGlobalVariable): number {
  if (variable.optionSource === 'api') return variable.apiOptions?.fetchedOptions?.length ?? 0;
  return variable.options?.length ?? 0;
}

/** 变更记录里凭空补回的历史参数：只知道名字与取值，其余按最朴素的一档兜底 */
function createLegacyVariable(name: string, value: string): PipelineVersionVariable {
  return {
    name,
    type: 'text',
    required: false,
    runtimeParam: false,
    value,
    encrypted: false,
  };
}

/**
 * 从变更描述里读出参数类型与必填。
 *
 * 「prod（文本，必填）」这类写法是变更记录既有的表达方式：括号里是元信息。
 * 新增参数的那一条只记了取值，类型与必填只能从这里取；读不到就按文本 / 非必填，
 * 不编造一个更「像样」的值。
 */
function parseVariableMeta(raw?: string): Pick<PipelineVersionVariable, 'type' | 'required'> {
  const meta: Pick<PipelineVersionVariable, 'type' | 'required'> = {
    type: 'text',
    required: false,
  };
  if (!raw) return meta;

  const inner = raw.match(/（(.+)）/)?.[1];
  if (!inner) return meta;

  // 「多行文本」要先于「文本」匹配，否则会被前者吞掉
  if (inner.includes('多行文本')) meta.type = 'textarea';
  else if (inner.includes('多选')) meta.type = 'multiSelect';
  else if (inner.includes('单选')) meta.type = 'select';
  else if (inner.includes('凭证')) meta.type = 'credential';
  else if (inner.includes('文本')) meta.type = 'text';

  meta.required = inner.includes('必填') && !inner.includes('非必填') && !inner.includes('选填');
  return meta;
}
function buildStageParamsFromYaml(raw: unknown): { key: string; value: string }[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  return Object.entries(raw as Record<string, unknown>).map(([key, value]) => ({
    key,
    value: String(value ?? ''),
  }));
}

/** YAML 的 `trigger` 段 → 触发策略；没写就按平台默认 */
function buildStageTriggerFromYaml(raw: unknown): { auto: boolean; manual: boolean } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_STAGE_TRIGGER };
  }
  const doc = raw as Record<string, unknown>;
  return {
    auto: typeof doc.auto === 'boolean' ? doc.auto : DEFAULT_STAGE_TRIGGER.auto,
    manual: typeof doc.manual === 'boolean' ? doc.manual : DEFAULT_STAGE_TRIGGER.manual,
  };
}

/**
 * 把一条变更应用到文档状态上。
 *
 * phase 的语义：
 * - `before`：还原「这条变更发生之前」的样子 —— added 之前不存在故跳过，其余写回 before 值
 *   （removed 尤其重要：它在被删除之前是存在的，要补回底稿，才能在删除那一版留下删除行）；
 * - `after`：应用「这条变更发生之后」的结果 —— removed 执行删除，其余写入 after 值。
 */
function applyChange(state: DocState, change: PipelineChangeItem, phase: 'before' | 'after'): void {
  if (phase === 'before' && change.kind === 'added') return;

  const raw = phase === 'before' ? change.before : change.after;
  const scopeName = parseScopeName(change.scope);
  const isDeletePhase = phase === 'after' && change.kind === 'removed';

  switch (change.objectType) {
    case '阶段': {
      if (isDeletePhase) {
        removeStage(state, change.target);
        return;
      }
      // 修改类变更只能作用于已存在的阶段，不能凭空造一个
      const existing = findStage(state, change.target);
      if (!existing) {
        if (change.kind === 'added') ensureStage(state, change.target);
        return;
      }
      const mode = toExecutionMode(raw);
      if (change.field === '执行方式' && mode) existing.executionMode = mode;
      return;
    }
    case '任务': {
      if (isDeletePhase) {
        removeJob(state, scopeName, change.target);
        return;
      }
      const stage = findStage(state, scopeName);
      const existingJob = Object.values(stage?.jobs ?? {}).find((job) => job.name === change.target);
      if (!existingJob) {
        // 只有「新增」才创建任务；修改类变更在对象尚未出现时必须忽略，
        // 否则会把后续版本才新增的任务提前拉进当前版本
        if (change.kind !== 'added') return;
        const created = ensureJob(state, scopeName, change.target);
        applyJobField(created, change, raw);
        return;
      }
      applyJobField(existingJob, change, raw);
      return;
    }
    case '全局参数': {
      if (isDeletePhase) {
        delete state.variables[change.target];
        return;
      }
      /*
       * 删除那一版的 before 阶段要把参数补回底稿 ——
       * 底稿以流水线当前定义为准，历史上被删掉的参数不在里面，不补回来
       * 就没有「删除」这个动作可演。此时只知道取值，其余按朴素一档兜底。
       */
      const existing = state.variables[change.target];
      if (!existing) {
        if (change.kind !== 'added') {
          const legacyValue = toYamlValue(change.field ?? '默认值', raw);
          if (legacyValue !== undefined) {
            state.variables[change.target] = createLegacyVariable(
              change.target,
              String(legacyValue),
            );
          }
          return;
        }
        state.variables[change.target] = {
          ...createLegacyVariable(change.target, ''),
          ...parseVariableMeta(raw),
        };
      } else if (change.kind === 'added') {
        // 「新增」那条的括号元信息（类型 / 必填）比底稿里的默认值更可信
        Object.assign(existing, parseVariableMeta(raw));
      }

      const value = toYamlValue(change.field ?? '默认值', raw);
      if (value !== undefined) state.variables[change.target].value = String(value);
      return;
    }
    case '触发规则': {
      const sourceKey = Object.keys(state.sources)[0] ?? 'source';
      if (!state.sources[sourceKey]) {
        state.sources[sourceKey] = { repo: 'demo-repo', branch: 'master' };
      }
      if (raw !== undefined) state.sources[sourceKey].trigger = raw;
      return;
    }
    case '运行控制': {
      if (change.field === '并发数') {
        const num = raw?.match(/\d+/);
        if (num) state.run.concurrency = Number(num[0]);
        return;
      }
      if (change.field === '超时时间') {
        const num = raw?.match(/\d+/);
        if (num) state.run.timeoutMinutes = Number(num[0]);
        return;
      }
      if (change.field === '定时触发') {
        state.run.cron = raw ?? '';
        return;
      }
      return;
    }
    case '通知': {
      // 整条通知的新增 / 删除
      if (isDeletePhase) {
        delete state.notifyRules[change.target];
        return;
      }
      if (change.kind === 'added') {
        // 新增通知：有种子就用真实取值，只把名称换成变更里记的那个
        const seed = state.notifySeed[change.target];
        state.notifyRules[change.target] = seed
          ? { ...seed, name: raw || seed.name }
          : {
              id: change.target,
              name: raw ?? change.target,
              enabled: true,
              scenes: [],
              methods: ['inApp'],
              targetType: 'triggerUser',
              targetIds: [],
              content: '',
            };
      }
      return;
    }
    case '通知设置': {
      const rule = state.notifyRules[change.target];
      if (!rule || raw === undefined) return;
      if (change.field === '通知场景') {
        rule.scenes = raw === '—' ? [] : raw.split('、').map((s) => s.trim()).filter(Boolean);
        return;
      }
      if (change.field === '通知方式') {
        rule.methods =
          raw === '—' || raw === '未设置' ? [] : notifyMethodValuesOf(raw);
        return;
      }
      if (change.field === '通知对象') {
        /* 三种对象类型的判定顺序：先认「通知到群」，再认「操作人」，其余归指定名单 */
        rule.targetType = raw.includes('通知到群')
          ? 'groupChat'
          : raw.includes('操作人')
            ? 'triggerUser'
            : 'specified';
        return;
      }
      if (change.field === '群机器人地址') {
        rule.groupWebhook = raw === '—' ? undefined : raw;
        return;
      }
      if (change.field === '通知内容') {
        rule.content = raw;
        return;
      }
      if (change.field === '启用状态') {
        rule.enabled = raw.includes('启用') || raw.includes('开启');
        return;
      }
      return;
    }
    default:
      return;
  }
}

/**
 * 插件标识的形态：大写标识符，可带 `@版本`。
 *
 * 用来挡掉变更记录里的**描述性写法**。v1「新增任务」那条的 `使用插件`
 * 一旦源数据没写 plugin 就退化成「内置任务」「内置任务 · 脚本执行」，
 * 这种值是给人看的说明，不是标识符 —— 直接写进 job.plugin 会把 YAML 里
 * 读到的真实插件覆盖成占位文案，任务行上于是所有任务都显示成「内置任务」。
 */
const PLUGIN_IDENTIFIER_PATTERN = /^[A-Z][A-Z0-9_]*(@[^@]*)?$/;

/** 把变更字段写到任务上 */
function applyJobField(job: JobDoc, change: PipelineChangeItem, raw?: string): void {
  const yamlKey = FIELD_YAML_KEY[change.field ?? ''];
  if (!yamlKey || raw === undefined) return;
  const value = toYamlValue(change.field, raw);
  if (value === undefined) return;
  if (yamlKey === 'plugin') {
    const text = String(value);
    if (!PLUGIN_IDENTIFIER_PATTERN.test(text)) return;
    job.plugin = text;
    return;
  }
  if (yamlKey === 'image') {
    job.image = String(value);
    return;
  }
  job[yamlKey] = Number(value);
}

/** 任务文档：`plugin` 按 `IDENTIFIER@VERSION` 合成，与配置页写出的 YAML 同一形态 */
function buildJobDoc(job: JobDoc): Record<string, unknown> {
  const jobDoc: Record<string, unknown> = { name: job.name };
  if (job.plugin) {
    jobDoc.plugin = job.pluginVersion ? `${job.plugin}@${job.pluginVersion}` : job.plugin;
  }
  if (job.image) jobDoc.image = job.image;
  if (job.command) jobDoc.command = job.command;
  if (job.timeout !== undefined) jobDoc.timeout = job.timeout;
  if (job.retries !== undefined) jobDoc.retries = job.retries;
  if (job.retryInterval !== undefined) jobDoc.retryInterval = job.retryInterval;
  if (job.dependsOn?.length) jobDoc.dependsOn = job.dependsOn;
  if (job.withValues && Object.keys(job.withValues).length > 0) jobDoc.with = job.withValues;
  if (job.failureStrategy === 'ignore') jobDoc.continueOnError = true;
  if (job.runCondition) jobDoc.runCondition = job.runCondition;
  if (job.skip) jobDoc.skip = true;
  if (job.qualityGate) jobDoc.qualityGate = true;
  if (job.taskType) jobDoc.taskType = job.taskType;
  if (job.arch) jobDoc.arch = job.arch;
  if (job.resourceSpec) jobDoc.resourceSpec = job.resourceSpec;
  if (job.cache?.enabled) {
    const cacheDoc: Record<string, unknown> = { enabled: true };
    if (job.cache.scope) cacheDoc.scope = job.cache.scope;
    if (job.cache.paths?.length) cacheDoc.paths = job.cache.paths;
    jobDoc.cache = cacheDoc;
  }
  return jobDoc;
}

/** 阶段文档：名称与策略在前、jobs 居中、编排方式在后，与配置页写出的顺序一致 */
function buildStageDoc(stage: StageDoc): Record<string, unknown> {
  const stageDoc: Record<string, unknown> = { name: stage.name };
  if (stage.params?.length) {
    stageDoc.parameters = Object.fromEntries(stage.params.map((param) => [param.key, param.value]));
  }
  if (
    stage.trigger &&
    (stage.trigger.auto !== DEFAULT_STAGE_TRIGGER.auto ||
      stage.trigger.manual !== DEFAULT_STAGE_TRIGGER.manual)
  ) {
    stageDoc.trigger = { auto: stage.trigger.auto, manual: stage.trigger.manual };
  }
  if (stage.skip) stageDoc.skip = true;
  if (stage.runCondition) stageDoc.runCondition = stage.runCondition;

  const jobs: Record<string, unknown> = {};
  for (const [jobKey, job] of Object.entries(stage.jobs)) {
    jobs[jobKey] = buildJobDoc(job);
  }
  stageDoc.jobs = jobs;

  stageDoc.executionMode = stage.executionMode;
  if (stage.linkMode === 'parallel') stageDoc.stageLinkMode = 'parallel';
  if (stage.needsApproval) stageDoc.approval = 'required';
  return stageDoc;
}

/** 把阶段集合渲染成 stages 段（完整 YAML 与「只含编排」的对比用 YAML 共用） */
function buildStagesDoc(state: DocState, extra: Record<string, unknown> = {}): Record<string, unknown> {
  const stages: Record<string, unknown> = {};
  for (const [stageKey, stage] of Object.entries(state.stages)) {
    stages[stageKey] = buildStageDoc(stage);
  }
  return { ...extra, stages };
}

function renderState(state: DocState): string {
  const doc: Record<string, unknown> = { pipelineName: state.pipelineName };

  if (Object.keys(state.sources).length > 0) {
    const sources: Record<string, unknown> = {};
    for (const [key, source] of Object.entries(state.sources)) {
      const sourceDoc: Record<string, unknown> = { repo: source.repo, branch: source.branch };
      if (source.trigger) sourceDoc.trigger = source.trigger;
      sources[key] = sourceDoc;
    }
    doc.sources = sources;
  }

  if (Object.keys(state.variables).length > 0) {
    /*
     * YAML 的 variables 段只承载默认值（规范如此，元信息在 x-pipe-parameters）。
     * 加密参数与凭证参数不落明文：加密写 $(secret:名) 引用，凭证写 ${标识}，
     * 与 `pipelineVariablesYaml` 的写入口径一致 —— 同一份配置在两处不能长得不一样。
     */
    const variablesDoc: Record<string, string> = {};
    for (const [name, variable] of Object.entries(state.variables)) {
      if (variable.type === 'credential') {
        variablesDoc[name] = variable.value.trim() ? buildCredentialRef(variable.value.trim()) : '';
        continue;
      }
      variablesDoc[name] = variable.encrypted ? buildSecretRef(name) : variable.value;
    }
    doc.variables = variablesDoc;
  }

  if (Object.keys(state.stages).length > 0) {
    doc.stages = buildStagesDoc(state).stages;
  }

  return stringify(doc, { indent: 2, lineWidth: 0 });
}

/** 只渲染流程编排（stages），供「版本对比」聚焦两版编排差异 */
function renderStagesYaml(state: DocState): string {
  if (Object.keys(state.stages).length === 0) return '';
  return stringify(buildStagesDoc(state), { indent: 2, lineWidth: 0 });
}

/** 把重放后的状态导出成「配置详情」用的结构化配置 */
function renderConfig(state: DocState, pipeline: PipelineItem): PipelineVersionConfig {
  const sourceKey = Object.keys(state.sources)[0];
  const source = sourceKey ? state.sources[sourceKey] : undefined;

  return {
    basic: {
      name: state.pipelineName || pipeline.name,
      groupName: pipeline.groupName,
      sourceRepo: source?.repo ?? pipeline.sourceRepo,
      sourceBranch: source?.branch ?? pipeline.sourceBranch,
      triggerInfo: pipeline.triggerInfo,
      triggerRule: source?.trigger,
    },
    variables: Object.values(state.variables).map((variable) => ({
      ...variable,
      /* 加密参数只给掩码：版本页是只读视图，没有理由把明文摆出来 */
      value: variable.encrypted ? ENCRYPTED_VALUE_MASK : variable.value,
    })),
    stages: Object.entries(state.stages).map(([id, stage]) => ({
      id,
      name: stage.name,
      executionMode: stage.executionMode,
      linkMode: stage.linkMode,
      params: stage.params ?? [],
      trigger: stage.trigger ?? { ...DEFAULT_STAGE_TRIGGER },
      skipped: stage.skip,
      runCondition: stage.runCondition,
      needsApproval: stage.needsApproval,
      jobs: Object.entries(stage.jobs).map(([jobId, job]) => ({
        id: jobId,
        name: job.name,
        plugin: job.plugin,
        pluginVersion: job.pluginVersion,
        image: job.image,
        timeout: job.timeout,
        retries: job.retries,
        dependsOn: job.dependsOn,
        command: job.command,
        taskType: job.taskType,
        qualityGate: job.qualityGate,
        withValues: job.withValues,
        failureStrategy: job.failureStrategy,
        runCondition: job.runCondition,
        skipped: job.skip,
        timeoutDisabled: job.timeoutDisabled,
        retryInterval: job.retryInterval,
        arch: job.arch,
        resourceSpec: job.resourceSpec,
        cache: job.cache,
        notify: job.notify,
      })),
    })),
    run: { ...state.run },
    notifyRules: Object.values(state.notifyRules),
  };
}

/**
 * 生成每个版本的 YAML 快照 + 结构化配置。
 * versions 传入顺序不限，内部按版本号从旧到新重放。
 *
 * 任意两版对比直接取各自的 `yaml` 字段即可，不受列表顺序影响。
 */
export function buildVersionYamlSnapshots(
  pipeline: PipelineItem,
  versions: PipelineVersionItem[],
): Map<string, PipelineVersionYamlSnapshot> {
  return replayVersions(pipeline, versions);
}

/** 版本重放：按从旧到新的顺序还原每个版本的完整 YAML 与结构化配置 */
function replayVersions(
  pipeline: PipelineItem,
  versions: PipelineVersionItem[],
): Map<string, PipelineVersionYamlSnapshot> {
  const snapshots = new Map<string, PipelineVersionYamlSnapshot>();
  const ordered = [...versions].sort((a, b) => a.versionNo - b.versionNo);
  const state = createInitialState(pipeline);

  const allChanges = ordered.flatMap((version) => version.changes);

  /** 对象唯一键：任务带上所属阶段，避免不同阶段的同名任务混淆 */
  const objectKey = (change: PipelineChangeItem) =>
    `${change.objectType}|${parseScopeName(change.scope) ?? ''}|${change.target}`;

  // 后续版本才新增的对象，其「改动前取值」不属于底稿，等新增那一版重放后再写
  const addedKeys = new Map<string, string[]>();
  allChanges
    .filter((change) => change.kind === 'added')
    .forEach((change) => {
      addedKeys.set(objectKey(change), []);
    });

  // 所有 modified / removed 变更的 before 值 = 最早版本的取值。
  // 从新到旧写，让最早的 before 最终胜出。
  [...ordered]
    .reverse()
    .flatMap((version) => version.changes)
    .filter((change) => change.kind !== 'added')
    .forEach((change) => {
      const key = objectKey(change);
      if (addedKeys.has(key)) {
        // 该对象此时还不存在，推迟到它被新增之后再生效
        addedKeys.set(key, [change.id, ...(addedKeys.get(key) ?? [])]);
        return;
      }
      applyChange(state, change, 'before');
    });
  // 后续版本新增的阶段 / 任务，从底稿里摘掉，交由对应版本重放时补回
  allChanges
    .filter((change) => change.kind === 'added')
    .forEach((change) => {
      if (change.objectType === '任务') removeJob(state, parseScopeName(change.scope), change.target);
      if (change.objectType === '阶段') removeStage(state, change.target);
      /*
       * 参数同理：底稿取的是流水线当前的参数定义，v4 才新增的参数不能出现在 v1~v3 里，
       * 否则每个版本都显示一堆明明还没配的参数。摘掉，等新增那一版重放时补回。
       */
      if (change.objectType === '全局参数') delete state.variables[change.target];
    });

  // 历史上被删除、且已不在当前结构里的阶段 / 任务，补回底稿，
  // 这样「删除」那一版才能真的产生删除行
  allChanges
    .filter((change) => change.kind === 'removed')
    .forEach((change) => {
      if (change.objectType === '任务') ensureJob(state, parseScopeName(change.scope), change.target);
      if (change.objectType === '阶段') ensureStage(state, change.target);
      /*
       * 被删除的历史参数同理：它已不在流水线当前定义里，不补回底稿就没有可删的东西。
       * 这里的补回也在 before 阶段已经走过一次（applyChange 里「不存在则补」的兜底），
       * 两处都写是为了不依赖变更记录的顺序 —— 谁先被处理都能补上。
       */
      if (change.objectType === '全局参数' && !state.variables[change.target]) {
        const legacyValue = toYamlValue(change.field ?? '默认值', change.before);
        state.variables[change.target] = createLegacyVariable(
          change.target,
          legacyValue === undefined ? '' : String(legacyValue),
        );
      }
    });

  /**
   * 通知有同样的「后续版本才新增」问题：v3 才加的「成功通知」，
   * 在 v1 / v2 里必须不存在，否则每个版本都会显示一堆明明还没配的通知。
   * 这里把它从底稿摘掉，等 v3 重放到「新增」时再补回。
   */
  allChanges
    .filter((change) => change.objectType === '通知' && change.kind === 'added')
    .forEach((change) => {
      delete state.notifyRules[change.target];
    });

  /** 对象被新增后，立刻把它的「改动前取值」写回去，保证后续修改有基线 */
  const changeById = new Map(allChanges.map((change) => [change.id, change]));
  const settleAddedObject = (change: PipelineChangeItem) => {
    const pending = addedKeys.get(objectKey(change));
    if (!pending?.length) return;
    pending.forEach((id) => {
      const target = changeById.get(id);
      if (target) applyChange(state, target, 'before');
    });
    addedKeys.delete(objectKey(change));
  };

  ordered.forEach((version) => {
    version.changes.forEach((change) => {
      applyChange(state, change, 'after');
      if (change.kind === 'added') settleAddedObject(change);
    });

    snapshots.set(version.id, {
      yaml: renderState(state),
      stagesYaml: renderStagesYaml(state),
      config: renderConfig(state, pipeline),
    });
  });

  return snapshots;
}
