/**
 * 主机组任务（主机管理 → 分组「查看主机组任务」抽屉）
 *
 * 口径（改数据前先读）：
 * 1. 一行 = **一个流水线任务**（不是一次运行）。同一次运行里的多个任务会分到不同主机上，
 *    用户问的是「这台/这组机器现在在跑什么」，所以按任务粒度看。
 * 2. 三个维度由任务自身状态决定：`queued`（排队中）/ `running`（运行中）/ `done`（已完成）。
 *    排队中的任务**还没有被派到具体主机**，`hostName` 为空——不要为了好看编一个主机名。
 * 3. 数据从 `PIPELINES` + `HOSTS` 派生而不是另写一张表：任务所属的流水线与占用的主机
 *    必须是真实存在的，否则抽屉里点开看到的流水线在列表里查不到。
 */

import { PIPELINES, type PipelineItem } from './mockPipelines';
import { HOSTS, type Host } from './mockHosts';
export type HostGroupTaskStatus = 'queued' | 'running' | 'done';

export const HOST_GROUP_TASK_STATUS_LABEL: Record<HostGroupTaskStatus, string> = {
  queued: '排队中',
  running: '运行中',
  done: '已完成',
};

export interface HostGroupTaskRow {
  /** 唯一键：流水线 id + 运行号 + 任务序位 */
  key: string;
  pipelineId: string;
  pipelineName: string;
  runNumber: number;
  /** 任务在流水线里的名字（阶段 / 任务） */
  taskName: string;
  stageName: string;
  status: HostGroupTaskStatus;
  /** 排队中还没有主机会是空串 */
  hostName: string;
  hostId: string;
  /** 排队中的「已等待」与运行中/已完成的「已执行」，同一列不同语义，由 status 决定读法 */
  startedAt: string;
  duration: string;
  /** 已完成任务的结果：成功 / 失败 / 中止；未结束为空 */
  result?: 'success' | 'failed' | 'cancelled';
  /** 已完成任务的结束时间 */
  finishedAt?: string;
  /** 触发人 */
  triggerUser: string;
}

const TASK_NAME_POOL = [
  '编译打包',
  '单元测试',
  '代码扫描',
  '镜像构建',
  '推送镜像',
  '部署到准生产',
  '冒烟校验',
  '制品归档',
];

const STAGE_NAME_POOL = ['构建', '测试', '扫描', '发布'];

/** 稳定散列：同一 (pipelineId, runNumber, index) 每次进页面看到的都是同一条，不跳动 */
function seedHash(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 100000;
  }
  return hash;
}

/**
 * 某个主机组（含全部子分组）上的任务。
 *
 * 生成规则（演示数据，真实实现来自调度系统的任务队列）：
 * - 组内主机按 `runningTasks` 拆成对应条数的运行中任务；
 * - 每条流水线再各配一条排队中任务，凑出「队列里还有东西在等」的真实观感；
 * - 已完成任务按流水线历史补齐若干条。
 */
export function buildHostGroupTasks(
  groupId: string,
  groupIds: string[],
  pipelines: PipelineItem[] = PIPELINES,
): HostGroupTaskRow[] {
  const hosts = HOSTS.filter((host) => groupIds.includes(host.groupId));
  if (hosts.length === 0) return [];

  const rows: HostGroupTaskRow[] = [];
  const runningHosts: Host[] = [];
  for (const host of hosts) {
    for (let i = 0; i < host.runningTasks; i += 1) runningHosts.push(host);
  }

  /* ── 运行中：每条占用位对应一个任务 ── */
  runningHosts.forEach((host, index) => {
    const pipeline = pipelines[index % pipelines.length];
    const runNumber = Math.max(pipeline.lastRunNumber ?? 1, 1);
    const seed = seedHash(`${groupId}:${pipeline.id}:${runNumber}:run:${index}`);
    rows.push({
      /* key = 前缀 + 主机 + 序位：三类行（run / queue / done）前缀不同，各自内部序位唯一 */
      key: `run-${host.id}-${index}`,
      pipelineId: pipeline.id,
      pipelineName: pipeline.name,
      runNumber,
      taskName: TASK_NAME_POOL[seed % TASK_NAME_POOL.length],
      stageName: STAGE_NAME_POOL[seed % STAGE_NAME_POOL.length],
      status: 'running',
      hostName: host.name,
      hostId: host.id,
      startedAt: host.updatedAt,
      duration: `${2 + (seed % 18)} 分 ${seed % 60} 秒`,
      triggerUser: pipeline.triggerUser,
    });
  });

  /* ── 排队中：还没派发到主机，hostName 必须留空 ── */
  const queuedCount = Math.min(3, hosts.reduce((sum, host) => sum + host.maxConcurrency, 0));
  for (let i = 0; i < queuedCount; i += 1) {
    const pipeline = pipelines[(i + 2) % pipelines.length];
    const runNumber = Math.max(pipeline.lastRunNumber ?? 1, 1);
    const seed = seedHash(`${groupId}:${pipeline.id}:queue:${i}`);
    rows.push({
      /* 排队行没有主机可挂 key：用 流水线 + 序位，queue- 前缀与另两类区分 */
      key: `queue-${pipeline.id}-${i}`,
      pipelineId: pipeline.id,
      pipelineName: pipeline.name,
      runNumber,
      taskName: TASK_NAME_POOL[(seed + 3) % TASK_NAME_POOL.length],
      stageName: STAGE_NAME_POOL[(seed + 1) % STAGE_NAME_POOL.length],
      status: 'queued',
      hostName: '',
      hostId: '',
      startedAt: '—',
      duration: `已等待 ${1 + (seed % 6)} 分 ${seed % 60} 秒`,
      triggerUser: pipeline.triggerUser,
    });
  }

  /* ── 已完成：按流水线历史补 2~3 条 ── */
  const doneCount = Math.min(hosts.length + 2, 5);
  for (let i = 0; i < doneCount; i += 1) {
    const pipeline = pipelines[(i + 1) % pipelines.length];
    const runNumber = Math.max((pipeline.lastRunNumber ?? 1) - (i % 2), 1);
    const host = hosts[i % hosts.length];
    const seed = seedHash(`${groupId}:${pipeline.id}:done:${i}`);
    const result: HostGroupTaskRow['result'] =
      seed % 7 === 0 ? 'failed' : seed % 11 === 0 ? 'cancelled' : 'success';
    const startedHour = 9 + (seed % 8);
    rows.push({
      /* 已完成行取流水线 + 序位：doneCount 与流水线数量无关，序位保证同组内不撞键 */
      key: `done-${pipeline.id}-${i}`,
      pipelineId: pipeline.id,
      pipelineName: pipeline.name,
      runNumber,
      taskName: TASK_NAME_POOL[(seed + 5) % TASK_NAME_POOL.length],
      stageName: STAGE_NAME_POOL[(seed + 2) % STAGE_NAME_POOL.length],
      status: 'done',
      hostName: host.name,
      hostId: host.id,
      startedAt: `2026-11-24 ${String(startedHour).padStart(2, '0')}:${String(seed % 60).padStart(2, '0')}:00`,
      duration: `${1 + (seed % 12)} 分 ${seed % 60} 秒`,
      result,
      finishedAt: `2026-11-24 ${String(startedHour).padStart(2, '0')}:${String(
        (seed + 8) % 60,
      ).padStart(2, '0')}:${String((seed + 21) % 60).padStart(2, '0')}`,
      triggerUser: pipeline.triggerUser,
    });
  }

  return rows;
}

 /** 三个维度的条数（抽屉头部的分段标签直接用，不再各处 filter().length） */
export function countHostGroupTasks(
  rows: HostGroupTaskRow[],
): Record<HostGroupTaskStatus, number> {
  return {
    queued: rows.filter((row) => row.status === 'queued').length,
    running: rows.filter((row) => row.status === 'running').length,
    done: rows.filter((row) => row.status === 'done').length,
  };
}

/**
 * 单台主机上的任务（主机管理 → 行内「任务」抽屉）。
 *
 * 与主机组任务共用同一种行结构，差别只在取值口径：
 *   · 只取**这台主机自己**的任务，不汇总分组 —— 用户点的是具体某一台；
 *   · 排队中的任务**不算在这台机器上**：它还没被派发，主机是谁还没定。
 *     所以「这台机器的排队中」恒为 0，抽屉里那一档要能解释清楚，不能凭空编几条。
 */
export function buildHostTasks(
  hostId: string,
  hosts: Host[],
  pipelines: PipelineItem[] = PIPELINES,
): HostGroupTaskRow[] {
  const host = hosts.find((item) => item.id === hostId);
  if (!host) return [];

  const rows: HostGroupTaskRow[] = [];

  for (let i = 0; i < host.runningTasks; i += 1) {
    const pipeline = pipelines[(seedHash(host.id) + i) % pipelines.length];
    const seed = seedHash(`${host.id}:${pipeline.id}:run:${i}`);
    rows.push({
      key: `run-${host.id}-${i}`,
      pipelineId: pipeline.id,
      pipelineName: pipeline.name,
      runNumber: Math.max(pipeline.lastRunNumber ?? 1, 1),
      taskName: TASK_NAME_POOL[seed % TASK_NAME_POOL.length],
      stageName: STAGE_NAME_POOL[seed % STAGE_NAME_POOL.length],
      status: 'running',
      hostName: host.name,
      hostId: host.id,
      startedAt: host.updatedAt,
      duration: `${2 + (seed % 18)} 分 ${seed % 60} 秒`,
      triggerUser: pipeline.triggerUser,
    });
  }

  /* 已完成：一台机器上最多补 3 条，保证抽屉打开时有内容可看 */
  for (let i = 0; i < 3; i += 1) {
    const pipeline = pipelines[(seedHash(host.id) + i + 1) % pipelines.length];
    const seed = seedHash(`${host.id}:${pipeline.id}:done:${i}`);
    const result: HostGroupTaskRow['result'] =
      seed % 6 === 0 ? 'failed' : seed % 13 === 0 ? 'cancelled' : 'success';
    const hour = 9 + (seed % 8);
    rows.push({
      key: `done-${host.id}-${i}`,
      pipelineId: pipeline.id,
      pipelineName: pipeline.name,
      runNumber: Math.max((pipeline.lastRunNumber ?? 1) - (i % 2), 1),
      taskName: TASK_NAME_POOL[(seed + 5) % TASK_NAME_POOL.length],
      stageName: STAGE_NAME_POOL[(seed + 2) % STAGE_NAME_POOL.length],
      status: 'done',
      hostName: host.name,
      hostId: host.id,
      startedAt: `2026-11-24 ${String(hour).padStart(2, '0')}:${String(seed % 60).padStart(2, '0')}:00`,
      duration: `${1 + (seed % 12)} 分 ${seed % 60} 秒`,
      result,
      finishedAt: `2026-11-24 ${String(hour).padStart(2, '0')}:${String(
        (seed + 8) % 60,
      ).padStart(2, '0')}:${String((seed + 21) % 60).padStart(2, '0')}`,
      triggerUser: pipeline.triggerUser,
    });
  }

  return rows;
}
