import { useMemo, useState } from 'react';
import {
  Button,
  Dropdown,
  Empty,
  Input,
  Modal,
  Segmented,
  Select,
  Space,
  Table,
  Tooltip,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CopyOutlined,
  ExclamationCircleFilled,
  InfoCircleOutlined,
  LockOutlined,
  MoreOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  CREDENTIAL_KEY_FORMAT_TEXT,
  CREDENTIAL_SCOPES,
  CREDENTIAL_SCOPE_DESC,
  CREDENTIAL_REF_PREFIX,
  CREDENTIAL_SCOPE_LABEL,
  CREDENTIAL_SCOPE_OWNER,
  CREDENTIAL_SPACE_OPTIONS,
  CREDENTIAL_SERVICE_URL_EMPTY,
  CREDENTIAL_SERVICE_URL_HINT,
  CREDENTIAL_TYPE_FILTER_GROUPS,
  CREDENTIAL_TYPE_LABEL,
  CREDENTIAL_VISIBILITY_LABEL,
  addCredential,
  countCredentialsByScope,
  credentialSpaceName,
  deleteCredential,
  formatCredentialRef,
  groupNameOf,
  listCredentials,
  parseCredentialKey,
  updateCredential,
  updateCredentialPermission,
  type Credential,
  type CredentialInput,
  type CredentialScope,
  type CredentialType,
} from '../../data/mockCredentials';
import { CredentialFormModal } from './CredentialFormModal';
import {
  CredentialPermissionModal,
  type CredentialPermissionPatch,
} from './CredentialPermissionModal';
import '../../styles/credentialManagement.css';

/** 级别切换值：all 表示全部 */
type ScopeFilter = 'all' | CredentialScope;

const SCOPE_TAG_CLASS: Record<CredentialScope, string> = {
  personal: 'credential-management__scope-tag--personal',
  space: 'credential-management__scope-tag--space',
  enterprise: 'credential-management__scope-tag--enterprise',
};

export function CredentialManagement() {
  const [items, setItems] = useState<Credential[]>(() => listCredentials());
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  /** 所属空间筛选：空间级凭证是多空间汇总，必须能按归属空间收窄 */
  const [spaceFilter, setSpaceFilter] = useState<string | undefined>();
  const [keyword, setKeyword] = useState('');
  const [typeFilter, setTypeFilter] = useState<CredentialType | undefined>();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Credential | null>(null);
  const [formScope, setFormScope] = useState<CredentialScope>('personal');
  const [saving, setSaving] = useState(false);

  /** 权限管理：只改授权，不改内容 */
  const [permissionItem, setPermissionItem] = useState<Credential | null>(null);
  const [permissionSaving, setPermissionSaving] = useState(false);

  const counts = useMemo(() => countCredentialsByScope(), [items]);

  const refresh = () => setItems(listCredentials());

  const handleCopyRef = async (key: string) => {
    const text = formatCredentialRef(key);
    try {
      await navigator.clipboard.writeText(text);
      message.success(`已复制：${text}`);
      return;
    } catch {
      /* clipboard API 在非安全上下文（局域网 http）不可用，走兜底 */
    }
    // 兜底：临时 textarea + execCommand，保证内网 http 访问下也能复制
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(el);
      if (ok) {
        message.success(`已复制：${text}`);
        return;
      }
      throw new Error('execCommand failed');
    } catch {
      message.info(`引用写法：${text}`);
    }
  };

  const scopedItems = useMemo(() => {
    if (scopeFilter === 'all') return items;
    return items.filter((item) => item.scope === scopeFilter);
  }, [items, scopeFilter]);

  const filteredItems = useMemo(() => {
    let result = scopedItems;
    const q = keyword.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.key.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          (item.serviceUrl ?? '').toLowerCase().includes(q) ||
          credentialSpaceName(item.spaceKey).toLowerCase().includes(q),
      );
    }
    if (typeFilter) result = result.filter((item) => item.type === typeFilter);
    if (spaceFilter) result = result.filter((item) => item.spaceKey === spaceFilter);
    return result;
  }, [scopedItems, keyword, typeFilter, spaceFilter]);

  /** 新增空间级凭证时默认落在当前筛选的空间上（没筛选就取第一个空间） */
  const defaultSpaceKey = spaceFilter ?? CREDENTIAL_SPACE_OPTIONS[0].value;

  const openCreate = () => {
    setEditingItem(null);
    setFormScope(scopeFilter === 'all' ? 'personal' : scopeFilter);
    setFormOpen(true);
  };

  const openEdit = (record: Credential) => {
    setEditingItem(record);
    setFormScope(record.scope);
    setFormOpen(true);
  };

  const handleSubmit = async (input: CredentialInput) => {
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    try {
      if (editingItem) {
        updateCredential(editingItem.id, input);
        message.success('凭证已更新');
      } else {
        addCredential(input);
        message.success('凭证已创建，内容已加密存储');
      }
      setFormOpen(false);
      setEditingItem(null);
      refresh();
      setCurrentPage(1);
    } catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handlePermissionSubmit = async (patch: CredentialPermissionPatch) => {
    if (!permissionItem) return;
    setPermissionSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    try {
      updateCredentialPermission(permissionItem.id, patch);
      message.success(`「${permissionItem.name}」的权限已更新`);
      setPermissionItem(null);
      refresh();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setPermissionSaving(false);
    }
  };

  const handleDelete = (record: Credential) => {
    Modal.confirm({
      title: '确认删除该凭证？',
      icon: <ExclamationCircleFilled style={{ color: 'var(--pipe-danger)' }} />,
      content: `删除后「${record.name}」的凭证内容将永久移除，无法恢复。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        deleteCredential(record.id);
        message.success('已删除凭证');
        refresh();
      },
    });
  };

  const columns: ColumnsType<Credential> = [
    {
      title: '凭证名称',
      dataIndex: 'name',
      width: 220,
      render: (name: string, record) => (
        <div className="credential-management__name-cell">
          <span
            className="credential-management__name"
            onClick={() => openEdit(record)}
            title="点击编辑该凭证"
          >
            {name}
          </span>
          {record.description ? (
            <span className="credential-management__desc" title={record.description}>
              {record.description}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      /* 标识格式说明放在列头上：用户盯着这串东西发愣的位置就在这儿 */
      title: (
        <Tooltip
          title={`格式 ${CREDENTIAL_KEY_FORMAT_TEXT}：命名空间取自归属方（个人=用户名，空间=所属空间标识，企业=企业标识），标识段只支持字母和数字；任务里写 \${{${CREDENTIAL_REF_PREFIX}<标识>}} 引用`}
        >
          <span className="credential-management__col-tip">唯一标识</span>
        </Tooltip>
      ),
      dataIndex: 'key',
      width: 240,
      render: (key: string) => {
        const parsed = parseCredentialKey(key);
        return (
          <span className="credential-management__key-cell">
            <span className="credential-management__key" title={key}>
              {key}
            </span>
            {parsed.legacy ? (
              <Tooltip
                title={`命名空间规则之前创建的旧标识，仍可正常引用；新建凭证请使用 ${CREDENTIAL_KEY_FORMAT_TEXT}`}
              >
                <span className="credential-management__key-legacy">遗留</span>
              </Tooltip>
            ) : null}
            <Tooltip title={`复制引用写法 ${formatCredentialRef(key)}`}>
              <button
                type="button"
                className="credential-management__key-copy"
                aria-label="复制引用写法"
                onClick={() => void handleCopyRef(key)}
              >
                <CopyOutlined />
              </button>
            </Tooltip>
          </span>
        );
      },
    },
    {
      title: '凭证类型',
      dataIndex: 'type',
      width: 120,
      render: (type: CredentialType) => (
        <span className="credential-management__type">{CREDENTIAL_TYPE_LABEL[type]}</span>
      ),
    },
    {
      /* 地址不是密钥，所以照常展示：它决定这条凭证去访问哪个服务 */
      title: (
        <Tooltip title={CREDENTIAL_SERVICE_URL_HINT}>
          <span className="credential-management__col-tip">服务地址</span>
        </Tooltip>
      ),
      dataIndex: 'serviceUrl',
      width: 200,
      render: (serviceUrl?: string) =>
        serviceUrl ? (
          <span className="credential-management__addr" title={serviceUrl}>
            {serviceUrl}
          </span>
        ) : (
          <Tooltip title="未维护服务地址：引用这条凭证的任务按各插件自己填写的地址访问">
            <span className="credential-management__muted">{CREDENTIAL_SERVICE_URL_EMPTY}</span>
          </Tooltip>
        ),
    },
    {
      title: '级别',
      dataIndex: 'scope',
      width: 100,
      render: (scope: CredentialScope) => (
        <span className={`credential-management__scope-tag ${SCOPE_TAG_CLASS[scope]}`}>
          {scope === 'personal' ? '个人' : scope === 'space' ? '空间' : '企业'}
        </span>
      ),
    },
    {
      /* 空间级凭证是多空间汇总，归属空间要单独成列，并作为筛选条件 */
      title: (
        <Tooltip title="空间级凭证的归属空间；个人 / 企业级凭证没有归属空间">
          <span className="credential-management__col-tip">所属空间</span>
        </Tooltip>
      ),
      dataIndex: 'spaceKey',
      width: 130,
      render: (_: unknown, record) =>
        record.scope === 'space' ? (
          <span className="credential-management__space">{credentialSpaceName(record.spaceKey)}</span>
        ) : (
          <span className="credential-management__muted">—</span>
        ),
    },
    {
      title: '可见范围',
      dataIndex: 'visibility',
      width: 170,
      render: (visibility: Credential['visibility'], record) => {
        if (record.scope === 'personal') {
          return <span className="credential-management__muted">仅本人</span>;
        }
        const groups = record.visibleGroups ?? [];
        const spaces = record.visibleSpaces ?? [];
        return (
          <div className="credential-management__scope-cell">
            {visibility === 'groups' ? (
              <Tooltip title={groups.map(groupNameOf).join('、') || '未选择分组'}>
                <span className="credential-management__muted">指定分组（{groups.length}）</span>
              </Tooltip>
            ) : (
              <Tooltip title="该级别范围内所有流水线均可引用">
                <span className="credential-management__muted">
                  {CREDENTIAL_VISIBILITY_LABEL[visibility]}
                </span>
              </Tooltip>
            )}
            {record.scope === 'enterprise' && spaces.length > 0 ? (
              <Tooltip title={spaces.map(credentialSpaceName).join('、')}>
                <span className="credential-management__sub">限 {spaces.length} 个空间</span>
              </Tooltip>
            ) : null}
          </div>
        );
      },
    },
    {
      /* 更新人 + 更新时间合成一列两行：这两项总是一起看，各占一列太奢侈 */
      title: '维护信息',
      key: 'maintain',
      width: 150,
      render: (_, record) => (
        <div className="credential-management__maint">
          <span title={`更新人 ${record.updatedBy}`}>{record.updatedBy}</span>
          <span className="credential-management__maint-time" title={record.updatedAt}>
            {record.updatedAt}
          </span>
        </div>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 110,
      fixed: 'right',
      render: (_, record) => {
        /* 「编辑」只留在外层：更多里只放不常用动作，避免同一动作出现两次 */
        const menuItems = [
          ...(record.scope === 'personal'
            ? []
            : [{ key: 'permission', label: '权限管理' }]),
          ...(record.scope === 'personal' ? [] : [{ type: 'divider' as const, key: 'divider' }]),
          { key: 'delete', label: '删除', danger: true },
        ];

        return (
          <Space size={8}>
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              编辑
            </Button>
            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              menu={{
                items: menuItems,
                onClick: ({ key, domEvent }) => {
                  domEvent.stopPropagation();
                  if (key === 'permission') setPermissionItem(record);
                  if (key === 'delete') handleDelete(record);
                },
              }}
            >
              <Button type="text" size="small" icon={<MoreOutlined />} aria-label="更多操作" />
            </Dropdown>
          </Space>
        );
      },
    },
  ];

  const scopeSegmentedOptions = [
    { label: `全部 ${items.length}`, value: 'all' },
    ...CREDENTIAL_SCOPES.map((scope) => ({
      label: `${CREDENTIAL_SCOPE_LABEL[scope].replace('凭证', '')} ${counts[scope]}`,
      value: scope,
    })),
  ];

  /** 空间级提示条里的归属：说了「全部空间」就不该写死某一个空间 */
  const spaceOwnerText =
    scopeFilter === 'space'
      ? `归属：${spaceFilter ? credentialSpaceName(spaceFilter) : '全部空间（可按所属空间筛选）'}`
      : `归属：${CREDENTIAL_SCOPE_OWNER[scopeFilter === 'personal' ? 'personal' : 'enterprise']}`;

  /** 所属空间筛选只在「全部」或「空间」级别下有意义 */
  const spaceFilterVisible = scopeFilter === 'all' || scopeFilter === 'space';

  return (
    <div className="credential-management">
      <div className="credential-management__panel">
        {/* 页面标题 + 三级凭证说明 */}
        <div className="credential-management__header">
          <div className="credential-management__title-row">
            <h2 className="credential-management__title">
              凭证管理
              <Tooltip title="内容由平台加密存储，页面不回显明文；流水线按唯一标识引用，运行时自动注入鉴权信息。服务地址不是密钥，照常展示；留空表示由插件自己填写。凭证不提供查看入口，点名称或「编辑」直接进编辑态。">
                <InfoCircleOutlined className="credential-management__title-tip" />
              </Tooltip>
            </h2>
            <Button icon={<ReloadOutlined />} onClick={refresh}>
              刷新
            </Button>
          </div>
        </div>

        {/* 级别切换 */}
        <div className="credential-management__scope-bar">
          <Segmented
            value={scopeFilter}
            onChange={(value) => {
              setScopeFilter(value as ScopeFilter);
              // 切级别时清掉空间筛选：切到个人 / 企业级后它没有意义
              if (value !== 'all' && value !== 'space') setSpaceFilter(undefined);
              setCurrentPage(1);
            }}
            options={scopeSegmentedOptions}
          />
        </div>

        {scopeFilter !== 'all' ? (
          <div className="credential-management__scope-hint">
            <LockOutlined className="credential-management__scope-hint-icon" />
            <span>{CREDENTIAL_SCOPE_DESC[scopeFilter]}</span>
            <span className="credential-management__scope-hint-owner">{spaceOwnerText}</span>
          </div>
        ) : null}

        {/* 工具栏 */}
        <div className="credential-management__toolbar">
          <div className="credential-management__filters">
            <Input
              className="credential-management__search"
              placeholder="搜索凭证名称、标识、描述、服务地址或所属空间"
              prefix={<SearchOutlined className="credential-management__search-icon" />}
              value={keyword}
              allowClear
              onChange={(e) => {
                setKeyword(e.target.value);
                setCurrentPage(1);
              }}
            />
            <Select
              className="credential-management__filter-select"
              placeholder="凭证类型"
              allowClear
              value={typeFilter}
              options={CREDENTIAL_TYPE_FILTER_GROUPS}
              popupMatchSelectWidth={260}
              onChange={(value) => {
                setTypeFilter(value);
                setCurrentPage(1);
              }}
            />
            {spaceFilterVisible ? (
              <Select
                className="credential-management__filter-select"
                placeholder="所属空间"
                allowClear
                value={spaceFilter}
                options={CREDENTIAL_SPACE_OPTIONS}
                onChange={(value) => {
                  setSpaceFilter(value);
                  setCurrentPage(1);
                }}
              />
            ) : null}
            {keyword || typeFilter || spaceFilter ? (
              <Button
                type="link"
                onClick={() => {
                  setKeyword('');
                  setTypeFilter(undefined);
                  setSpaceFilter(undefined);
                  setCurrentPage(1);
                }}
              >
                重置
              </Button>
            ) : null}
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新建凭证
          </Button>
        </div>

        <Table
          rowKey="id"
          size="middle"
          columns={columns}
          dataSource={filteredItems}
          className="credential-management__table"
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  keyword || typeFilter || spaceFilter
                    ? '未找到匹配的凭证'
                    : '暂无凭证，点击「新建凭证」开始配置'
                }
              />
            ),
          }}
          pagination={{
            current: currentPage,
            pageSize,
            total: filteredItems.length,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
          scroll={{ x: 1440 }}
        />
      </div>

      <CredentialFormModal
        open={formOpen}
        editingItem={editingItem}
        defaultScope={formScope}
        defaultSpaceKey={defaultSpaceKey}
        allowedScopes={CREDENTIAL_SCOPES}
        saving={saving}
        onCancel={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        onSubmit={(input) => void handleSubmit(input)}
      />

      <CredentialPermissionModal
        open={Boolean(permissionItem)}
        item={permissionItem}
        saving={permissionSaving}
        onCancel={() => setPermissionItem(null)}
        onSubmit={(patch) => void handlePermissionSubmit(patch)}
      />
    </div>
  );
}
