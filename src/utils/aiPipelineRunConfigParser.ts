import type { PipelineRunConfig } from './pipelineRunConfig';
import { clonePipelineRunConfig } from './pipelineRunConfig';

export interface RunConfigUpdate {
  key: string;
  value: string;
  target: 'source-branch' | 'variable';
  sourceKey?: string;
}

export type RunConfigParseResult =
  | { type: 'confirm' }
  | { type: 'adjust'; updates: RunConfigUpdate[]; summary: string }
  | { type: 'unknown' };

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
    }
  }

  return pairs;
}

function resolveBranchUpdate(
  config: PipelineRunConfig,
  rawKey: string,
  value: string,
): RunConfigUpdate | null {
  const key = rawKey.toLowerCase();

  if (BRANCH_ALIASES.has(rawKey) || BRANCH_ALIASES.has(key) || key === 'branch') {
    const source = config.sources[0];
    if (!source) return null;
    return {
      key: `${source.sourceKey}.branch`,
      value,
      target: 'source-branch',
      sourceKey: source.sourceKey,
    };
  }

  const branchKeyMatch = rawKey.match(/^([a-zA-Z0-9_-]+)\.branch$/i);
  if (branchKeyMatch) {
    const sourceKey = branchKeyMatch[1];
    const source = config.sources.find((s) => s.sourceKey === sourceKey);
    if (!source) return null;
    return {
      key: `${sourceKey}.branch`,
      value,
      target: 'source-branch',
      sourceKey,
    };
  }

  return null;
}

function resolveVariableUpdate(config: PipelineRunConfig, rawKey: string, value: string): RunConfigUpdate | null {
  const variable = config.variables.find(
    (v) => v.key === rawKey || v.key.toLowerCase() === rawKey.toLowerCase(),
  );
  if (!variable) return null;
  return {
    key: variable.key,
    value,
    target: 'variable',
  };
}

export function applyRunConfigUpdates(
  config: PipelineRunConfig,
  updates: RunConfigUpdate[],
): PipelineRunConfig {
  const next = clonePipelineRunConfig(config);

  for (const update of updates) {
    if (update.target === 'source-branch' && update.sourceKey) {
      next.sources = next.sources.map((s) =>
        s.sourceKey === update.sourceKey ? { ...s, branch: update.value } : s,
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
    return { type: 'confirm' };
  }

  const pairs = extractKeyValuePairs(trimmed);
  if (pairs.length === 0) return { type: 'unknown' };

  const updates: RunConfigUpdate[] = [];
  const unknownKeys: string[] = [];

  for (const pair of pairs) {
    const branchUpdate = resolveBranchUpdate(config, pair.key, pair.value);
    if (branchUpdate) {
      updates.push(branchUpdate);
      continue;
    }

    const variableUpdate = resolveVariableUpdate(config, pair.key, pair.value);
    if (variableUpdate) {
      updates.push(variableUpdate);
      continue;
    }

    unknownKeys.push(pair.key);
  }

  if (updates.length === 0) {
    return { type: 'unknown' };
  }

  const summaryParts = updates.map((u) => `${u.key}: ${u.value}`);
  let summary = `已更新运行配置：${summaryParts.join('，')}`;
  if (unknownKeys.length > 0) {
    summary += `。未识别的项：${unknownKeys.join('、')}（请检查 key 是否正确）`;
  }

  return { type: 'adjust', updates, summary };
}

export const RUN_CONFIG_ADJUST_EXAMPLES = [
  'branch: release',
  'JDK_VERSION: 11',
];

export function formatRunConfigAdjustHint(config: PipelineRunConfig): string {
  const variableKeys = config.variables.map((v) => v.key).join('、') || '无';
  const sourceKeys = config.sources.map((s) => `${s.sourceKey}.branch`).join('、');
  return `发送 key:value 即应用并运行，例如 ${sourceKeys ? `${sourceKeys}、` : ''}${variableKeys}。默认配置发送「确认运行」。`;
}
