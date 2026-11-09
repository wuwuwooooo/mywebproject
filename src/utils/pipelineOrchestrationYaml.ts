import { parse, stringify } from 'yaml';
import type {
  OrchestrationStage,
  OrchestrationTask,
  StageExecutionMode,
  TaskAdvancedConfig,
  TaskArch,
  TaskCacheConfig,
  TaskResourceSpec,
} from '../data/mockPipelineOrchestration';
import type {
  PipelinePostCall,
  PipelineStageSummary,
  PostCallCondition,
  PostCallMethod,
} from '../data/mockPipelines';
import {
  PIPELINE_PLUGIN_CATEGORIES,
  findPluginByIdentifier,
  toTaskIconKey,
} from '../data/mockPipelinePluginCatalog';

/**
 * 编排画布与 YAML 的互转。
 *
 * 画布 → YAML：
 * - 阶段按画布从左到右顺序输出，阶段之间天然串行；
 * - 阶段内「串行」时，前一个任务的 id 写进后一个任务的 dependsOn；
 * - 阶段内「并行」时不写 dependsOn（同一阶段内的任务默认并行触发）。
 */

const STAGE_MODE_KEY = 'executionMode';

/** 阶段与前一个阶段的关系（并行时写入；串行是默认值，不写） */
const STAGE_LINK_MODE_KEY = 'stageLinkMode';

/** 后置调用在 YAML 中的段名：与 stages / sources 平级，因为它作用于整条流水线 */
const POST_CALLS_KEY = 'postCalls';

const POST_CALL_CONDITIONS: PostCallCondition[] = ['success', 'failed', 'cancelled'];
const POST_CALL_METHODS: PostCallMethod[] = ['POST', 'GET', 'PUT'];

/** 摘要数据可能没带插件标识，生成 YAML 时兜底成内置脚本任务 */
const DEFAULT_PLUGIN = 'BUILTIN_SCRIPT';

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_]/g, '_');
}

/** 阶段内串行时，把前一个任务 id 写进后一个任务的 dependsOn */
function buildDependsOn(mode: StageExecutionMode, tasks: OrchestrationTask[]): string[] {
  if (mode !== 'serial') return [];
  const deps: string[] = [];
  tasks.forEach((_task, index) => {
    if (index > 0) deps.push(sanitizeId(tasks[index - 1].id));
  });
  return deps;
}

/** 画布上的后置调用 → YAML 段（停用的不写，避免 YAML 里堆一堆 enabled: false） */
function buildPostCallsDoc(postCalls: PipelinePostCall[] | undefined): unknown[] {
  const enabled = (postCalls ?? []).filter((call) => call.enabled && call.url.trim());
  return enabled.map((call) => {
    const params: Record<string, string> = {};
    for (const param of call.params) {
      if (param.key.trim()) params[param.key.trim()] = param.value;
    }
    return {
      name: call.name,
      url: call.url,
      method: call.method,
      on: call.conditions,
      params,
    };
  });
}

/** YAML 段 → 后置调用（解析失败或无该段时返回 undefined，表示「这份 YAML 没管这件事」） */
export function parsePostCallsFromYaml(yamlText: string): PipelinePostCall[] | undefined {
  let doc: Record<string, unknown> | null = null;
  try {
    doc = parse(yamlText) as Record<string, unknown> | null;
  } catch {
    return undefined;
  }
  const raw = doc?.[POST_CALLS_KEY];
  if (!Array.isArray(raw)) return undefined;

  return raw.map((item, index) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    const conditions = Array.isArray(entry.on)
      ? (entry.on.filter(
          (value): value is PostCallCondition =>
            typeof value === 'string' && POST_CALL_CONDITIONS.includes(value as PostCallCondition),
        ) as PostCallCondition[])
      : [];
    const method =
      typeof entry.method === 'string' && POST_CALL_METHODS.includes(entry.method as PostCallMethod)
        ? (entry.method as PostCallMethod)
        : 'POST';
    const params =
      entry.params && typeof entry.params === 'object' && !Array.isArray(entry.params)
        ? Object.entries(entry.params as Record<string, unknown>).map(([key, value]) => ({
            key,
            value: String(value ?? ''),
          }))
        : [];
    return {
      id: `post-call-yaml-${index + 1}`,
      enabled: true,
      name: typeof entry.name === 'string' && entry.name.trim() ? entry.name : `后置调用 ${index + 1}`,
      url: typeof entry.url === 'string' ? entry.url : '',
      method,
      params,
      conditions: conditions.length > 0 ? conditions : ['failed'],
    };
  });
}

/** 画布 → YAML 文本 */
export function buildYamlFromOrchestration(
  stages: OrchestrationStage[],
  options: {
    pipelineName?: string;
    sources?: Record<string, unknown>;
    postCalls?: PipelinePostCall[];
  } = {},
): string {
  const stagesDoc: Record<string, unknown> = {};

  stages.forEach((stage) => {
    const jobs: Record<string, unknown> = {};
    const dependsOnList = buildDependsOn(stage.mode, stage.tasks);

    stage.tasks.forEach((task, index) => {
      /*
       * 插件版本是任务基本信息的一部分，必须落到 YAML 里，
       * 否则「任务用了哪个版本的插件」在配置中无处可查。
       * 约定写法是 `plugin: identifier@vX.Y.Z`，与插件清单里的标识一致。
       */
      const pluginRef =
        task.plugin && task.pluginVersion
          ? `${task.plugin}@${task.pluginVersion.replace(/^@/, '')}`
          : task.plugin || DEFAULT_PLUGIN;
      const job: Record<string, unknown> = {
        plugin: pluginRef,
        name: task.name,
      };
      if (dependsOnList[index]) {
        job.dependsOn = [dependsOnList[index]];
      }
      if (task.image) job.image = task.image;
      if (task.command) job.command = task.command;
      if (task.timeoutMinutes !== undefined) job.timeout = task.timeoutMinutes;
      if (task.maxRetries !== undefined) job.retries = task.maxRetries;
      if (task.gateEnabled) job.qualityGate = true;

      /*
       * 插件表单值落到 with 段：插件开放平台定义的字段，使用者填的内容。
       * 空值不写，避免 YAML 里出现一堆 `xxx: ""` 的噪声；
       * 布尔与数组按原类型写出（数组会让插件脚本收到 list）。
       */
      if (task.pluginFormValues) {
        const withDoc: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(task.pluginFormValues)) {
          if (Array.isArray(value)) {
            if (value.length > 0) withDoc[key] = value;
          } else if (typeof value === 'boolean') {
            if (value) withDoc[key] = true;
          } else if (value !== '') {
            withDoc[key] = value;
          }
        }
        if (Object.keys(withDoc).length > 0) job.with = withDoc;
      }

      // 任务级高级配置：只写非默认值，保持 YAML 精简
      if (task.advanced?.failureStrategy === 'ignore') job.continueOnError = true;
      if (task.advanced?.runCondition?.trim()) job.runCondition = task.advanced.runCondition.trim();

      /*
       * 执行策略。跳过是「不执行该任务」，与「执行失败后重试」正交，两者可以同时配。
       * 重试间隔只在开启重试时才有意义，未开重试不写，避免 YAML 里出现孤立配置。
       */
      if (task.advanced?.skipped) job.skip = true;
      if (task.advanced?.timeoutEnabled === false) job.timeout = 0;
      if (task.advanced?.retryTimes !== undefined) {
        job.retries = task.advanced.retryTimes;
        if (task.advanced.retryInterval !== undefined) {
          job.retryInterval = task.advanced.retryInterval;
        }
      }

      /*
       * 运行环境与缓存。
       * 默认架构 x86_64、默认规格 medium 属平台默认值，不写；
       * 只有偏离默认才落到 YAML，保持脚本干净可读。
       */
      if (task.advanced?.arch && task.advanced.arch !== 'x86_64') {
        job.arch = task.advanced.arch;
      }
      if (task.advanced?.resourceSpec && task.advanced.resourceSpec !== 'medium') {
        job.resourceSpec = task.advanced.resourceSpec;
      }
      if (task.advanced?.cache?.enabled) {
        const cacheDoc: Record<string, unknown> = { enabled: true };
        if (task.advanced.cache.scope) cacheDoc.scope = task.advanced.cache.scope;
        if (task.advanced.cache.paths && task.advanced.cache.paths.length > 0) {
          cacheDoc.paths = task.advanced.cache.paths;
        }
        job.cache = cacheDoc;
      }

      jobs[sanitizeId(task.id)] = job;
    });

    const stageDoc: Record<string, unknown> = { name: stage.name, jobs };
    stageDoc[STAGE_MODE_KEY] = stage.mode;
    // 与前一个阶段的串行关系是默认值，不写；只有并行才显式声明，避免 YAML 冗余
    if (stage.linkMode === 'parallel') stageDoc[STAGE_LINK_MODE_KEY] = 'parallel';
    if (stage.needsApproval) stageDoc.approval = 'required';
    stagesDoc[sanitizeId(stage.id)] = stageDoc;
  });

  const doc: Record<string, unknown> = {};
  if (options.pipelineName) doc.pipelineName = options.pipelineName;
  if (options.sources) doc.sources = options.sources;
  doc.stages = stagesDoc;
  const postCallsDoc = buildPostCallsDoc(options.postCalls);
  if (postCallsDoc.length > 0) doc[POST_CALLS_KEY] = postCallsDoc;

  return stringify(doc, { indent: 2, lineWidth: 0 });
}

/**
 * job 段 → 任务级高级配置。
 *
 * 与写入侧一一对应：写入只落非默认值，这里回读时必须把「缺省即默认」补回来，
 * 否则切一次 YAML 再切回来，开关状态会从「开」变成「未设置」。
 * 只有一条配置都没有时才返回 undefined，避免给每个任务挂一个空对象。
 */
function buildTaskAdvancedFromJob(job: Record<string, unknown>): TaskAdvancedConfig | undefined {
  const advanced: TaskAdvancedConfig = {};

  if (job?.continueOnError === true) advanced.failureStrategy = 'ignore';
  if (typeof job?.runCondition === 'string') advanced.runCondition = job.runCondition;
  if (job?.skip === true) advanced.skipped = true;
  // timeout: 0 是「不限制时长」的显式写法，与「未配置」不同
  if (job?.timeout === 0) advanced.timeoutEnabled = false;
  if (typeof job?.retries === 'number') {
    advanced.retryTimes = job.retries;
    if (typeof job?.retryInterval === 'number') advanced.retryInterval = job.retryInterval;
  }
  if (typeof job?.arch === 'string') advanced.arch = job.arch as TaskArch;
  if (typeof job?.resourceSpec === 'string') {
    advanced.resourceSpec = job.resourceSpec as TaskResourceSpec;
  }
  if (job?.cache && typeof job.cache === 'object' && !Array.isArray(job.cache)) {
    const cacheDoc = job.cache as Record<string, unknown>;
    advanced.cache = {
      enabled: cacheDoc.enabled !== false,
      scope: typeof cacheDoc.scope === 'string' ? (cacheDoc.scope as TaskCacheConfig['scope']) : undefined,
      paths: Array.isArray(cacheDoc.paths) ? (cacheDoc.paths as string[]) : undefined,
    };
  }

  return Object.keys(advanced).length > 0 ? advanced : undefined;
}

/** YAML 文本 → 编排画布（阶段顺序与 dependsOn 反推编排方式） */
export function parseOrchestrationFromYaml(yamlText: string): OrchestrationStage[] {
  try {
    const doc = parse(yamlText) as {
      stages?: Record<
        string,
        {
          name?: string;
          jobs?: Record<string, Record<string, unknown>>;
          executionMode?: string;
          stageLinkMode?: string;
          approval?: string;
        }
      >;
    };
    if (!doc?.stages || typeof doc.stages !== 'object') return [];

    return Object.entries(doc.stages).map(([stageId, stage]) => {
      const jobs = stage?.jobs ?? {};
      const jobEntries = Object.entries(jobs);
      // 有 dependsOn 串联 → 串行
      const hasChain = jobEntries.some(([, job]) => Array.isArray(job?.dependsOn) && job.dependsOn.length > 0);
      const explicitMode = stage?.executionMode;
      const mode: StageExecutionMode =
        explicitMode === 'serial' || explicitMode === 'parallel'
          ? explicitMode
          : hasChain
            ? 'serial'
            : 'parallel';

      const tasks: OrchestrationTask[] = jobEntries.map(([jobId, job]) => {
        /*
         * `plugin: maven_build@v2.5.0` 拆成标识与版本两部分：
         * 标识用于匹配插件清单，版本用于任务基本信息的「插件版本」。
         */
        const rawPlugin = typeof job?.plugin === 'string' ? job.plugin : '';
        const atIndex = rawPlugin.lastIndexOf('@');
        const pluginName = atIndex > 0 ? rawPlugin.slice(0, atIndex) : rawPlugin;
        const pluginVer = atIndex > 0 ? rawPlugin.slice(atIndex + 1) : '';

        /*
         * 反查插件清单，把 pluginId / versionId 挂回去。
         * YAML 只承载标识与版本号，但任务面板要靠 pluginId + versionId
         * 才能取到该版本的 configComponents —— 不回填的话切回图形化后
         * 插件表单会变成空白。
         */
        const catalogHit = findPluginByIdentifier(pluginName, pluginVer);

        return {
          id: jobId,
          name: typeof job?.name === 'string' ? job.name : jobId,
          plugin: pluginName,
          pluginVersion: pluginVer || undefined,
          pluginId: catalogHit?.pluginId,
          pluginVersionId: catalogHit?.versionId,
          category: catalogHit
            ? (PIPELINE_PLUGIN_CATEGORIES.find((c) => c.key === catalogHit.category)?.label ?? '')
            : typeof job?.category === 'string'
              ? job.category
              : '',
          iconKey: catalogHit ? toTaskIconKey(catalogHit.category) : 'build',
          taskType: typeof job?.taskType === 'string' ? job.taskType : undefined,
          image: typeof job?.image === 'string' ? job.image : undefined,
          command: typeof job?.command === 'string' ? job.command : undefined,
          timeoutMinutes: typeof job?.timeout === 'number' ? job.timeout : undefined,
          maxRetries: typeof job?.retries === 'number' ? job.retries : undefined,
          gateEnabled: job?.qualityGate === true,
          /**
           * with 段回读为插件表单值。
           * 这样在 YAML 里手改插件参数后切回图形化，任务面板显示的就是改后的值，
           * 而不是插件定义里的原始默认值。
           */
          pluginFormValues:
            job?.with && typeof job.with === 'object' && !Array.isArray(job.with)
              ? (job.with as Record<string, string | string[] | boolean>)
              : undefined,
          advanced: buildTaskAdvancedFromJob(job),
        };
      });

      return {
        id: stageId,
        name: typeof stage?.name === 'string' && stage.name.trim() ? stage.name.trim() : stageId,
        mode,
        linkMode: stage?.stageLinkMode === 'parallel' ? 'parallel' : 'serial',
        needsApproval: stage?.approval === 'required',
        tasks,
      };
    });
  } catch {
    return [];
  }
}

/** 编排画布 → 流水线列表用的阶段摘要 */
export function toStageSummaries(stages: OrchestrationStage[]): PipelineStageSummary[] {
  return stages.map((stage) => ({
    id: stage.id,
    name: stage.name,
    jobs: stage.tasks.map((task) => ({
      id: task.id,
      name: task.name,
      plugin: task.plugin,
    })),
  }));
}

/**
 * 阶段摘要 → 编排画布。
 * 用于打开一条已保存的流水线时初始化画布（摘要里没有编排方式，
 * 有 dependsOn 视为串行，否则并行）。
 */
export function buildOrchestrationFromStages(
  stages: PipelineStageSummary[],
): OrchestrationStage[] {
  return stages.map((stage) => {
    const hasChain = stage.jobs.some((job) => (job.dependsOn?.length ?? 0) > 0);
    return {
      id: stage.id,
      name: stage.name,
      mode: hasChain ? 'serial' : 'parallel',
      tasks: stage.jobs.map((job) => ({
        id: job.id,
        name: job.name,
        plugin: job.plugin ?? '',
        category: '',
        iconKey: 'build' as const,
      })),
    };
  });
}

/**
 * 用画布结构替换一份已有 YAML 的 stages 段，保留其中的 sources / variables / trigger 等。
 * 图形化模式保存时走这里，避免切换视图丢配置。
 */
export function mergeOrchestrationIntoYaml(
  yamlText: string,
  stages: OrchestrationStage[],
  options: {
    pipelineName?: string;
    postCalls?: PipelinePostCall[];
    /** 源以画布为唯一数据源：传了就整体替换 sources 段，不传则保留原样 */
    sources?: Record<string, unknown>;
  } = {},
): string {
  const stagesYaml = buildYamlFromOrchestration(stages);
  let base: Record<string, unknown> = {};

  try {
    const parsed = parse(yamlText);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      base = parsed as Record<string, unknown>;
    }
  } catch {
    base = {};
  }

  const stagesDoc = (parse(stagesYaml) as { stages?: Record<string, unknown> } | null)?.stages ?? {};
  const next: Record<string, unknown> = { ...base };
  if (options.pipelineName) next.pipelineName = options.pipelineName;
  next.stages = stagesDoc;

  // 源与阶段一样，以画布为唯一数据源；全部删空时连段名一起摘掉
  if (options.sources) {
    if (Object.keys(options.sources).length > 0) {
      next.sources = options.sources;
    } else {
      delete next.sources;
    }
  }

  // 后置调用与阶段一样，以画布为唯一数据源；全部删掉时连段名一起摘掉
  if (options.postCalls) {
    const postCallsDoc = buildPostCallsDoc(options.postCalls);
    if (postCallsDoc.length > 0) {
      next[POST_CALLS_KEY] = postCallsDoc;
    } else {
      delete next[POST_CALLS_KEY];
    }
  }

  return stringify(next, { indent: 2, lineWidth: 0 });
}
