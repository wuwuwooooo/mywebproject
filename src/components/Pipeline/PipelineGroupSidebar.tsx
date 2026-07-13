import { Input } from 'antd';
import { FolderOutlined, SearchOutlined } from '@ant-design/icons';
import { PIPELINE_GROUPS } from '../../data/mockPipelineGroups';
import '../../styles/pipeline.css';

interface PipelineGroupSidebarProps {
  selectedGroupId: string;
  searchText: string;
  groupCounts: Record<string, number>;
  onSelectGroup: (groupId: string) => void;
  onSearchChange: (text: string) => void;
}

export function PipelineGroupSidebar({
  selectedGroupId,
  searchText,
  groupCounts,
  onSelectGroup,
  onSearchChange,
}: PipelineGroupSidebarProps) {
  const filtered = PIPELINE_GROUPS.filter((g) =>
    g.name.toLowerCase().includes(searchText.toLowerCase()),
  );

  return (
    <aside className="pipeline__group-sidebar">
      <div className="pipeline__group-sidebar-header">
        <span>流水线分组</span>
        <span className="pipeline__group-sidebar-collapse">{'<'}</span>
      </div>
      <div className="pipeline__group-sidebar-search">
        <Input
          placeholder="请输入关键词"
          prefix={<SearchOutlined style={{ color: 'var(--pipe-text-tertiary)' }} />}
          value={searchText}
          onChange={(e) => onSearchChange(e.target.value)}
          allowClear
        />
      </div>
      <div className="pipeline__group-sidebar-list">
        {filtered.map((group) => (
          <div
            key={group.id}
            className={`pipeline__group-item${selectedGroupId === group.id ? ' pipeline__group-item--active' : ''}`}
            onClick={() => onSelectGroup(group.id)}
          >
            <FolderOutlined className="pipeline__group-item-icon" />
            <span className="pipeline__group-item-name">{group.name}</span>
            <span className="pipeline__group-item-count">{groupCounts[group.id] ?? group.count}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
