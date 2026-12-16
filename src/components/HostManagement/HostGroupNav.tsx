import { useEffect, useMemo, useState } from 'react';
import { Dropdown, Input, Tooltip } from 'antd';
import type { MenuProps } from 'antd';
import { MoreOutlined, PlusOutlined, SearchOutlined, TeamOutlined } from '@ant-design/icons';
import {
  HOST_GROUP_SCOPE_LABEL,
  UNASSIGNED_GROUP_ID,
  aggregateHostCounts,
  childGroupsOf,
  rootGroupsOf,
  type Host,
  type HostGroup,
} from '../../data/mockHosts';
import type { HostPageScope } from './HostManagement';
import { GroupArrow } from '../Shared/GroupArrow';
import '../../styles/hostManagement.css';

interface HostGroupNavProps {
  groups: HostGroup[];
  hosts: Host[];
  /** 当前作用域：'all' | 分组 id */
  selectedGroupId: string;
  searchText: string;
  /**
   * 页面作用域：product = 产品设置（企业/空间分组都可维护）；
   * space = 空间设置（企业分组只读，空间分组可维护）。
   */
  pageScope?: HostPageScope;
  onCreateGroup: () => void;
  onEditGroup: (group: HostGroup) => void;
  onCreateChildGroup: (group: HostGroup) => void;
  onMoveGroup: (group: HostGroup) => void;
  onOpenPermission: (group: HostGroup) => void;
  onViewTasks: (group: HostGroup) => void;
  onDeleteGroup: (group: HostGroup) => void;
  onSelectGroup: (groupId: string) => void;
  onSearchChange: (text: string) => void;
}

/**
 * 主机分组导航（页内左栏）——设计与交互对齐**流水线分组侧栏**：
 * 232 宽 · 行高 32 / 圆角 4 / 14px · 分区行带收展小三角与计数 · 新建入口在分区行尾 ·
 * 分组行 hover 才现「权限管理 + ⋮」。
 *
 * 两个与流水线刻意不同的地方：
 * 1. **不做置顶分区**：主机组数量级小，多一层分区只是噪音（用户已明确否掉）；
 * 2. 系统分组「未分配主机组」不给任何操作入口——它是兜底落点，不是可维护对象。
 *
 * 行上两个入口的分工（2026-12-15 与流水线左栏对齐）：
 *   · 常驻位 = **权限管理**（Teams 图标）：分组最常动的是「这组机器给哪些流水线用」，
 *     授权范围随项目流转天天变；名字 / 描述建好后基本不动。
 *   · 更多菜单 = 其余四项，编辑分组降级到这里，**不重复出现在两个入口**。
 *
 * 更多菜单的排序口径（按用户操作频次，不是按功能分组）：
 *   ① 新建子分组 —— 建组时最常连做的一步，建完父组接着就要划子组；
 *   ② 编辑分组   —— 改名字 / 描述，建好后偶发；
 *   ③ 移动分组   —— 调整归属，属于偶发整理动作；
 *   ④ 查看主机组任务 —— 排查用，日常不点；
 *   ⑤ 删除分组（分隔线之后，危险色）。
 */
export function HostGroupNav({
  groups,
  hosts,
  selectedGroupId,
  searchText,
  pageScope = 'product',
  onCreateGroup,
  onEditGroup,
  onCreateChildGroup,
  onMoveGroup,
  onOpenPermission,
  onViewTasks,
  onDeleteGroup,
  onSelectGroup,
  onSearchChange,
}: HostGroupNavProps) {
  const isSpaceScope = pageScope === 'space';
  /* 分区收展态：默认展开，纯用户意图（不跟随路由，也不因选中项被强行展开） */
  const [allExpanded, setAllExpanded] = useState(true);
  /* 各分组的展开态：默认展开，点小三角才收起 */
  const [expandedIds, setExpandedIds] = useState<string[]>(() =>
    groups.filter((group) => childGroupsOf(groups, group.id).length > 0).map((g) => g.id),
  );

  /**
   * 新建子分组后父组会首次拥有下级：如果它不在展开表里，刚建好的子分组会立刻藏在
   * 一个收起状态的父组下 —— 用户以为没建成功。这里只补「新出现的父组」，不动用户手收的。
   */
  useEffect(() => {
    const parentsWithChildren = groups
      .filter((group) => childGroupsOf(groups, group.id).length > 0)
      .map((group) => group.id);
    setExpandedIds((prev) => {
      const missing = parentsWithChildren.filter((id) => !prev.includes(id));
      return missing.length > 0 ? [...prev, ...missing] : prev;
    });
  }, [groups]);

  const counts = useMemo(() => aggregateHostCounts(groups, hosts), [groups, hosts]);

  const keyword = searchText.trim().toLowerCase();
  /* 搜索：命中的分组连同它的祖先链一起显示，否则子组被筛出来却挂在一个看不见的父组上 */
  const matchedIds = useMemo(() => {
    if (!keyword) return null;
    const byId = new Map(groups.map((group) => [group.id, group]));
    const ids = new Set<string>();
    for (const group of groups) {
      if (!group.name.toLowerCase().includes(keyword)) continue;
      let cursor: string | undefined = group.id;
      const guard = new Set<string>();
      while (cursor && !guard.has(cursor)) {
        guard.add(cursor);
        ids.add(cursor);
        cursor = byId.get(cursor)?.parentId;
      }
    }
    return ids;
  }, [groups, keyword]);

  const toggleExpand = (groupId: string) => {
    setExpandedIds((prev) =>
      prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId],
    );
  };

  /**
   * 某分组在空间作用域下是否只读：企业分组只读（含其子分组，子分组继承企业级），
   * 空间分组可维护。产品设置下全部可维护。
   */
  const isGroupReadOnly = (group: HostGroup): boolean =>
    isSpaceScope && group.scope === 'enterprise';

  const buildGroupMenu = (group: HostGroup): MenuProps['items'] => {
    const isSystem = group.id === UNASSIGNED_GROUP_ID;
    if (isSystem) return [];
    return [
      { key: 'createChild', label: '新建子分组' },
      { key: 'edit', label: '编辑分组' },
      { key: 'move', label: '移动分组' },
      { key: 'tasks', label: '查看主机组任务' },
      { type: 'divider' },
      { key: 'delete', label: '删除分组', danger: true },
    ];
  };

  const handleGroupMenuClick = (group: HostGroup, key: string) => {
    if (key === 'createChild') onCreateChildGroup(group);
    if (key === 'edit') onEditGroup(group);
    if (key === 'move') onMoveGroup(group);
    if (key === 'tasks') onViewTasks(group);
    if (key === 'delete') onDeleteGroup(group);
  };

  const renderGroupRow = (group: HostGroup, depth: number) => {
    if (matchedIds && !matchedIds.has(group.id)) return null;
    const isActive = selectedGroupId === group.id;
    const isSystem = group.id === UNASSIGNED_GROUP_ID;
    const description = group.description?.trim();
    const children = childGroupsOf(groups, group.id);
    const hasChildren = children.length > 0;
    /* 搜索时强制展开：否则命中的子组被收在父组里，等于没搜 */
    const expanded = matchedIds != null ? hasChildren : expandedIds.includes(group.id);

    return (
      <div key={group.id}>
        <div
          className={`host-management__group-row${
            isActive ? ' host-management__group-row--active' : ''
          }`}
          /* 层级靠左内边距缩进，不靠缩字号（视觉规范：主行与子行同档 14px） */
          style={{ paddingLeft: 10 + depth * 14 }}
          onClick={() => onSelectGroup(group.id)}
        >
          {hasChildren ? (
            <span
              className="host-management__group-row-caret"
              onClick={(event) => {
                event.stopPropagation();
                toggleExpand(group.id);
              }}
            >
              <GroupArrow expanded={expanded} />
            </span>
          ) : (
            <span className="host-management__group-row-caret" />
          )}
          <Tooltip
            title={description ? `${group.name}：${description}` : group.name}
            placement="topLeft"
            mouseEnterDelay={0.4}
          >
            <span className="host-management__group-row-name">{group.name}</span>
          </Tooltip>
          {/* 空间作用域下展示级别标签：一眼分清哪些是企业（只读）、哪些是本空间（可维护） */}
          {isSpaceScope ? (
            <span
              className={`host-management__group-row-scope host-management__group-row-scope--${group.scope}`}
            >
              {HOST_GROUP_SCOPE_LABEL[group.scope]}
            </span>
          ) : null}
          <span className="host-management__group-row-count">{counts[group.id] ?? 0}</span>
          {/* 系统分组不给操作入口；空间作用域下企业分组只读，同样不给入口 */}
          {isSystem || isGroupReadOnly(group) ? null : (
            <span className="host-management__group-row-actions">
              {/* 常驻位给「权限管理」：分组日常改的是授权范围（项目流转），
                  名字 / 描述建好后基本不动，编辑降级到 ⋯ 菜单里 */}
              <Tooltip title="权限管理" mouseEnterDelay={0.2}>
                <button
                  type="button"
                  className="host-management__group-row-action"
                  aria-label={`权限管理 ${group.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpenPermission(group);
                  }}
                >
                  <TeamOutlined />
                </button>
              </Tooltip>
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
        {hasChildren && expanded
          ? children.map((child) => renderGroupRow(child, depth + 1))
          : null}
      </div>
    );
  };

  const rootGroups = rootGroupsOf(groups).filter((group) => group.id !== UNASSIGNED_GROUP_ID);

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
        {/* 「全部主机」分区行 = 不加分组过滤的视图 + 分组清单一屏尽收；行尾「+」新建顶层分组 */}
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
          {/* 行尾「+」：与流水线左栏一致，**只在「全部主机」被选中时出现**。
              常驻会让段头看着像个工具条，也容易跟分组行的操作按钮混成一类。
              不出现时不渲染而不是渲染成隐形：标题 flex:1 会吃掉这段空间，不留空洞。
              副作用与流水线侧相同 —— 选中某个分组时左栏没有新建入口，要新建先点回「全部主机」。
              空间作用域下保留：空间管理员在「全部主机」下可以新建空间分组。 */}
          {selectedGroupId === 'all' ? (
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
          ) : null}
        </div>

        {allExpanded ? (
          <div className="host-management__group-section-body">
            {rootGroups.length === 0 ? (
              <div className="host-management__group-empty">
                {keyword ? '未找到匹配的分组' : '暂无分组'}
              </div>
            ) : (
              rootGroups.map((group) => renderGroupRow(group, 0))
            )}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
