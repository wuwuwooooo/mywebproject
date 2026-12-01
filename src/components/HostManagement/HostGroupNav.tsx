import { useMemo, useState } from 'react';
import { Dropdown, Input, Tooltip } from 'antd';
import type { MenuProps } from 'antd';
import { EditOutlined, MoreOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { UNASSIGNED_GROUP_ID, countHostsByGroup, type Host, type HostGroup } from '../../data/mockHosts';
import { GroupArrow } from '../Shared/GroupArrow';
import '../../styles/hostManagement.css';

interface HostGroupNavProps {
  groups: HostGroup[];
  hosts: Host[];
  /** 当前作用域：'all' | 分组 id */
  selectedGroupId: string;
  searchText: string;
  onCreateGroup: () => void;
  onEditGroup: (group: HostGroup) => void;
  onDeleteGroup: (group: HostGroup) => void;
  onSelectGroup: (groupId: string) => void;
  onSearchChange: (text: string) => void;
}

/**
 * 主机分组导航（页内左栏）——设计与交互对齐**流水线分组侧栏**：
 * 232 宽 · 行高 32 / 圆角 8 / 13px · 分区行带收展小三角与计数 · 新建入口在分区行尾 ·
 * 分组行 hover 才现「编辑铅笔 + ⋮」· 低频危险操作（删除分组）收进 ⋮。
 *
 * 按主机业务裁剪的两处（参考不等于整块照搬）：
 * 1. **不做置顶分区**：主机组数量级小、没有"常用几组常驻顶上"的诉求，多一个分区只是多一层噪音；
 * 2. 主机组是平的（无子分组），行内不画展开小三角，只留占位小三角保证标题落在同一条竖线上。
 *
 * 另有一个系统分组「未分配主机组」（删除其他分组后主机的落点），它不给操作入口。
 */
export function HostGroupNav({
  groups,
  hosts,
  selectedGroupId,
  searchText,
  onCreateGroup,
  onEditGroup,
  onDeleteGroup,
  onSelectGroup,
  onSearchChange,
}: HostGroupNavProps) {
  /* 分区收展态：默认展开，纯用户意图（不跟随路由，也不因选中项被强行展开） */
  const [allExpanded, setAllExpanded] = useState(true);

  const counts = useMemo(() => countHostsByGroup(hosts), [hosts]);

  const keyword = searchText.trim().toLowerCase();
  const visibleGroups = useMemo(
    () => (keyword ? groups.filter((group) => group.name.toLowerCase().includes(keyword)) : groups),
    [groups, keyword],
  );

  const buildGroupMenu = (group: HostGroup): MenuProps['items'] => [
    { key: 'delete', danger: true, label: '删除分组', disabled: group.id === UNASSIGNED_GROUP_ID },
  ];

  const handleGroupMenuClick = (group: HostGroup, key: string) => {
    if (key === 'delete') onDeleteGroup(group);
  };

  const renderGroupRow = (group: HostGroup) => {
    const isActive = selectedGroupId === group.id;
    const isSystem = group.id === UNASSIGNED_GROUP_ID;
    const description = group.description?.trim();
    return (
      <div
        key={group.id}
        className={`host-management__group-row${
          isActive ? ' host-management__group-row--active' : ''
        }`}
        onClick={() => onSelectGroup(group.id)}
      >
        {/* 占位小三角：与分区标题、流水线分组的叶子节点同缩进，标题才落在同一条竖线上 */}
        <span className="host-management__group-row-caret" />
        <Tooltip
          title={description ? `${group.name}：${description}` : group.name}
          placement="topLeft"
          mouseEnterDelay={0.4}
        >
          <span className="host-management__group-row-name">{group.name}</span>
        </Tooltip>
        <span className="host-management__group-row-count">{counts[group.id] ?? 0}</span>
        {/* 系统分组不给操作入口：行尾留白胜过放一个点了没反应的按钮 */}
        {isSystem ? null : (
          <span className="host-management__group-row-actions">
            <button
              type="button"
              className="host-management__group-row-action"
              aria-label={`编辑分组 ${group.name}`}
              title="编辑分组"
              onClick={(event) => {
                event.stopPropagation();
                onEditGroup(group);
              }}
            >
              <EditOutlined />
            </button>
            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              menu={{
                items: buildGroupMenu(group),
                onClick: ({ key, domEvent }) => {
                  domEvent.stopPropagation();
                  handleGroupMenuClick(group, key);
                },
              }}
            >
              <button
                type="button"
                className="host-management__group-row-action"
                aria-label={`更多操作 ${group.name}`}
                title="更多操作"
                onClick={(event) => event.stopPropagation()}
              >
                <MoreOutlined />
              </button>
            </Dropdown>
          </span>
        )}
      </div>
    );
  };

  return (
    <aside className="host-management__group-nav">
      <div className="host-management__group-nav-header">主机分组</div>

      <div className="host-management__group-nav-search">
        <Input
          placeholder="搜索分组"
          prefix={<SearchOutlined className="host-management__group-nav-search-icon" />}
          value={searchText}
          onChange={(event) => onSearchChange(event.target.value)}
          allowClear
        />
      </div>

      <div className="host-management__group-nav-list">
        {/* 「全部主机」分区行 = 不加分组过滤的视图 + 分组清单一屏尽收；行尾「+」新建分组 */}
        <div
          className={`host-management__group-section${
            selectedGroupId === 'all' ? ' host-management__group-section--active' : ''
          }`}
          onClick={() => onSelectGroup('all')}
        >
          <span
            className="host-management__group-section-caret"
            onClick={(event) => {
              event.stopPropagation();
              setAllExpanded((prev) => !prev);
            }}
          >
            <GroupArrow expanded={allExpanded} />
          </span>
          <span className="host-management__group-section-title">全部主机</span>
          <span className="host-management__group-section-count">{hosts.length}</span>
          <button
            type="button"
            className="host-management__group-section-action"
            aria-label="新建分组"
            title="新建分组"
            onClick={(event) => {
              event.stopPropagation();
              onCreateGroup();
            }}
          >
            <PlusOutlined />
          </button>
        </div>

        {allExpanded ? (
          <div className="host-management__group-section-body">
            {visibleGroups.length === 0 ? (
              <div className="host-management__group-empty">
                {keyword ? '未找到匹配的分组' : '暂无分组'}
              </div>
            ) : (
              visibleGroups.map(renderGroupRow)
            )}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
