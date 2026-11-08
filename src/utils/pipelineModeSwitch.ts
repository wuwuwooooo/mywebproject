import { parse } from 'yaml';
import type { OrchestrationStage } from '../data/mockPipelineOrchestration';
import type { YamlValidationError } from './pipelineYamlValidator';
import { YAML_PIPELINE_PLUGINS } from '../data/mockPipelines';
import { detectParameterIssues, type YamlParameterIssue } from './pipelineVariablesYaml';
import type { PipelineGlobalVariable } from '../data/mockPipelineGlobalVariables';

/**
 * 配置方式切换的前置检查。
 *
 * YAML → 图形化 是「有损转换」：YAML 是图灵完备的文本，画布只认结构化的
 * stages/jobs 与已注册插件。所以切之前必须把「哪些内容带不过去」摊开给用户，
 * 由用户决定是否接受丢弃，而不是静默吞掉。
 */

/** 图形化插件清单能识别的 plugin 标识（含版本号前缀匹配） */
const KNOWN_PLUGIN_IDS = new Set(YAML_PIPELINE_PLUGINS.map((p) => p.identifier.toLowerCase()));

/** 画布能表达的内置占位插件 */
const BUILTIN_PLUGIN_IDS = new Set(['builtin_script']);

function isKnownPlugin(plugin: string): boolean {
  if (!plugin.trim()) return false;
  // `maven_build@v1.0` → `maven_build`
  const bare = plugin.split('@')[0].trim().toLowerCase();
  return KNOWN_PLUGIN_IDS.has(bare) || BUILTIN_PLUGIN_IDS.has(bare);
}

/** 平铺 YAML 的所有 job，便于比对 */
interface FlatJob {
  stageId: string;
  jobId: string;
  plugin: string;
  name: string;
  /** 该 job 除 plugin/name/dependsOn 外还带了哪些键 */
  extraKeys: string[];
}

function flattenJobs(stages: OrchestrationStage[]): FlatJob[] {
  return stages.flatMap((stage) =>
    stage.tasks.map((task) => ({
      stageId: stage.id,
      jobId: task.id,
      plugin: task.plugin,
      name: task.name,
      extraKeys: [],
    })),
  );
}

/** 一项在转图形化后会被丢弃的内容 */
export interface ConversionLoss {
  /** 位置，如「阶段 build / 任务 maven」 */
  location: string;
  /** 丢了什么 */
  detail: string;
  /** 原因 */
  reason: string;
}

/** 切换检查结果 */
export interface SwitchToVisualCheck {
  /** YAML 语法或结构校验错误（有则直接阻断） */
  errors: YamlValidationError[];
  /** 转换会丢失的内容（需用户确认） */
  losses: ConversionLoss[];
  /** 参数相关问题 */
  parameterIssues: YamlParameterIssue[];
  /** 清理后的 YAML（用户确认丢弃后才用） */
  sanitizedYaml?: string;
}

/**
 * 从 YAML 原文里找出「带 with 参数」的 job。
 *
 * 不能拿整段文本去 `^\\s+with:` 匹配：那样只要有任意一个任务用了 with，
 * 排在前面的所有任务都会被误报成「带 with 参数」。
 * 这里按 yaml 结构逐层走 stages.*.jobs.*，只看该 job 自己的键。
 */
function readJobsWithParams(yamlText: string): { stageId: string; jobId: string }[] {
  let doc: Record<string, unknown>;
  try {
    const parsed = parse(yamlText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
    doc = parsed as Record<string, unknown>;
  } catch {
    return [];
  }

  const stages = doc.stages;
  if (!stages || typeof stages !== 'object' || Array.isArray(stages)) return [];

  const found: { stageId: string; jobId: string }[] = [];
  for (const [stageId, stageValue] of Object.entries(stages as Record<string, unknown>)) {
    if (!stageValue || typeof stageValue !== 'object') continue;
    const jobs = (stageValue as Record<string, unknown>).jobs;
    if (!jobs || typeof jobs !== 'object' || Array.isArray(jobs)) continue;
    for (const [jobId, jobValue] of Object.entries(jobs as Record<string, unknown>)) {
      if (!jobValue || typeof jobValue !== 'object') continue;
      const keys = Object.keys(jobValue as Record<string, unknown>);
      if (keys.includes('with')) found.push({ stageId, jobId });
    }
  }
  return found;
}

/**
 * 检查「YAML → 图形化」是否可行，并列出会丢失的内容。
 *
 * @param yamlText 当前 YAML
 * @param parsedStages 已解析出的画布阶段
 * @param validationErrors YAML 校验错误
 * @param formVariables 当前表单里的参数（用于识别加密参数被写成明文）
 */
export function checkSwitchToVisual(
  yamlText: string,
  parsedStages: OrchestrationStage[],
  validationErrors: YamlValidationError[],
  formVariables: PipelineGlobalVariable[],
): SwitchToVisualCheck {
  const losses: ConversionLoss[] = [];
  const parameterIssues = detectParameterIssues(yamlText, formVariables);

  // 1. 结构层面：解析不出阶段，等于画布空白
  if (parsedStages.length === 0 && validationErrors.length === 0) {
    losses.push({
      location: '整条流水线',
      detail: '未能从 YAML 中解析出任何阶段',
      reason: '画布需要 stage / jobs 结构才能展示',
    });
  }

  // 2. 插件层面：画布认不出的插件，转过去只剩一个占位任务
  for (const job of flattenJobs(parsedStages)) {
    if (job.plugin && !isKnownPlugin(job.plugin)) {
      losses.push({
        location: `阶段 ${job.stageId} / 任务 ${job.jobId}`,
        detail: `插件 ${job.plugin} 不在插件清单中`,
        reason: '画布只能渲染插件清单内的任务，该任务将丢失参数配置',
      });
    }
  }

  // 3. 插件的 with 参数：画布不承载任意键值，转过去后需在任务详情里重配
  for (const job of readJobsWithParams(yamlText)) {
    losses.push({
      location: `阶段 ${job.stageId} / 任务 ${job.jobId}`,
      detail: '插件 with 参数配置',
      reason: '画布不保存任务的键值参数，转为图形化后需在任务详情中重新填写',
    });
  }

  return {
    errors: validationErrors,
    losses,
    parameterIssues,
    // 只有「插件认不出」这类内容能自动摘掉；with 参数属于需用户重配，不参与自动清理
    sanitizedYaml: losses.length > 0 ? stripUnsupportedContent(yamlText, parsedStages) : undefined,
  };
}

/**
 * 去掉画布承载不了的内容。
 * 只摘「画布认不出的插件对应的 job」，其余结构原样保留，避免过度破坏用户脚本。
 */
function stripUnsupportedContent(
  yamlText: string,
  parsedStages: OrchestrationStage[],
): string {
  const unknownJobs = new Set(
    flattenJobs(parsedStages)
      .filter((job) => job.plugin && !isKnownPlugin(job.plugin))
      .map((job) => job.jobId),
  );
  if (unknownJobs.size === 0) return yamlText;

  const lines = yamlText.split('\n');
  const output: string[] = [];
  let skipping = false;
  let skipIndent = 0;

  for (const line of lines) {
    const jobMatch = line.match(/^(\s+)([A-Za-z0-9_-]+):\s*$/);
    if (jobMatch && unknownJobs.has(jobMatch[2])) {
      skipping = true;
      skipIndent = jobMatch[1].length;
      continue;
    }
    if (skipping) {
      const indent = line.match(/^(\s*)/)?.[1].length ?? 0;
      // 缩进回到同级或更浅 → 该 job 结束
      if (line.trim() !== '' && indent <= skipIndent) {
        skipping = false;
      } else {
        continue;
      }
    }
    output.push(line);
  }

  return output.join('\n');
}

/**
 * 图形化 → YAML 时被自动补上的默认声明。
 * 用户从图形化切过去，看到 YAML 里冒出这些没写过的内容，需要提前告知。
 */
export interface DefaultDeclaration {
  /** 补在了哪里 */
  path: string;
  /** 补了什么 */
  statement: string;
}

export function diffDefaultsAddedByCanvas(stages: OrchestrationStage[]): DefaultDeclaration[] {
  const added: DefaultDeclaration[] = [];

  for (const stage of stages) {
    if (stage.mode === 'parallel' && stage.tasks.length > 1) {
      added.push({
        path: `stages.${stage.id}.executionMode`,
        statement: 'executionMode: parallel（阶段内任务并行，画布默认）',
      });
    }
    if (stage.linkMode === 'parallel') {
      added.push({
        path: `stages.${stage.id}.stageLinkMode`,
        statement: 'stageLinkMode: parallel（与前一个阶段并行）',
      });
    }
    if (stage.needsApproval) {
      added.push({
        path: `stages.${stage.id}.approval`,
        statement: "approval: required（该阶段需人工审批）",
      });
    }
    for (const task of stage.tasks) {
      if (!task.plugin) {
        added.push({
          path: `stages.${stage.id}.jobs.${task.id}.plugin`,
          statement: 'plugin: BUILTIN_SCRIPT（画布任务未指定插件时的兜底）',
        });
      }
    }
  }

  return added;
}
