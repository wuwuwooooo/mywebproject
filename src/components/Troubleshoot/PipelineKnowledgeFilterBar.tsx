import { Button, Select } from 'antd';
import type { KnowledgeSourceType, KnowledgeStatus } from '../../data/pipelineKnowledgeStore';
import { PLUGINS } from '../../data/mockPlugins';

export type SourceFilter = 'all' | 'system' | 'custom';
export type StatusFilter = 'all' | KnowledgeStatus;
export type PluginTypeFilter = 'all' | string;

interface PipelineKnowledgeFilterBarProps {
  pluginFilter: PluginTypeFilter;
  sourceFilter: SourceFilter;
  statusFilter: StatusFilter;
  onPluginFilterChange: (value: PluginTypeFilter) => void;
  onSourceFilterChange: (value: SourceFilter) => void;
  onStatusFilterChange: (value: StatusFilter) => void;
  onReset: () => void;
}

const SOURCE_OPTIONS = [
  { label: '全部来源', value: 'all' as const },
  { label: '系统预置', value: 'system' as const },
  { label: '自定义', value: 'custom' as const },
];

const STATUS_OPTIONS = [
  { label: '全部状态', value: 'all' as const },
  { label: '待审核', value: 'pending_review' as const },
  { label: '已发布', value: 'published' as const },
  { label: '已驳回', value: 'rejected' as const },
];

const PLUGIN_OPTIONS = [
  { label: '全部类型', value: 'all' as const },
  ...PLUGINS.map((plugin) => ({
    label: plugin.name,
    value: plugin.id,
  })),
];

export function matchesSourceFilter(sourceType: KnowledgeSourceType, filter: SourceFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'system') return sourceType === 'system';
  return sourceType !== 'system';
}

export function matchesPluginFilter(
  pluginId: string | undefined,
  filter: PluginTypeFilter,
): boolean {
  if (filter === 'all') return true;
  return pluginId === filter;
}

/**
 * 知识库筛选工具条。
 * 只放筛选控件——刷新与新增知识属于页面级动作，统一挂在标题行右侧。
 * 不写行内文字标签：占位文案（全部类型 / 全部来源 / 全部状态）自身已说明筛选维度。
 */
export function PipelineKnowledgeFilterBar({
  pluginFilter,
  sourceFilter,
  statusFilter,
  onPluginFilterChange,
  onSourceFilterChange,
  onStatusFilterChange,
  onReset,
}: PipelineKnowledgeFilterBarProps) {
  const hasActiveFilter =
    pluginFilter !== 'all' || sourceFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="ai-knowledge-audit__filter-toolbar">
      <Select
        className="ai-knowledge-audit__filter-select"
        showSearch
        optionFilterProp="label"
        value={pluginFilter}
        onChange={onPluginFilterChange}
        options={PLUGIN_OPTIONS}
      />
      <Select
        className="ai-knowledge-audit__filter-select"
        value={sourceFilter}
        onChange={onSourceFilterChange}
        options={SOURCE_OPTIONS}
      />
      <Select
        className="ai-knowledge-audit__filter-select"
        value={statusFilter}
        onChange={onStatusFilterChange}
        options={STATUS_OPTIONS}
      />
      {hasActiveFilter && (
        <Button type="link" size="small" className="ai-knowledge-audit__filter-reset" onClick={onReset}>
          重置
        </Button>
      )}
    </div>
  );
}
