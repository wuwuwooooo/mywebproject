import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Input, Modal, Select, Table, Tooltip, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined } from '@ant-design/icons';
import { PipeConfirm } from '../Shared/PipeConfirm';
import {
  MOCK_GROUP_OWNER_OPTIONS,
  MOCK_GROUP_PERMISSION_CANDIDATES,
  PIPELINE_GROUP_MEMBER_TYPE_LABELS,
  PIPELINE_GROUP_ROLES,
  PIPELINE_GROUP_ROLE_LABELS,
  formatGroupMemberLabel,
    type PipelineGroupPermissionConfig,
  type PipelineGroupPermissionMember,
  type PipelineGroupPermissionMemberType,
  type PipelineGroupPermissionMode,
  type PipelineGroupRoleKey,
} from '../../data/mockPipelineGroupPermissions';
import '../../styles/pipeline.css';

/* -------------------------------------------------------------------------- */
/*  分组 / 流水线「授权」编辑器 —— 单一权威实现（定稿 2026-12-15）                 */
/*                                                                            */
/*  为什么抽这一层：授权区在 pipe 里有两个入口 ——                                  */
/*    ① 权限管理抽屉（分组 / 流水线主体的日常维护）                                */
/*    ② 新建分组抽屉（新建时就地授权；编辑态不出现授权，由「权限管理」承接）        */
/*  两处必须逐像素、逐交互一致，否则同一个「添加授权」会出现两套口径。              */
/*  分工：**继承解析（谁继承谁）留在调用方**，本组件只负责「拥有者 / 授权模式 /      */
/*  授权名单」的展示与草稿演进（模式切换不丢数据、继承项只读、名单允许为空）。       */
/* -------------------------------------------------------------------------- */

/** 默认拥有者（主体从未配置过权限时） */
export const DEFAULT_GROUP_OWNER_ID = 'u_osc_admin';

/**
 * 授权草稿：容器未保存前的中间态。
 * 与 PipelineGroupPermissionConfig 的差别：custom 模式下的完整名单（含冻结的继承项）
 * 独立成 customMembers，切回继承时才能只留「手动项 + 改过角色的继承项」。
 */
export interface GroupPermissionDraft {
  ownerId: string;
  mode: PipelineGroupPermissionMode;
  /** mode = inherit：本主体「额外补充」的授权项 */
  manualMembers: PipelineGroupPermissionMember[];
  /** mode = custom：本主体自持的完整名单（含切模式时冻结的继承项） */
  customMembers: PipelineGroupPermissionMember[];
}

/** 既有配置 → 草稿（权限抽屉原实现逐行等价）
 *  fallbackOwnerId：配置里没有拥有者时用什么兜底 ——
 *  权限管理抽屉给默认管理员；**新建分组抽屉给创建者本人**（可在授权区改），
 *  所以这个值必须由调用方显式声明。
 */
export function draftFromPermissionConfig(
  config?: PipelineGroupPermissionConfig,
  fallbackOwnerId: string = DEFAULT_GROUP_OWNER_ID,
): GroupPermissionDraft {
  return {
    ownerId: config?.ownerId ?? fallbackOwnerId,
    mode: config?.mode ?? 'inherit',
    manualMembers: config?.manualMembers ?? [],
    customMembers:
      config?.mode === 'custom'
        ? [
            ...(config.frozenInheritedMembers ?? []).map((m) => ({
              ...m,
              origin: 'inherited' as const,
            })),
            ...(config.manualMembers ?? []).map((m) => ({
              ...m,
              origin: 'manual' as const,
            })),
          ]
        : [],
  };
}

/**
 * 草稿 → 配置。映射口径（与权限抽屉一致）：
 *   · inherit：只落「额外补充」的项；
 *   · custom：手动项 + 改过角色的继承项落成 manualMembers，其余继承项落成
 *     frozenInheritedMembers；**切回继承时不带 frozenInheritedMembers**，
 *     否则会残留「脱离标识」（历史缺陷 iPipe-7409）。
 */
export function configFromPermissionDraft(
  draft: GroupPermissionDraft,
): PipelineGroupPermissionConfig {
  if (draft.mode === 'custom') {
    return {
      mode: 'custom',
      ownerId: draft.ownerId,
      manualMembers: draft.customMembers
        .filter((m) => m.origin === 'manual' || m.roleEdited)
        .map(({ origin: _origin, roleEdited: _roleEdited, ...rest }) => rest),
      frozenInheritedMembers: draft.customMembers
        .filter((m) => m.origin === 'inherited' && !m.roleEdited)
        .map(({ origin: _origin, roleEdited: _roleEdited, ...rest }) => rest),
    };
  }
  return {
    mode: 'inherit',
    ownerId: draft.ownerId,
    manualMembers: draft.manualMembers.map(({ origin: _origin, ...rest }) => rest),
  };
}

/** 权限来源：继承自上级 / 本主体定义 */
type PermissionRowSource = 'inherit' | 'group';

/** 表格行：授权对象基础信息 + 来源与可编辑能力 */
interface PermissionRow extends PipelineGroupPermissionMember {
  source: PermissionRowSource;
  editable: boolean;
  removable: boolean;
}

/* ───────────────────────────── 添加授权弹窗 ───────────────────────────── */

export interface GroupPermissionAddModalProps {
  open: boolean;
  /** 已在名单里的对象 id：从候选里剔除，「两个入口同一份去重口径」 */
  existingIds: Set<string>;
  onCancel: () => void;
  /** 确认后回传本次要新增的授权项（已带 origin = manual 与权限角色） */
  onConfirm: (members: PipelineGroupPermissionMember[]) => void;
}

/**
 * 「添加授权」弹窗 —— 授权名单唯一的录入入口。
 *
 * 交互口径（与权限管理抽屉一致，勿在某个入口单独改）：
 *   · 授权对象**多选**，候选按「角色 / 成员」分组，都来自底座 ONE；
 *   · 权限角色**只对成员生效**：只选角色时控件置灰并说明原因（角色自持权限）；
 *   · 已在名单里的对象不再出现在候选里（去重前移到选项层，不靠提交时报错）。
 */
export function GroupPermissionAddModal({
  open,
  existingIds,
  onCancel,
  onConfirm,
}: GroupPermissionAddModalProps) {
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [role, setRole] = useState<PipelineGroupRoleKey>('runner');

  const candidates = useMemo(() => {
    const build = (type: PipelineGroupPermissionMemberType) =>
      MOCK_GROUP_PERMISSION_CANDIDATES.filter(
        (c) => c.type === type && !existingIds.has(c.id),
      ).map((c) => ({ value: c.id, label: formatGroupMemberLabel(c) }));
    return [
      { label: '角色 · 来自 ONE 空间模板', options: build('role') },
      { label: '成员 · 来自 ONE 用户目录', options: [...build('user'), ...build('user_group')] },
    ].filter((group) => group.options.length > 0);
  }, [existingIds]);

  /** 选中的授权对象里是否含成员（用户 / 用户组）：只有成员才需要挑权限角色 */
  const hasMemberSelection = useMemo(
    () =>
      MOCK_GROUP_PERMISSION_CANDIDATES.some(
        (c) => memberIds.includes(c.id) && c.type !== 'role',
      ),
    [memberIds],
  );

  const close = () => {
    setMemberIds([]);
    onCancel();
  };

  const handleOk = () => {
    if (memberIds.length === 0) {
      message.warning('请选择要授权的角色、成员或用户组');
      return;
    }
    onConfirm(
      MOCK_GROUP_PERMISSION_CANDIDATES.filter((c) => memberIds.includes(c.id)).map<
        PipelineGroupPermissionMember
      >((c) => ({
        ...c,
        /* 角色类授权对象自持权限，不指定权限角色 */
        role: c.type === 'role' ? undefined : role,
        origin: 'manual' as const,
      })),
    );
    setMemberIds([]);
  };

  return (
    <Modal
      centered
      title="添加授权"
      open={open}
      okText="确认"
      cancelText="取消"
      width={480}
      onCancel={close}
      onOk={handleOk}
    >
      <div className="group-permission__modal-field">
        <label>授权对象（角色 / 成员，均来自底座 ONE）</label>
        <Select
          mode="multiple"
          style={{ width: '100%' }}
          placeholder="搜索角色、成员或用户组"
          value={memberIds}
          onChange={setMemberIds}
          options={candidates}
          optionFilterProp="label"
        />
      </div>
      <div className="group-permission__modal-field">
        <label>权限角色（仅对成员生效）</label>
        <Select
          style={{ width: '100%' }}
          value={role}
          onChange={setRole}
          disabled={!hasMemberSelection}
          options={PIPELINE_GROUP_ROLES.map((r) => ({
            value: r.key,
            label: r.label,
          }))}
        />
        {!hasMemberSelection && (
          <div className="group-permission__mode-hint">
            授权对象只有角色时无需指定：角色自持权限，它就是它本身。
          </div>
        )}
      </div>
      <div className="group-permission__modal-tip">
        角色与成员都从底座 ONE 读取，Pipe 只消费、不提供增删改。成员需要指定权限角色；授权对象是角色时，
        权限即该角色本身，无需再指定。空间管理员、空间创建人等系统角色由 ONE 维护，不在可选角色内。
      </div>
    </Modal>
  );
}

/* ───────────────────────────── 授权编辑器 ───────────────────────────── */

export interface GroupPermissionEditorProps {
  value: GroupPermissionDraft;
  onChange: (next: GroupPermissionDraft) => void;
  /** 继承来的授权项（只读）：分组主体 = 沿父链的继承结果；新建 = 父分组生效名单 / 空间成员权限 */
  inheritedMembers: PipelineGroupPermissionMember[];
  /** 继承来源展示名（「空间成员权限」/「父级分组「X」」），用于文案与 tooltip */
  sourceLabel: string;
  /** 名单里「本主体」的标签：本分组 / 本流水线 */
  selfLabel: string;
  /** 拥有者说明：新建分组抽屉沿用默认口径，这里可覆写成「默认创建者」 */
  ownerHint?: ReactNode;
  /** 授权模式说明的后缀（新建态补一句「保存后可在「权限管理」里调整」） */
  modeHintExtra?: string;
}

/**
 * 拥有者 + 授权模式 + 授权名单（三区分层）—— 分组与流水线、新建与编辑共用同一实现。
 * 模式切换即时生效、不丢数据；继承项只读，只能「额外补充」。
 */
export function GroupPermissionEditor({
  value,
  onChange,
  inheritedMembers,
  sourceLabel,
  selfLabel,
  ownerHint,
  modeHintExtra,
}: GroupPermissionEditorProps) {
  const customized = value.mode === 'custom';

  const [keyword, setKeyword] = useState('');
  /** 筛选：来源（继承 / 本主体）、类型（角色 / 用户 / 用户组） */
  const [sourceFilter, setSourceFilter] = useState<PermissionRowSource | null>(null);
  const [typeFilter, setTypeFilter] = useState<PipelineGroupPermissionMemberType | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  /* ───────────────── 授权模式切换：即时生效，不丢数据 ───────────────── */

  const applyModeChange = (checked: boolean) => {
    if (checked) {
      /* 继承 → 自定义：继承项带入草稿，手动项保留 */
      onChange({
        ...value,
        mode: 'custom',
        customMembers: [
          ...inheritedMembers.map((m) => ({ ...m, origin: 'inherited' as const })),
          ...value.manualMembers.map((m) => ({ ...m, origin: 'manual' as const })),
        ],
        manualMembers: [],
      });
    } else {
      /* 自定义 → 继承：保留手动项 + 改过角色的继承项，其余跟随上级 */
      onChange({
        ...value,
        mode: 'inherit',
        manualMembers: value.customMembers
          .filter((m) => m.origin === 'manual' || m.roleEdited)
          .map(({ origin: _origin, roleEdited: _roleEdited, ...rest }) => rest),
        customMembers: [],
      });
    }
  };

  /** 授权模式切换可逆（切回即恢复继承）→ 确认走「改为自定义 / 恢复继承」按钮上的 PipeConfirm */
  const handleModeChange = (checked: boolean) => {
    if (checked === customized) return;
    applyModeChange(checked);
  };

  /* ───────────────────────────── 名单增删改 ───────────────────────────── */

  const editableMembers = customized ? value.customMembers : value.manualMembers;

  const editList = (
    updater: (list: PipelineGroupPermissionMember[]) => PipelineGroupPermissionMember[],
  ) => {
    onChange(
      customized
        ? { ...value, customMembers: updater(value.customMembers) }
        : { ...value, manualMembers: updater(value.manualMembers) },
    );
  };

  const inheritedVisible = useMemo(() => {
    const overridden = new Set(value.manualMembers.map((m) => m.id));
    return inheritedMembers.filter((m) => !overridden.has(m.id));
  }, [inheritedMembers, value.manualMembers]);

  const existingIds = useMemo(() => {
    const ids = new Set(editableMembers.map((m) => m.id));
    if (!customized) inheritedVisible.forEach((m) => ids.add(m.id));
    return ids;
  }, [editableMembers, customized, inheritedVisible]);

  const sourceRoleById = useMemo(
    () => new Map(inheritedMembers.map((m) => [m.id, m.role])),
    [inheritedMembers],
  );

  const handleRoleChange = (memberId: string, role: PipelineGroupRoleKey) => {
    editList((list) =>
      list.map((m) => {
        if (m.id !== memberId) return m;
        const next = { ...m, role };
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

  const handleAdd = (members: PipelineGroupPermissionMember[]) => {
    editList((list) => [...list, ...members]);
    setAddOpen(false);
  };

  /* ───────────────────────────── 表格行 ───────────────────────────── */

  const rows = useMemo<PermissionRow[]>(() => {
    if (customized) {
      return value.customMembers.map((m) => {
        const isEditedInherited = m.origin === 'inherited' && m.roleEdited;
        return {
          ...m,
          source: m.origin === 'manual' || isEditedInherited ? 'group' : 'inherit',
          editable: true,
          removable: true,
        };
      });
    }
    return [
      ...inheritedVisible.map((m) => ({
        ...m,
        source: 'inherit' as const,
        editable: false,
        removable: false,
      })),
      ...value.manualMembers.map((m) => ({
        ...m,
        source: 'group' as const,
        editable: true,
        removable: true,
      })),
    ];
  }, [customized, value.customMembers, value.manualMembers, inheritedVisible]);

  const filteredRows = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return rows.filter((r) => {
      if (sourceFilter && r.source !== sourceFilter) return false;
      if (typeFilter && r.type !== typeFilter) return false;
      if (kw && !`${r.name}${r.nickname ?? ''}`.toLowerCase().includes(kw)) return false;
      return true;
    });
  }, [rows, keyword, sourceFilter, typeFilter]);

  /** 是否有生效的筛选条件（决定空状态文案口径） */
  const hasFilter = keyword.trim() !== '' || sourceFilter != null || typeFilter != null;

  const columns: ColumnsType<PermissionRow> = [
    {
      title: '授权对象',
      key: 'name',
      render: (_, record) => (
        <span className="group-permission__member">
          <span className="group-permission__member-name">
            {formatGroupMemberLabel(record)}
          </span>
          <span
            className={`group-permission__member-type${
              record.type === 'role' ? ' group-permission__member-type--one' : ''
            }`}
          >
            {PIPELINE_GROUP_MEMBER_TYPE_LABELS[record.type]}
          </span>
        </span>
      ),
    },
    {
      title: '权限角色',
      key: 'role',
      width: 140,
      render: (_, record) => {
        /* 授权对象本身就是 ONE 的角色：权限即该角色，不再指定权限角色 */
        if (record.type === 'role') {
          return (
            <Tooltip title="授权对象是底座 ONE 的角色，自带权限、不再指定权限角色">
              <span className="group-permission__role-locked">-</span>
            </Tooltip>
          );
        }
        return record.editable ? (
          <Select
            size="small"
            value={record.role}
            style={{ width: 112 }}
            onChange={(v) => handleRoleChange(record.id, v)}
            options={PIPELINE_GROUP_ROLES.map((r) => ({
              value: r.key,
              label: r.label,
            }))}
          />
        ) : (
          <span className="group-permission__role-locked">
            {record.role ? PIPELINE_GROUP_ROLE_LABELS[record.role] : '-'}
          </span>
        );
      },
    },
    {
      title: '来源',
      key: 'source',
      width: 96,
      render: (_, record) =>
        record.source === 'inherit' ? (
          <span className="group-permission__source-text">继承</span>
        ) : (
          <span className="group-permission__source-text">{selfLabel}</span>
        ),
    },
    {
      title: '操作',
      key: 'action',
      width: 72,
      align: 'right',
      render: (_, record) =>
        record.removable ? (
          <Button
            type="link"
            size="small"
            danger
            style={{ padding: 0 }}
            onClick={() => handleRemove(record)}
          >
            移除
          </Button>
        ) : (
          <Tooltip title={`继承自${sourceLabel}，不可在此移除`}>
            <span className="group-permission__row-locked">—</span>
          </Tooltip>
        ),
    },
  ];

  const modeHint = customized
    ? `权限自持，不再跟随上级；继承项可编辑，编辑后来源变为「${selfLabel}」`
    : `跟随${sourceLabel}，继承项只读；可额外添加${selfLabel}的授权`;

  return (
    <div className="group-permission">
      {/* ── ① 拥有者 ── */}
      <div className="group-permission__block">
        <div className="group-permission__block-title">
          <span className="group-permission__block-bar" />
          <span>拥有者</span>
        </div>
        <Select
          style={{ width: 260 }}
          value={value.ownerId}
          onChange={(ownerId) => onChange({ ...value, ownerId })}
          options={MOCK_GROUP_OWNER_OPTIONS}
          optionFilterProp="label"
          placeholder="请选择分组拥有者"
        />
        <div className="group-permission__mode-hint">
          {ownerHint ?? '每个分组只有一个拥有者，恒为管理员'}
        </div>
      </div>

      {/* ── ② 授权模式 ── */}
      <div className="group-permission__block">
        <div className="group-permission__block-title">
          <span className="group-permission__block-bar" />
          <span>授权模式</span>
        </div>
        <div className="group-permission__mode-row">
          <span className="group-permission__mode-label">
            {customized ? `${selfLabel}使用自定义权限` : '权限继承自上级'}
          </span>
          <PipeConfirm
            title={customized ? '恢复继承上级授权？' : '改为自定义授权？'}
            description={
              customized
                ? `${selfLabel}手动添加的授权、以及改过角色的继承项会保留；其余继承项重新跟随上级。`
                : `改为自定义后${selfLabel}不再跟随上级：当前继承来的授权会落成${selfLabel}自己的一份，之后上级的变更不再同步过来。`
            }
            okText={customized ? '恢复继承' : '改为自定义'}
            onConfirm={() => handleModeChange(!customized)}
          >
            <Button type="link" size="small" className="group-permission__mode-switch">
              {customized ? '恢复继承' : '改为自定义 ›'}
            </Button>
          </PipeConfirm>
        </div>
                <div className="group-permission__mode-hint">
          {modeHint}
          {modeHintExtra ? ` ${modeHintExtra}` : ''}
        </div>
      </div>

      {/* ── ③ 授权名单 ── */}
      <div className="group-permission__block group-permission__block--list">
        <div className="group-permission__toolbar">
          <div className="group-permission__toolbar-start">
            <span className="group-permission__list-title">授权名单</span>
            <Button
              type="link"
              size="small"
              icon={<PlusOutlined />}
              className="group-permission__add-btn"
              onClick={() => setAddOpen(true)}
            >
              添加授权
            </Button>
          </div>
          <div className="group-permission__filters">
            <Input
              size="small"
              allowClear
              placeholder="搜索授权对象"
              style={{ width: 180 }}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
            <Select
              size="small"
              allowClear
              placeholder="来源"
              style={{ width: 100 }}
              value={sourceFilter ?? undefined}
              onChange={(v) => setSourceFilter(v ?? null)}
              options={[
                { value: 'inherit', label: '继承' },
                { value: 'group', label: selfLabel },
              ]}
            />
            <Select
              size="small"
              allowClear
              placeholder="类型"
              style={{ width: 100 }}
              value={typeFilter ?? undefined}
              onChange={(v) => setTypeFilter(v ?? null)}
              options={[
                { value: 'role', label: '角色' },
                { value: 'user', label: '用户' },
                { value: 'user_group', label: '用户组' },
              ]}
            />
          </div>
        </div>

        <Table<PermissionRow>
          className="group-permission__table"
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={filteredRows}
          pagination={false}
          locale={{
            emptyText: hasFilter
              ? '没有符合筛选条件的授权对象'
              : customized
                ? '尚未添加授权对象，点击「添加授权」开始授权（名单允许为空）'
                : `跟随${sourceLabel}，暂无额外补充的授权`,
          }}
        />
      </div>

      {/* 添加授权：唯一的名单录入入口 */}
      <GroupPermissionAddModal
        open={addOpen}
        existingIds={existingIds}
        onCancel={() => setAddOpen(false)}
        onConfirm={handleAdd}
      />
    </div>
  );
}
