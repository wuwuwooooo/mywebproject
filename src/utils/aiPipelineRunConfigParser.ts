import type { PipelineRunConfig } from './pipelineRunConfig';
import {
  clonePipelineRunConfig,
  getVariableDisplayValue,
  SECRET_PARAM_MASK,
} from './pipelineRunConfig';

export interface RunConfigUpdate {
  key: string;
  value: string;
  target: 'source-branch' | 'source-commit' | 'source-pr' | 'source-tag' | 'variable';
  sourceKey?: string;
}

export type RunConfigParseResult =
  | { type: 'confirm' }
  | { type: 'adjust'; updates: RunConfigUpdate[]; summary: string }
  | { type: 'unknown'; reason?: string };

const CONFIRM_PATTERNS = /^(确认运行|开始运行|继续运行|立即运行|确认执行|执行运行|运行吧|直接运行|确认)$/;

const BRANCH_ALIASES = new Set(['branch', '分支', 'source.branch', '源分支', '代码分支']);

function normalizeKey(key: string): string {
  return key.trim().replace(/\s+/g, '');
}

function extractKeyValuePairs(text: string): { key: string; value: string }[] {
  const pairs: { key: string; value: string }[] = [];
  const segments = text
    .split(/[,，;；\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const segment of segments) {
    const kvMatch = segment.match(/^([a-zA-Z0-9_.\u4e00-\u9fa5-]+)\s*[:：=]\s*(.+)$/);
    if (kvMatch) {
      pairs.push({ key: normalizeKey(kvMatch[1]), value: kvMatch[2].trim() });
      continue;
    }

    const branchMatch = segment.match(/(?:分支|branch)\s*(?:改为|调整为|设为|换成|用)\s*[「"']?(\S+?)[」"']?$/i);
    if (branchMatch) {
      pairs.push({ key: 'branch', value: branchMatch[1] });
      continue;
    }

    const commitMatch = segment.match(/(?:提交|commit)\s*(?:改为|调整为|设为|换成|用)\s*[「"']?(\S+?)[」"']?$/i);
    if (commitMatch) {
      pairs.push({ key: 'commit', value: commitMatch[1] });
      continue;
    }

    const prMatch = segment.match(/\bpr\s*(?:改为|调整为|设为|换成|用)?\s*[「"']?(\S+?)[」"']?$/i);
    if (prMatch) {
      pairs.push({ key: 'pr', value: prMatch[1] });
      continue;
    }

    const tagMatch = segment.match(/(?:标签|tag)\s*(?:改为|调整为|设为|换成|用)\s*[「"']?(\S+?)[」"']?$/i);
    if (tagMatch) {
      pairs.push({ key: 'tag', value: tagMatch[1] });
    }
  }

  return pairs;
}

function resolveSourceFieldUpdate(
  config: PipelineRunConfig,
  rawKey: string,
  value: string,
): RunConfigUpdate | null {
  const key = rawKey.toLowerCase();
  const branchKeyMatch = rawKey.match(/^([a-zA-Z0-9_-]+)\.(branch|commit|pr|tag)$/i);
  const sourceKey = branchKeyMatch?.[1];
  const field = branchKeyMatch?.[2]?.toLowerCase();
  const source =
    (sourceKey ? config.sources.find((s) => s.sourceKey === sourceKey) : undefined) ??
    config.sources[0];
  if (!source) return null;

  const resolvedSourceKey = source.sourceKey;

  if (BRANCH_ALIASES.has(rawKey) || BRANCH_ALIASES.has(key) || key === 'branch' || field === 'branch') {
    return { key: `${resolvedSourceKey}.branch`, value, target: 'source-branch', sourceKey: resolvedSourceKey };
  }
  if (key === 'commit' || field === 'commit') {
    return { key: `${resolvedSourceKey}.commit`, value, target: 'source-commit', sourceKey: resolvedSourceKey };
  }
  if (key === 'pr' || field === 'pr') {
    return { key: `${resolvedSourceKey}.pr`, value, target: 'source-pr', sourceKey: resolvedSourceKey };
  }
  if (key === 'tag' || field === 'tag') {
    return { key: `${resolvedSourceKey}.tag`, value, target: 'source-tag', sourceKey: resolvedSourceKey };
  }

  return null;
}

function resolveVariableUpdate(config: PipelineRunConfig, rawKey: string, value: string): RunConfigUpdate | null {
  const variable = config.variables.find(
    (v) => v.key === rawKey || v.key.toLowerCase() === rawKey.toLowerCase(),
  );
  if (!variable) return null;
  if (variable.isSecret) return null;
  return {
    key: variable.key,
    value,
    target: 'variable',
  };
}

export function validateRunConfig(config: PipelineRunConfig): { ok: boolean; errors: string[] } {
  const errors: string[] = [];

  for (const source of config.sources) {
    if (source.refType === 'branch' && !source.branch.trim()) {
      errors.push(`${source.sourceKey} 的分支不能为空`);
    }
    if (source.refType === 'commit' && !source.commitId?.trim()) {
      errors.push(`${source.sourceKey} 的提交 ID 不能为空`);
    }
    if (source.refType === 'pr' && !source.pr?.trim()) {
      errors.push(`${source.sourceKey} 的 PR 编号不能为空`);
    }
    if (source.refType === 'tag' && !source.tag?.trim()) {
      errors.push(`${source.sourceKey} 的标签不能为空`);
    }
  }

  for (const variable of config.variables) {
    if (variable.isSecret) continue;
    if (variable.type === 'boolean' && !/^(true|false)$/i.test(variable.value)) {
      errors.push(`${variable.key} 须为 true 或 false`);
    }
    if (variable.type === 'number' && Number.isNaN(Number(variable.value))) {
      errors.push(`${variable.key} 须为有效数字`);
    }
    if (!variable.value.trim() && !variable.isSecret) {
      errors.push(`${variable.key} 不能为空`);
    }
  }

  return { ok: errors.length === 0, errors };
}

export function applyRunConfigUpdates(
  config: PipelineRunConfig,
  updates: RunConfigUpdate[],
): PipelineRunConfig {
  const next = clonePipelineRunConfig(config);

  for (const update of updates) {
    if (!update.sourceKey && update.target.startsWith('source-')) continue;

    if (update.target === 'source-branch' && update.sourceKey) {
      next.sources = next.sources.map((s) =>
        s.sourceKey === update.sourceKey
          ? { ...s, refType: 'branch', branch: update.value, refLabel: update.value }
          : s,
      );
    }
    if (update.target === 'source-commit' && update.sourceKey) {
      next.sources = next.sources.map((s) =>
        s.sourceKey === update.sourceKey
          ? { ...s, refType: 'commit', commitId: update.value, refLabel: update.value.slice(0, 12) }
          : s,
      );
    }
    if (update.target === 'source-pr' && update.sourceKey) {
      next.sources = next.sources.map((s) =>
        s.sourceKey === update.sourceKey
          ? { ...s, refType: 'pr', pr: update.value, refLabel: `PR ${update.value}` }
          : s,
      );
    }
    if (update.target === 'source-tag' && update.sourceKey) {
      next.sources = next.sources.map((s) =>
        s.sourceKey === update.sourceKey
          ? { ...s, refType: 'tag', tag: update.value, refLabel: update.value }
          : s,
      );
    }
    if (update.target === 'variable') {
      next.variables = next.variables.map((v) =>
        v.key === update.key ? { ...v, value: update.value } : v,
      );
    }
  }

  return next;
}

export function parseRunConfigUserMessage(text: string, config: PipelineRunConfig): RunConfigParseResult {
  const trimmed = text.trim();
  if (!trimmed) return { type: 'unknown' };

  if (CONFIRM_PATTERNS.test(trimmed)) {
    const validation = validateRunConfig(config);
    if (!validation.ok) {
      return {
        type: 'unknown',
        reason: `运行配置校验未通过：${validation.errors.join('；')}。请修改后重新确认运行。`,
      };
    }
    return { type: 'confirm' };
  }

  const pairs = extractKeyValuePairs(trimmed);
  if (pairs.length === 0) return { type: 'unknown' };

  const updates: RunConfigUpdate[] = [];
  const unknownKeys: string[] = [];
  const blockedKeys: string[] = [];

  for (const pair of pairs) {
    const variable = config.variables.find(
      (v) => v.key === pair.key || v.key.toLowerCase() === pair.key.toLowerCase(),
    );
    if (variable?.isSecret) {
      blockedKeys.push(pair.key);
      continue;
    }

    const sourceUpdate = resolveSourceFieldUpdate(config, pair.key, pair.value);
    if (sourceUpdate) {
      updates.push(sourceUpdate);
      continue;
    }

    const variableUpdate = resolveVariableUpdate(config, pair.key, pair.value);
    if (variableUpdate) {
      updates.push(variableUpdate);
      continue;
    }

    unknownKeys.push(pair.key);
  }

  if (blockedKeys.length > 0 && updates.length === 0) {
    return {
      type: 'unknown',
      reason: `参数 ${blockedKeys.join('、')} 为密文参数，无法在对话中修改。如需更改请前往流水线页面手动触发。`,
    };
  }

  if (updates.length === 0) {
    return { type: 'unknown' };
  }

  const summaryParts = updates.map((u) => `${u.key}: ${u.value}`);
  let summary = `已更新运行配置：${summaryParts.join('，')}。请确认无误后发送「确认运行」。`;
  if (unknownKeys.length > 0) {
    summary += ` 未识别的项：${unknownKeys.join('、')}。`;
  }
  if (blockedKeys.length > 0) {
    summary += ` 密文参数 ${blockedKeys.join('、')} 已跳过（请前往页面修改）。`;
  }

  return { type: 'adjust', updates, summary };
}

export const RUN_CONFIG_ADJUST_EXAMPLES = [
  'branch: release',
  'JDK_VERSION: 11',
  'pr: 128',
];

export function formatRunConfigAdjustHint(config: PipelineRunConfig): string {
  const variableKeys = config.variables
    .filter((v) => !v.isSecret)
    .map((v) => v.key)
    .join('、') || '无';
  const sourceKeys = config.sources
    .map((s) => `${s.sourceKey}.branch / commit / pr / tag`)
    .join('、');
  const secretKeys = config.variables.filter((v) => v.isSecret).map((v) => v.key);
  const secretHint =
    secretKeys.length > 0
      ? ` 密文参数 ${secretKeys.join('、')} 显示为 ${SECRET_PARAM_MASK}，不可在对话中修改。`
      : '';
  return `发送 key:value 可调整配置（如 ${sourceKeys ? `${sourceKeys}、` : ''}${variableKeys}），调整后将回显新配置；确认无误后发送「确认运行」。${secretHint}`;
}

export function formatRunConfigPlainText(config: PipelineRunConfig): string {
  const lines: string[] = [`即将运行：${config.pipelineName}`];
  if (config.spaceName || config.groupName) {
    lines.push(`空间：${config.spaceName ?? '—'} · 分组：${config.groupName ?? '—'}`);
  }
  if (config.sources.length > 0) {
    lines.push('代码源');
    for (const source of config.sources) {
      lines.push(`  ${source.sourceName} · ${source.repo}`);
      lines.push(`  ${formatSourceRefDisplay(source)}`);
    }
  }
  if (config.variables.length > 0) {
    lines.push('运行参数');
    for (const v of config.variables) {
      lines.push(`  ${v.key} = ${getVariableDisplayValue(v)}`);
    }
  }
  return lines.join('\n');
}

export function parseRerunReply(text: string): 'accept' | 'decline' | 'unknown' {
  const trimmed = text.trim();
  if (/^(不用|暂不需要|暂不运行|取消|否)/.test(trimmed)) return 'decline';
  if (/重新运行|再跑一次|重跑|确认运行|运行吧/.test(trimmed)) return 'accept';
  return 'unknown';
}

export function parseFixOfferReply(text: string): 'accept' | 'decline' | 'unknown' {
  const trimmed = text.trim();
  if (/^(不用|暂不需要|先看日志|取消|不需要|否)/.test(trimmed)) return 'decline';
  if (/需要修复|帮我修|修复一下|继续|需要|要修复/.test(trimmed)) return 'accept';
  return 'unknown';
}

function formatSourceRefDisplay(source: PipelineRunConfig['sources'][number]): string {
  const parts: string[] = [];
  if (source.branch) parts.push(source.branch);
  if (source.commitId) parts.push(source.commitId);
  if (source.pr) parts.push(`PR ${source.pr}`);
  if (source.tag) parts.push(source.tag);
  if (source.refLabel && !parts.includes(source.refLabel)) parts.push(source.refLabel);
  return parts.filter(Boolean).join(' · ');
}
