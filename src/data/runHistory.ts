/**
 * 运行历史的**统一行模型**与构造器（2026-11-25 整合）
 *
 * 仓库级「运行历史」（本仓库所有流水线混排）与流水线级「运行历史」是**同一张表**：
 * 字段、口径、渲染完全一致，仓库级只多一列「流水线」。
 * 所以两个页面都从这里取行数据、用同一个表格组件渲染 ——
 * 各写一份的代价已经出现过：同一个含义一边叫「触发来源」（还带图标与链路弹层）、
 * 一边叫「触发事件」，提交号只在一边有，运行时长一边成列一边进 tooltip。
 *
 * 字段口径以仓库级为准（用户指定），流水线级不得私增字段。
 */
import type { PipelineItem, PipelineRunStatus } from './mockPipelines';
import type { PipelineRunDetail, PipelineRunTrigger } from './mockPipelineRunDetail';
import {
  PIPELINE_TRIGGER_MODE_LABELS,
  deriveShortSha,
  pickCommitSubject,
} from './mockPipelineRunDetail';
import { resolveRunConfigVersion } from './mockPipelineVersions';
import { REPO_PIPELINE_RUNS } from './mockRepoPipelineRuns';

/**
 * 触发事件：与源上可勾选的触发事件同一套词，也是仓库级筛选下拉的取值表。
 * 列表这一格只回答「哪一类动作把我跑起来了」，具体事件明细仍在运行详情的「触发链路」里看。
 */
export type RunEvent = '代码提交' | '合并请求' | '标签' | '定时触发' | '手动运行' | '接口调用';

/**
 * 触发方式：**粗粒度**，只回答「谁把它叫起来的」（自动触发 / 手动运行 / 定时触发 / 接口调用）。
 * 触发事件是细粒度（代码提交 / 合并请求 / 标签…），两者是同一件事的两层，
 * 筛选项分开给：找「定时跑的那几次」按方式筛，找「标签触发的」按事件筛。
 * 取值口径与流水线列表的「触发方式」一列完全一致（triggerSourceLabel）。
 */
export type RunTriggerMode = '自动触发' | '手动运行' | '定时触发' | '接口调用';

export const RUN_TRIGGER_MODES: RunTriggerMode[] = [
  '自动触发',
  '手动运行',
  '定时触发',
  '接口调用',
];

/** 触发链路 → 触发方式（与列表「触发方式」列同一口径） */
export function runModeFromTrigger(trigger: PipelineRunTrigger): RunTriggerMode {
  return PIPELINE_TRIGGER_MODE_LABELS[trigger.mode] as RunTriggerMode;
}

/**
 * 触发事件 → 触发方式。
 * 仓库级 mock 只存了事件这一层，方式由事件反推：
 * 手动 / 定时 / 接口调用是三种独立方式，其余（代码提交、合并请求、标签…）都属于自动触发。
 */
export function runModeFromEvent(event: string): RunTriggerMode {
  if (event === '手动运行') return '手动运行';
  if (event === '定时触发') return '定时触发';
  if (event === '接口调用') return '接口调用';
  return '自动触发';
}

/** 一次运行 = 一行（两张运行历史表共用） */
export interface RunHistoryRow {
  key: string;
  /** 所属流水线：仓库级混排视图靠它多渲染一列「流水线」，并据此回溯配置版本 */
  pipelineId: string;
  pipelineName: string;
  runNumber: number;
  status: PipelineRunStatus;
  /** 触发方式（粗粒度，筛选用这一维） */
  mode: RunTriggerMode;
  /** 触发事件（RunEvent 取值，仓库级 mock 里可能带历史写法） */
  event: string;
  branch: string;
  /** 短 SHA */
  commitSha: string;
  commitTitle: string;
  triggerUser: string;
  startedAt: string;
  /** 耗时：不再单独成列，与结束信息一起进状态格的 hover 提示（与仓库级一致） */
  duration: string;
  /** 本次运行固化的配置版本号（如 v5）；解析不到时不展示配置入口 */
  configVersion?: string;
  /** 结束信息（合成状态格的 hover 提示） */
  endInfo?: string;
  /** 当前最新一次运行（仅流水线级历史会标记） */
  isCurrent?: boolean;
}

/** 触发链路 → 列表里的「触发事件」一格 */
export function runEventFromTrigger(trigger: PipelineRunTrigger): string {
  if (trigger.mode === 'manual') return '手动运行';
  if (trigger.mode === 'schedule') return '定时触发';
  if (trigger.kind === 'pr' || trigger.kind === 'gerrit') return '合并请求';
  if (trigger.kind === 'push') return '代码提交';
  /* 其余渠道（Webhook / 上游流水线）不硬套一个假事件，退回触发方式文案 */
  return PIPELINE_TRIGGER_MODE_LABELS[trigger.mode];
}

/**
 * 触发人：与仓库级同口径 —— 外部事件记「提交人」（事件明细里的那个人），
 * 手动运行记点击的人，定时触发没有「人」这一说（记「—」，与仓库级 mock 一致）。
 * 不直接用 pipeline.triggerUser：外部触发时它常被写成「系统（流水线）」，
 * 挂在「触发人」这一列会读成「系统跑的」。
 */
export function resolveRunTriggerUser(pipeline: PipelineItem, runDetail: PipelineRunDetail): string {
  if (runDetail.trigger.mode === 'schedule') return '—';
  const submitter = runDetail.trigger.fields?.find((field) => field.label === '提交人')?.value;
  return submitter || runDetail.triggeredBy || pipeline.triggerUser || '—';
}

/** 某条流水线最近一次运行号：取运行记录与流水线自身 lastRunNumber 的较大值（mock 里两者偶有不齐） */
function latestRunNumberOf(
  pipeline: PipelineItem,
  runs: { pipelineId: string; runNumber: number }[],
): number {
  const own = runs.filter((run) => run.pipelineId === pipeline.id).map((run) => run.runNumber);
  return Math.max(pipeline.lastRunNumber ?? 0, ...own, 1);
}

/** 仓库级：本仓库混排运行记录 → 统一行 */
export function buildRepoRunRows(pipelines: PipelineItem[]): RunHistoryRow[] {
  const byId = new Map(pipelines.map((pipeline) => [pipeline.id, pipeline]));
  return REPO_PIPELINE_RUNS.map((run) => {
    const pipeline = byId.get(run.pipelineId);
    return {
      key: run.id,
      pipelineId: run.pipelineId,
      pipelineName: run.pipelineName,
      runNumber: run.runNumber,
      status: run.status,
      mode: runModeFromEvent(run.event),
      event: run.event,
      branch: run.branch,
      commitSha: run.commitSha,
      commitTitle: run.commitTitle,
      triggerUser: run.triggerUser,
      startedAt: run.startedAt,
      duration: run.duration,
      /* 配置版本按「该流水线最近一次运行 = 当前版本」回溯；流水线不在本仓库时不给入口 */
      configVersion: pipeline
        ? resolveRunConfigVersion(
            pipeline,
            run.runNumber,
            latestRunNumberOf(pipeline, REPO_PIPELINE_RUNS),
          ).version
        : undefined,
    };
  });
}

/**
 * 流水线级：当前运行 + 既往记录 → 统一行。
 *
 * 既往 4 条是原型演示数据（真实实现里来自运行记录表），
 * 但字段与仓库级一一对应，不再出现「这一页有、那一页没有」的字段。
 */
export function buildPipelineRunRows(
  pipeline: PipelineItem,
  runDetail: PipelineRunDetail,
): RunHistoryRow[] {
  const branch = pipeline.sourceBranch || 'develop';
  const latest = Math.max(pipeline.lastRunNumber ?? 0, runDetail.runNumber);
  const withConfig = (
    row: Omit<RunHistoryRow, 'configVersion'>,
  ): RunHistoryRow => ({
    ...row,
    configVersion: resolveRunConfigVersion(pipeline, row.runNumber, latest).version,
  });
  const seedOf = (runNumber: number) => `${pipeline.id}#${runNumber}`;
  const base = {
    pipelineId: pipeline.id,
    pipelineName: pipeline.name,
    branch,
  };
  /** 既往记录的运行号：按时间倒序排在当前运行之后 */
  const past = (offset: number) => Math.max(runDetail.runNumber - offset, 1);

  return [
    withConfig({
      ...base,
      key: 'current',
      runNumber: runDetail.runNumber,
      status: pipeline.lastRunStatus,
      mode: runModeFromTrigger(runDetail.trigger),
      event: runEventFromTrigger(runDetail.trigger),
      commitSha: deriveShortSha(seedOf(runDetail.runNumber)),
      commitTitle: pickCommitSubject(seedOf(runDetail.runNumber)),
      triggerUser: resolveRunTriggerUser(pipeline, runDetail),
      startedAt: runDetail.triggeredAt,
      duration: runDetail.duration,
      endInfo: pipeline.endInfo,
      isCurrent: true,
    }),
    withConfig({
      ...base,
      key: 'h1',
      runNumber: past(1),
      status: 'success',
      mode: '手动运行',
      event: '手动运行',
      commitSha: deriveShortSha(seedOf(past(1))),
      commitTitle: pickCommitSubject(seedOf(past(1))),
      triggerUser: pipeline.creator || 'osc-admin',
      startedAt: '2026-06-27 16:12:33',
      duration: '21m 47s',
      endInfo: `${pipeline.creator || 'osc-admin'} 在 2026-06-27 16:34:20 运行成功`,
    }),
    withConfig({
      ...base,
      key: 'h2',
      runNumber: past(2),
      status: 'success',
      mode: '定时触发',
      event: '定时触发',
      commitSha: deriveShortSha(seedOf(past(2))),
      commitTitle: pickCommitSubject(seedOf(past(2))),
      triggerUser: '—',
      startedAt: '2026-06-27 02:00:05',
      duration: '20m 55s',
      endInfo: '定时计划 0 2 * * * 在 2026-06-27 02:21:00 运行成功',
    }),
    withConfig({
      ...base,
      key: 'h3',
      runNumber: past(3),
      status: 'failed',
      mode: '手动运行',
      event: '手动运行',
      commitSha: deriveShortSha(seedOf(past(3))),
      commitTitle: pickCommitSubject(seedOf(past(3))),
      triggerUser: pipeline.creator || 'osc-admin',
      startedAt: '2026-06-26 15:41:10',
      duration: '8m 12s',
      endInfo: `${pipeline.creator || 'osc-admin'} 在 2026-06-26 15:49:22 运行失败`,
    }),
    withConfig({
      ...base,
      key: 'h4',
      runNumber: past(4),
      status: 'cancelled',
      mode: '自动触发',
      event: '合并请求',
      commitSha: deriveShortSha(seedOf(past(4))),
      commitTitle: pickCommitSubject(seedOf(past(4))),
      triggerUser: 'osc-admin',
      startedAt: '2026-06-25 11:02:41',
      duration: '3m 06s',
      endInfo: 'osc-admin 在 2026-06-25 11:05:47 取消运行',
    }),
  ];
}
