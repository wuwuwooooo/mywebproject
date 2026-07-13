import type { PipelineRunConfig } from './pipelineRunConfig';
import { isRunConfigUsingDefaults } from './pipelineRunConfig';

export interface RunConfigListItem {
  category: 'source' | 'variable';
  key: string;
  value: string;
  defaultValue?: string;
  label?: string;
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
      key: `${source.sourceKey}.branch`,
      value: source.branch,
      defaultValue: source.defaultBranch,
      label: '分支',
    },
  ]);

  const variableItems: RunConfigListItem[] = config.variables.map((variable) => ({
    category: 'variable' as const,
    key: variable.key,
    value: variable.value,
    defaultValue: variable.defaultValue,
    label: variable.label,
  }));

  return [...sourceItems, ...variableItems];
}

export function isRunConfigItemChanged(item: RunConfigListItem): boolean {
  return item.defaultValue !== undefined && item.value !== item.defaultValue;
}

export function formatRunConfigListLine(item: RunConfigListItem): string {
  const suffix =
    item.defaultValue !== undefined && item.value === item.defaultValue ? '（默认）' : '';
  return `${item.key}: ${item.value}${suffix}`;
}

export { isRunConfigUsingDefaults };
