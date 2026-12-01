import type { PipelineItem } from './mockPipelines';

/** 变更类型 */
export type PipelineChangeKind = 'added' | 'modified' | 'removed';

/** 变更对象类型（对应流水线配置页的五块设置） */
export type PipelineChangeObjectType =
  | '阶段'
  | '任务'
  | '全局参数'
  | '触发规则'
  | '代码源'
  /** 通知配置：一条通知规则的整体增删改 */
  | '通知'
  /** 通知里的单个字段（场景 / 对象 / 内容 / 开关） */
  | '通知设置'
  /** 运行控制：并发数与超时时间 */
  | '运行控制';

/** 版本的来源 */
export type PipelineVersionOrigin = '创建' | '手动编辑' | 'Pipe AI 修改';

export const PIPELINE_CHANGE_KIND_LABELS: Record<PipelineChangeKind, string> = {
  added: '新增',
  modified: '修改',
  removed: '删除',
};

/** 一条具体的修改内容 */
export interface PipelineChangeItem {
  id: string;
  kind: PipelineChangeKind;
  objectType: PipelineChangeObjectType;
  /** 变更对象名称，如 构建 / Maven 编译构建 / APP_ENV */
  target: string;
  /** 变更对象所在位置，如 阶段「构建」 */
  scope?: string;
  /** 被修改的字段；新增 / 删除时可为空 */
  field?: string;
  before?: string;
  after?: string;
}

/** 一条版本记录 */
export interface PipelineVersionItem {
  id: string;
  /** 版本号展示值，如 v5 */
  version: string;
  versionNo: number;
  /** 是否为当前生效版本 */
  current?: boolean;
  modifiedBy: string;
  modifiedAt: string;
  origin: PipelineVersionOrigin;
  /** 该版本首次生效的运行号 */
  relatedRunNo?: number;
  changes: PipelineChangeItem[];
}

/** 版本里各变更类型的条数 —— 列表右侧那行「N 项改动」用 */
export function countVersionChanges(changes: PipelineChangeItem[]): {
  added: number;
  modified: number;
  removed: number;
} {
  return changes.reduce(
    (acc, item) => {
      acc[item.kind] += 1;
      return acc;
    },
    { added: 0, modified: 0, removed: 0 },
  );
}

const DAY = 24 * 60 * 60 * 1000;

function shiftTime(base: string, days: number): string {
  const parsed = new Date(base.replace(/-/g, '/'));
  if (Number.isNaN(parsed.getTime())) return base;
  const next = new Date(parsed.getTime() - days * DAY);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())} ${pad(next.getHours())}:${pad(
    next.getMinutes(),
  )}:${pad(next.getSeconds())}`;
}

/**
 * 生成某条流水线的版本记录（仅原型演示用）。
 *
 * 版本的产生时机被刻意简化成「每次保存配置就留一条版本」——
 * 这条功能只服务于「改坏了能回滚」和「两版对比找问题」，
 * 不需要再区分草案、运行、引用、打标等触发原因。
 */
export function getPipelineVersions(pipeline: PipelineItem): PipelineVersionItem[] {
  const stages = pipeline.stages;
  const firstStage = stages[0];
  const secondStage = stages[1] ?? firstStage;
  const lastStage = stages[stages.length - 1] ?? firstStage;
  const firstJob = firstStage?.jobs[0]?.name ?? '构建';
  const secondJob = secondStage?.jobs[0]?.name ?? firstJob;
  const lastJob = lastStage?.jobs[0]?.name ?? firstJob;
  const author = pipeline.creator || 'osc-admin';
  /** 版本时间轴以最近一次改动时间为锚点，向前回溯 */
  const baseTime = pipeline.updatedAt || pipeline.lastRunTime || '2026-07-28 10:12:33';
  const prefix = pipeline.id;

  /**
   * 通知规则的历史变更要对上「当前通知配置」的真实 id，
   * 否则重放出来的通知在「配置详情」里挂不上，也会和当前配置对不上。
   */
  const notifyRules = pipeline.advancedConfig?.notifyRules ?? [];
  const notifyFailId = notifyRules[0]?.id ?? `${prefix}-notify-1`;
  const notifySuccessId = notifyRules[1]?.id ?? `${prefix}-notify-2`;

  /** 创建版本：初始的每个阶段、每个任务都记为新增 */
  const createChanges: PipelineChangeItem[] = stages.length
    ? stages.flatMap((stage, stageIndex) => {
        const stageItem: PipelineChangeItem = {
          id: `${prefix}-v1-s${stageIndex}`,
          kind: 'added',
          objectType: '阶段',
          target: stage.name,
          field: '包含任务',
          after: stage.jobs.map((job) => job.name).join('、') || '—',
        };
        const jobItems: PipelineChangeItem[] = stage.jobs.map((job, jobIndex) => ({
          id: `${prefix}-v1-s${stageIndex}-j${jobIndex}`,
          kind: 'added',
          objectType: '任务',
          target: job.name,
          scope: `阶段「${stage.name}」`,
          field: '使用插件',
          after: job.plugin || '内置任务',
        }));
        return [stageItem, ...jobItems];
      })
    : [
        {
          id: `${prefix}-v1-0`,
          kind: 'added',
          objectType: '阶段',
          target: '构建',
          field: '包含任务',
          after: firstJob,
        },
      ];

  return [
    {
      id: `${prefix}-v5`,
      version: 'v5',
      versionNo: 5,
      current: true,
      modifiedBy: author,
      modifiedAt: baseTime,
      origin: '手动编辑',
      relatedRunNo: pipeline.lastRunNumber,
      changes: [
        {
          id: `${prefix}-v5-1`,
          kind: 'modified',
          objectType: '任务',
          target: firstJob,
          scope: `阶段「${firstStage?.name ?? '构建'}」`,
          field: '运行镜像',
          before: 'build-tools:1.8',
          after: 'build-tools:1.9',
        },
        {
          id: `${prefix}-v5-2`,
          kind: 'modified',
          objectType: '任务',
          target: firstJob,
          scope: `阶段「${firstStage?.name ?? '构建'}」`,
          field: '超时时间',
          before: '10 分钟',
          after: '20 分钟',
        },
        {
          id: `${prefix}-v5-3`,
          kind: 'modified',
          objectType: '任务',
          target: lastJob,
          scope: `阶段「${lastStage?.name ?? '构建'}」`,
          field: '失败重试',
          before: '不重试',
          after: '重试 2 次',
        },
        // 平台侧设置：运行控制与通知同样会随版本变化，必须能被查到、被对比
        {
          id: `${prefix}-v5-4`,
          kind: 'modified',
          objectType: '运行控制',
          target: '并发数',
          field: '并发数',
          before: '1',
          after: '2',
        },
        {
          id: `${prefix}-v5-5`,
          kind: 'modified',
          objectType: '通知设置',
          target: notifyFailId,
          field: '通知场景',
          before: '流水线成功',
          after: '流水线失败',
        },
        // 失败通知加上飞书渠道：站内信只在平台里看得到，失败要能推到 IM
        {
          id: `${prefix}-v5-6`,
          kind: 'modified',
          objectType: '通知设置',
          target: notifyFailId,
          field: '通知方式',
          before: '站内信',
          after: '站内信、飞书',
        },
      ],
    },
    {
      id: `${prefix}-v4`,
      version: 'v4',
      versionNo: 4,
      modifiedBy: 'Pipe AI',
      modifiedAt: shiftTime(baseTime, 4),
      origin: 'Pipe AI 修改',
      changes: [
        {
          id: `${prefix}-v4-1`,
          kind: 'added',
          objectType: '全局参数',
          target: 'APP_ENV',
          field: '默认值',
          after: 'prod（文本，必填）',
        },
        {
          id: `${prefix}-v4-2`,
          kind: 'modified',
          objectType: '触发规则',
          target: pipeline.sourceInfo || '代码源触发规则',
          field: '匹配规则',
          before: '仅 tag 创建时触发',
          after: '分支推送 + tag 创建时触发',
        },
        {
          id: `${prefix}-v4-3`,
          kind: 'removed',
          objectType: '全局参数',
          target: 'BUILD_CACHE',
          field: '默认值',
          before: 'true',
        },
        {
          id: `${prefix}-v4-4`,
          kind: 'modified',
          objectType: '通知设置',
          target: notifyFailId,
          field: '通知对象',
          before: '操作人',
          after: '指定用户 / 用户组',
        },
      ],
    },
    {
      id: `${prefix}-v3`,
      version: 'v3',
      versionNo: 3,
      modifiedBy: author,
      modifiedAt: shiftTime(baseTime, 9),
      origin: '手动编辑',
      changes: [
        {
          id: `${prefix}-v3-1`,
          kind: 'modified',
          objectType: '任务',
          target: secondJob,
          scope: `阶段「${secondStage?.name ?? '扫描'}」`,
          field: '运行镜像',
          before: 'sonar-scanner-cli:4.8',
          after: 'sonar-scanner-cli:5.0',
        },
        {
          id: `${prefix}-v3-2`,
          kind: 'modified',
          objectType: '阶段',
          target: lastStage?.name ?? '部署',
          field: '执行方式',
          before: '串行',
          after: '并行',
        },
        // 成功通知是 v3 才加进来的 —— 更早的版本里它根本不存在
        {
          id: `${prefix}-v3-3`,
          kind: 'added',
          objectType: '通知',
          target: notifySuccessId,
          after: 'Release 成功通知',
        },
        // 新增通知时要连场景一起给出，否则重放出来是「未设置」的空壳
        {
          id: `${prefix}-v3-4`,
          kind: 'modified',
          objectType: '通知设置',
          target: notifySuccessId,
          field: '通知场景',
          before: '—',
          after: '流水线成功、流水线取消',
        },
      ],
    },
    {
      id: `${prefix}-v2`,
      version: 'v2',
      versionNo: 2,
      modifiedBy: 'osc-admin',
      modifiedAt: shiftTime(baseTime, 16),
      origin: '手动编辑',
      changes: [
        {
          id: `${prefix}-v2-1`,
          kind: 'modified',
          objectType: '任务',
          target: secondJob,
          scope: `阶段「${secondStage?.name ?? '构建'}」`,
          field: '失败重试',
          before: '不重试',
          after: '失败后重试 1 次',
        },
        {
          id: `${prefix}-v2-2`,
          kind: 'removed',
          objectType: '任务',
          target: '清理构建缓存',
          scope: `阶段「${firstStage?.name ?? '构建'}」`,
          field: '使用插件',
          before: '内置任务 · 脚本执行',
        },
        {
          id: `${prefix}-v2-3`,
          kind: 'modified',
          objectType: '运行控制',
          target: '超时时间',
          field: '超时时间',
          before: '120',
          after: '60',
        },
      ],
    },
    {
      id: `${prefix}-v1`,
      version: 'v1',
      versionNo: 1,
      modifiedBy: author,
      modifiedAt: shiftTime(baseTime, 24),
      origin: '创建',
      changes: createChanges,
    },
  ];
}

/**
 * 某次运行固化的配置版本。
 *
 * 原型口径（不额外造 mock 字段）：版本是「保存配置」的产物，运行只能带走当时已存在的那一版，
 * 因此把该流水线最近一次运行视作当前生效版本（v5），更早的运行按「早一次、旧一版」依次回退，
 * 最早落到 v1 —— v5…v1 与最近 5 次运行一一对应。
 *
 * 不用「按版本号猜」也不用 relatedRunNo：后者只有当前版本有值，
 * 而仓库级 mock 里 lastRunNumber 与运行记录并不总是对得上（如「每日构建」lastRunNumber 为空）。
 */
export function resolveRunConfigVersion(
  pipeline: PipelineItem,
  runNumber: number,
  latestRunNumber: number,
): PipelineVersionItem {
  const versions = getPipelineVersions(pipeline); // 版本号从新到旧
  const gap = Math.max(latestRunNumber - runNumber, 0);
  return versions[Math.min(gap, versions.length - 1)] ?? versions[versions.length - 1];
}
