import { useMemo, useState } from 'react';
import { Button, Drawer, Input, Modal, Segmented, Select, Table, Tag, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined } from '@ant-design/icons';
import {
  MOCK_GROUP_OWNER_OPTIONS,
  MOCK_GROUP_PERMISSION_CANDIDATES,
  ONE_SOURCE_HINT,
  PIPELINE_GROUP_MEMBER_TYPE_LABELS,
  PIPELINE_GROUP_ROLES,
  PIPELINE_GROUP_ROLE_LABELS,
  findInheritSource,
  formatGroupMemberLabel,
  formatInheritSourceLabel,
  getGroupNode,
  resolveInheritedMembers,
  type PipelineGroupPermissionConfig,
  type PipelineGroupPermissionMember,
  type PipelineGroupPermissionMode,
  type PipelineGroupRoleKey,
} from '../../data/mockPipelineGroupPermissions';
import '../../styles/pipeline.css';

interface PipelineGroupPermissionDrawerProps {
  /** null = 关闭 */
  groupId: string | null;
  configs: Record<string, PipelineGroupPermissionConfig>;
  onClose: () => void;
  onSave: (groupId: string, config: PipelineGroupPermissionConfig) => void;
}

/** 默认拥有者（未配置过分组时的人员） */
const DEFAULT_OWNER_ID = 'u_osc_admin';

/**
 * 分组权限管理抽屉。
 *
 * 三种形态：
 * 1. 继承上级授权 —— 两张表：「继承自上级」（只读）+「本分组额外补充」（可增删改）
 * 2. 自定义授权 —— 一张表：整表可增删改，且不再继承父祖分组权限
 * 3. 模式切换 —— 双向确认弹窗，由用户决定原有数据怎么处置
 */
export function PipelineGroupPermissionDrawer({
  groupId,
  configs,
  onClose,
  onSave,
}: PipelineGroupPermissionDrawerProps) {
  const group = groupId ? getGroupNode(groupId) : undefined;
  const saved = groupId ? configs[groupId] : undefined;

  /* 父级用 key={groupId} 重挂载，草稿可直接从 props 初始化 */
  const [ownerId, setOwnerId] = useState<string>(
    () => saved?.ownerId ?? DEFAULT_OWNER_ID,
  );
  /** 是否处于自定义授权。未配置过的分组默认继承上级 */
  const [customized, setCustomized] = useState(() => saved?.mode === 'custom');

  /** 继承态：本分组「额外补充」的授权草稿（可增删改） */
  const [manualDraft, setManualDraft] = useState<PipelineGroupPermissionMember[]>(
    () => saved?.manualMembers ?? [],
  );
  /** 自定义态：整表草稿，每行带 origin（inherited = 切过来时继承落成的项） */
  const [customDraft, setCustomDraft] = useState<PipelineGroupPermissionMember[]>(
    () =>
      saved?.mode === 'custom'
        ? [
            ...(saved.frozenInheritedMembers ?? []).map((m) => ({
              ...m,
              origin: 'inherited' as const,
            })),
            ...(saved.manualMembers ?? []).map((m) => ({
              ...m,
              origin: 'manual' as const,
            })),
          ]
        : [],
  );

  /** 待确认的模式切换目标：非空时弹确认框 */
  const [switchTarget, setSwitchTarget] = useState<PipelineGroupPermissionMode | null>(null);
  const [keyword, setKeyword] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [addMemberIds, setAddMemberIds] = useState<string[]>([]);
  const [addRole, setAddRole] = useState<PipelineGroupRoleKey>('runner');

  /** 继承来源：空间授权，或最近一个「自定义授权」的父级分组 */
  const inheritSource = useMemo(
    () => (groupId ? findInheritSource(groupId, configs) : null),
    [groupId, configs],
  );
  const inheritedMembers = useMemo(
    () => (groupId ? resolveInheritedMembers(groupId, configs) : []),
    [groupId, configs],
  );
  const sourceLabel = inheritSource ? formatInheritSourceLabel(inheritSource) : '上级';

  const filterByKeyword = (list: PipelineGroupPermissionMember[]) => {
    const kw = keyword.trim().toLowerCase();
    if (!kw) return list;
    return list.filter((m) =>
      `${m.name}${m.nickname ?? ''}`.toLowerCase().includes(kw),
    );
  };

  /* ───────────────── 模式切换：先弹确认，再由用户决定数据处置 ───────────────── */

  const handleModeChange = (mode: PipelineGroupPermissionMode) => {
    if (mode === (customized ? 'custom' : 'inherit')) return;
    setSwitchTarget(mode);
  };

  /** 继承 → 自定义：问「是否移除继承自父级分组的权限数据？」 */
  const applyInheritToCustom = (removeInherited: boolean) => {
    const manual = manualDraft.map((m) => ({ ...m, origin: 'manual' as const }));
    const inherited = removeInherited
      ? []
      : inheritedMembers.map((m) => ({ ...m, origin: 'inherited' as const }));
    setCustomDraft([...inherited, ...manual]);
    setCustomized(true);
    setSwitchTarget(null);
  };

  /** 自定义 → 继承：问「是否保留本分组自定义的权限数据？」 */
  const applyCustomToInherit = (keepCustom: boolean) => {
    /* 保留 = 手动定义的项 + 在自定义态**改过角色**的继承项；
       其余继承项不保留（会被上级重新继承回来），避免重复 */
    setManualDraft(
      keepCustom
        ? customDraft
            .filter((m) => m.origin === 'manual' || m.roleEdited)
            .map(({ origin: _origin, roleEdited: _roleEdited, ...rest }) => rest)
        : [],
    );
    setCustomized(false);
    /* ⚠️ 切回继承必须清空冻结的继承项，否则会残留「脱离标识」（历史缺陷 iPipe-7409） */
    setCustomDraft([]);
    setSwitchTarget(null);
  };

  /* ───────────────────────────── 列表增删改 ───────────────────────────── */

  const editList = (
    updater: (list: PipelineGroupPermissionMember[]) => PipelineGroupPermissionMember[],
  ) => {
    if (customized) setCustomDraft(updater);
    else setManualDraft(updater);
  };

  const editableMembers = customized ? customDraft : manualDraft;

  /**
   * 继承列表要藏掉「已被本分组额外补充覆盖」的成员：
   * 同一条成员只出现一次，以本分组额外补充（含改过角色的继承项）为准。
   */
  const inheritedVisible = useMemo(() => {
    const overridden = new Set(manualDraft.map((m) => m.id));
    return inheritedMembers.filter((m) => !overridden.has(m.id));
  }, [inheritedMembers, manualDraft]);

  /** 可添加的候选：排除当前已生效名单里已有的成员 */
  const existingIds = useMemo(() => {
    const ids = new Set(editableMembers.map((m) => m.id));
    if (!customized) inheritedVisible.forEach((m) => ids.add(m.id));
    return ids;
  }, [editableMembers, customized, inheritedVisible]);

  const addCandidates = useMemo(
    () =>
      MOCK_GROUP_PERMISSION_CANDIDATES.filter((c) => !existingIds.has(c.id)).map((c) => ({
        value: c.id,
        label: `${formatGroupMemberLabel(c)}（${PIPELINE_GROUP_MEMBER_TYPE_LABELS[c.type]}）`,
      })),
    [existingIds],
  );

  const handleAdd = () => {
    if (addMemberIds.length === 0) {
      message.warning('请选择要授权的用户或用户组');
      return;
    }
    const toAdd = MOCK_GROUP_PERMISSION_CANDIDATES.filter((c) =>
      addMemberIds.includes(c.id),
    ).map<PipelineGroupPermissionMember>((c) => ({
      ...c,
      role: addRole,
      origin: customized ? ('manual' as const) : ('manual' as const),
    }));
    editList((list) => [...list, ...toAdd]);
    setAddOpen(false);
    setAddMemberIds([]);
  };

  /** 继承来源里每个成员的角色，用于判断继承项是否被改过 */
  const sourceRoleById = useMemo(
    () => new Map(inheritedMembers.map((m) => [m.id, m.role])),
    [inheritedMembers],
  );

  const handleRoleChange = (memberId: string, role: PipelineGroupRoleKey) => {
    editList((list) =>
      list.map((m) => {
        if (m.id !== memberId) return m;
        const next = { ...m, role };
        /* 自定义态下的继承项：改过就打标记，改回原角色则清除 */
        if (customized && m.origin === 'inherited') {
          next.roleEdited = sourceRoleById.get(m.id) !== role;
        }
        return next;
      }),
    );
  };

  const handleRemove = (member: PipelineGroupPermissionMember) => {
    editList((list) => list.filter((m) => m.id !== member.id));
  };

  const handleSave = () => {
    if (!groupId) return;
    if (editableMembers.length === 0) {
      message.warning(
        customized ? '权限列表至少保留一名成员' : '请至少补充一名成员，或保持完全跟随上级授权',
      );
      return;
    }
    onSave(groupId, customized
      ? {
          mode: 'custom',
          ownerId,
          manualMembers: customDraft
            .filter((m) => m.origin === 'manual' || m.roleEdited)
            .map(({ origin: _origin, roleEdited: _roleEdited, ...rest }) => rest),
          frozenInheritedMembers: customDraft
            .filter((m) => m.origin === 'inherited' && !m.roleEdited)
            .map(({ origin: _origin, roleEdited: _roleEdited, ...rest }) => rest),
        }
      : {
          mode: 'inherit',
          ownerId,
          manualMembers: manualDraft.map(({ origin: _origin, ...rest }) => rest),
        });
    message.success(`「${group?.name ?? ''}」权限已更新`);
  };

  /* ───────────────────────────── 表格列 ───────────────────────────── */

  const memberColumn: ColumnsType<PipelineGroupPermissionMember>[number] = {
    title: '成员',
    key: 'name',
    render: (_, record) => (
      <span className="group-permission__member">
        <span className="group-permission__member-name">
          {formatGroupMemberLabel(record)}
        </span>
        <span className="group-permission__member-type">
          {PIPELINE_GROUP_MEMBER_TYPE_LABELS[record.type]}
        </span>
      </span>
    ),
  };

  /** 只读列（继承来的项：不可改角色、不可移除） */
  const lockedColumns: ColumnsType<PipelineGroupPermissionMember> = [
    memberColumn,
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      width: 132,
      render: (role: PipelineGroupRoleKey) => (
        <span className="group-permission__role-locked">
          {PIPELINE_GROUP_ROLE_LABELS[role]}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 96,
      align: 'right',
      render: () => <span className="group-permission__row-locked">跟随上级</span>,
    },
  ];

  /** 可编辑列 */
  const editableColumns: ColumnsType<PipelineGroupPermissionMember> = [
    memberColumn,
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      width: 132,
      render: (role: PipelineGroupRoleKey, record) => (
        <Select
          size="small"
          value={role}
          style={{ width: 112 }}
          onChange={(v) => handleRoleChange(record.id, v)}
          options={PIPELINE_GROUP_ROLES.map((r) => ({
            value: r.key,
            label: r.label,
          }))}
        />
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 64,
      align: 'right',
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          danger
          style={{ padding: 0 }}
          onClick={() => handleRemove(record)}
        >
          移除
        </Button>
      ),
    },
  ];

  const modeHint = customized
    ? '本分组权限完全自持，不再继承父祖分组的权限；上级调整不会影响这里'
    : `本分组的权限跟随${sourceLabel}，${sourceLabel}调整后同步生效；继承项只读，可在下方额外补充授权`;

  return (
    <Drawer
      title={
        <span className="group-permission__title">
          权限管理
          {group && <span className="group-permission__title-group">{group.name}</span>}
        </span>
      }
      open={groupId != null}
      onClose={onClose}
      width={640}
      destroyOnClose
      footer={
        <div className="group-permission__footer">
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" onClick={handleSave}>
            保存
          </Button>
        </div>
      }
    >
      <div className="group-permission">
        <div className="group-permission__field">
          <label>
            <span className="group-permission__required">*</span> 拥有者
          </label>
          <Select
            style={{ width: 260 }}
            value={ownerId}
            onChange={setOwnerId}
            options={MOCK_GROUP_OWNER_OPTIONS}
            optionFilterProp="label"
          />
        </div>

        {/* 授权模式：二选一。切换不直接生效，先弹确认由用户决定原有数据处置 */}
        <div className="group-permission__field group-permission__field--mode">
          <label>
            <span className="group-permission__required">*</span> 授权模式
          </label>
          <div className="group-permission__mode">
            <Segmented
              block
              value={customized ? 'custom' : 'inherit'}
              onChange={(value) => handleModeChange(value as PipelineGroupPermissionMode)}
              options={[
                { label: '继承上级授权', value: 'inherit' },
                { label: '自定义', value: 'custom' },
              ]}
            />
            <div className="group-permission__mode-hint">{modeHint}</div>
          </div>
        </div>

        <div className="group-permission__toolbar">
          <span className="group-permission__origin">{ONE_SOURCE_HINT}</span>
          <div className="group-permission__toolbar-actions">
            <Input
              size="small"
              allowClear
              placeholder="搜索成员"
              style={{ width: 168 }}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
            <Button
              type="link"
              size="small"
              icon={<PlusOutlined />}
              style={{ padding: 0, height: 'auto', lineHeight: 1, fontSize: 13 }}
              onClick={() => setAddOpen(true)}
            >
              {customized ? '添加授权' : '补充授权'}
            </Button>
          </div>
        </div>

        {customized ? (
          <div className="group-permission__section">
            <div className="group-permission__section-head">
              <span className="group-permission__list-title">自定义授权</span>
              <Tag color="orange" bordered={false}>
                不继承父祖分组
              </Tag>
            </div>
            <Table<PipelineGroupPermissionMember>
              className="group-permission__table"
              rowKey="id"
              size="small"
              columns={editableColumns}
              dataSource={filterByKeyword(customDraft)}
              pagination={false}
              locale={{ emptyText: '尚未授权其他成员' }}
            />
          </div>
        ) : (
          <>
            <div className="group-permission__section">
              <div className="group-permission__section-head">
                <span className="group-permission__list-title">继承自{sourceLabel}</span>
                <Tag bordered={false}>只读 · 不可修改移除</Tag>
              </div>
              <Table<PipelineGroupPermissionMember>
                className="group-permission__table"
                rowKey="id"
                size="small"
                columns={lockedColumns}
                dataSource={filterByKeyword(inheritedVisible)}
                pagination={false}
                locale={{ emptyText: `${sourceLabel}尚未授权其他成员` }}
              />
            </div>

            <div className="group-permission__section">
              <div className="group-permission__section-head">
                <span className="group-permission__list-title">本分组额外补充</span>
                <Tag color="blue" bordered={false}>
                  可增删改
                </Tag>
              </div>
              <Table<PipelineGroupPermissionMember>
                className="group-permission__table"
                rowKey="id"
                size="small"
                columns={editableColumns}
                dataSource={filterByKeyword(manualDraft)}
                pagination={false}
                locale={{ emptyText: '尚未补充授权' }}
              />
            </div>
          </>
        )}
      </div>

      {/* 添加授权 */}
      <Modal
        title={customized ? '添加授权' : '补充授权'}
        open={addOpen}
        okText="确认"
        cancelText="取消"
        width={480}
        onCancel={() => setAddOpen(false)}
        onOk={handleAdd}
      >
        <div className="group-permission__modal-field">
          <label>成员</label>
          <Select
            mode="multiple"
            style={{ width: '100%' }}
            placeholder="请选择用户或用户组"
            value={addMemberIds}
            onChange={setAddMemberIds}
            options={addCandidates}
            optionFilterProp="label"
          />
        </div>
        <div className="group-permission__modal-field">
          <label>角色</label>
          <Select
            style={{ width: '100%' }}
            value={addRole}
            onChange={setAddRole}
            options={PIPELINE_GROUP_ROLES.map((r) => ({
              value: r.key,
              label: r.label,
            }))}
          />
        </div>
        <div className="group-permission__modal-tip">
          {ONE_SOURCE_HINT}；空间管理员、空间创建人由系统维护，不在可选角色内。
        </div>
      </Modal>

      {/* 继承 → 自定义：问是否移除继承的数据 */}
      <Modal
        title="切换为自定义授权"
        open={switchTarget === 'custom'}
        width={480}
        onCancel={() => setSwitchTarget(null)}
        footer={[
          <Button key="cancel" onClick={() => setSwitchTarget(null)}>
            取消
          </Button>,
          <Button key="keep" onClick={() => applyInheritToCustom(false)}>
            不移除
          </Button>,
          <Button key="remove" danger type="primary" onClick={() => applyInheritToCustom(true)}>
            移除
          </Button>,
        ]}
      >
        <div className="group-permission__confirm">
          是否移除继承自{sourceLabel}的权限数据？
          <ul className="group-permission__confirm-list">
            <li>
              <b>移除</b>：清空继承来的 {inheritedMembers.length} 条授权，只保留本分组额外补充的授权；
            </li>
            <li>
              <b>不移除</b>：把继承来的授权一起落成自定义授权，此后整体不再跟随
              {sourceLabel}变化。
            </li>
          </ul>
        </div>
      </Modal>

      {/* 自定义 → 继承：问是否保留自定义的数据 */}
      <Modal
        title="切换为继承上级授权"
        open={switchTarget === 'inherit'}
        width={480}
        onCancel={() => setSwitchTarget(null)}
        footer={[
          <Button key="cancel" onClick={() => setSwitchTarget(null)}>
            取消
          </Button>,
          <Button key="drop" danger onClick={() => applyCustomToInherit(false)}>
            不保留
          </Button>,
          <Button key="keep" type="primary" onClick={() => applyCustomToInherit(true)}>
            保留
          </Button>,
        ]}
      >
        <div className="group-permission__confirm">
          是否保留本分组自定义的权限数据？
          <ul className="group-permission__confirm-list">
            <li>
              <b>保留</b>：新权限 = 从{sourceLabel}重新继承的数据 + 本分组手动定义（含在自定义态改过角色）的授权；
            </li>
            <li>
              <b>不保留</b>：丢弃自定义的权限数据，完全按{sourceLabel}继承。
            </li>
          </ul>
        </div>
      </Modal>
    </Drawer>
  );
}
