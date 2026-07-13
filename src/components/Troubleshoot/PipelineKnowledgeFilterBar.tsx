import { Button, Input, Select } from 'antd';
import { PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import type { KnowledgeSourceType, KnowledgeStatus } from '../../data/pipelineKnowledgeStore';
import type { TroubleshootScenario } from '../../data/mockTroubleshootKnowledge';
import { SCENARIO_OPTIONS } from '../../utils/troubleshootKnowledgeUtils';

export type SourceFilter = 'all' | 'system' | 'custom';
export type StatusFilter = 'all' | KnowledgeStatus;

interface PipelineKnowledgeFilterBarProps {
  keyword: string;
  sourceFilter: SourceFilter;
  statusFilter: StatusFilter;
  scenarioFilter: TroubleshootScenario | 'all';
  onKeywordChange: (value: string) => void;
  onSourceFilterChange: (value: SourceFilter) => void;
  onStatusFilterChange: (value: StatusFilter) => void;
  onScenarioFilterChange: (value: TroubleshootScenario | 'all') => void;
  onReset: () => void;
  onRefresh: () => void;
  onCreate: () => void;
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

export function matchesSourceFilter(sourceType: KnowledgeSourceType, filter: SourceFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'system') return sourceType === 'system';
  return sourceType !== 'system';
}

export function PipelineKnowledgeFilterBar({
  keyword,
  sourceFilter,
  statusFilter,
  scenarioFilter,
  onKeywordChange,
  onSourceFilterChange,
  onStatusFilterChange,
  onScenarioFilterChange,
  onReset,
  onRefresh,
  onCreate,
}: PipelineKnowledgeFilterBarProps) {
  return (
    <div className="ai-knowledge-audit__filter-toolbar">
      <Input
        className="ai-knowledge-audit__filter-input"
        placeholder="搜索场景、知识概览或提交人"
        prefix={<SearchOutlined className="ai-knowledge-audit__filter-icon" />}
        value={keyword}
        onChange={(e) => onKeywordChange(e.target.value)}
        allowClear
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
      <Select
        className="ai-knowledge-audit__filter-select ai-knowledge-audit__filter-select--wide"
        value={scenarioFilter}
        onChange={onScenarioFilterChange}
        options={[{ label: '全部场景', value: 'all' }, ...SCENARIO_OPTIONS]}
      />
      <Button onClick={onReset}>重置</Button>
      <Button icon={<ReloadOutlined />} onClick={onRefresh}>
        刷新
      </Button>
      <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
        新增知识
      </Button>
    </div>
  );
}
