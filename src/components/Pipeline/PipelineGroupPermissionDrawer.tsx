import { useMemo, useState } from 'react';
import { Button, Drawer, Input, Modal, Segmented, Select, Table, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined } from '@ant-design/icons';
import {
  MOCK_GROUP_OWNER_OPTIONS,
  MOCK_GROUP_PERMISSION_CANDIDATES,
  PIPELINE_GROUP_MEMBER_TYPE_LABELS,
  PIPELINE_GROUP_ROLES,
  findInheritSource,
  formatGroupMemberLabel,
  getGroupNode,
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

export function PipelineGroupPermissionDrawer({
  groupId,
  configs,
  onClose,
  onSave,
}: PipelineGroupPermissionDrawerProps) {
  const group = groupId ? getGroupNode(groupId) : undefined;
  const saved = groupId ? configs[groupId] : undefined;
  const inheritSource = groupId ? findInheritSource(groupId, configs) : null;

  /* 父级用 key={groupId} 重挂载，草稿可直接从 props 初始化 */
  const [ownerId, setOwnerId] = useState<string>(
    () => saved?.ownerId ?? DEFAULT_OWNER_ID,
  );
  /** 是否已切到自定义授权。无父级可继承（顶层分组）时，本分组天然是自定义授权 */
  const [customized, setCustomized] = useState(
    () => saved?.mode === 'custom' || !inheritSource,
  );
  /** 自定义授权的成员草稿（切到自定义时由 handleModeChange 用父级列表兜底初始化） */
  const [members, setMembers] = useState<PipelineGroupPermissionMember[]>(
    () => saved?.members ?? [],
  );
  const [keyword, setKeyword] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [addMemberIds, setAddMemberIds] = useState<string[]>([]);
  const [addRole, setAddRole] = useState<PipelineGroupRoleKey>('runner');

  const inheritedMembers = inheritSource?.config.members ?? [];
  const effectiveMembers = customized ? members : inheritedMembers;

  /**
   * 授权模式开关。切到「自定义」时把当前生效列表（即继承来的列表）落成草稿起点，
   * 用户在父级授权的底子上继续增删改；切回「继承父级分组」只是切走来源，草稿保留，
   * 再切回自定义时仍是上一次编辑过的名单。
   */
  const handleModeChange = (mode: PipelineGroupPermissionMode) => {
    if (mode === 'custom') {
      setMembers(inheritedMembers);
      setCustomized(true);
    } else {
      setCustomized(false);
    }
  };

  /** 列表增删改：继承态下这些入口都置灰，只有自定义态可达，直接更新草稿 */
  const editMembers = (updater: (list: PipelineGroupPermissionMember[]) => PipelineGroupPermissionMember[]) => {
    setMembers((prev) => updater(prev));
  };

  const filteredMembers = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    if (!kw) return effectiveMembers;
    return effectiveMembers.filter((m) =>
      `${m.name}${m.nickname ?? ''}`.toLowerCase().includes(kw),
    );
  }, [effectiveMembers, keyword]);

  const addCandidates = useMemo(() => {
    const existing = new Set(effectiveMembers.map((m) => m.id));
    return MOCK_GROUP_PERMISSION_CANDIDATES.filter((c) => !existing.has(c.id)).map(
      (c) => ({
        value: c.id,
        label: `${formatGroupMemberLabel(c)}（${PIPELINE_GROUP_MEMBER_TYPE_LABELS[c.type]}）`,
      }),
    );
  }, [effectiveMembers]);

  const handleAdd = () => {
    if (addMemberIds.length === 0) {
      message.warning('请选择要授权的用户或用户组');
      return;
    }
    const toAdd = MOCK_GROUP_PERMISSION_CANDIDATES.filter((c) =>
      addMemberIds.includes(c.id),
    ).map<PipelineGroupPermissionMember>((c) => ({ ...c, role: addRole }));
    editMembers((list) => [...list, ...toAdd]);
    setAddOpen(false);
    setAddMemberIds([]);
  };

  const handleRoleChange = (memberId: string, role: PipelineGroupRoleKey) => {
    editMembers((list) => list.map((m) => (m.id === memberId ? { ...m, role } : m)));
  };

  const handleRemove = (member: PipelineGroupPermissionMember) => {
    editMembers((list) => list.filter((m) => m.id !== member.id));
  };

  const handleSave = () => {
    if (!groupId) return;
    if (customized && members.length === 0) {
      message.warning('权限列表至少保留一名成员');
      return;
    }
    onSave(groupId, {
      mode: customized ? 'custom' : 'inherit',
      ownerId,
      members: customized ? members : [],
    });
    message.success(`「${group?.name ?? ''}」权限已更新`);
  };

  /* 拥有者是权限列表之外的唯一角色，恒定管理员，不参与列表增删 */
  const columns: ColumnsType<PipelineGroupPermissionMember> = [
    {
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
    },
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
          disabled={!customized}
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
          disabled={!customized}
          style={{ padding: 0 }}
          onClick={() => handleRemove(record)}
        >
          移除
        </Button>
      ),
    },
  ];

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
      width={600}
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

        {/*
          授权模式开关：明确二选一，取代「改一下列表就悄悄切成自定义」的隐式切换。
          - 继承父级分组：列表只读，跟随父级授权变化；
          - 自定义：列表可增删改，切过来时先以父级列表为草稿起点。
          顶层分组没有可继承的父级，只开放「自定义」，「继承父级分组」置灰。
        */}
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
                { label: '继承父级分组', value: 'inherit', disabled: !inheritSource },
                { label: '自定义', value: 'custom' },
              ]}
            />
            <div className="group-permission__mode-hint">
              {customized
                ? '本分组独立维护权限列表，不再跟随父级变化'
                : inheritSource
                  ? `继承父级分组「${inheritSource.group.name}」的授权，父级调整后本分组同步生效`
                  : '顶层分组没有可继承的父级，只能自定义授权'}
            </div>
          </div>
        </div>

        <div className="group-permission__toolbar">
          <span className="group-permission__list-title">
            权限列表
            {!customized && inheritSource && (
              <span className="group-permission__list-sub">继承 · 只读</span>
            )}
          </span>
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
              disabled={!customized}
              style={{ padding: 0, height: 'auto', lineHeight: 1, fontSize: 13 }}
              onClick={() => setAddOpen(true)}
            >
              添加成员
            </Button>
          </div>
        </div>

        <Table<PipelineGroupPermissionMember>
          className="group-permission__table"
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={filteredMembers}
          pagination={false}
          locale={{
            emptyText: customized
              ? '尚未授权其他成员'
              : '父级分组尚未授权其他成员',
          }}
        />
      </div>

      <Modal
        title="添加成员"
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
      </Modal>
    </Drawer>
  );
}
