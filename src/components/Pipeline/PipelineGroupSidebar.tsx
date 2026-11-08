import type { CSSProperties } from 'react';
import { useMemo, useState } from 'react';
import { Drawer, Dropdown, Input, Tooltip, message } from 'antd';
import type { MenuProps } from 'antd';
import {
  EditOutlined,
  MoreOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  PIPELINE_GROUP_TREE,
  type PipelineGroupTreeNode,
} from '../../data/mockPipelineGroups';
import {
  ALL_SECURITY_LEVELS,
  isStrictlyHigherThan,
  SECURITY_LEVEL_LABELS,
  type SecurityLevel,
} from '../../utils/securityClassification';
import { SecurityTag } from '../Shared/SecurityTag';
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
  /** 「更多」菜单里的权限管理入口 */
  onOpenGroupPermission: (groupId: string) => void;
}

/** 演示用企业密级上限 */
const ENTERPRISE_CEILING: SecurityLevel = 'jimi';

/**
 * 分组收展小三角（家族定稿：6px 实心 SVG，紧跟分组文字）。
 * antd Menu 的 expandIcon 只能钉在行尾，且收起态有残字顽疾，故这里自绘。
 * 展开 = rotate(180°) 朝下 / 收起 = rotate(90°) 朝右。
 */
function GroupArrow({ expanded, style }: { expanded: boolean; style?: CSSProperties }) {
  return (
    <svg
      viewBox="326 360 372 280"
      width="6"
      height="6"
      aria-hidden="true"
      style={{
        flexShrink: 0,
        transform: expanded ? 'rotate(180deg)' : 'rotate(90deg)',
        transition: 'transform .2s cubic-bezier(.42,0,.58,1)',
        ...style,
      }}
    >
      <path
        d="M669.824 640.064h-315.648a34.112 34.112 0 0 1-28.416-52.992l150.72-226.656a42.688 42.688 0 0 1 71.104 0l150.656 226.688a34.08 34.08 0 0 1-28.416 52.96z"
        fill="currentColor"
      />
    </svg>
  );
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

  /* ── 编辑抽屉 ── */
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

  /* ── 节点菜单（更多按钮）── */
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
        key: 'permission',
        label: '权限管理',
        onClick: () => onOpenGroupPermission(node.id),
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
            <span
              role="button"
              aria-label="编辑当前分组"
              title="编辑当前分组"
              className="pipeline__group-item-action-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleEdit(node.id);
              }}
            >
              <EditOutlined />
            </span>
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

  /* ── 抽屉内容 ── */
  const drawerNode =
    editingGroupId != null ? nodesById.get(editingGroupId) : undefined;
  const parentNode =
    creatingParentId != null ? nodesById.get(creatingParentId) : undefined;
  const isCreating = creatingParentId != null || creatingRoot;
  const drawerOpen = editingGroupId != null || isCreating;

  const closeDrawer = () => {
    setEditingGroupId(null);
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
            className={`pipeline__group-section pipeline__group-section--all${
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
          </div>
          {allExpanded && (
            <div className="pipeline__group-section-body">
              {unpinnedRootNodes.map((node) => renderNode(node, 0))}
            </div>
          )}
        </div>
      </aside>

      <Drawer
        title={
          isCreating
            ? `新建分组${parentNode ? `（父：${parentNode.name}）` : ''}`
            : `编辑分组${drawerNode ? `：${drawerNode.name}` : ''}`
        }
        open={drawerOpen}
        onClose={closeDrawer}
        width={480}
        destroyOnClose
      >
        <GroupEditForm
          node={drawerNode}
          parentNode={parentNode}
          isCreating={isCreating}
          onSave={(name) => {
            message.success(
              isCreating
                ? `已新建分组：${name}（仅原型）`
                : `已保存分组：${name}（仅原型）`,
            );
            closeDrawer();
          }}
          onCancel={closeDrawer}
        />
      </Drawer>
    </>
  );
}

/* ───────────────────────────────────────────────────────── *
 *  内联编辑表单（简化版，直接用 antd 组件）                     *
 * ───────────────────────────────────────────────────────── */

function GroupEditForm({
  node,
  parentNode,
  isCreating: _isCreating,
  onSave,
  onCancel,
}: {
  node?: PipelineGroupTreeNode;
  parentNode?: PipelineGroupTreeNode;
  isCreating: boolean;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const parentCeiling = parentNode?.securityClassification;
  const initialClassification: SecurityLevel =
    node?.securityClassification ?? (parentCeiling ? parentCeiling : 'feimi');

  const [name, setName] = useState(node?.name ?? '');
  const [classification, setClassification] =
    useState<SecurityLevel>(initialClassification);
  const [retentionYears, setRetentionYears] = useState<number | undefined>(
    node?.retentionYears,
  );
  const [description, setDescription] = useState(node?.description ?? '');

  const disabledReason = (lvl: SecurityLevel) => {
    if (isStrictlyHigherThan(ENTERPRISE_CEILING, lvl)) {
      return `高于企业密级（${SECURITY_LEVEL_LABELS[ENTERPRISE_CEILING]}）`;
    }
    if (parentCeiling && isStrictlyHigherThan(parentCeiling, lvl)) {
      return `高于父组密级（${SECURITY_LEVEL_LABELS[parentCeiling]}）`;
    }
    return undefined;
  };

  const constraintHint = parentCeiling
    ? `父分组「${parentNode?.name ?? ''}」密级为「${SECURITY_LEVEL_LABELS[parentCeiling]}」，企业密级为「${SECURITY_LEVEL_LABELS[ENTERPRISE_CEILING]}」。子分组密级不可高于父组或企业密级。`
    : `企业密级为「${SECURITY_LEVEL_LABELS[ENTERPRISE_CEILING]}」，本分组为根分组，密级不可高于企业密级。`;

  const handleSave = () => {
    if (!name.trim()) {
      message.warning('请输入分组名称');
      return;
    }
    onSave(name.trim());
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* 基本信息 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <span style={{ width: 3, height: 14, background: 'var(--pipe-primary)', borderRadius: 2 }} />
        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--pipe-text-primary)' }}>
          基本信息
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* 名称 */}
        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6, fontSize: 13, color: 'var(--pipe-text-secondary)' }}>
            <span style={{ color: '#ff4d4f' }}>*</span> 名称
          </label>
          <Input
            value={name}
            placeholder="请输入分组名称"
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        {/* 密级 */}
        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, fontSize: 13, color: 'var(--pipe-text-secondary)' }}>
            <span style={{ color: '#ff4d4f' }}>*</span> 密级
            <Tooltip title={constraintHint}>
              <SearchOutlined style={{ color: 'var(--pipe-text-quaternary)', cursor: 'help', fontSize: 12 }} />
            </Tooltip>
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Dropdown
              trigger={['click']}
              menu={{
                items: ALL_SECURITY_LEVELS.map((lvl) => {
                  const reason = disabledReason(lvl);
                  return {
                    key: lvl,
                    label: reason ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <SecurityTag level={lvl} />
                        <span style={{ color: '#bfbfbf', fontSize: 12 }}>{reason}</span>
                      </span>
                    ) : (
                      <SecurityTag level={lvl} />
                    ),
                    disabled: !!reason,
                    onClick: () => setClassification(lvl),
                  };
                }),
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  height: 32,
                  padding: '0 11px',
                  border: '1px solid var(--pipe-border)',
                  borderRadius: 8,
                  cursor: 'pointer',
                  minWidth: 160,
                  justifyContent: 'space-between',
                }}
              >
                <SecurityTag level={classification} />
                <svg viewBox="326 360 372 280" width="6" height="6" aria-hidden="true" style={{ transform: 'rotate(180deg)', color: 'var(--pipe-text-quaternary)' }}>
                  <path d="M669.824 640.064h-315.648a34.112 34.112 0 0 1-28.416-52.992l150.72-226.656a42.688 42.688 0 0 1 71.104 0l150.656 226.688a34.08 34.08 0 0 1-28.416 52.96z" fill="currentColor" />
                </svg>
              </div>
            </Dropdown>
          </div>
          <div style={{ marginTop: 6, fontSize: 12, color: 'var(--pipe-text-quaternary)' }}>
            档位关系：绝密 &gt; 机密 &gt; 秘密 &gt; 内部 &gt; 非密
          </div>
        </div>

        {/* 保密期限 */}
        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 13, color: 'var(--pipe-text-secondary)' }}>
            保密期限
          </label>
          <Input
            value={retentionYears != null ? String(retentionYears) : ''}
            placeholder="请填写保密期限"
            onChange={(e) => {
              const v = e.target.value;
              setRetentionYears(v ? Number(v) : undefined);
            }}
            suffix="年"
            style={{ width: 220 }}
          />
        </div>

        {/* 描述 */}
        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 13, color: 'var(--pipe-text-secondary)' }}>
            描述
          </label>
          <Input.TextArea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="请输入分组描述"
            autoSize={{ minRows: 4, maxRows: 8 }}
          />
        </div>
      </div>

      {/* 按钮区 */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
        <button
          onClick={onCancel}
          style={{
            height: 32, padding: '0 15px', borderRadius: 8, cursor: 'pointer',
            border: '1px solid var(--pipe-border)', background: '#fff',
            fontSize: 14, color: 'var(--pipe-text-primary)',
          }}
        >
          取消
        </button>
        <button
          onClick={handleSave}
          style={{
            height: 32, padding: '0 15px', borderRadius: 8, cursor: 'pointer',
            border: 'none', background: 'var(--pipe-primary)',
            fontSize: 14, color: '#fff',
          }}
        >
          保存
        </button>
      </div>
    </div>
  );
}
