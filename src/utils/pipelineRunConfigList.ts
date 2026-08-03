import type { PipelineRunConfig } from './pipelineRunConfig';
import {
  formatSourceRefLine,
  getVariableDisplayValue,
  isRunConfigUsingDefaults,
} from './pipelineRunConfig';

export interface RunConfigListItem {
  category: 'source' | 'variable';
  key: string;
  value: string;
  defaultValue?: string;
  label?: string;
  isSecret?: boolean;
}

export function buildRunConfigListItems(config: PipelineRunConfig): RunConfigListItem[] {
  const sourceItems: RunConfigListItem[] = config.sources.flatMap((source) => [
    {
      category: 'source' as const,
      key: `${source.sourceKey}.repo`,
      value: source.repo,
      label: '代码仓库',
    },
    {
      category: 'source' as const,
      key: `${source.sourceKey}.ref`,
      value: formatSourceRefLine(source),
      defaultValue: source.defaultBranch,
      label: '代码源',
    },
  ]);

  const variableItems: RunConfigListItem[] = config.variables.map((variable) => ({
    category: 'variable' as const,
    key: variable.key,
    value: getVariableDisplayValue(variable),
    defaultValue: variable.isSecret ? SECRET_MASK : variable.defaultValue,
    label: variable.label,
    isSecret: variable.isSecret,
  }));

  return [...sourceItems, ...variableItems];
}

const SECRET_MASK = '****';

export function isRunConfigItemChanged(item: RunConfigListItem): boolean {
  if (item.isSecret) return false;
  return item.defaultValue !== undefined && item.value !== item.defaultValue;
}

export function formatRunConfigListLine(item: RunConfigListItem): string {
  const suffix =
    item.defaultValue !== undefined && item.value === item.defaultValue ? '（默认）' : '';
  const label = item.label ? `${item.label} · ` : '';
  return `${label}${item.key}: ${item.value}${suffix}`;
}

export { isRunConfigUsingDefaults };
