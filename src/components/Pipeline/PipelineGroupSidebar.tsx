import { useMemo, useState } from 'react';
import { Dropdown, Input, Tooltip, message } from 'antd';
import type { MenuProps } from 'antd';
import {
  MoreOutlined,
  PlusOutlined,
  SearchOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import {
  PIPELINE_GROUP_TREE,
  type PipelineGroupTreeNode,
} from '../../data/mockPipelineGroups';
import type { PipelineGroupPermissionConfig } from '../../data/mockPipelineGroupPermissions';
import { GroupArrow } from '../Shared/GroupArrow';
import { PipelineGroupCreateDrawer } from './PipelineGroupCreateDrawer';
import { PipelineGroupEditModal } from './PipelineGroupEditModal';
import '../../styles/pipeline.css';

interface PipelineGroupSidebarProps {
  selectedGroupId: string;
  searchText: string;
  pinnedGroupIds: string[];
  onTogglePinGroup: (groupId: string) => void;
  onSelectGroup: (groupId: string) => void;
  onSearchChange: (text: string) => void;
  /** 0904迭代：已置顶分区下的流水分组总数（视图条数） */
  pinnedCount?: number;
  /** 0904迭代：全部流水线分区下的流水分组总数（视图条数） */
  allCount?: number;
  /** 分组行常驻「权限管理」入口（打开分组权限抽屉） */
  onOpenGroupPermission: (groupId: string) => void;
  /** 分组权限配置：新建分组时用来解析「继承上级授权」的继承来源 */
  permissionConfigs: Record<string, PipelineGroupPermissionConfig>;
}

export function PipelineGroupSidebar({
  selectedGroupId,
  searchText,
  pinnedGroupIds,
  onTogglePinGroup,
  onSelectGroup,
  onSearchChange,
  pinnedCount,
  allCount,
  onOpenGroupPermission,
  permissionConfigs,
}: PipelineGroupSidebarProps) {
  /* ── 展开状态 ── */
  const [expandedIds, setExpandedIds] = useState<string[]>(() =>
    PIPELINE_GROUP_TREE.filter(
      (n) => n.childIds && n.childIds.length > 0,
    ).map((n) => n.id),
  );
  /* 0904迭代：两个分区（已置顶 / 全部流水线）各自的折叠态 */
  const [pinnedExpanded, setPinnedExpanded] = useState(true);
  const [allExpanded, setAllExpanded] = useState(true);

  /* ── 编辑弹窗 / 新建抽屉 ──
     两个承载容器分开：编辑只有四个基本字段 → 弹窗（520）；新建就地授权带成员明细 → 抽屉（720）。
     判定依据见 Shared/pipeContainers.ts「编辑」「新建 / 编辑（含授权名单）」。 */
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [creatingParentId, setCreatingParentId] = useState<string | null>(null);
  /** 0904迭代：新建顶层分组（无父节点） */
  const [creatingRoot, setCreatingRoot] = useState(false);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  /* ── 树节点索引 ── */
  const nodesById = useMemo(() => {
    const map = new Map<string, PipelineGroupTreeNode>();
    for (const node of PIPELINE_GROUP_TREE) map.set(node.id, node);
    return map;
  }, []);

  const rootNodes = useMemo(
    () => PIPELINE_GROUP_TREE.filter((n) => !n.parentId),
    [],
  );

  /* ── 每个分组汇总（含子分组）的流水线数量 ── */
  const aggregatedCounts = useMemo(() => {
    const childMap = new Map<string, string[]>();
    for (const n of PIPELINE_GROUP_TREE) {
      if (n.parentId) {
        const arr = childMap.get(n.parentId) ?? [];
        arr.push(n.id);
        childMap.set(n.parentId, arr);
      }
    }
    const sumOf = (id: string): number => {
      const node = nodesById.get(id);
      const self = node?.count ?? 0;
      const kids = childMap.get(id) ?? [];
      return self + kids.reduce((acc, k) => acc + sumOf(k), 0);
    };
    const result: Record<string, number> = {};
    for (const n of PIPELINE_GROUP_TREE) result[n.id] = sumOf(n.id);
    return result;
  }, [nodesById]);

  /* ── 置顶集合与两块分区 ── */
  const pinnedSet = useMemo(() => new Set(pinnedGroupIds), [pinnedGroupIds]);
  const pinnedRootNodes = useMemo(
    () => rootNodes.filter((n) => pinnedSet.has(n.id)),
    [rootNodes, pinnedSet],
  );
  const unpinnedRootNodes = useMemo(
    () => rootNodes.filter((n) => !pinnedSet.has(n.id)),
    [rootNodes, pinnedSet],
  );

  /* ── 搜索过滤 ── */
  const matchedIds = useMemo(() => {
    const kw = searchText.trim().toLowerCase();
    if (!kw) return null;
    const ids = new Set<string>();
    for (const node of PIPELINE_GROUP_TREE) {
      if (node.name.toLowerCase().includes(kw)) {
        let cur: PipelineGroupTreeNode | undefined = node;
        while (cur) {
          ids.add(cur.id);
          cur = cur.parentId ? nodesById.get(cur.parentId) : undefined;
        }
      }
    }
    return ids;
  }, [searchText, nodesById]);

  const isMatch = (id: string) => matchedIds == null || matchedIds.has(id);

  /* ── 操作回调 ── */
  const handleAddChild = (parentId: string) => {
    setCreatingParentId(parentId);
    setCreatingRoot(false);
    setEditingGroupId(null);
  };
  const handleAddRoot = () => {
    setCreatingRoot(true);
    setCreatingParentId(null);
    setEditingGroupId(null);
  };
  const handleEdit = (groupId: string) => {
    setEditingGroupId(groupId);
    setCreatingParentId(null);
    setCreatingRoot(false);
  };
  const handleDelete = (groupId: string) => {
    message.info(`删除 ${nodesById.get(groupId)?.name ?? groupId}（仅原型）`);
  };

  /* ── 节点菜单（更多按钮）──
     口径（2026-12-15）：**权限管理提到行上常驻**，编辑分组降进本菜单 ——
     分组最常动的是「谁能用」（授权名单随人员流动天天变），名字 / 密级 / 描述建好后基本不动，
     所以常驻位让给权限，编辑降级到 ⋯ 里，不重复出现在两个入口。 */
  const getNodeMenu = (node: PipelineGroupTreeNode): MenuProps['items'] => {
    const isRoot = !node.parentId;
    const isPinned = pinnedSet.has(node.id);
    const items: MenuProps['items'] = [
      {
        key: 'addChild',
        label: '新建子分组',
        onClick: () => handleAddChild(node.id),
      },
      {
        key: 'edit',
        label: '编辑分组',
        onClick: () => handleEdit(node.id),
      },
    ];
    /* 仅顶层分组支持置顶 / 取消置顶 */
    if (isRoot) {
      items.push({
        key: 'togglePin',
        label: isPinned ? '取消置顶' : '置顶',
        onClick: () => onTogglePinGroup(node.id),
      });
    }
    items.push({ type: 'divider' });
    items.push({
      key: 'delete',
      label: '删除分组',
      danger: true,
      onClick: () => handleDelete(node.id),
    });
    return items;
  };

  /* ── 递归渲染节点 ── */
  const renderNode = (node: PipelineGroupTreeNode, depth: number) => {
    if (!isMatch(node.id)) return null;
    const hasChildren = (node.childIds?.length ?? 0) > 0;
    const expanded =
      expandedIds.includes(node.id) || (matchedIds != null && hasChildren);
    const isActive = selectedGroupId === node.id;
    const isRoot = !node.parentId;
    const isPinned = isRoot && pinnedSet.has(node.id);
    const children = (node.childIds ?? [])
      .map((id) => nodesById.get(id))
      .filter((x): x is PipelineGroupTreeNode => !!x);

    return (
      <div key={node.id}>
        <div
          className={`pipeline__group-item${depth > 0 ? ' pipeline__group-item--child' : ''}${
            isActive ? ' pipeline__group-item--active' : ''
          }`}
          style={{ paddingLeft: 10 + depth * 14 }}
          onClick={() => onSelectGroup(node.id)}
        >
          {hasChildren ? (
            <span
              className="pipeline__group-item-caret"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(node.id);
              }}
            >
              <GroupArrow expanded={expanded} />
            </span>
          ) : (
            <span className="pipeline__group-item-caret pipeline__group-item-caret--placeholder" />
          )}
          <Tooltip title={node.name} placement="topLeft" mouseEnterDelay={0.4}>
            <span className="pipeline__group-item-name">{node.name}</span>
          </Tooltip>
          {isPinned && (
            <Tooltip title="已置顶" mouseEnterDelay={0.2}>
              <span className="pipeline__group-item-pin">置顶</span>
            </Tooltip>
          )}
          <span className="pipeline__group-item-count">
            {aggregatedCounts[node.id] ?? 0}
          </span>
          <span className="pipeline__group-item-actions">
            {/* 常驻位给「权限管理」：分组日常改的是授权名单（人员流动），
                名字 / 密级建好后基本不动，编辑降级到 ⋯ 菜单里 */}
            <Tooltip title="权限管理" mouseEnterDelay={0.2}>
              <span
                role="button"
                aria-label={`权限管理 ${node.name}`}
                className="pipeline__group-item-action-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenGroupPermission(node.id);
                }}
              >
                <TeamOutlined />
              </span>
            </Tooltip>
            <Dropdown trigger={['click']} menu={{ items: getNodeMenu(node) }}>
              <span
                role="button"
                aria-label="更多操作"
                title="更多操作"
                className="pipeline__group-item-action-btn"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreOutlined />
              </span>
            </Dropdown>
          </span>
        </div>
        {hasChildren && expanded && (
          <div className="pipeline__group-children">
            {children.map((c) => renderNode(c, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  /* ── 两个承载容器的目标解析 ── */
  const editingNode =
    editingGroupId != null ? nodesById.get(editingGroupId) : undefined;
  /** 编辑态也有上级：子分组的密级上限要跟父组比 */
  const editingParentNode =
    editingNode?.parentId != null ? nodesById.get(editingNode.parentId) : undefined;

  const creatingParentNode =
    creatingParentId != null ? nodesById.get(creatingParentId) : undefined;
  const creatingOpen = creatingParentId != null || creatingRoot;

  const closeEditModal = () => setEditingGroupId(null);
  const closeCreateDrawer = () => {
    setCreatingParentId(null);
    setCreatingRoot(false);
  };

  return (
    <>
      <aside className="pipeline__group-sidebar">
        <div className="pipeline__group-sidebar-header">流水线分组</div>
        <div className="pipeline__group-sidebar-search">
          <Input
            placeholder="搜索分组"
            prefix={<SearchOutlined style={{ color: 'var(--pipe-text-quaternary)' }} />}
            value={searchText}
            onChange={(e) => onSearchChange(e.target.value)}
            allowClear
          />
        </div>
        <div className="pipeline__group-sidebar-list">
          {/* ── 分区一：已置顶 ── */}
          <div
            className={`pipeline__group-section${
              selectedGroupId === 'pinned' ? ' pipeline__group-section--active' : ''
            }`}
            onClick={() => onSelectGroup('pinned')}
          >
            <span
              className="pipeline__group-section-caret"
              onClick={(e) => {
                e.stopPropagation();
                setPinnedExpanded((v) => !v);
              }}
            >
              <GroupArrow expanded={pinnedExpanded} />
            </span>
            <span className="pipeline__group-section-title">已置顶</span>
            <span className="pipeline__group-section-count">
              {pinnedCount ?? pinnedRootNodes.length}
            </span>
          </div>
          {pinnedExpanded && (
            <div className="pipeline__group-section-body">
              {pinnedRootNodes.length === 0 ? (
                <div className="pipeline__group-empty">暂无置顶分组</div>
              ) : (
                pinnedRootNodes.map((node) => renderNode(node, 0))
              )}
            </div>
          )}

          {/* ── 分区二：全部流水线 ── */}
          <div
            className={`pipeline__group-section${
              selectedGroupId === 'all' ? ' pipeline__group-section--active' : ''
            }`}
            onClick={() => onSelectGroup('all')}
          >
            <span
              className="pipeline__group-section-caret"
              onClick={(e) => {
                e.stopPropagation();
                setAllExpanded((v) => !v);
              }}
            >
              <GroupArrow expanded={allExpanded} />
            </span>
            <span className="pipeline__group-section-title">全部流水线</span>
            <span className="pipeline__group-section-count">
              {allCount ?? unpinnedRootNodes.length}
            </span>
            {/* 新建分组只在「全部流水线」被选中时出现（2026-12-15 口径）：
                常驻会让分类段头看着像个工具条，也容易跟分组行的编辑按钮混成一类。
                副作用是选中某个分组时左栏没有新建入口 —— 要新建先点回「全部流水线」。
                未选中时不渲染而不是渲染成隐形：标题 flex:1 会自动吃掉这段空间，不留空洞。 */}
            {selectedGroupId === 'all' && (
              <span
                className="pipeline__group-section-action"
                role="button"
                aria-label="新建分组"
                title="新建分组"
                onClick={(e) => {
                  e.stopPropagation();
                  handleAddRoot();
                }}
              >
                <PlusOutlined />
              </span>
            )}
          </div>
          {allExpanded && (
            <div className="pipeline__group-section-body">
              {unpinnedRootNodes.map((node) => renderNode(node, 0))}
            </div>
          )}
        </div>
      </aside>

      {/* 编辑分组：520 弹窗（四个基本字段），授权不在本态出现 */}
      <PipelineGroupEditModal
        /* 换目标即重挂：弹窗内的字段每次打开都是干净的 */
        key={editingGroupId ?? 'none'}
        open={editingGroupId != null}
        node={editingNode}
        parentNode={editingParentNode}
        onClose={closeEditModal}
        onSave={(payload) => {
          message.success(`已保存分组：${payload.name}（仅原型）`);
          closeEditModal();
        }}
      />

      {/* 新建分组：720 配置抽屉（基本信息 + 授权三区）。
          子分组与顶层分组共用一个抽屉，标题与成功提示都按 parentNode 分流，不混叫一个名字 */}
      <PipelineGroupCreateDrawer
        key={creatingParentId ?? (creatingRoot ? 'new-root' : 'none')}
        open={creatingOpen}
        parentNode={creatingParentNode}
        configs={permissionConfigs}
        onClose={closeCreateDrawer}
        onSave={(payload) => {
          message.success(
            `已新建${creatingParentNode ? '子分组' : '分组'}：${payload.name}（仅原型）· ${
              payload.permission.mode === 'custom' ? '自定义授权' : '继承上级授权'
            }`,
          );
          closeCreateDrawer();
        }}
      />
    </>
  );
}
