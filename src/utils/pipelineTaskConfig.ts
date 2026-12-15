import { parse } from 'yaml';
import type { PipelineItem } from '../data/mockPipelines';
import type { PipelineJobRun } from '../data/mockPipelineRunDetail';
import { getPipelineVersions } from '../data/mockPipelineVersions';
import { buildVersionYamlSnapshots } from './pipelineVersionYaml';

/** 任务配置里的一项，供只读展示 */
export interface TaskConfigField {
  /** 字段名，如「执行镜像」 */
  label: string;
  /** 已格式化好的值，空值统一是「—」 */
  value: string;
  /** 需要等宽字体展示的字段（镜像、命令、插件标识） */
  mono?: boolean;
}

/** 一个任务的只读配置 */
export interface TaskConfigView {
  taskId: string;
  taskName: string;
  stageName: string;
  /** 运行态：这个任务在本次运行里是什么状态 */
  runStatus: PipelineJobRun['status'];
  /** 该配置取自哪一版（本次运行固化的版本号） */
  versionLabel?: string;
  /** 基础信息 */
  basics: TaskConfigField[];
  /** 执行配置 */
  runtime: TaskConfigField[];
  /** 编排关系 */
  orchestration: TaskConfigField[];
  /** 该配置是否只在流水线配置里可见、运行记录里没有留档 */
  note?: string;
}

interface RawJob {
  name?: string;
  plugin?: string;
  image?: string;
  command?: string;
  timeout?: number;
  retries?: number;
  dependsOn?: string[];
  qualityGate?: boolean;
  taskType?: string;
}

interface RawStage {
  name?: string;
  executionMode?: string;
  approval?: string;
  jobs?: Record<string, RawJob>;
}

const EMPTY = '—';

function text(value: unknown): string {
  if (value === undefined || value === null || value === '') return EMPTY;
  if (typeof value === 'boolean') return value ? '开启' : '关闭';
  return String(value);
}

/**
 * 从某个版本的 YAML 快照里取出一个任务的配置。
 *
 * 为什么读版本快照而不是读 pipeline.stages：
 * 运行详情里的任务只有运行态字段（状态、耗时、日志），配置字段（镜像、命令、超时）
 * 根本不在运行记录里。而版本快照正是「这次运行用的那份配置」，是唯一能对上来源的。
 * 任务 id 在快照里会被规范化成下划线形式，所以按 id 找不到时再退回按任务名匹配。
 */
function findJobInYaml(yamlText: string, job: PipelineJobRun): { stage?: RawStage; job?: RawJob } {
  try {
    const doc = parse(yamlText) as { stages?: Record<string, RawStage> } | null;
    const stages = doc?.stages;
    if (!stages || typeof stages !== 'object') return {};

    const normalizedId = job.id.replace(/[^a-zA-Z0-9_]/g, '_');
    for (const stage of Object.values(stages)) {
      const jobs = stage?.jobs;
      if (!jobs || typeof jobs !== 'object') continue;
      if (jobs[normalizedId]) return { stage, job: jobs[normalizedId] };
      const byName = Object.values(jobs).find((item) => item?.name === job.name);
      if (byName) return { stage, job: byName };
    }
    return {};
  } catch {
    return {};
  }
}

/**
 * 构造某个任务在当前运行下的只读配置视图。
 *
 * 取值优先级：版本快照里的 YAML > 运行记录里的兜底值（插件、Agent）。
 * 版本快照取不到（例如 YAML 解析失败）时不报错，仍返回运行态可见的那部分，
 * 并在 note 里说明来源受限，避免抽屉里出现一片空白。
 */
export function buildTaskConfigView(
  pipeline: PipelineItem,
  job: PipelineJobRun,
  allJobs: PipelineJobRun[],
): TaskConfigView {
  const version = getPipelineVersions(pipeline).find((item) => item.current) ?? getPipelineVersions(pipeline)[0];
  const snapshot = version ? buildVersionYamlSnapshots(pipeline, getPipelineVersions(pipeline)).get(version.id) : undefined;
  const { stage, job: rawJob } = snapshot?.yaml ? findJobInYaml(snapshot.yaml, job) : {};

  /** 同阶段内位于本任务之前的任务，用来解释 dependsOn */
  const stageJobs = allJobs.filter((item) => item.stageId === job.stageId);
  const indexInStage = stageJobs.findIndex((item) => item.id === job.id);

  const dependsOn = rawJob?.dependsOn?.length
    ? rawJob.dependsOn.join('、')
    : indexInStage <= 0
      ? '无（阶段内首个任务）'
      : stageJobs
          .slice(0, indexInStage)
          .map((item) => item.name)
          .join('、');

  return {
    taskId: job.id,
    taskName: job.name,
    stageName: job.stageName,
    runStatus: job.status,
    versionLabel: version?.version,
    basics: [
      { label: '任务名称', value: text(rawJob?.name ?? job.name) },
      { label: '所属阶段', value: text(job.stageName) },
      { label: '任务标识', value: text(job.id), mono: true },
      { label: '使用插件', value: text(rawJob?.plugin ?? job.pluginId ?? job.plugin), mono: true },
    ],
    runtime: [
      { label: '执行镜像', value: text(rawJob?.image), mono: true },
      { label: '执行命令', value: text(rawJob?.command), mono: true },
      { label: '超时时间', value: rawJob?.timeout !== undefined ? `${rawJob.timeout} 分钟` : EMPTY },
      { label: '失败重试', value: rawJob?.retries !== undefined ? `${rawJob.retries} 次` : '不重试' },
      { label: '质量门禁', value: text(Boolean(rawJob?.qualityGate)) },
    ],
    orchestration: [
      {
        label: '阶段编排',
        value: stage?.executionMode === 'parallel' ? '并行（阶段内任务同时触发）' : '串行（按顺序执行）',
      },
      { label: '前置依赖', value: dependsOn },
      { label: '阶段审批', value: stage?.approval === 'required' ? '需要人工审批' : '不需要审批' },
    ],
    note: snapshot?.yaml
      ? undefined
      : '该任务的配置未能从版本快照还原，以下仅展示运行记录里保留的字段。',
  };
}

/** 任务运行态的中文文案，供抽屉复用 */
export function taskRunStatusText(status: PipelineJobRun['status']): string {
  const map: Record<PipelineJobRun['status'], string> = {
    success: '成功',
    failed: '失败',
    running: '运行中',
    pending: '未执行',
    skipped: '已跳过',
    cancelled: '已取消',
    waiting_approval: '等待审批',
  };
  return map[status];
}
