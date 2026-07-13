import { Input } from 'antd';
import {
  FolderOutlined,
  PlusOutlined,
  SearchOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { HOST_GROUPS } from '../../data/mockHosts';
import '../../styles/hostManagement.css';

interface HostGroupSidebarProps {
  selectedGroupId: string;
  onSelectGroup: (groupId: string) => void;
  searchText: string;
  onSearchChange: (text: string) => void;
}

export function HostGroupSidebar({
  selectedGroupId,
  onSelectGroup,
  searchText,
  onSearchChange,
}: HostGroupSidebarProps) {
  const filteredGroups = HOST_GROUPS.filter(
    (g) => g.id === 'all' || g.name.toLowerCase().includes(searchText.toLowerCase()),
  );

  return (
    <div className="host-management__sidebar-section host-management__sidebar-section--groups">
      <div className="host-management__sidebar-header">
        <span>主机分组</span>
        <span className="host-management__sidebar-collapse">{'<'}</span>
      </div>
      <div className="host-management__sidebar-search">
        <Input
          size="middle"
          placeholder="请输入关键词"
          prefix={<SearchOutlined style={{ color: 'var(--pipe-text-tertiary)' }} />}
          value={searchText}
          onChange={(e) => onSearchChange(e.target.value)}
          allowClear
        />
      </div>
      <div className="host-management__sidebar-list">
        {filteredGroups.map((group) => (
          <div
            key={group.id}
            className={`host-management__sidebar-item${
              selectedGroupId === group.id ? ' host-management__sidebar-item--active' : ''
            }`}
            onClick={() => onSelectGroup(group.id)}
          >
            {group.id === 'all' ? (
              <UnorderedListOutlined className="host-management__sidebar-item-icon" />
            ) : (
              <FolderOutlined className="host-management__sidebar-item-icon" />
            )}
            <span className="host-management__sidebar-item-name">
              {group.name}
              {group.id === 'all' && (
                <PlusOutlined
                  style={{ marginLeft: 6, fontSize: 11, color: 'var(--pipe-text-tertiary)' }}
                  onClick={(e) => e.stopPropagation()}
                />
              )}
            </span>
            <span className="host-management__sidebar-item-count">{group.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
