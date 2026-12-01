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
  creatorOptions?: { label: string; value: string }[];
  /** 标签下拉：按「企业标签 / 空间标签」分组，与标签管理的级别一致 */
  tagOptions: { label: string; options: { label: string; value: string }[] }[];
  onKeywordChange: (value: string) => void;
  onTagFilterChange: (value: string | undefined) => void;
  onCreatorFilterChange?: (value: string | undefined) => void;
  onTriggerFilterChange: (value: string | undefined) => void;
  /** 0904迭代：代码库名称筛选回调 */
  onSourceRepoFilterChange?: (value: string) => void;
  /**
   * 仓库级流水线：页面已经在一个代码库的上下文里，按代码库筛选没有意义，
   * 浮层里只留「触发人」。
   */
  hideRepoFilter?: boolean;
  /** 仓库级流水线：本期去掉「创建人」这一条筛选 */
  hideCreatorFilter?: boolean;
  /** 仓库级流水线：按分支筛选（一个仓库下不同流水线盯不同分支） */
  branchFilter?: string;
  /** 分支下拉：按活跃度倒序的扁平列表（最活跃的在最上面） */
  branchOptions?: { label: string; value: string }[];
  /** 分支下拉顶部的说明行：解释这一列为什么是这个顺序 */
  branchDropdownHint?: string;
  onBranchFilterChange?: (value: string | undefined) => void;
  /** 仓库级流水线：分支是必选维度，不允许清空（清空会变成「全部分支」） */
  branchRequired?: boolean;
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
  hideRepoFilter,
  hideCreatorFilter,
  branchFilter,
  branchOptions,
  onBranchFilterChange,
  branchRequired,
  branchDropdownHint,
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
    (triggerFilter ? 1 : 0) + (hideRepoFilter ? 0 : (sourceRepoFilter ?? '').trim() ? 1 : 0);
  const hasAnyFilter =
    !!keyword.trim() ||
    !!tagFilter ||
    (!hideCreatorFilter && !!creatorFilter) ||
    (!branchRequired && !!branchFilter) ||
    !!triggerFilter ||
    (!hideRepoFilter && !!(sourceRepoFilter ?? '').trim());

  const advancedContent = (
    <div className="pipeline-filter__advanced">
      <div className="pipeline-filter__advanced-field">
        <div className="pipeline-filter__advanced-label">触发人</div>
        <Select
          allowClear
          placeholder="不限"
          value={draftTrigger}
          onChange={setDraftTrigger}
          options={creatorOptions ?? []}
          style={{ width: '100%' }}
        />
      </div>
      {!hideRepoFilter && (
        <div className="pipeline-filter__advanced-field">
          <div className="pipeline-filter__advanced-label">代码库名称</div>
          <Input
            allowClear
            placeholder="输入代码库名称，支持模糊匹配"
            value={draftRepo}
            onChange={(e) => setDraftRepo(e.target.value)}
          />
        </div>
      )}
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
      {!hideCreatorFilter && (
        <Select
          className="pipeline-filter__select"
          placeholder="创建人"
          allowClear
          value={creatorFilter}
          onChange={onCreatorFilterChange}
          options={creatorOptions}
        />
      )}
      {/* 仓库级流水线：分支是一等筛选维度（同一仓库下不同流水线盯不同分支），放工具条上 */}
      {onBranchFilterChange && (
        <Select
          className="pipeline-filter__select"
          placeholder="分支"
          allowClear={!branchRequired}
          showSearch
          optionFilterProp="label"
          value={branchFilter}
          onChange={onBranchFilterChange}
          options={branchOptions ?? []}
          popupRender={
            branchDropdownHint
              ? (menu) => (
                  <>
                    <div className="pipeline-filter__dropdown-hint">{branchDropdownHint}</div>
                    {menu}
                  </>
                )
              : undefined
          }
        />
      )}
      {(onSourceRepoFilterChange || hideRepoFilter) && (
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
