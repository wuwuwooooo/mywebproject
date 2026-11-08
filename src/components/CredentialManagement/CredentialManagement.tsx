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
  CREDENTIAL_STATUS_LABEL,
  CREDENTIAL_STATUS_OPTIONS,
  CREDENTIAL_TYPE_FIELDS,
  CREDENTIAL_TYPE_FILTER_GROUPS,
  CREDENTIAL_TYPE_FULL_LABEL,
  CREDENTIAL_TYPE_LABEL,
  CREDENTIAL_VISIBILITY_LABEL,
  addCredential,
  countCredentialsByScope,
  deleteCredential,
  formatCredentialRef,
  getRemainDays,
  listCredentialReferences,
  listCredentials,
  updateCredential,
  type Credential,
  type CredentialInput,
  type CredentialScope,
  type CredentialStatus,
  type CredentialType,
} from '../../data/mockCredentials';
import { CredentialFormModal } from './CredentialFormModal';
import '../../styles/credentialManagement.css';

/** 级别切换值：all 表示全部 */
type ScopeFilter = 'all' | CredentialScope;

const STATUS_DOT_CLASS: Record<CredentialStatus, string> = {
  valid: 'credential-management__dot--valid',
  expiring: 'credential-management__dot--expiring',
  expired: 'credential-management__dot--expired',
};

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
  const [statusFilter, setStatusFilter] = useState<CredentialStatus | undefined>();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Credential | null>(null);
  const [formScope, setFormScope] = useState<CredentialScope>('personal');
  const [saving, setSaving] = useState(false);

  const [detailItem, setDetailItem] = useState<Credential | null>(null);
  /** 行内引用展开：由「更多操作 → 查看引用」控制，不占行首展开列 */
  const [expandedRowKeys, setExpandedRowKeys] = useState<React.Key[]>([]);

  const counts = useMemo(() => countCredentialsByScope(), [items]);

  const refresh = () => setItems(listCredentials());

  /** 展开/收起某行的引用明细 */
  const toggleInlineRefs = (record: Credential) => {
    if (record.usageCount === 0) return;
    setExpandedRowKeys((prev) =>
      prev.includes(record.id) ? prev.filter((id) => id !== record.id) : [...prev, record.id],
    );
  };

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
    if (statusFilter) result = result.filter((item) => item.status === statusFilter);
    return result;
  }, [scopedItems, keyword, typeFilter, statusFilter]);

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
    const inUse = record.usageCount > 0;
    Modal.confirm({
      title: inUse ? '该凭证正在被流水线引用' : '确认删除该凭证？',
      icon: <ExclamationCircleFilled style={{ color: 'var(--pipe-danger)' }} />,
      content: inUse
        ? `「${record.name}」已被 ${record.usageCount} 条流水线引用。删除后这些流水线的相关步骤将在下次运行时失败，且无法恢复凭证内容。建议先在引用列表中替换为其他凭证。`
        : `删除后「${record.name}」的凭证内容将永久移除，无法恢复。`,
      okText: inUse ? '仍然删除' : '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        deleteCredential(record.id);
        message.success('已删除凭证');
        refresh();
      },
    });
  };

  const renderStatus = (record: Credential) => {
    const remain = getRemainDays(record.expiresAt);
    const label = CREDENTIAL_STATUS_LABEL[record.status];
    const suffix =
      record.status === 'expiring' && remain !== null
        ? `（${remain} 天后）`
        : record.status === 'expired'
          ? ''
          : record.expiresAt
            ? ''
            : '';

    return (
      <span className="credential-management__status">
        <span className={`credential-management__dot ${STATUS_DOT_CLASS[record.status]}`} />
        <span>{`${label}${suffix}`}</span>
      </span>
    );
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
      title: '状态',
      dataIndex: 'status',
      width: 140,
      render: (_, record) => renderStatus(record),
    },
    {
      title: '可见范围',
      dataIndex: 'visibility',
      width: 130,
      render: (visibility: Credential['visibility'], record) => {
        if (record.scope === 'personal') {
          return <span className="credential-management__muted">仅本人</span>;
        }
        return (
          <Tooltip
            title={
              visibility === 'partial'
                ? `可见成员：${(record.visibleTo ?? []).length} 人`
                : '所属级别内全部成员可见'
            }
          >
            <span className="credential-management__muted">
              {CREDENTIAL_VISIBILITY_LABEL[visibility]}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: '引用流水线',
      dataIndex: 'usageCount',
      width: 110,
      render: (count: number, record) =>
        count > 0 ? (
          <span className="credential-management__link" onClick={() => setDetailItem(record)}>
            {count} 条
          </span>
        ) : (
          <span className="credential-management__muted">未引用</span>
        ),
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
          {
            key: 'refs',
            label: record.usageCount > 0 ? `查看引用（${record.usageCount}）` : '查看引用',
            disabled: record.usageCount === 0,
          },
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
                  if (key === 'refs') toggleInlineRefs(record);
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

  const detailReferences = detailItem ? listCredentialReferences(detailItem.id) : [];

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
            <b>个人凭证</b>仅本人可用，<b>空间凭证</b>空间内共用，<b>企业凭证</b>可跨空间引用。级别越高，可被引用的范围越大，维护责任也越高。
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
            <Select
              className="credential-management__filter-select"
              placeholder="状态"
              allowClear
              value={statusFilter}
              options={CREDENTIAL_STATUS_OPTIONS}
              onChange={(value) => {
                setStatusFilter(value);
                setCurrentPage(1);
              }}
            />
            {keyword || typeFilter || statusFilter ? (
              <Button
                type="link"
                onClick={() => {
                  setKeyword('');
                  setTypeFilter(undefined);
                  setStatusFilter(undefined);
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
                  keyword || typeFilter || statusFilter
                    ? '未找到匹配的凭证'
                    : '暂无凭证，点击「新建凭证」开始配置'
                }
              />
            ),
          }}
          expandable={{
            expandedRowRender: (record) => <CredentialInlineDetail record={record} />,
            rowExpandable: (record) => record.usageCount > 0,
            expandedRowKeys,
            // 引用入口收进「更多操作」，行首不再挂展开列
            expandIconColumnIndex: -1,
            expandIcon: () => null,
            onExpandedRowsChange: (keys) => setExpandedRowKeys([...keys]),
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
          scroll={{ x: 1380 }}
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
                <span className="credential-management__status">
                  <span
                    className={`credential-management__dot ${
                      STATUS_DOT_CLASS[detailItem.status]
                    }`}
                  />
                  {CREDENTIAL_STATUS_LABEL[detailItem.status]}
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
              <div>
                <dt>可见范围</dt>
                <dd>
                  {detailItem.scope === 'personal'
                    ? '仅本人'
                    : CREDENTIAL_VISIBILITY_LABEL[detailItem.visibility]}
                </dd>
              </div>
              <div>
                <dt>到期时间</dt>
                <dd>{detailItem.expiresAt ?? '长期有效'}</dd>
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

            <div className="credential-detail__section-title">
              引用流水线（{detailItem.usageCount} 条）
            </div>
            {detailReferences.length > 0 ? (
              <Table
                rowKey="pipelineId"
                size="small"
                pagination={false}
                dataSource={detailReferences}
                columns={[
                  { title: '流水线', dataIndex: 'pipelineName', ellipsis: true },
                  { title: '所属分组', dataIndex: 'groupName', width: 150, ellipsis: true },
                  { title: '挂载位置', dataIndex: 'mountPoint', width: 160, ellipsis: true },
                ]}
              />
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="暂无流水线引用该凭证"
                style={{ margin: '12px 0' }}
              />
            )}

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

/** 表格行展开：直接看引用它的流水线，不用开抽屉 */
function CredentialInlineDetail({ record }: { record: Credential }) {
  const references = listCredentialReferences(record.id);
  return (
    <div className="credential-management__inline-ref">
      {references.map((ref) => (
        <div key={ref.pipelineId} className="credential-management__inline-ref-row">
          <span className="credential-management__inline-ref-name">{ref.pipelineName}</span>
          <Tag className="credential-management__inline-ref-tag">{ref.mountPoint}</Tag>
          <span className="credential-management__inline-ref-time">
            {ref.lastRunAt ? `最近运行 ${ref.lastRunAt}` : '尚未运行'}
          </span>
        </div>
      ))}
      {references.length < record.usageCount ? (
        <div className="credential-management__inline-ref-more">
          仅展示最近 {references.length} 条引用
        </div>
      ) : null}
    </div>
  );
}
