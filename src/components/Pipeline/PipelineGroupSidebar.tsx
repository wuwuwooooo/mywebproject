import { useMemo, useState } from 'react';
import { Drawer, Dropdown, Input, Tooltip, message } from 'antd';
import type { MenuProps } from 'antd';
import {
  CaretDownOutlined,
  CaretRightOutlined,
  FolderOutlined,
  MoreOutlined,
  PlusOutlined,
  PushpinFilled,
  PushpinOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  PIPELINE_GROUPS,
  PIPELINE_GROUP_TREE,
  type PipelineGroupTreeNode,
} from '../../data/mockPipelineGroups';
import {
  ALL_SECURITY_LEVELS,
  isStrictlyHigherThan,
  SECURITY_LEVEL_LABELS,
  SECURITY_LEVEL_OPTIONS,
  type SecurityLevel,
} from '../../utils/securityClassification';
import { SecurityTag } from '../Shared/SecurityTag';
import '../../styles/pipeline.css';

interface PipelineGroupSidebarProps {
  selectedGroupId: string;
  searchText: string;
  groupCounts: Record<string, number>;
  pinnedGroupIds: string[];
  onTogglePinGroup: (groupId: string) => void;
  onSelectGroup: (groupId: string) => void;
  onSearchChange: (text: string) => void;
}

/** 演示用企业密级上限 */
const ENTERPRISE_CEILING: SecurityLevel = 'jimi';

export function PipelineGroupSidebar({
  selectedGroupId,
  searchText,
  groupCounts,
  pinnedGroupIds,
  onTogglePinGroup,
  onSelectGroup,
  onSearchChange,
}: PipelineGroupSidebarProps) {
  /* ── 展开状态 ── */
  const [expandedIds, setExpandedIds] = useState<string[]>(() =>
    PIPELINE_GROUP_TREE.filter(
      (n) => n.childIds && n.childIds.length > 0,
    ).map((n) => n.id),
  );

  /* ── 编辑抽屉 ── */
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [creatingParentId, setCreatingParentId] = useState<string | null>(null);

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

  /* ── 置顶集合与排序 ── */
  const pinnedSet = useMemo(() => new Set(pinnedGroupIds), [pinnedGroupIds]);
  const sortByPinned = (nodes: PipelineGroupTreeNode[]) =>
    [...nodes].sort(
      (a, b) => (pinnedSet.has(b.id) ? 1 : 0) - (pinnedSet.has(a.id) ? 1 : 0),
    );
  const sortedRootNodes = useMemo(() => sortByPinned(rootNodes), [rootNodes, pinnedSet]);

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
    setEditingGroupId(null);
  };
  const handleEdit = (groupId: string) => {
    setEditingGroupId(groupId);
    setCreatingParentId(null);
  };
  const handleDelete = (groupId: string) => {
    message.info(`删除 ${nodesById.get(groupId)?.name ?? groupId}（仅原型）`);
  };
  const handleAddSibling = (nodeId: string) => {
    const node = nodesById.get(nodeId);
    if (node?.parentId) {
      setCreatingParentId(node.parentId);
      setEditingGroupId(null);
    }
  };

  /* ── 节点菜单 ── */
  const getNodeMenu = (node: PipelineGroupTreeNode): MenuProps['items'] => [
    {
      key: 'edit',
      label: '编辑分组',
      onClick: () => handleEdit(node.id),
    },
    { type: 'divider' },
    {
      key: 'addChild',
      label: '新建子分组',
      icon: <PlusOutlined />,
      onClick: () => handleAddChild(node.id),
    },
    {
      key: 'addSibling',
      label: '新建同级分组',
      icon: <PlusOutlined />,
      disabled: !node.parentId,
      onClick: () => handleAddSibling(node.id),
    },
    { type: 'divider' },
    {
      key: 'delete',
      label: '删除',
      danger: true,
      onClick: () => handleDelete(node.id),
    },
  ];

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
          className={`pipeline__group-item${
            isActive ? ' pipeline__group-item--active' : ''
          }${isPinned ? ' pipeline__group-item--pinned' : ''}`}
          style={{ paddingLeft: 8 + depth * 16 }}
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
              {expanded ? <CaretDownOutlined /> : <CaretRightOutlined />}
            </span>
          ) : (
            <span className="pipeline__group-item-caret pipeline__group-item-caret--placeholder" />
          )}
          <FolderOutlined className="pipeline__group-item-icon" />
          <Tooltip title={node.name} placement="topLeft">
            <span className="pipeline__group-item-name">{node.name}</span>
          </Tooltip>
          {groupCounts[node.id] != null && (
            <span className="pipeline__group-item-count">
              {groupCounts[node.id] ?? node.count}
            </span>
          )}
          <span className="pipeline__group-item-actions">
            {isRoot && (
              <span
                role="button"
                aria-label={isPinned ? '取消置顶' : '置顶分组'}
                title={isPinned ? '取消置顶' : '置顶分组'}
                className={`pipeline__group-item-action-btn pipeline__group-item-pin-btn${
                  isPinned ? ' pipeline__group-item-pin-btn--pinned' : ''
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePinGroup(node.id);
                }}
              >
                {isPinned ? <PushpinFilled /> : <PushpinOutlined />}
              </span>
            )}
            <span
              role="button"
              aria-label="新建子分组"
              title="新建子分组"
              className="pipeline__group-item-action-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleAddChild(node.id);
              }}
            >
              <PlusOutlined />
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
  const isCreating = creatingParentId != null;
  const drawerOpen = editingGroupId != null || isCreating;

  return (
    <>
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
          {/* 顶层"所有分组"行 */}
          <div
            className={`pipeline__group-item pipeline__group-item--root${
              selectedGroupId === 'all' ? ' pipeline__group-item--active' : ''
            }`}
            onClick={() => onSelectGroup('all')}
          >
            <FolderOutlined className="pipeline__group-item-icon" />
            <span className="pipeline__group-item-name">所有流水线</span>
            <span className="pipeline__group-item-count">
              {PIPELINE_GROUPS.length}
            </span>
          </div>
          {sortedRootNodes.map((node) => renderNode(node, 0))}
        </div>
      </aside>

      <Drawer
        title={
          isCreating
            ? `新建分组${parentNode ? `（父：${parentNode.name}）` : ''}`
            : `编辑分组${drawerNode ? `：${drawerNode.name}` : ''}`
        }
        open={drawerOpen}
        onClose={() => {
          setEditingGroupId(null);
          setCreatingParentId(null);
        }}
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
            setEditingGroupId(null);
            setCreatingParentId(null);
          }}
          onCancel={() => {
            setEditingGroupId(null);
            setCreatingParentId(null);
          }}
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

  const opts = SECURITY_LEVEL_OPTIONS.map((o) => ({
    value: o.value,
    label: disabledReason(o.value)
      ? `${o.label}（${disabledReason(o.value)}）`
      : o.label,
    disabled: !!disabledReason(o.value),
  }));
  void opts;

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
              <SearchOutlined style={{ color: 'var(--pipe-text-tertiary)', cursor: 'help', fontSize: 12 }} />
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
                    label: `${SECURITY_LEVEL_LABELS[lvl]}${reason ? `（${reason}）` : ''}`,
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
                  gap: 6,
                  height: 32,
                  padding: '0 11px',
                  border: '1px solid var(--pipe-border)',
                  borderRadius: 2,
                  cursor: 'pointer',
                  fontSize: 14,
                  minWidth: 160,
                  justifyContent: 'space-between',
                }}
              >
                <span>{SECURITY_LEVEL_LABELS[classification]}</span>
                <CaretDownOutlined style={{ fontSize: 10, color: 'var(--pipe-text-tertiary)' }} />
              </div>
            </Dropdown>
            <SecurityTag level={classification} />
          </div>
          <div style={{ marginTop: 6, fontSize: 12, color: 'var(--pipe-text-tertiary)' }}>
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
            height: 32, padding: '0 15px', borderRadius: 2, cursor: 'pointer',
            border: '1px solid var(--pipe-border)', background: '#fff',
            fontSize: 14, color: 'var(--pipe-text-primary)',
          }}
        >
          取消
        </button>
        <button
          onClick={handleSave}
          style={{
            height: 32, padding: '0 15px', borderRadius: 2, cursor: 'pointer',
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
