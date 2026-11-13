import { useMemo, useState } from 'react';
import {
  Button,
  Drawer,
  Dropdown,
  Empty,
  Input,
  Modal,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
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
  CREDENTIAL_SCOPES,
  CREDENTIAL_SCOPE_DESC,
  CREDENTIAL_SCOPE_LABEL,
  CREDENTIAL_SCOPE_OWNER,
  CREDENTIAL_TYPE_FIELDS,
  CREDENTIAL_TYPE_FILTER_GROUPS,
  CREDENTIAL_TYPE_FULL_LABEL,
  CREDENTIAL_TYPE_LABEL,
  CREDENTIAL_VISIBILITY_LABEL,
  addCredential,
  countCredentialsByScope,
  deleteCredential,
  formatCredentialRef,
  groupNameOf,
  listCredentials,
  updateCredential,
  type Credential,
  type CredentialInput,
  type CredentialScope,
  type CredentialType,
} from '../../data/mockCredentials';
import { CredentialFormModal } from './CredentialFormModal';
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
  const [keyword, setKeyword] = useState('');
  const [typeFilter, setTypeFilter] = useState<CredentialType | undefined>();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Credential | null>(null);
  const [formScope, setFormScope] = useState<CredentialScope>('personal');
  const [saving, setSaving] = useState(false);

  const [detailItem, setDetailItem] = useState<Credential | null>(null);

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
          item.description.toLowerCase().includes(q),
      );
    }
    if (typeFilter) result = result.filter((item) => item.type === typeFilter);
    return result;
  }, [scopedItems, keyword, typeFilter]);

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
            onClick={() => setDetailItem(record)}
            title={name}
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
      title: '唯一标识',
      dataIndex: 'key',
      width: 190,
      render: (key: string) => (
        <span className="credential-management__key-cell">
          <span className="credential-management__key" title={key}>
            {key}
          </span>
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
      ),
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
      title: '可见范围',
      dataIndex: 'visibility',
      width: 180,
      render: (visibility: Credential['visibility'], record) => {
        if (record.scope === 'personal') {
          return <span className="credential-management__muted">仅本人</span>;
        }
        const groups = record.visibleGroups ?? [];
        if (visibility === 'groups') {
          return (
            <Tooltip title={groups.map(groupNameOf).join('、') || '未选择分组'}>
              <span className="credential-management__muted">
                指定分组（{groups.length}）
              </span>
            </Tooltip>
          );
        }
        return (
          <Tooltip title="所有流水线均可引用">
            <span className="credential-management__muted">
              {CREDENTIAL_VISIBILITY_LABEL[visibility]}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: '更新人',
      dataIndex: 'createdBy',
      width: 110,
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      width: 170,
    },
    {
      title: '操作',
      key: 'actions',
      width: 110,
      fixed: 'right',
      render: (_, record) => {
        const menuItems = [
          { key: 'edit', label: '编辑' },
          { type: 'divider' as const, key: 'divider' },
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
                  if (key === 'edit') openEdit(record);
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

  return (
    <div className="credential-management">
      <div className="credential-management__panel">
        {/* 页面标题 + 三级凭证说明 */}
        <div className="credential-management__header">
          <div className="credential-management__title-row">
            <h2 className="credential-management__title">
              凭证管理
              <Tooltip title="凭证统一由平台加密存储，流水线通过凭证名称引用，明文不会出现在 YAML、日志与页面中。">
                <InfoCircleOutlined className="credential-management__title-tip" />
              </Tooltip>
            </h2>
            <Button icon={<ReloadOutlined />} onClick={refresh}>
              刷新
            </Button>
          </div>
          <p className="credential-management__intro">
            凭证按归属分为三级：
            <b>个人凭证</b>仅本人可用，<b>空间凭证</b>可授权给本空间的流水线分组，<b>企业凭证</b>可授权给任意空间的分组。级别越高，可授权的范围越大，维护责任也越高。
            每条凭证都有一个
            <b>全局唯一标识</b>，流水线任务里写 <code className="credential-management__intro-code">${'{'}CREDEN_标识{'}'}</code> 即可引用，平台在运行时自动注入鉴权信息。
          </p>
          <p className="credential-management__intro">
            类型分两类：<b>代码托管业务凭证</b>（GitLab / SVN / Gerrit）因历史流水线沿用而保留，凭证内容与平台绑定；
            <b>通用凭证</b>再按凭据形态细分 SSH 私钥 / 用户名密码 / 访问令牌 / AK-SK / 证书，适用于任意第三方系统接入，新建建议优先使用。
          </p>
        </div>

        {/* 级别切换 */}
        <div className="credential-management__scope-bar">
          <Segmented
            value={scopeFilter}
            onChange={(value) => {
              setScopeFilter(value as ScopeFilter);
              setCurrentPage(1);
            }}
            options={scopeSegmentedOptions}
          />
        </div>

        {scopeFilter !== 'all' ? (
          <div className="credential-management__scope-hint">
            <LockOutlined className="credential-management__scope-hint-icon" />
            <span>{CREDENTIAL_SCOPE_DESC[scopeFilter]}</span>
            <span className="credential-management__scope-hint-owner">
              归属：{CREDENTIAL_SCOPE_OWNER[scopeFilter]}
            </span>
          </div>
        ) : null}

        {/* 工具栏 */}
        <div className="credential-management__toolbar">
          <div className="credential-management__filters">
            <Input
              className="credential-management__search"
              placeholder="搜索凭证名称、标识或描述"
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
            {keyword || typeFilter ? (
              <Button
                type="link"
                onClick={() => {
                  setKeyword('');
                  setTypeFilter(undefined);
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
                  keyword || typeFilter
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
          scroll={{ x: 1200 }}
        />
      </div>

      <CredentialFormModal
        open={formOpen}
        editingItem={editingItem}
        defaultScope={formScope}
        allowedScopes={CREDENTIAL_SCOPES}
        saving={saving}
        onCancel={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        onSubmit={(input) => void handleSubmit(input)}
      />

      <Drawer
        title="凭证详情"
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        width={640}
        className="credential-detail"
      >
        {detailItem ? (
          <div className="credential-detail__body">
            <div className="credential-detail__head">
              <h3 className="credential-detail__name">{detailItem.name}</h3>
              <div className="credential-detail__head-tags">
                <span
                  className={`credential-management__scope-tag ${
                    SCOPE_TAG_CLASS[detailItem.scope]
                  }`}
                >
                  {CREDENTIAL_SCOPE_LABEL[detailItem.scope]}
                </span>
              </div>
            </div>

            <dl className="credential-detail__meta">
              <div>
                <dt>凭证 ID</dt>
                <dd className="credential-detail__mono">{detailItem.id}</dd>
              </div>
              <div>
                <dt>唯一标识</dt>
                <dd className="credential-detail__mono">{detailItem.key}</dd>
              </div>
              <div className="credential-detail__meta-wide">
                <dt>任务中引用</dt>
                <dd>
                  <button
                    type="button"
                    className="credential-management__ref-code"
                    title="点击复制"
                    onClick={() => void handleCopyRef(detailItem.key)}
                  >
                    {formatCredentialRef(detailItem.key)}
                    <CopyOutlined className="credential-management__ref-code-copy" />
                  </button>
                </dd>
              </div>
              <div>
                <dt>凭证类型</dt>
                <dd>{CREDENTIAL_TYPE_FULL_LABEL[detailItem.type]}</dd>
              </div>
              <div>
                <dt>归属</dt>
                <dd>{CREDENTIAL_SCOPE_OWNER[detailItem.scope]}</dd>
              </div>
              <div className={detailItem.scope === 'personal' ? undefined : 'credential-detail__meta-wide'}>
                <dt>可见范围</dt>
                <dd>
                  {detailItem.scope === 'personal' ? (
                    '仅本人'
                  ) : detailItem.visibility === 'groups' ? (
                    <>
                      指定分组（{(detailItem.visibleGroups ?? []).length}）
                      <span className="credential-detail__group-list">
                        {(detailItem.visibleGroups ?? []).map((id) => (
                          <Tag key={id} className="credential-detail__group-tag">
                            {groupNameOf(id)}
                          </Tag>
                        ))}
                      </span>
                    </>
                  ) : (
                    CREDENTIAL_VISIBILITY_LABEL.all
                  )}
                </dd>
              </div>
              <div>
                <dt>创建信息</dt>
                <dd>
                  {detailItem.createdBy} · {detailItem.createdAt}
                </dd>
              </div>
              <div className="credential-detail__meta-wide">
                <dt>描述</dt>
                <dd>{detailItem.description || '—'}</dd>
              </div>
            </dl>

            <div className="credential-detail__section-title">凭证内容</div>
            <div className="credential-detail__secrets">
              {CREDENTIAL_TYPE_FIELDS[detailItem.type].map((field) => {
                const configured = detailItem.secretFields.includes(field.name);
                return (
                  <div key={field.name} className="credential-detail__secret-row">
                    <span className="credential-detail__secret-label">{field.label}</span>
                    <span
                      className={`credential-detail__secret-value${
                        configured ? '' : ' credential-detail__secret-value--empty'
                      }`}
                    >
                      {configured ? (
                        <>
                          <LockOutlined /> 已配置（加密存储，不可查看）
                        </>
                      ) : (
                        '未配置'
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="credential-detail__footer">
              <Button
                onClick={() => {
                  setDetailItem(null);
                  openEdit(detailItem);
                }}
              >
                编辑凭证
              </Button>
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
