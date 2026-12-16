import { useEffect, useMemo, useState } from 'react';
import { Button, Input, Modal, Radio, Select, Table, Tabs, message } from 'antd';
import { InfoCircleOutlined, PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { PipeConfirm } from '../Shared/PipeConfirm';
import type {
  PluginItem,
  PluginPermissionConfig,
  PluginPermissionMember,
  PluginUsagePermission,
} from '../../data/mockPlugins';
import { MOCK_PERMISSION_CANDIDATES } from '../../data/mockPluginPermissionCandidates';
import {
  PLUGIN_PERMISSION_MEMBER_TYPE_LABELS,
  applyManagePermissionSave,
  ensureOwnerInManageMembers,
  formatPermissionMemberLabel,
  formatUsernameLabel,
  matchesPermissionMemberKeyword,
  resolvePluginPermissionConfig,
  syncPluginPermissionField,
  type PluginCapabilities,
} from '../../utils/pluginPermissionUtils';
import { PluginPermissionManageMemberList } from './PluginPermissionManageMemberList';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

type PermissionTab = 'usage' | 'manage';
type UsageMemberTab = 'user_group' | 'space';
type MemberScope = 'usage' | 'manage';

interface PluginPermissionManagementProps {
  plugin: PluginItem;
  capabilities: PluginCapabilities;
  onPluginUpdate: (plugin: PluginItem) => void;
}

function filterUsageMembers(
  members: PluginPermissionMember[],
  tab: UsageMemberTab,
): PluginPermissionMember[] {
  if (tab === 'space') {
    return members.filter((m) => m.type === 'space');
  }
  return members.filter((m) => m.type === 'user' || m.type === 'user_group');
}

function getAllowedTypes(scope: MemberScope, usageMemberTab?: UsageMemberTab): PluginPermissionMember['type'][] {
  if (scope === 'manage') {
    return ['user'];
  }
  return usageMemberTab === 'space' ? ['space'] : ['user', 'user_group'];
}

export function PluginPermissionManagement({
  plugin,
  capabilities,
  onPluginUpdate,
}: PluginPermissionManagementProps) {
  const [draft, setDraft] = useState<PluginPermissionConfig>(() =>
    resolvePluginPermissionConfig(plugin),
  );
  const [activeTab, setActiveTab] = useState<PermissionTab>('usage');
  const [usageMemberTab, setUsageMemberTab] = useState<UsageMemberTab>('user_group');
  const [usageKeyword, setUsageKeyword] = useState('');
  const [manageKeyword, setManageKeyword] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addScope, setAddScope] = useState<MemberScope>('usage');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

  useEffect(() => {
    setDraft(resolvePluginPermissionConfig(plugin));
    setActiveTab('usage');
    setUsageKeyword('');
    setManageKeyword('');
  }, [plugin]);

  const usageMembers = useMemo(
    () => filterUsageMembers(draft.usage.members, usageMemberTab),
    [draft.usage.members, usageMemberTab],
  );

  const filteredUsageMembers = useMemo(() => {
    const kw = usageKeyword.trim().toLowerCase();
    if (!kw) return usageMembers;
    return usageMembers.filter((m) => matchesPermissionMemberKeyword(m, kw));
  }, [usageMembers, usageKeyword]);

  const filteredManageMembers = useMemo(() => {
    const kw = manageKeyword.trim().toLowerCase();
    const usersOnly = draft.manage.members.filter((m) => m.type === 'user');
    if (!kw) return usersOnly;
    return usersOnly.filter((m) => matchesPermissionMemberKeyword(m, kw));
  }, [draft.manage.members, manageKeyword]);

  const addCandidates = useMemo(() => {
    const allowedTypes = getAllowedTypes(addScope, usageMemberTab);
    const existingIds = new Set(
      addScope === 'usage'
        ? draft.usage.members.map((m) => m.id)
        : draft.manage.members.map((m) => m.id),
    );
    return MOCK_PERMISSION_CANDIDATES.filter(
      (c) => allowedTypes.includes(c.type) && !existingIds.has(c.id),
    );
  }, [addScope, draft.manage.members, draft.usage.members, usageMemberTab]);

  const commitUsage = (usage: PluginUsagePermission, successMessage = '使用权限已更新') => {
    const saved = resolvePluginPermissionConfig(plugin);
    const updated = syncPluginPermissionField(plugin, {
      usage,
      manage: saved.manage,
    });
    onPluginUpdate(updated);
    setDraft(resolvePluginPermissionConfig(updated));
    message.success(successMessage);
    return true;
  };

  const commitManage = (
    manageMembers: PluginPermissionMember[],
    ownerName: string,
    successMessage = '管理权限已更新',
  ) => {
    const manageUsers = manageMembers.filter((m) => m.type === 'user');
    if (manageUsers.length === 0) {
      message.warning('需至少保留一名管理权限用户');
      return false;
    }

    const saved = resolvePluginPermissionConfig(plugin);
    const updated = applyManagePermissionSave(
      plugin,
      ownerName,
      { members: manageUsers },
      saved.usage,
    );
    onPluginUpdate(updated);
    setDraft(resolvePluginPermissionConfig(updated));
    message.success(successMessage);
    return true;
  };

  const openAddModal = (scope: MemberScope) => {
    setAddScope(scope);
    setSelectedMemberIds([]);
    setAddModalOpen(true);
  };

  const handleAddMembers = () => {
    if (selectedMemberIds.length === 0) {
      message.warning('请选择要添加的成员');
      return;
    }

    const toAdd = MOCK_PERMISSION_CANDIDATES.filter((c) => selectedMemberIds.includes(c.id));

    if (addScope === 'usage') {
      const merged = [...draft.usage.members];
      toAdd.forEach((m) => {
        if (!merged.some((item) => item.id === m.id)) {
          merged.push(m);
        }
      });
      if (commitUsage({ ...draft.usage, members: merged }, '成员已添加')) {
        setAddModalOpen(false);
      }
      return;
    }

    const merged = [...draft.manage.members.filter((m) => m.type === 'user')];
    toAdd
      .filter((m) => m.type === 'user')
      .forEach((m) => {
        if (!merged.some((item) => item.id === m.id)) {
          merged.push(m);
        }
      });
    if (commitManage(merged, plugin.developer, '用户已添加')) {
      setAddModalOpen(false);
    }
  };

  /** 移除成员可恢复（重新添加即可）→ 确认下沉为气泡确认框，触点在下面两处 */
  const removeUsageMember = (member: PluginPermissionMember) => {
    const members = draft.usage.members.filter((m) => m.id !== member.id);
    commitUsage({ ...draft.usage, members }, '成员已移除');
  };

  const removeManageMember = (member: PluginPermissionMember) => {
    if (member.type === 'user' && member.name === plugin.developer) {
      message.warning('插件拥有者不可移除管理权限');
      return;
    }
    const members = draft.manage.members.filter((m) => m.id !== member.id);
    commitManage(members, plugin.developer, '用户已移除');
  };

  const handleVisibilityChange = (visibility: PluginUsagePermission['visibility']) => {
    const members = visibility === 'enterprise_public' ? [] : draft.usage.members;

    commitUsage(
      { visibility, members },
      visibility === 'enterprise_public' ? '已设为企业内公开' : '已设为非公开',
    );
  };

  const handleOwnerChange = (ownerName: string) => {
    if (ownerName === plugin.developer) {
      return;
    }

    Modal.confirm({
      title: '确认变更所有者',
      content: `确定将插件所有者从「${formatUsernameLabel(plugin.developer)}」变更为「${formatUsernameLabel(ownerName)}」？变更后新所有者将自动获得管理权限。`,
      okText: '确认',
      cancelText: '取消',
      onOk: () => {
        const manageWithOwner = ensureOwnerInManageMembers(
          draft.manage.members,
          ownerName,
        ).members;
        commitManage(manageWithOwner, ownerName, '所有者已变更');
      },
    });
  };

  const buildUsageColumns = (): ColumnsType<PluginPermissionMember> => [
    {
      title: '成员',
      dataIndex: 'name',
      key: 'name',
      render: (_name: string, record) => formatPermissionMemberLabel(record),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 120,
      render: (type: PluginPermissionMember['type']) =>
        PLUGIN_PERMISSION_MEMBER_TYPE_LABELS[type],
    },
    {
      title: '操作',
      key: 'action',
      width: 80,
      align: 'right',
      render: (_, record) => (
        <PipeConfirm
          title="移除该成员？"
          description={`移除后「${formatPermissionMemberLabel(record)}」不再具备该插件的使用权限。`}
          okText="移除成员"
          danger
          placement="bottom"
          onConfirm={() => removeUsageMember(record)}
        >
          <Button type="link" size="small" danger>
            移除
          </Button>
        </PipeConfirm>
      ),
    },
  ];

  const usagePanel = (
    <div className="plugin-permission__tab-panel">
      <p className="plugin-permission__section-desc">
        控制插件在流水线编排中的可见与可用范围。具备该插件管理权限的用户自动拥有使用权限，无需再加入下方名单。
      </p>
      <Radio.Group
        className="plugin-permission__visibility"
        value={draft.usage.visibility}
        onChange={(e) => handleVisibilityChange(e.target.value)}
      >
        <Radio value="enterprise_public">企业内公开</Radio>
        <Radio value="private">非公开</Radio>
      </Radio.Group>

      {draft.usage.visibility === 'private' && (
        <div className="plugin-permission__member-panel">
          <Tabs
            className="plugin-permission__member-tabs"
            activeKey={usageMemberTab}
            onChange={(key) => setUsageMemberTab(key as UsageMemberTab)}
            items={[
              { key: 'user_group', label: '用户/用户组' },
              { key: 'space', label: '协作空间' },
            ]}
          />
          <div className="plugin-permission__toolbar">
            <Input
              className="plugin-permission__search"
              placeholder="请输入成员名称"
              allowClear
              value={usageKeyword}
              onChange={(e) => setUsageKeyword(e.target.value)}
            />
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openAddModal('usage')}>
              添加成员
            </Button>
          </div>
          <Table<PluginPermissionMember>
            rowKey="id"
            size="medium"
            columns={buildUsageColumns()}
            dataSource={filteredUsageMembers}
            pagination={false}
          />
        </div>
      )}
    </div>
  );

  const managePanel = (
    <div className="plugin-permission__tab-panel">
      {/* 只读插件下，本段说明就承担「为什么改不了」的职责，不再另叠一个提示框：
          两段话讲同一件事只会互相稀释。 */}
      {capabilities.canEditManagePermission ? (
        <p className="plugin-permission__section-desc">
          仅被授权的用户可进入插件详情页进行增删改查；具备管理权限的用户同时自动拥有编排侧使用权限。无管理权限的用户可在列表中被过滤掉，无法点击进入。
        </p>
      ) : (
        <div className="plugin-detail__notice">
          <InfoCircleOutlined className="plugin-detail__notice-icon" />
          <span>
            该插件为系统预置，管理权限由平台维护，不支持在此调整。如需扩大管理范围，可先复制此插件为企业自建插件，再在副本上配置。
          </span>
        </div>
      )}

      <div className="plugin-permission__toolbar">
        <Input
          className="plugin-permission__search"
          placeholder="请输入成员名称"
          allowClear
          value={manageKeyword}
          onChange={(e) => setManageKeyword(e.target.value)}
        />
        {capabilities.canEditManagePermission ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openAddModal('manage')}>
            添加用户
          </Button>
        ) : null}
      </div>

      <PluginPermissionManageMemberList
        members={filteredManageMembers}
        ownerUsername={plugin.developer}
        onSetOwner={handleOwnerChange}
        onRemove={removeManageMember}
        editable={capabilities.canEditManagePermission}
        removeConfirm={{
          title: '移除该成员？',
          description: '移除后该成员不再具备该插件的管理权限，可重新添加。',
          okText: '移除成员',
        }}
      />
    </div>
  );

  return (
    <div className="plugin-permission">
      <h2 className="plugin-detail__content-title">权限管理</h2>

      <Tabs
        className="plugin-permission__tabs"
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as PermissionTab)}
        items={[
          {
            key: 'usage',
            label: '使用权限',
            /* 使用权限对企业侧始终可配：系统预置只锁管理权限 */
            children: usagePanel,
          },
          { key: 'manage', label: '管理权限', children: managePanel },
        ]}
      />

      <Modal centered width={MODAL_WIDTH.form}
        title={addScope === 'manage' ? '添加用户' : '添加成员'}
        open={addModalOpen}
        okText="确认"
        cancelText="取消"
        onCancel={() => setAddModalOpen(false)}
        onOk={handleAddMembers}
      >
        <Select
          mode="multiple"
          style={{ width: '100%' }}
          placeholder={addScope === 'manage' ? '请选择用户' : '请选择成员'}
          value={selectedMemberIds}
          onChange={setSelectedMemberIds}
          options={addCandidates.map((c) => ({
            label:
              c.type === 'user'
                ? formatPermissionMemberLabel(c)
                : `${formatPermissionMemberLabel(c)}（${PLUGIN_PERMISSION_MEMBER_TYPE_LABELS[c.type]}）`,
            value: c.id,
          }))}
        />
      </Modal>
    </div>
  );
}
