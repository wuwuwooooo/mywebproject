import { useEffect, useState } from 'react';
import { Badge, Button, Input, Popover, Select } from 'antd';
import { CloseCircleOutlined, FilterOutlined, SearchOutlined } from '@ant-design/icons';

interface PipelineListFilterProps {
  keyword: string;
  /** 标签筛选值：标签 ID（标签来自标签库，不按名称匹配） */
  tagFilter?: string;
  creatorFilter?: string;
  triggerFilter?: string;
  /** 0904迭代：代码库名称筛选 */
  sourceRepoFilter?: string;
  creatorOptions: { label: string; value: string }[];
  /** 标签下拉：按「企业标签 / 空间标签」分组，与标签管理的级别一致 */
  tagOptions: { label: string; options: { label: string; value: string }[] }[];
  onKeywordChange: (value: string) => void;
  onTagFilterChange: (value: string | undefined) => void;
  onCreatorFilterChange: (value: string | undefined) => void;
  onTriggerFilterChange: (value: string | undefined) => void;
  /** 0904迭代：代码库名称筛选回调 */
  onSourceRepoFilterChange?: (value: string) => void;
  onReset: () => void;
  /** 当前筛选结果条数，右端灰字「共 N 条」 */
  total?: number;
}

/**
 * 列表工具条（家族规格）
 * ─ 一行 flex，gap 12，控件统一 32 高
 * ─ 左：搜索 256 + 高频条件 Select + 「筛选」浮层（低频条件收进浮层，避免换行拥挤）
 * ─ 右：共 N 条灰字 + 清空（仅在有筛选条件时出现，常态不占噪音位）
 * ─ 主操作按钮不在这里，统一放页面标题行右侧
 */
export function PipelineListFilter({
  keyword,
  tagFilter,
  creatorFilter,
  triggerFilter,
  sourceRepoFilter,
  creatorOptions,
  tagOptions,
  onKeywordChange,
  onTagFilterChange,
  onCreatorFilterChange,
  onTriggerFilterChange,
  onSourceRepoFilterChange,
  onReset,
  total,
}: PipelineListFilterProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  /* 浮层内先改草稿，点「应用」才落到筛选条件，避免每次输入都触发列表重算 */
  const [draftTrigger, setDraftTrigger] = useState<string | undefined>(triggerFilter);
  const [draftRepo, setDraftRepo] = useState<string>(sourceRepoFilter ?? '');

  useEffect(() => {
    if (advancedOpen) {
      setDraftTrigger(triggerFilter);
      setDraftRepo(sourceRepoFilter ?? '');
    }
  }, [advancedOpen, triggerFilter, sourceRepoFilter]);

  const advancedCount =
    (triggerFilter ? 1 : 0) + ((sourceRepoFilter ?? '').trim() ? 1 : 0);
  const hasAnyFilter =
    !!keyword.trim() ||
    !!tagFilter ||
    !!creatorFilter ||
    !!triggerFilter ||
    !!(sourceRepoFilter ?? '').trim();

  const advancedContent = (
    <div className="pipeline-filter__advanced">
      <div className="pipeline-filter__advanced-field">
        <div className="pipeline-filter__advanced-label">触发人</div>
        <Select
          allowClear
          placeholder="不限"
          value={draftTrigger}
          onChange={setDraftTrigger}
          options={creatorOptions}
          style={{ width: '100%' }}
        />
      </div>
      <div className="pipeline-filter__advanced-field">
        <div className="pipeline-filter__advanced-label">代码库名称</div>
        <Input
          allowClear
          placeholder="输入代码库名称，支持模糊匹配"
          value={draftRepo}
          onChange={(e) => setDraftRepo(e.target.value)}
        />
      </div>
      <div className="pipeline-filter__advanced-actions">
        <Button
          size="small"
          onClick={() => {
            setDraftTrigger(undefined);
            setDraftRepo('');
          }}
        >
          重置
        </Button>
        <Button
          size="small"
          type="primary"
          onClick={() => {
            onTriggerFilterChange(draftTrigger);
            onSourceRepoFilterChange?.(draftRepo.trim());
            setAdvancedOpen(false);
          }}
        >
          应用
        </Button>
      </div>
    </div>
  );

  return (
    <div className="pipeline-filter">
      <Input
        className="pipeline-filter__search"
        placeholder="搜索流水线名称"
        prefix={<SearchOutlined style={{ color: 'var(--pipe-text-quaternary)' }} />}
        allowClear
        value={keyword}
        onChange={(e) => onKeywordChange(e.target.value)}
      />
      <Select
        className="pipeline-filter__select"
        placeholder="标签"
        allowClear
        showSearch
        optionFilterProp="label"
        value={tagFilter}
        onChange={onTagFilterChange}
        options={tagOptions}
      />
      <Select
        className="pipeline-filter__select"
        placeholder="创建人"
        allowClear
        value={creatorFilter}
        onChange={onCreatorFilterChange}
        options={creatorOptions}
      />
      {onSourceRepoFilterChange && (
        <Popover
          trigger="click"
          placement="bottomLeft"
          open={advancedOpen}
          onOpenChange={setAdvancedOpen}
          content={advancedContent}
        >
          <Badge dot={advancedCount > 0} offset={[-4, 3]}>
            <Button
              className={`pipeline-filter__more${advancedCount > 0 ? ' is-active' : ''}`}
              icon={<FilterOutlined />}
            >
              筛选{advancedCount > 0 ? ` · ${advancedCount}` : ''}
            </Button>
          </Badge>
        </Popover>
      )}
      <div className="pipeline-filter__right">
        {total != null && (
          <span className="pipeline-filter__count">
            共 <strong>{total}</strong> 条
          </span>
        )}
        {hasAnyFilter && (
          <Button
            type="text"
            className="pipeline-filter__clear"
            icon={<CloseCircleOutlined />}
            onClick={onReset}
          >
            清空
          </Button>
        )}
      </div>
    </div>
  );
}
