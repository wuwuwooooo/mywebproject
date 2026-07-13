import type { PluginRuntime } from '../data/mockPlugins';
import type {
  PluginBackendStep,
  PluginDevConfig,
  PluginFormComponent,
} from '../data/mockPluginDevConfig';
import { PLUGIN_COMPONENT_TYPE_LABELS } from '../data/pluginComponentLibrary';
import { PLUGIN_RUNTIME_CARDS } from '../data/mockPluginDevConfig';

export type DiffAction = 'added' | 'removed' | 'updated' | 'unchanged';

export interface FormFieldDiff {
  action: DiffAction;
  name: string;
  label: string;
  type: string;
  required: boolean;
  secret?: boolean;
  defaultValue?: string;
  before?: Partial<PluginFormComponent>;
  after?: Partial<PluginFormComponent>;
  changedFields?: string[];
}

export interface StepDiff {
  action: DiffAction;
  name: string;
  language: string;
  beforeCommand?: string;
  afterCommand?: string;
}

export interface ResultComponentDiff {
  action: DiffAction;
  name: string;
  label: string;
  type: string;
}

export interface AiModifyDiffReport {
  summary: string;
  markdown: string;
  stats: {
    formFields: { before: number; after: number };
    steps: { before: number; after: number };
    resultComponents: { before: number; after: number };
  };
  runtime?: { before: PluginRuntime; after: PluginRuntime };
  callback?: { before: boolean; after: boolean; scriptChanged: boolean };
  formDiffs: FormFieldDiff[];
  stepDiffs: StepDiff[];
  resultDiffs: ResultComponentDiff[];
  hasChanges: boolean;
}

const RUNTIME_LABEL: Record<PluginRuntime, string> = Object.fromEntries(
  PLUGIN_RUNTIME_CARDS.map((c) => [c.value, c.title]),
) as Record<PluginRuntime, string>;

function cmpFields(a: PluginFormComponent, b: PluginFormComponent): string[] {
  const changed: string[] = [];
  if (a.label !== b.label) changed.push('标签');
  if (a.type !== b.type) changed.push('类型');
  if (a.required !== b.required) changed.push('必填');
  if (a.secret !== b.secret) changed.push('密钥');
  if ((a.defaultValue ?? '') !== (b.defaultValue ?? '')) changed.push('默认值');
  if ((a.description ?? '') !== (b.description ?? '')) changed.push('说明');
  return changed;
}

function diffFormComponents(before: PluginFormComponent[], after: PluginFormComponent[]): FormFieldDiff[] {
  const beforeMap = new Map(before.map((c) => [c.name, c]));
  const afterMap = new Map(after.map((c) => [c.name, c]));
  const diffs: FormFieldDiff[] = [];

  for (const [name, comp] of afterMap) {
    const prev = beforeMap.get(name);
    if (!prev) {
      diffs.push({
        action: 'added',
        name,
        label: comp.label,
        type: PLUGIN_COMPONENT_TYPE_LABELS[comp.type] ?? comp.type,
        required: comp.required,
        secret: comp.secret,
        defaultValue: comp.defaultValue,
        after: comp,
      });
    } else {
      const changedFields = cmpFields(prev, comp);
      if (changedFields.length > 0) {
        diffs.push({
          action: 'updated',
          name,
          label: comp.label,
          type: PLUGIN_COMPONENT_TYPE_LABELS[comp.type] ?? comp.type,
          required: comp.required,
          secret: comp.secret,
          defaultValue: comp.defaultValue,
          before: prev,
          after: comp,
          changedFields,
        });
      }
    }
  }

  for (const [name, comp] of beforeMap) {
    if (!afterMap.has(name)) {
      diffs.push({
        action: 'removed',
        name,
        label: comp.label,
        type: PLUGIN_COMPONENT_TYPE_LABELS[comp.type] ?? comp.type,
        required: comp.required,
        before: comp,
      });
    }
  }

  return diffs;
}

function diffSteps(before: PluginBackendStep[], after: PluginBackendStep[]): StepDiff[] {
  const beforeCustom = before.filter((s) => s.type === 'custom');
  const afterCustom = after.filter((s) => s.type === 'custom');
  const diffs: StepDiff[] = [];
  const maxLen = Math.max(beforeCustom.length, afterCustom.length);

  for (let i = 0; i < maxLen; i += 1) {
    const prev = beforeCustom[i];
    const next = afterCustom[i];
    if (!prev && next) {
      diffs.push({
        action: 'added',
        name: next.name,
        language: next.language,
        afterCommand: next.command,
      });
    } else if (prev && !next) {
      diffs.push({
        action: 'removed',
        name: prev.name,
        language: prev.language,
        beforeCommand: prev.command,
      });
    } else if (prev && next) {
      if (prev.name !== next.name || prev.language !== next.language || prev.command !== next.command) {
        diffs.push({
          action: 'updated',
          name: next.name,
          language: next.language,
          beforeCommand: prev.command,
          afterCommand: next.command,
        });
      }
    }
  }

  return diffs;
}

function diffResultComponents(before: PluginFormComponent[], after: PluginFormComponent[]): ResultComponentDiff[] {
  const beforeMap = new Map(before.map((c) => [c.name, c]));
  const afterMap = new Map(after.map((c) => [c.name, c]));
  const diffs: ResultComponentDiff[] = [];

  for (const [name, comp] of afterMap) {
    if (!beforeMap.has(name)) {
      diffs.push({
        action: 'added',
        name,
        label: comp.label,
        type: PLUGIN_COMPONENT_TYPE_LABELS[comp.type] ?? comp.type,
      });
    } else {
      const prev = beforeMap.get(name)!;
      if (prev.label !== comp.label || prev.type !== comp.type) {
        diffs.push({
          action: 'updated',
          name,
          label: comp.label,
          type: PLUGIN_COMPONENT_TYPE_LABELS[comp.type] ?? comp.type,
        });
      }
    }
  }

  for (const [name, comp] of beforeMap) {
    if (!afterMap.has(name)) {
      diffs.push({
        action: 'removed',
        name,
        label: comp.label,
        type: PLUGIN_COMPONENT_TYPE_LABELS[comp.type] ?? comp.type,
      });
    }
  }

  return diffs;
}

function actionLabel(action: DiffAction): string {
  switch (action) {
    case 'added':
      return '新增';
    case 'removed':
      return '删除';
    case 'updated':
      return '更新';
    default:
      return '—';
  }
}

function buildMarkdown(report: Omit<AiModifyDiffReport, 'markdown'>): string {
  const lines: string[] = [
    '## 修改概览',
    '',
    report.summary,
    '',
    '### 配置统计',
    '',
    '| 维度 | 修改前 | 修改后 |',
    '| --- | --- | --- |',
    `| 表单字段 | ${report.stats.formFields.before} | ${report.stats.formFields.after} |`,
    `| 执行步骤 | ${report.stats.steps.before} | ${report.stats.steps.after} |`,
    `| 结果组件 | ${report.stats.resultComponents.before} | ${report.stats.resultComponents.after} |`,
  ];

  if (report.runtime) {
    lines.push(
      '',
      '### 运行环境',
      '',
      `- **修改前**：${RUNTIME_LABEL[report.runtime.before]}`,
      `- **修改后**：${RUNTIME_LABEL[report.runtime.after]}`,
    );
  }

  if (report.callback) {
    lines.push(
      '',
      '### 回调解析',
      '',
      `- **修改前**：${report.callback.before ? '已启用' : '未启用'}`,
      `- **修改后**：${report.callback.after ? '已启用' : '未启用'}`,
    );
  }

  if (report.formDiffs.length > 0) {
    lines.push('', '### 表单字段变更', '', '| 操作 | 标识 | 标签 | 类型 | 必填 |', '| --- | --- | --- | --- | --- |');
    for (const d of report.formDiffs) {
      lines.push(
        `| ${actionLabel(d.action)} | \`${d.name}\` | ${d.label} | ${d.type} | ${d.required ? '是' : '否'} |`,
      );
    }
  }

  if (report.stepDiffs.length > 0) {
    lines.push('', '### 执行步骤变更', '');
    for (const d of report.stepDiffs) {
      lines.push(`#### ${actionLabel(d.action)}：${d.name} (${d.language})`);
      if (d.beforeCommand) {
        lines.push('', '**修改前**', '```', d.beforeCommand, '```');
      }
      if (d.afterCommand) {
        lines.push('', '**修改后**', '```', d.afterCommand, '```');
      }
      lines.push('');
    }
  }

  if (report.resultDiffs.length > 0) {
    lines.push('', '### 结果展示变更', '', '| 操作 | 标识 | 标签 | 类型 |', '| --- | --- | --- | --- |');
    for (const d of report.resultDiffs) {
      lines.push(`| ${actionLabel(d.action)} | \`${d.name}\` | ${d.label} | ${d.type} |`);
    }
  }

  return lines.join('\n');
}

export function buildAiModifyDiffReport(
  before: PluginDevConfig,
  after: PluginDevConfig,
  changeSummary: string[],
): AiModifyDiffReport {
  const formDiffs = diffFormComponents(before.configComponents, after.configComponents);
  const stepDiffs = diffSteps(before.steps, after.steps);
  const resultDiffs = diffResultComponents(before.resultComponents, after.resultComponents);

  const runtime =
    before.runtime !== after.runtime ? { before: before.runtime, after: after.runtime } : undefined;

  const callbackChanged =
    before.callbackEnabled !== after.callbackEnabled ||
    before.callbackScript.trim() !== after.callbackScript.trim();
  const callback = callbackChanged
    ? {
        before: before.callbackEnabled,
        after: after.callbackEnabled,
        scriptChanged: before.callbackScript.trim() !== after.callbackScript.trim(),
      }
    : undefined;

  const hasChanges =
    formDiffs.length > 0 ||
    stepDiffs.length > 0 ||
    resultDiffs.length > 0 ||
    !!runtime ||
    !!callback;

  const summary =
    changeSummary.length > 0
      ? `共应用 ${changeSummary.length} 项修改：${changeSummary.join('；')}。`
      : '配置已更新。';

  const base = {
    summary,
    stats: {
      formFields: { before: before.configComponents.length, after: after.configComponents.length },
      steps: { before: before.steps.length, after: after.steps.length },
      resultComponents: { before: before.resultComponents.length, after: after.resultComponents.length },
    },
    runtime,
    callback,
    formDiffs,
    stepDiffs,
    resultDiffs,
    hasChanges,
  };

  return {
    ...base,
    markdown: buildMarkdown(base),
  };
}

export function getRuntimeLabel(runtime: PluginRuntime): string {
  return RUNTIME_LABEL[runtime] ?? runtime;
}

export { actionLabel };
