import { useMemo, useState } from 'react';
import {
  Button,
  Dropdown,
  Empty,
  Input,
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
  InfoCircleOutlined,
  LockOutlined,
  MoreOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  CREDENTIAL_KEY_FORMAT_TEXT,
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
  HAS_CREDENTIAL_MANAGE_PERMISSION,
  addCredential,
  canDeleteCredential,
  canEditCredential,
  credentialScopesForPermission,
  credentialSpaceName,
  currentCredentialOwner,
  deleteCredential,
  formatCredentialRef,
  groupNameOf,
  isOthersPersonalCredential,
  listSpaceScopeCredentials,
  listVisibleCredentials,
  parseCredentialKey,
  updateCredential,
  updateCredentialPermission,
  type Credential,
  type CredentialInput,
  type CredentialScope,
  type CredentialType,
} from '../../data/mockCredentials';
import { CredentialFormModal } from './CredentialFormModal';
import { DeleteConfirmModal } from '../Shared/DeleteConfirmModal';
import {
  CredentialPermissionModal,
  type CredentialPermissionPatch,
} from './CredentialPermissionModal';
import '../../styles/credentialManagement.css';

/** 级别切换值：all 表示全部 */
type ScopeFilter = 'all' | CredentialScope;

/**
 * 页面作用域：
 * - `product`  产品设置 → 凭证管理。含个人级，按权限点约束可见级别，
 *              新建只能建个人与企业（空间凭证去目标空间里建）。
 * - `space`    空间设置 → 凭证管理。只含「本空间的空间凭证 + 可用于本空间的企业凭证」，
 *              不出现个人凭证，新建只能建本空间的空间凭证。
 */
export type CredentialPageScope = 'product' | 'space';

const SCOPE_TAG_CLASS: Record<CredentialScope, string> = {
  personal: 'credential-management__scope-tag--personal',
  space: 'credential-management__scope-tag--space',
  enterprise: 'credential-management__scope-tag--enterprise',
};

interface CredentialManagementProps {
  pageScope?: CredentialPageScope;
  /** space 作用域下要锁定的空间标识 */
  spaceKey?: string;
}

export function CredentialManagement({
  pageScope = 'product',
  spaceKey: scopedSpaceKey,
}: CredentialManagementProps = {}) {
  const isSpaceScope = pageScope === 'space';
  /** 空间作用域锁定的空间：没传就取空间清单第一条，避免整页取不到数 */
  const lockedSpaceKey = scopedSpaceKey ?? CREDENTIAL_SPACE_OPTIONS[0].value;

  /**
   * 取数分两种口径：
   * - 产品设置：按权限点算可见范围（有权限点连他人的个人凭证都看得到）；
   * - 空间设置：只看本空间凭证 + 可在本空间用的企业凭证，个人凭证一条不出。
   */
  const loadItems = () =>
    isSpaceScope
      ? listSpaceScopeCredentials(lockedSpaceKey)
      : listVisibleCredentials(HAS_CREDENTIAL_MANAGE_PERMISSION);

  const [items, setItems] = useState<Credential[]>(loadItems);
  /**
   * 级别切换的初始值。
   *
   * 空间设置页固定从「全部」起——那一页的「全部」就是本空间的空间凭证 + 企业凭证，
   * 语义清晰。产品设置页没有权限点时只剩个人一级，初始值必须是 personal，
   * 否则 Segmented 会选中一个不存在的选项。
   */
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>(
    isSpaceScope ? 'all' : HAS_CREDENTIAL_MANAGE_PERMISSION ? 'all' : 'personal',
  );
  /** 所属空间筛选：只在产品设置页出现（空间页已锁在一个空间里） */
  const [spaceFilter, setSpaceFilter] = useState<string | undefined>();
  /** 创建人筛选：列表里有「创建人」这一列，就得能按它收窄 */
  const [ownerFilter, setOwnerFilter] = useState<string | undefined>();
  const [keyword, setKeyword] = useState('');
  const [typeFilter, setTypeFilter] = useState<CredentialType | undefined>();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Credential | null>(null);
  const [formScope, setFormScope] = useState<CredentialScope>('personal');
  const [saving, setSaving] = useState(false);
  /** 待删除的凭证：不可恢复 → 走双重保险弹窗（输入凭证名才解锁） */
  const [pendingDelete, setPendingDelete] = useState<Credential | null>(null);

  /** 权限管理：只改授权，不改内容 */
  const [permissionItem, setPermissionItem] = useState<Credential | null>(null);
  const [permissionSaving, setPermissionSaving] = useState(false);

  /**
   * 各级别的条目数：按「当前页可见条目」算，不按全平台算。
   *
   * 空间设置那一页只列本空间的空间凭证 + 可在本空间用的企业凭证，
   * 用全平台的数会出现「切到空间页签，写着 8 条，表里只有 2 条」。
   * 产品设置那一页 items 本来就是全部可见条目，两种口径在那里等价。
   */
  const counts = useMemo(() => {
    const empty: Record<CredentialScope, number> = { personal: 0, space: 0, enterprise: 0 };
    return items.reduce<Record<CredentialScope, number>>(
      (acc, item) => ({ ...acc, [item.scope]: acc[item.scope] + 1 }),
      empty,
    );
  }, [items]);

  const refresh = () => setItems(loadItems());

  /**
   * 级别切换里出现哪些级别（筛选用），与「新建时能建哪几级」不是一回事：
   * - 空间设置页：筛选要能看到空间与企业两类，但新建只能建本空间的空间凭证；
   * - 产品设置页：筛选与新建都按权限点算。
   */
  const availableScopes = useMemo(() => {
    if (isSpaceScope) return ['space', 'enterprise'] as CredentialScope[];
    return credentialScopesForPermission(HAS_CREDENTIAL_MANAGE_PERMISSION);
  }, [isSpaceScope]);

  /** 新建弹窗里可选的级别：空间设置页只有空间一级（企业凭证归企业管理员） */
  const formAllowedScopes = useMemo<CredentialScope[]>(
    () => (isSpaceScope ? ['space'] : availableScopes),
    [isSpaceScope, availableScopes],
  );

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
          item.createdBy.toLowerCase().includes(q) ||
          credentialSpaceName(item.spaceKey).toLowerCase().includes(q),
      );
    }
    if (typeFilter) result = result.filter((item) => item.type === typeFilter);
    if (spaceFilter) result = result.filter((item) => item.spaceKey === spaceFilter);
    if (ownerFilter) result = result.filter((item) => item.createdBy === ownerFilter);
    return result;
  }, [scopedItems, keyword, typeFilter, spaceFilter, ownerFilter]);

  /** 新增空间级凭证时默认落在当前筛选的空间上（没筛选就取第一个空间） */
  const defaultSpaceKey = isSpaceScope
    ? lockedSpaceKey
    : (spaceFilter ?? CREDENTIAL_SPACE_OPTIONS[0].value);

  /**
   * 空间设置页里的企业凭证一律只读。
   *
   * 企业凭证是企业级资源，由企业管理员在产品设置里统一维护；它只是「被授权给本空间使用」，
   * 空间管理员删掉它，同企业下其他空间的流水线会一起断掉。所以这一页对它只留查看与引用。
   */
  const isEnterpriseReadOnly = (record: Credential) =>
    isSpaceScope && record.scope === 'enterprise';

  const openCreate = () => {
    setEditingItem(null);
    /*
     * 新建的默认级别：
     * - 空间侧固定「空间」（这一页只能建本空间的空间凭证）；
     * - 产品侧跟随当前级别，落在「全部」时默认个人。
     */
    setFormScope(
      isSpaceScope
        ? 'space'
        : scopeFilter === 'all'
          ? 'personal'
          : scopeFilter === 'enterprise'
            ? 'enterprise'
            : // 产品设置下不建空间凭证，落到「空间」页签新建时退回个人
              'personal',
    );
    setFormOpen(true);
  };

  const openEdit = (record: Credential) => {
    /* 空间设置页里的企业凭证：只读，维护入口在产品设置 */
    if (isEnterpriseReadOnly(record)) {
      message.info(`「${record.name}」是企业凭证，由企业管理员在产品设置 → 凭证管理中维护`);
      return;
    }
    /* 他人个人凭证：能看见条目与元信息，但不能改内容——改内容等于替别人换账号 */
    if (!canEditCredential(record)) {
      message.info(
        `「${record.name}」是 ${record.createdBy} 的个人凭证，只有创建人本人能编辑；你可以删除它`,
      );
      return;
    }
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
    /* 企业凭证在空间页只读：删它会连带断掉其他空间，得回产品设置里由企业管理员操作 */
    if (isEnterpriseReadOnly(record)) {
      message.info(`「${record.name}」是企业凭证，由企业管理员在产品设置 → 凭证管理中维护`);
      return;
    }
    /* 凭证内容删除不可恢复 → 交给双重保险弹窗（判定树第 2 条：不可逆 + 有下游引用） */
    setPendingDelete(record);
  };

  /**
   * 所属空间列：只在产品设置页出现。
   *
   * 产品设置页汇总多个空间的空间凭证，这一列是区分条目的关键字段；
   * 空间设置页所有空间凭证都归同一个空间，整列恒值，占宽不产出信息。
   */
  const spaceColumn: ColumnsType<Credential>[number] = {
    key: 'space',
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
      /*
       * 创建人：管理员能看见他人的个人凭证之后，这一列才有意义——
       * 没有它，列表里一堆个人凭证无法判断哪条是自己的、哪条只能删不能改。
       */
      title: (
        <Tooltip title="凭证的创建人。个人凭证只有创建人本人能编辑，其他人（含管理员）只能删除">
          <span className="credential-management__col-tip">创建人</span>
        </Tooltip>
      ),
      dataIndex: 'createdBy',
      width: 120,
      render: (createdBy: string, record) => {
        const isSelf = createdBy === currentCredentialOwner();
        const othersPersonal = isOthersPersonalCredential(record);
        return (
          <span
            className={`credential-management__owner${
              othersPersonal ? ' credential-management__owner--others' : ''
            }`}
            title={
              othersPersonal
                ? `${createdBy} 的个人凭证：你可以删除，但不能编辑`
                : `创建人 ${createdBy}`
            }
          >
            {createdBy}
            {isSelf ? <span className="credential-management__owner-self">我</span> : null}
          </span>
        );
      },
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
    /* 空间设置页去掉「所属空间」列：那一页所有空间凭证都归同一个空间，整列是恒值 */
    ...(isSpaceScope ? [] : [spaceColumn]),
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
        /*
         * 空间设置页里的企业凭证：只读。
         * 它只是被授权给本空间用，归属与内容都在企业那一级，空间管理员改了会波及别的空间。
         */
        if (isEnterpriseReadOnly(record)) {
          return (
            <Tooltip title="企业凭证由企业管理员在产品设置 → 凭证管理中维护">
              <span className="credential-management__muted">只读</span>
            </Tooltip>
          );
        }

        const editable = canEditCredential(record);
        const deletable = canDeleteCredential(record);
        /*
         * 他人个人凭证：只留「删除」这一条。
         * 编辑入口在这里直接不存在，而不是点了再报错——管理员不该看到
         * 一个点了没反应的按钮。
         */
        if (!editable) {
          return (
            <Space size={8}>
              <Tooltip title={`${record.createdBy} 的个人凭证，只有创建人本人能编辑`}>
                <Button type="link" size="small" disabled>
                  编辑
                </Button>
              </Tooltip>
              {deletable ? (
                <Button type="link" size="small" danger onClick={() => handleDelete(record)}>
                  删除
                </Button>
              ) : null}
            </Space>
          );
        }

        /*
         * 「编辑」只留在外层：更多里只放不常用动作，避免同一动作出现两次。
         * 个人凭证没有权限管理（归属本人，可见范围固定「仅本人」）。
         * 空间凭证在企业 / 空间两页都能授权分组——授权跟着空间走，是空间管理员的活。
         */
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

  /**
   * 级别切换的选项：「全部」这一项只在能看到两级以上时才有意义。
   *
   * 空间侧固定是「全部 + 空间 + 企业」，与权限点无关——能进这一页就说明
   * 已经在空间设置里，不是被权限点收窄的产品设置视角。
   * 产品侧没有权限点时只剩个人一级，连「全部」都不该出现。
   */
  const showAllScope = isSpaceScope || HAS_CREDENTIAL_MANAGE_PERMISSION;
  const scopeSegmentedOptions = showAllScope
    ? [
        { label: `全部 ${items.length}`, value: 'all' },
        ...availableScopes.map((scope) => ({
          label: `${CREDENTIAL_SCOPE_LABEL[scope].replace('凭证', '')} ${counts[scope]}`,
          value: scope,
        })),
      ]
    : availableScopes.map((scope) => ({
        label: `${CREDENTIAL_SCOPE_LABEL[scope].replace('凭证', '')} ${counts[scope]}`,
        value: scope,
      }));

  /** 创建人的候选：从当前可见条目里取，避免给出一个空结果的选项 */
  const ownerOptions = useMemo(() => {
    const owners = [...new Set(items.map((item) => item.createdBy))].sort((a, b) =>
      a.localeCompare(b),
    );
    return owners.map((owner) => ({
      value: owner,
      label: owner === currentCredentialOwner() ? `${owner}（我）` : owner,
    }));
  }, [items]);

  /** 个人页签下是否混着他人的个人凭证：混了就值得解释一句，为什么有些条目改不了 */
  const othersPersonalCount = useMemo(
    () => items.filter((item) => isOthersPersonalCredential(item)).length,
    [items],
  );

  /**
   * 空间级提示条里的归属：说了「全部空间」就不该写死某一个空间。
   *
   * 个人一级不能写死「本人」——有权限点时这一页签里混着他人的个人凭证，
   * 写「本人」会让管理员以为整页都是自己的。
   */
  const spaceOwnerText =
    scopeFilter === 'space'
      ? isSpaceScope
        ? `归属：${credentialSpaceName(lockedSpaceKey)}`
        : `归属：${spaceFilter ? credentialSpaceName(spaceFilter) : '全部空间（可按所属空间筛选）'}`
      : scopeFilter === 'personal'
        ? othersPersonalCount > 0
          ? `归属：本人 + ${othersPersonalCount} 条他人的个人凭证`
          : `归属：${CREDENTIAL_SCOPE_OWNER.personal}`
        : `归属：${CREDENTIAL_SCOPE_OWNER.enterprise}`;

  /**
   * 空间级说明条文案。
   *
   * 产品设置那一侧要告诉用户「这里建不了空间凭证，去空间里建」；
   * 空间设置这一侧反过来——这里就是建空间凭证的地方，同一句话会变成自指，
   * 所以换成这一页自己的口径。
   */
  const spaceScopeDesc = isSpaceScope
    ? '归属于当前空间，由空间管理员在此维护；本空间下所有流水线都能按标识引用，其他空间看不到。'
    : CREDENTIAL_SCOPE_DESC.space;

  /**
   * 所属空间筛选只在「全部」或「空间」级别下有意义，且只对产品设置那一页有意义：
   * 空间设置页已经锁在一个空间里，再给一个能选出别的空间的筛选项，只会筛出空表。
   */
  const spaceFilterVisible = !isSpaceScope && (scopeFilter === 'all' || scopeFilter === 'space');

  return (
    <div className="credential-management">
      <div className="credential-management__panel">
        {/* 页面标题 + 凭证说明 */}
        <div className="credential-management__header">
          <div className="credential-management__title-row">
            <h2 className="credential-management__title">
              凭证管理
              {isSpaceScope ? (
                <Tooltip title={`本页是${credentialSpaceName(lockedSpaceKey)}的空间设置 → 凭证管理：只列本空间的空间凭证，以及被授权给本空间的企业凭证。个人凭证归创建人本人，只在产品设置里维护，这里不出现。企业凭证在本页只读，维护入口在产品设置 → 凭证管理。`}>
                  <InfoCircleOutlined className="credential-management__title-tip" />
                </Tooltip>
              ) : (
                <Tooltip title="内容由平台加密存储，页面不回显明文；流水线按唯一标识引用，运行时自动注入鉴权信息。服务地址不是密钥，照常展示；留空表示由插件自己填写。凭证不提供查看入口，点名称或「编辑」直接进编辑态。空间凭证只能在目标空间的空间设置 → 凭证管理中创建。">
                  <InfoCircleOutlined className="credential-management__title-tip" />
                </Tooltip>
              )}
            </h2>
            <Button icon={<ReloadOutlined />} onClick={refresh}>
              刷新
            </Button>
          </div>
        </div>

        {scopeFilter !== 'all' ? (
          <div className="credential-management__scope-hint">
            <LockOutlined className="credential-management__scope-hint-icon" />
            <span>{scopeFilter === 'space' ? spaceScopeDesc : CREDENTIAL_SCOPE_DESC[scopeFilter]}</span>
            <span className="credential-management__scope-hint-owner">{spaceOwnerText}</span>
          </div>
        ) : null}

        {/*
         * 个人页签里混着别人的凭证时，说明一句「为什么有些条目改不了」。
         * 不说的话，管理员点到那一行的「编辑」是灰的，只会觉得是 bug。
         */}
        {scopeFilter === 'personal' && othersPersonalCount > 0 ? (
          <div className="credential-management__scope-hint">
            <LockOutlined className="credential-management__scope-hint-icon" />
            <span>
              当前个人页签里有 {othersPersonalCount} 条是他人创建的个人凭证：你可以看到名称、
              类型与服务地址，但看不到密钥内容、也不能编辑，只能删除。
            </span>
          </div>
        ) : null}

        {/* 工具栏 */}
        <div className="credential-management__toolbar">
          <div className="credential-management__filters">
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
            <Input
              className="credential-management__search"
              placeholder="搜索凭证名称、标识、创建人、描述、服务地址或所属空间"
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
            {/* 创建人筛选：列表里有「创建人」这一列，就得能按它收窄。
                只要能看到这一页就出现，与「管理所有凭证」权限点无关——
                无权限点的用户只有本人的条目，筛出来恒为本人，但它不消失 */}
            <Select
              className="credential-management__filter-select"
              placeholder="创建人"
              allowClear
              showSearch
              value={ownerFilter}
              options={ownerOptions}
              onChange={(value) => {
                setOwnerFilter(value);
                setCurrentPage(1);
              }}
            />
            {keyword || typeFilter || spaceFilter || ownerFilter ? (
              <Button
                type="link"
                onClick={() => {
                  setKeyword('');
                  setTypeFilter(undefined);
                  setSpaceFilter(undefined);
                  setOwnerFilter(undefined);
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
                  keyword || typeFilter || spaceFilter || ownerFilter
                    ? '未找到匹配的凭证'
                    : isSpaceScope
                      ? '本空间暂无空间凭证，点击「新建凭证」创建；可在本空间使用的企业凭证由企业管理员在产品设置中维护'
                      : HAS_CREDENTIAL_MANAGE_PERMISSION
                        ? '暂无凭证，点击「新建凭证」开始配置'
                        : '暂无凭证。当前账号没有「管理所有凭证」权限点，只能看到自己的个人凭证'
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
          scroll={{ x: isSpaceScope ? 1310 : 1440 }}
        />
      </div>

      <CredentialFormModal
        open={formOpen}
        editingItem={editingItem}
        defaultScope={formScope}
        defaultSpaceKey={defaultSpaceKey}
        allowedScopes={formAllowedScopes}
        pageScope={pageScope}
        lockedSpaceKey={isSpaceScope ? lockedSpaceKey : undefined}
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

      <DeleteConfirmModal
        open={pendingDelete !== null}
        title="删除凭证"
        targetName={pendingDelete?.name ?? ''}
        confirmText="删除凭证"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          try {
            deleteCredential(pendingDelete.id);
            message.success('已删除凭证');
            refresh();
          } catch (err) {
            message.error(err instanceof Error ? err.message : '删除失败');
          } finally {
            setPendingDelete(null);
          }
        }}
      >
        <p>删除后凭证内容将永久移除，无法恢复。</p>
        {/* 删他人个人凭证要额外点一句：这一条不属于「自己的资产」，删掉等于替别人清账 */}
        {pendingDelete && isOthersPersonalCredential(pendingDelete) ? (
          <p>
            这是 {pendingDelete.createdBy} 创建的个人凭证，删除后对方将无法再引用它。
            你只能删除，不能代为修改其内容。
          </p>
        ) : null}
        <p>已引用该凭证的流水线在下次运行时会因取不到凭证而失败，需要先替换凭证引用。</p>
      </DeleteConfirmModal>
    </div>
  );
}
