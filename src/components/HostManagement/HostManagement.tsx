import { useMemo, useState } from 'react';
import {
  Button,
  Dropdown,
  Empty,
  Input,
  Modal,
  Select,
  Table,
  Tooltip,
  message,
} from 'antd';
import type { MenuProps } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ExclamationCircleFilled,
  InfoCircleOutlined,
  MoreOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  HOST_ENVIRONMENT_LABEL,
  HOST_ENVIRONMENT_OPTIONS,
  HOST_GROUPS,
  HOSTS,
  UNASSIGNED_GROUP_ID,
  type Host,
  type HostEnvironment,
  type HostGroup,
} from '../../data/mockHosts';
import { AddHostModal, type AddHostFormValues } from './AddHostModal';
import { HostDetailDrawer } from './HostDetailDrawer';
import { HostGroupEditDrawer, type HostGroupFormValues } from './HostGroupEditDrawer';
import { HostGroupNav } from './HostGroupNav';
import '../../styles/hostManagement.css';

/** 环境标签：生产用警示橙（发布要小心）、准生产品牌紫、测试中性灰，一列三档不堆色 */
const ENV_TAG_CLASS: Record<HostEnvironment, string> = {
  production: 'host-management__env-tag--production',
  staging: 'host-management__env-tag--staging',
  test: 'host-management__env-tag--test',
};

/* 行内动作只有「管理」+「删除」两档，不按行分叉，因此菜单项是常量 */
const HOST_MENU_ITEMS: MenuProps['items'] = [
  { key: 'detail', label: '管理' },
  { type: 'divider', key: 'divider' },
  { key: 'delete', label: '删除', danger: true },
];

/** 最近更新时间文案：与模板管理共用一套格式，避免各处各写一份 dayjs().format */
function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

/**
 * 主机管理（产品设置 → 资源管理 → 主机管理）
 *
 * 定位：主机 = 承载流水线任务的执行节点。本页负责按分组看清有哪些节点、
 * 归属哪个环境、当前跑着多少任务，以及纳管新主机、查看详情、删除下线、维护分组。
 *
 * 版式与模板管理 / 凭证管理 / 标签管理一致：白底面板 + 标题 + 工具条 + 表格。
 * 区别只有左栏——主机有成建制的**分组**，因此保留 232 宽的分组导航（与流水线列表的分组侧栏同一口径），
 * 分组的主机数由清单实时派生，分组本身可新建 / 重命名 / 删除，删除分组时组内主机回落到「未分配主机组」。
 */
export function HostManagement() {
  /* 主机与分组都是会变的：纳管 / 删除主机、增删改分组都要真实反映在界面上 */
  const [hosts, setHosts] = useState<Host[]>(() => [...HOSTS]);
  const [groups, setGroups] = useState<HostGroup[]>(() => [...HOST_GROUPS]);

  const [selectedGroupId, setSelectedGroupId] = useState('all');
  const [groupSearch, setGroupSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [environmentFilter, setEnvironmentFilter] = useState<HostEnvironment | undefined>();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  /* 添加主机弹窗 */
  const [addHostOpen, setAddHostOpen] = useState(false);

  /* 主机详情抽屉 */
  const [detailHost, setDetailHost] = useState<Host | null>(null);

  /* 主机分组抽屉（新建 / 编辑：名称 + 描述） */
  const [groupDrawerOpen, setGroupDrawerOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<HostGroup | null>(null);

  const selectedGroup = groups.find((group) => group.id === selectedGroupId);
  /* 页头标题跟着左栏选中项走：分组侧栏版式下，标题讲「现在在看哪一组」比重复模块名有用 */
  const pageTitle = selectedGroupId === 'all' ? '全部主机' : (selectedGroup?.name ?? '全部主机');

  const hasFilter = keyword.trim().length > 0 || environmentFilter != null;

  const filteredHosts = useMemo(() => {
    const query = keyword.trim().toLowerCase();
    return hosts.filter((host) => {
      if (selectedGroupId !== 'all' && host.groupId !== selectedGroupId) return false;
      if (environmentFilter && host.environment !== environmentFilter) return false;
      if (!query) return true;
      /* 搜索按名称 + 主机 ID：IP 型主机名的 ID 记不住，两个字段一起搜才好用 */
      return host.name.toLowerCase().includes(query) || host.id.toLowerCase().includes(query);
    });
  }, [hosts, keyword, selectedGroupId, environmentFilter]);

  /** 已勾选的主机（从全量里取，切换分组 / 筛选不会让已选条目消失） */
  const selectedHosts = useMemo(
    () => hosts.filter((host) => selectedRowKeys.includes(host.id)),
    [hosts, selectedRowKeys],
  );

  const resetFilters = () => {
    setKeyword('');
    setEnvironmentFilter(undefined);
    setCurrentPage(1);
  };

  /* ------------------------------ 主机纳管与下线 ------------------------------ */

  const handleAddHost = (values: AddHostFormValues) => {
    const group = groups.find((g) => g.id === values.groupId);
    const primaryIp = values.ip.split(';')[0]?.trim() || values.ip.trim();

    const newHost: Host = {
      id: crypto.randomUUID(),
      /* 纳管时只知道 IP：主机名与操作系统都要等 agent 上报 */
      name: primaryIp,
      online: false,
      groupId: values.groupId,
      groupName: group?.name ?? values.groupId,
      environment: values.environment,
      os: '',
      poolIds: [],
      runningTasks: 0,
      /* 并发上限先给纳管默认值，纳管完成后可在资源池策略里调 */
      maxConcurrency: 3,
      updatedAt: nowText(),
    };

    setHosts((prev) => [newHost, ...prev]);
    setAddHostOpen(false);
    /* 新主机是离线态、分组与环境都是刚选的：把左栏切到它所属的分组，用户才能立刻看见这条件 */
    setSelectedGroupId(newHost.groupId);
    resetFilters();
    message.success('已提交纳管任务，节点心跳恢复后状态变为「在线」');
  };

  /** 删除：二次确认，讲清对运行中任务的影响 */
  const confirmDeleteHosts = (targets: Host[]) => {
    const runningTasks = targets.reduce((sum, host) => sum + host.runningTasks, 0);
    Modal.confirm({
      title: targets.length > 1 ? `确认删除选中的 ${targets.length} 台主机？` : '确认删除该主机？',
      icon: <ExclamationCircleFilled style={{ color: 'var(--pipe-danger)' }} />,
      content: (
        <div className="host-management__delete-content">
          <p className="host-management__delete-lead">
            {runningTasks > 0
              ? `这些主机上还有 ${runningTasks} 个任务在运行，删除后任务会失败并需要重新调度。`
              : '删除后平台不再向这些主机派发任务，纳管关系需要重新添加才能恢复。'}
          </p>
          <p className="host-management__delete-name">
            主机：
            <b>
              {targets
                .slice(0, 3)
                .map((host) => host.name)
                .join('、')}
              {targets.length > 3 ? ` 等 ${targets.length} 台` : ''}
            </b>
          </p>
        </div>
      ),
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        const ids = targets.map((host) => host.id);
        setHosts((prev) => prev.filter((host) => !ids.includes(host.id)));
        setSelectedRowKeys((prev) => prev.filter((key) => !ids.includes(String(key))));
        setDetailHost((prev) => (prev && ids.includes(prev.id) ? null : prev));
        message.success(
          targets.length > 1 ? `已删除 ${targets.length} 台主机` : `已删除主机「${targets[0].name}」`,
        );
      },
    });
  };

  const handleHostMenuClick = (record: Host, key: string) => {
    if (key === 'detail') setDetailHost(record);
    if (key === 'delete') confirmDeleteHosts([record]);
  };

  /* -------------------------------- 分组维护 -------------------------------- */

  const openCreateGroup = () => {
    setEditingGroup(null);
    setGroupDrawerOpen(true);
  };

  const openEditGroup = (group: HostGroup) => {
    setEditingGroup(group);
    setGroupDrawerOpen(true);
  };

  const handleGroupSubmit = (values: HostGroupFormValues) => {
    if (editingGroup) {
      /* 改名要连带改主机上的分组名快照，否则列表列还停在旧名字 */
      setGroups((prev) =>
        prev.map((group) =>
          group.id === editingGroup.id
            ? { ...group, name: values.name, description: values.description }
            : group,
        ),
      );
      setHosts((prev) =>
        prev.map((host) =>
          host.groupId === editingGroup.id ? { ...host, groupName: values.name } : host,
        ),
      );
      message.success(`分组「${values.name}」已保存`);
    } else {
      setGroups((prev) => [
        ...prev,
        { id: `grp-${Date.now()}`, name: values.name, description: values.description },
      ]);
      message.success(`已新建分组「${values.name}」`);
    }
    setGroupDrawerOpen(false);
    setEditingGroup(null);
  };

  /** 删除分组：只解散归属，不动主机——组内主机回落到「未分配主机组」 */
  const handleDeleteGroup = (group: HostGroup) => {
    if (group.id === UNASSIGNED_GROUP_ID) return;
    const affected = hosts.filter((host) => host.groupId === group.id);
    const fallbackName =
      groups.find((item) => item.id === UNASSIGNED_GROUP_ID)?.name ?? '未分配主机组';

    Modal.confirm({
      title: '确认删除该分组？',
      icon: <ExclamationCircleFilled style={{ color: 'var(--pipe-danger)' }} />,
      content: (
        <div className="host-management__delete-content">
          <p className="host-management__delete-lead">
            {affected.length > 0
              ? `删除分组不会删除主机：组内 ${affected.length} 台主机将回落到「${fallbackName}」。`
              : '该分组下暂无主机，删除后不可恢复。'}
          </p>
          <p className="host-management__delete-name">
            分组：<b>{group.name}</b>
          </p>
        </div>
      ),
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        setGroups((prev) => prev.filter((item) => item.id !== group.id));
        setHosts((prev) =>
          prev.map((host) =>
            host.groupId === group.id
              ? { ...host, groupId: UNASSIGNED_GROUP_ID, groupName: fallbackName }
              : host,
          ),
        );
        /* 正在看这个分组：切回全部主机，避免停在一个已经不存在的作用域上 */
        if (selectedGroupId === group.id) setSelectedGroupId('all');
        message.success(`已删除分组「${group.name}」`);
      },
    });
  };

  /* --------------------------------- 表格 --------------------------------- */

  const columns: ColumnsType<Host> = [
    {
      title: '主机名称',
      dataIndex: 'name',
      width: 300,
      render: (_, record) => (
        <div className="host-management__name-cell">
          {/* 点名称看详情：与模板 / 凭证管理同一套交互，行内不再单独占一个「查看」按钮 */}
          <span
            className="host-management__name"
            title={record.name}
            onClick={() => setDetailHost(record)}
          >
            {record.name}
          </span>
          {/* 主机 ID 是 36 位 UUID，占一整列会把其它列挤瘦：退到名称下方一行等宽灰字 */}
          <span className="host-management__host-id" title={record.id}>
            {record.id}
          </span>
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'online',
      width: 90,
      render: (online: boolean) => (
        <span
          className={`host-management__status-tag${
            online
              ? ' host-management__status-tag--online'
              : ' host-management__status-tag--offline'
          }`}
        >
          <span className="host-management__status-dot" />
          {online ? '在线' : '离线'}
        </span>
      ),
    },
    {
      title: '运行任务',
      key: 'tasks',
      width: 100,
      align: 'right',
      render: (_, record) => (
        <Tooltip title={`最大并发 ${record.maxConcurrency}`}>
          <span className="host-management__number">
            {record.runningTasks}
            <span className="host-management__number-total"> / {record.maxConcurrency}</span>
          </span>
        </Tooltip>
      ),
    },
    {
      title: '所属主机组',
      dataIndex: 'groupName',
      width: 170,
      ellipsis: true,
    },
    {
      title: '所属环境',
      dataIndex: 'environment',
      width: 100,
      render: (environment: HostEnvironment) => (
        <span className={`host-management__env-tag ${ENV_TAG_CLASS[environment]}`}>
          {HOST_ENVIRONMENT_LABEL[environment]}
        </span>
      ),
    },
    {
      title: '操作系统',
      dataIndex: 'os',
      width: 210,
      ellipsis: true,
      /* agent 上报前为空：统一显示「—」灰字，不留白也不编造版本号 */
      render: (os: string) => (os ? os : <span className="host-management__muted">—</span>),
    },
    {
      title: '最近更新时间',
      dataIndex: 'updatedAt',
      width: 170,
      render: (updatedAt: string) => <span className="host-management__time">{updatedAt}</span>,
    },
    {
      title: '操作',
      key: 'actions',
      width: 110,
      fixed: 'right',
      render: (_, record) => (
        <div className="host-management__actions">
          <Button type="link" size="small" onClick={() => setDetailHost(record)}>
            管理
          </Button>
          <Dropdown
            trigger={['click']}
            placement="bottomRight"
            menu={{
              items: HOST_MENU_ITEMS,
              onClick: ({ key, domEvent }) => {
                domEvent.stopPropagation();
                handleHostMenuClick(record, key);
              },
            }}
          >
            <Button type="text" size="small" icon={<MoreOutlined />} aria-label="更多操作" />
          </Dropdown>
        </div>
      ),
    },
  ];

  return (
    <div className="host-management">
      <HostGroupNav
        groups={groups}
        hosts={hosts}
        selectedGroupId={selectedGroupId}
        searchText={groupSearch}
        onCreateGroup={openCreateGroup}
        onEditGroup={openEditGroup}
        onDeleteGroup={handleDeleteGroup}
        onSelectGroup={(groupId) => {
          setSelectedGroupId(groupId);
          setCurrentPage(1);
        }}
        onSearchChange={setGroupSearch}
      />

      <div className="host-management__panel">
        <div className="host-management__header">
          <div className="host-management__title-row">
            <h2 className="host-management__title">
              {pageTitle}
              <Tooltip title="主机经 agent 纳管后进入平台调度池：按主机组归属、按环境隔离，任务由资源池策略派发到具体节点。离线主机不参与调度，「最近更新时间」即最后一次心跳时间。">
                <InfoCircleOutlined className="host-management__title-tip" />
              </Tooltip>
            </h2>
          </div>
        </div>

        <div className="host-management__toolbar">
          <div className="host-management__filters">
            <Input
              className="host-management__search"
              placeholder="搜索主机名称或主机 ID"
              prefix={<SearchOutlined className="host-management__search-icon" />}
              value={keyword}
              allowClear
              onChange={(event) => {
                setKeyword(event.target.value);
                setCurrentPage(1);
              }}
            />
            <Select
              className="host-management__env-filter"
              placeholder="所属环境"
              allowClear
              value={environmentFilter}
              options={HOST_ENVIRONMENT_OPTIONS}
              onChange={(value) => {
                setEnvironmentFilter(value);
                setCurrentPage(1);
              }}
            />
            {hasFilter ? (
              <Button type="link" onClick={resetFilters}>
                重置
              </Button>
            ) : null}
          </div>

          <div className="host-management__actions-bar">
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddHostOpen(true)}>
              添加主机
            </Button>
          </div>
        </div>

        {selectedRowKeys.length > 0 ? (
          <div className="host-management__batch">
            <span className="host-management__batch-count">
              已选择 <strong>{selectedRowKeys.length}</strong> 台主机
            </span>
            <Button danger onClick={() => confirmDeleteHosts(selectedHosts)}>
              批量删除（{selectedRowKeys.length}）
            </Button>
            <Button type="link" onClick={() => setSelectedRowKeys([])}>
              取消选择
            </Button>
          </div>
        ) : null}

        <Table
          rowKey="id"
          size="middle"
          columns={columns}
          dataSource={filteredHosts}
          className="host-management__table"
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  hasFilter
                    ? '未找到匹配的主机'
                    : selectedGroupId === 'all'
                      ? '暂无主机，点击「添加主机」纳管第一个节点'
                      : `「${pageTitle}」下暂无主机，可在添加主机时选择该分组`
                }
              />
            ),
          }}
          pagination={{
            current: currentPage,
            pageSize,
            total: filteredHosts.length,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
          scroll={{ x: 1250 }}
        />
      </div>

      <HostDetailDrawer host={detailHost} onClose={() => setDetailHost(null)} />

      <AddHostModal
        open={addHostOpen}
        onCancel={() => setAddHostOpen(false)}
        onSubmit={handleAddHost}
      />

      <HostGroupEditDrawer
        open={groupDrawerOpen}
        group={editingGroup}
        existingNames={groups
          .filter((group) => group.id !== editingGroup?.id)
          .map((group) => group.name)}
        onCancel={() => {
          setGroupDrawerOpen(false);
          setEditingGroup(null);
        }}
        onSubmit={handleGroupSubmit}
      />
    </div>
  );
}
