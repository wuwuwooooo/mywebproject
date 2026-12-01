import { stringify } from 'yaml';
import type { NotifyMethod, NotifyTargetType, PipelineItem } from '../data/mockPipelines';
import { notifyMethodValuesOf } from '../data/mockPipelineAdvancedConfig';
import type { PipelineChangeItem, PipelineVersionItem } from '../data/mockPipelineVersions';
import type { StageExecutionMode } from '../data/mockPipelineOrchestration';
import { DEFAULT_PIPELINE_ADVANCED_CONFIG } from '../data/mockPipelineAdvancedConfig';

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
  image?: string;
  timeout?: number;
  retries?: number;
  dependsOn?: string[];
}

interface StageDoc {
  name: string;
  executionMode: StageExecutionMode;
  jobs: Record<string, JobDoc>;
}

interface SourceDoc {
  repo: string;
  branch: string;
  trigger?: string;
}

interface DocState {
  pipelineName: string;
  sources: Record<string, SourceDoc>;
  variables: Record<string, string>;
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
  /** 全局参数（变量名 → 值） */
  variables: { name: string; value: string }[];
  /** 流程编排 */
  stages: {
    id: string;
    name: string;
    executionMode: StageExecutionMode;
    jobs: {
      id: string;
      name: string;
      plugin?: string;
      image?: string;
      timeout?: number;
      retries?: number;
      dependsOn?: string[];
    }[];
  }[];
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
  const key = slugifyId(stageName, `stage_${Object.keys(state.stages).length + 1}`);
  const stage: StageDoc = { name: stageName, executionMode: 'serial', jobs: {} };
  state.stages[key] = stage;
  return stage;
}

function ensureJob(state: DocState, stageName: string | undefined, jobName: string): JobDoc {
  const stage = ensureStage(state, stageName ?? '默认阶段');
  const hitEntry = Object.entries(stage.jobs).find(([, job]) => job.name === jobName);
  if (hitEntry) return hitEntry[1];
  const key = slugifyId(jobName, `job_${Object.keys(stage.jobs).length + 1}`);
  const job: JobDoc = { name: jobName, plugin: 'BUILTIN_SCRIPT' };
  stage.jobs[key] = job;
  return job;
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

/** 以当前流水线结构为底稿（含阶段 / 任务 / 源），供版本重放使用 */
function createInitialState(pipeline: PipelineItem): DocState {
  const { repo, branch } = splitSourceInfo(pipeline.sourceInfo);
  const advanced = pipeline.advancedConfig ?? DEFAULT_PIPELINE_ADVANCED_CONFIG;
  const stages: Record<string, StageDoc> = {};

  pipeline.stages.forEach((stage) => {
    const jobs: Record<string, JobDoc> = {};
    stage.jobs.forEach((job) => {
      jobs[slugifyId(job.id, slugifyId(job.name, 'job'))] = {
        name: job.name,
        plugin: job.plugin ?? 'BUILTIN_SCRIPT',
        ...(job.dependsOn?.length ? { dependsOn: job.dependsOn } : {}),
      };
    });
    stages[slugifyId(stage.id, slugifyId(stage.name, 'stage'))] = {
      name: stage.name,
      // 执行方式统一取「串行」作为历史起点：后续版本若把它改成并行，
      // 重放时才会产生一条真实差异（有 dependsOn 的任务本就串行）
      executionMode: 'serial',
      jobs,
    };
  });

  return {
    pipelineName: pipeline.name,
    sources: { [slugifyId(repo, 'source')]: { repo, branch } },
    // 历史遗留的构建缓存开关（在 v4 被删除）：底稿先保留，删除那一刻才形成 diff
    variables: { BUILD_CACHE: 'true' },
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
      if (change.kind === 'modified' && !(change.target in state.variables)) return;
      const value = toYamlValue(change.field ?? '默认值', raw);
      if (value !== undefined) state.variables[change.target] = String(value);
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

/** 把变更字段写到任务上 */
function applyJobField(job: JobDoc, change: PipelineChangeItem, raw?: string): void {
  const yamlKey = FIELD_YAML_KEY[change.field ?? ''];
  if (!yamlKey || raw === undefined) return;
  const value = toYamlValue(change.field, raw);
  if (value === undefined) return;
  if (yamlKey === 'image' || yamlKey === 'plugin') {
    job[yamlKey] = String(value);
  } else {
    job[yamlKey] = Number(value);
  }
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
    doc.variables = { ...state.variables };
  }

  if (Object.keys(state.stages).length > 0) {
    const stages: Record<string, unknown> = {};
    for (const [stageKey, stage] of Object.entries(state.stages)) {
      const jobs: Record<string, unknown> = {};
      for (const [jobKey, job] of Object.entries(stage.jobs)) {
        const jobDoc: Record<string, unknown> = { name: job.name };
        if (job.plugin) jobDoc.plugin = job.plugin;
        if (job.image) jobDoc.image = job.image;
        if (job.timeout !== undefined) jobDoc.timeout = job.timeout;
        if (job.retries !== undefined) jobDoc.retries = job.retries;
        if (job.dependsOn?.length) jobDoc.dependsOn = job.dependsOn;
        jobs[jobKey] = jobDoc;
      }
      stages[stageKey] = { name: stage.name, executionMode: stage.executionMode, jobs };
    }
    doc.stages = stages;
  }

  return stringify(doc, { indent: 2, lineWidth: 0 });
}

/** 只渲染流程编排（stages），供「版本对比」聚焦两版编排差异 */
function renderStagesYaml(state: DocState): string {
  if (Object.keys(state.stages).length === 0) return '';

  const stages: Record<string, unknown> = {};
  for (const [stageKey, stage] of Object.entries(state.stages)) {
    const jobs: Record<string, unknown> = {};
    for (const [jobKey, job] of Object.entries(stage.jobs)) {
      const jobDoc: Record<string, unknown> = { name: job.name };
      if (job.plugin) jobDoc.plugin = job.plugin;
      if (job.image) jobDoc.image = job.image;
      if (job.timeout !== undefined) jobDoc.timeout = job.timeout;
      if (job.retries !== undefined) jobDoc.retries = job.retries;
      if (job.dependsOn?.length) jobDoc.dependsOn = job.dependsOn;
      jobs[jobKey] = jobDoc;
    }
    stages[stageKey] = { name: stage.name, executionMode: stage.executionMode, jobs };
  }

  return stringify({ stages }, { indent: 2, lineWidth: 0 });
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
    variables: Object.entries(state.variables).map(([name, value]) => ({ name, value })),
    stages: Object.entries(state.stages).map(([id, stage]) => ({
      id,
      name: stage.name,
      executionMode: stage.executionMode,
      jobs: Object.entries(stage.jobs).map(([jobId, job]) => ({
        id: jobId,
        name: job.name,
        plugin: job.plugin,
        image: job.image,
        timeout: job.timeout,
        retries: job.retries,
        dependsOn: job.dependsOn,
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
    });

  // 历史上被删除、且已不在当前结构里的阶段 / 任务，补回底稿，
  // 这样「删除」那一版才能真的产生删除行
  allChanges
    .filter((change) => change.kind === 'removed')
    .forEach((change) => {
      if (change.objectType === '任务') ensureJob(state, parseScopeName(change.scope), change.target);
      if (change.objectType === '阶段') ensureStage(state, change.target);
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
