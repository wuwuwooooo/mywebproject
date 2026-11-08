import { parse, stringify } from 'yaml';
import type {
  OrchestrationStage,
  OrchestrationTask,
  StageExecutionMode,
} from '../data/mockPipelineOrchestration';
import type {
  PipelinePostCall,
  PipelineStageSummary,
  PostCallCondition,
  PostCallMethod,
} from '../data/mockPipelines';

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
      const job: Record<string, unknown> = {
        plugin: task.plugin || DEFAULT_PLUGIN,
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

      const tasks: OrchestrationTask[] = jobEntries.map(([jobId, job]) => ({
        id: jobId,
        name: typeof job?.name === 'string' ? job.name : jobId,
        plugin: typeof job?.plugin === 'string' ? job.plugin : '',
        category: typeof job?.category === 'string' ? job.category : '',
        iconKey: 'build',
        taskType: typeof job?.taskType === 'string' ? job.taskType : undefined,
        image: typeof job?.image === 'string' ? job.image : undefined,
        command: typeof job?.command === 'string' ? job.command : undefined,
        timeoutMinutes: typeof job?.timeout === 'number' ? job.timeout : undefined,
        maxRetries: typeof job?.retries === 'number' ? job.retries : undefined,
        gateEnabled: job?.qualityGate === true,
      }));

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
