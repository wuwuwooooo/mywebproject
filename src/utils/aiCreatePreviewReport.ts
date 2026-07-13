import type { AiPluginBlueprint } from './aiPluginGenerator';
import type { AiModifyDiffReport, DiffAction } from './aiModifyDiffReport';
import { getRuntimeLabel } from './aiModifyDiffReport';
import { PLUGIN_CATEGORY_LABELS } from '../data/mockPlugins';
import { PLUGIN_COMPONENT_TYPE_LABELS } from '../data/pluginComponentLibrary';
import { PLUGIN_RUNTIME_CARDS, PLUGIN_STEP_TYPE_LABELS } from '../data/mockPluginDevConfig';

function diffTag(action: DiffAction, detail?: string): string {
  if (action === 'unchanged') return '';
  const label = action === 'added' ? '新增' : action === 'removed' ? '删除' : '更新';
  const inner = detail ? `${label}：${detail}` : label;
  return `〔${inner}〕`;
}

function stepDiffDetail(action: DiffAction): string | undefined {
  if (action === 'added') return '新增步骤';
  if (action === 'removed') return '已移除';
  if (action === 'updated') return '脚本已更新';
  return undefined;
}

export interface AiPreviewMarkdownOptions {
  showAppliedHint?: boolean;
}

export function buildAiCreatePreviewMarkdown(
  blueprint: AiPluginBlueprint,
  options?: AiPreviewMarkdownOptions,
): string {
  const runtimeLabel =
    PLUGIN_RUNTIME_CARDS.find((c) => c.value === blueprint.runtime)?.title ?? blueprint.runtime;

  const lines: string[] = [
    `## ${blueprint.name}`,
    '',
    blueprint.summary,
    '',
    '### 基本信息',
    '',
    '| 项目 | 内容 |',
    '| --- | --- |',
    `| 插件标识 | \`${blueprint.identifier}\` |`,
    `| 分类 | ${PLUGIN_CATEGORY_LABELS[blueprint.category]} |`,
    `| 运行环境 | ${runtimeLabel} |`,
    `| 版本说明 | ${blueprint.versionDescription} |`,
    `| 描述 | ${blueprint.description} |`,
  ];

  if (blueprint.configComponents.length > 0) {
    lines.push(
      '',
      '### 表单配置',
      '',
      '| 标签 | 标识 | 类型 | 必填 | 密钥 | 默认值 | 说明 |',
      '| --- | --- | --- | --- | --- | --- | --- |',
    );
    for (const c of blueprint.configComponents) {
      lines.push(
        `| ${c.label} | \`${c.name}\` | ${PLUGIN_COMPONENT_TYPE_LABELS[c.type] ?? c.type} | ${c.required ? '是' : '否'} | ${c.secret ? '是' : '否'} | ${c.defaultValue ?? '—'} | ${c.description ?? '—'} |`,
      );
    }
  }

  if (blueprint.steps.length > 0) {
    lines.push('', '### 执行步骤', '');
    for (const step of blueprint.steps) {
      lines.push(
        `#### ${step.name}`,
        '',
        `- **步骤类型**：${PLUGIN_STEP_TYPE_LABELS[step.type] ?? step.type}`,
        `- **脚本语言**：${step.language}`,
      );
      if (step.description) {
        lines.push(`- **说明**：${step.description}`);
      }
      if (step.packageFile) {
        lines.push(`- **执行包**：${step.packageFile}`);
      }
      lines.push('', '**步骤脚本 / 命令**', '```', step.command, '```', '');
    }
  }

  if (blueprint.resultComponents.length > 0) {
    lines.push('### 结果展示', '', '| 标签 | 标识 | 类型 |', '| --- | --- | --- |');
    for (const c of blueprint.resultComponents) {
      lines.push(
        `| ${c.label} | \`${c.name}\` | ${PLUGIN_COMPONENT_TYPE_LABELS[c.type] ?? c.type} |`,
      );
    }
    lines.push('');
  }

  if (blueprint.callbackEnabled) {
    lines.push('### 回调解析', '', '- **状态**：已启用', '');
    if (blueprint.callbackScript.trim()) {
      lines.push('**解析脚本**', '```', blueprint.callbackScript, '```', '');
    }
  }

  if (blueprint.runtime === 'k8s' && blueprint.k8sConfig) {
    const k8s = blueprint.k8sConfig;
    lines.push('### 运行环境配置（K8s）', '');
    if (k8s.baseImage) lines.push(`- **基础镜像**：${k8s.baseImage}`);
    if (k8s.workDir) lines.push(`- **工作目录**：${k8s.workDir}`);
    if (k8s.runUser) lines.push(`- **运行用户**：${k8s.runUser}`);
    if (k8s.architectures?.length) {
      lines.push(`- **架构**：${k8s.architectures.join('、')}`);
    }
    if (k8s.resourceSpecs?.length) {
      lines.push('', '| 规格名称 | CPU | 内存(MB) |', '| --- | --- | --- |');
      for (const spec of k8s.resourceSpecs) {
        lines.push(`| ${spec.name} | ${spec.cpu} | ${spec.memory} |`);
      }
    }
    lines.push('');
  }

  if (blueprint.suggestions.length > 0) {
    lines.push('### 优化建议', '');
    for (const tip of blueprint.suggestions) {
      lines.push(`- ${tip}`);
    }
    lines.push('');
  }

  if (options?.showAppliedHint) {
    lines.push('---', '', '以上配置已自动应用到开发页，可在各配置页继续微调。');
  }

  return lines.join('\n');
}

/** 修改场景：在各配置区块旁 inline 标注变更，不单独列出「本次变更」 */
export function buildAiModifyPreviewMarkdown(
  blueprint: AiPluginBlueprint,
  report: AiModifyDiffReport,
): string {
  const runtimeLabel =
    PLUGIN_RUNTIME_CARDS.find((c) => c.value === blueprint.runtime)?.title ?? blueprint.runtime;

  const formDiffMap = new Map(report.formDiffs.map((d) => [d.name, d]));
  const stepDiffMap = new Map(report.stepDiffs.map((d) => [d.name, d]));
  const resultDiffMap = new Map(report.resultDiffs.map((d) => [d.name, d]));

  const runtimeCell = report.runtime
    ? `${runtimeLabel}${diffTag('updated', `${getRuntimeLabel(report.runtime.before)}→${getRuntimeLabel(report.runtime.after)}`)}`
    : runtimeLabel;

  const lines: string[] = [
    `## ${blueprint.name}`,
    '',
    blueprint.summary,
    '',
    '### 基本信息',
    '',
    '| 项目 | 内容 |',
    '| --- | --- |',
    `| 插件标识 | \`${blueprint.identifier}\` |`,
    `| 分类 | ${PLUGIN_CATEGORY_LABELS[blueprint.category]} |`,
    `| 运行环境 | ${runtimeCell} |`,
    `| 版本说明 | ${blueprint.versionDescription} |`,
    `| 描述 | ${blueprint.description} |`,
  ];

  const hasFormSection =
    blueprint.configComponents.length > 0 || report.formDiffs.some((d) => d.action === 'removed');
  if (hasFormSection) {
    lines.push(
      '',
      '### 表单配置',
      '',
      '| 标签 | 标识 | 类型 | 必填 | 密钥 | 默认值 | 说明 |',
      '| --- | --- | --- | --- | --- | --- | --- |',
    );
    for (const c of blueprint.configComponents) {
      const diff = formDiffMap.get(c.name);
      const tag = diff ? diffTag(diff.action, diff.changedFields?.join('、')) : '';
      lines.push(
        `| ${c.label}${tag} | \`${c.name}\` | ${PLUGIN_COMPONENT_TYPE_LABELS[c.type] ?? c.type} | ${c.required ? '是' : '否'} | ${c.secret ? '是' : '否'} | ${c.defaultValue ?? '—'} | ${c.description ?? '—'} |`,
      );
    }
    for (const d of report.formDiffs) {
      if (d.action !== 'removed') continue;
      lines.push(
        `| ${d.label}${diffTag('removed')} | \`${d.name}\` | ${d.type} | ${d.required ? '是' : '否'} | ${d.secret ? '是' : '否'} | ${d.defaultValue ?? '—'} | — |`,
      );
    }
  }

  const hasStepSection =
    blueprint.steps.length > 0 || report.stepDiffs.some((d) => d.action === 'removed');
  if (hasStepSection) {
    lines.push('', '### 执行步骤', '');
    for (const step of blueprint.steps) {
      const diff = stepDiffMap.get(step.name);
      const tag = diff ? diffTag(diff.action, stepDiffDetail(diff.action)) : '';
      lines.push(
        `#### ${step.name}${tag}`,
        '',
        `- **步骤类型**：${PLUGIN_STEP_TYPE_LABELS[step.type] ?? step.type}`,
        `- **脚本语言**：${step.language}`,
      );
      if (step.description) {
        lines.push(`- **说明**：${step.description}`);
      }
      if (step.packageFile) {
        lines.push(`- **执行包**：${step.packageFile}`);
      }
      lines.push('', '**步骤脚本 / 命令**', '```', step.command, '```', '');
    }
    for (const d of report.stepDiffs) {
      if (d.action !== 'removed') continue;
      lines.push(
        `#### ${d.name}${diffTag('removed')}`,
        '',
        `- **脚本语言**：${d.language}`,
        '',
        '**步骤脚本 / 命令**',
        '```',
        d.beforeCommand ?? '',
        '```',
        '',
      );
    }
  }

  const hasResultSection =
    blueprint.resultComponents.length > 0 || report.resultDiffs.some((d) => d.action === 'removed');
  if (hasResultSection) {
    lines.push('### 结果展示', '', '| 标签 | 标识 | 类型 |', '| --- | --- | --- |');
    for (const c of blueprint.resultComponents) {
      const diff = resultDiffMap.get(c.name);
      const tag = diff ? diffTag(diff.action) : '';
      lines.push(
        `| ${c.label}${tag} | \`${c.name}\` | ${PLUGIN_COMPONENT_TYPE_LABELS[c.type] ?? c.type} |`,
      );
    }
    for (const d of report.resultDiffs) {
      if (d.action !== 'removed') continue;
      lines.push(`| ${d.label}${diffTag('removed')} | \`${d.name}\` | ${d.type} |`);
    }
    lines.push('');
  }

  const showCallbackSection =
    blueprint.callbackEnabled ||
    report.callback?.before ||
    report.callback?.after;
  if (showCallbackSection) {
    let callbackTag = '';
    if (report.callback) {
      const { before, after } = report.callback;
      if (!before && after) {
        callbackTag = diffTag('added');
      } else if (before && !after) {
        callbackTag = diffTag('removed');
      } else if (before !== after) {
        callbackTag = diffTag(
          'updated',
          `${before ? '已启用' : '未启用'}→${after ? '已启用' : '未启用'}`,
        );
      }
    }
    const status = blueprint.callbackEnabled ? '已启用' : '未启用';
    lines.push('### 回调解析', '', `- **状态**：${status}${callbackTag}`, '');
    if (blueprint.callbackScript.trim()) {
      const scriptTag = report.callback?.scriptChanged ? diffTag('updated', '脚本已更新') : '';
      lines.push(`**解析脚本**${scriptTag}`, '```', blueprint.callbackScript, '```', '');
    }
  }

  if (blueprint.runtime === 'k8s' && blueprint.k8sConfig) {
    const k8s = blueprint.k8sConfig;
    lines.push('### 运行环境配置（K8s）', '');
    if (k8s.baseImage) lines.push(`- **基础镜像**：${k8s.baseImage}`);
    if (k8s.workDir) lines.push(`- **工作目录**：${k8s.workDir}`);
    if (k8s.runUser) lines.push(`- **运行用户**：${k8s.runUser}`);
    if (k8s.architectures?.length) {
      lines.push(`- **架构**：${k8s.architectures.join('、')}`);
    }
    if (k8s.resourceSpecs?.length) {
      lines.push('', '| 规格名称 | CPU | 内存(MB) |', '| --- | --- | --- |');
      for (const spec of k8s.resourceSpecs) {
        lines.push(`| ${spec.name} | ${spec.cpu} | ${spec.memory} |`);
      }
    }
    lines.push('');
  }

  if (blueprint.suggestions.length > 0) {
    lines.push('### 优化建议', '');
    for (const tip of blueprint.suggestions) {
      lines.push(`- ${tip}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
