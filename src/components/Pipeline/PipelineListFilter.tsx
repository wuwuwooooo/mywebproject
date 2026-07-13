import { Button, Input, Select } from 'antd';
import {
  ReloadOutlined,
  SearchOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';

interface PipelineListFilterProps {
  keyword: string;
  tagFilter?: string;
  creatorFilter?: string;
  triggerFilter?: string;
  creatorOptions: { label: string; value: string }[];
  tagOptions: { label: string; value: string }[];
  onKeywordChange: (value: string) => void;
  onTagFilterChange: (value: string | undefined) => void;
  onCreatorFilterChange: (value: string | undefined) => void;
  onTriggerFilterChange: (value: string | undefined) => void;
  onReset: () => void;
}

export function PipelineListFilter({
  keyword,
  tagFilter,
  creatorFilter,
  triggerFilter,
  creatorOptions,
  tagOptions,
  onKeywordChange,
  onTagFilterChange,
  onCreatorFilterChange,
  onTriggerFilterChange,
  onReset,
}: PipelineListFilterProps) {
  return (
    <div className="pipeline__filter-bar">
      <Input
        className="pipeline__filter-input"
        placeholder="请输入流水线名称"
        prefix={<SearchOutlined />}
        allowClear
        value={keyword}
        onChange={(e) => onKeywordChange(e.target.value)}
      />
      <Select
        className="pipeline__filter-select"
        placeholder="请选择标签"
        allowClear
        value={tagFilter}
        onChange={onTagFilterChange}
        options={tagOptions}
      />
      <Select
        className="pipeline__filter-select"
        placeholder="请选择创建人"
        allowClear
        value={creatorFilter}
        onChange={onCreatorFilterChange}
        options={creatorOptions}
      />
      <Select
        className="pipeline__filter-select"
        placeholder="请选择触发人"
        allowClear
        value={triggerFilter}
        onChange={onTriggerFilterChange}
        options={creatorOptions}
      />
      <div className="pipeline__filter-actions">
        <Button type="text" icon={<UnorderedListOutlined />} className="pipeline__filter-icon-btn" />
        <Button type="text" icon={<ReloadOutlined />} className="pipeline__filter-icon-btn" onClick={onReset} />
        <Button onClick={onReset}>重置</Button>
      </div>
    </div>
  );
}
