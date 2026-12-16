import { Button, Table, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { PluginItem } from '../../data/mockPlugins';
import {
  getPluginCategoryLabel,
  PLUGIN_PERMISSION_LABELS,
  PLUGIN_STATUS_LABELS,
} from '../../data/mockPlugins';
import { PluginIcon } from './PluginIcon';
import { formatPluginActivityTime } from '../../utils/pluginUtils';
import { formatUsernameLabel, resolvePluginCapabilities } from '../../utils/pluginPermissionUtils';
import { PipeConfirm } from '../Shared/PipeConfirm';

const ONLINE_CONFIRM = '上线后，编排流水线时可以添加该插件，确认上线？';
const OFFLINE_CONFIRM = '下线后，编排流水线时不可添加该插件，确认下线？';

interface PluginListTableProps {
  plugins: PluginItem[];
  pagination: { current: number; pageSize: number; total: number };
  onPaginationChange: (page: number, pageSize: number) => void;
  onToggleStatus?: (plugin: PluginItem) => void;
  onOpen?: (plugin: PluginItem) => void;
  /** 能否进入详情：系统预置与企业自建都可进，差异体现在详情页内 */
  canOpen?: (plugin: PluginItem) => boolean;
}

export function PluginListTable({
  plugins,
  pagination,
  onPaginationChange,
  onToggleStatus,
  onOpen,
  canOpen,
}: PluginListTableProps) {
  const columns: ColumnsType<PluginItem> = [
    {
      title: '插件',
      key: 'plugin',
      width: 260,
      render: (_, record) => (
        <div className="plugin-center__table-plugin">
          <PluginIcon color={record.iconColor} text={record.iconText} size="small" />
          <div className="plugin-center__table-plugin-text">
            <div className="plugin-center__table-name-row">
              <span className="plugin-center__table-name">{record.name}</span>
              {record.isBuiltIn ? (
                <span className="plugin-center__source-tag plugin-center__source-tag--preset">
                  系统预置
                </span>
              ) : null}
            </div>
            <div className="plugin-center__table-identifier">{record.identifier}</div>
          </div>
        </div>
      ),
    },
    {
      title: '所有者',
      dataIndex: 'developer',
      key: 'developer',
      width: 160,
      render: (developer: string) => formatUsernameLabel(developer),
    },
    {
      title: '插件分类',
      dataIndex: 'category',
      key: 'category',
      width: 100,
      render: (category: PluginItem['category']) => getPluginCategoryLabel(category),
    },
    {
      title: '插件权限',
      dataIndex: 'permission',
      key: 'permission',
      width: 110,
      render: (permission: PluginItem['permission']) => (
        <span
          className={`plugin-center__permission-tag${
            permission === 'private' ? ' plugin-center__permission-tag--private' : ''
          }`}
        >
          {PLUGIN_PERMISSION_LABELS[permission]}
        </span>
      ),
    },
    {
      title: '插件描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (desc: string) => desc || '—',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (status: PluginItem['status']) => (
        <span
          className={`plugin-center__status-tag${
            status === 'online'
              ? ' plugin-center__status-tag--online'
              : ' plugin-center__status-tag--offline'
          }`}
        >
          {PLUGIN_STATUS_LABELS[status]}
        </span>
      ),
    },
    {
      title: '最新动态',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 180,
      render: (time: string) => `${formatPluginActivityTime(time)} 更新`,
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      fixed: 'right',
      align: 'right',
      render: (_, record) => {
        const isOnline = record.status === 'online';
        const openable = canOpen?.(record) ?? true;
        const toggleable = resolvePluginCapabilities(record).canToggleStatus;
        return (
          <div className="plugin-center__table-actions">
            <Tooltip title={openable ? undefined : '无管理权限'}>
              <Button
                type="link"
                size="small"
                disabled={!openable}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpen?.(record);
                }}
              >
                查看
              </Button>
            </Tooltip>
            <Tooltip title={toggleable ? undefined : '无管理权限'}>
              {/* 整行可点进详情，气泡确认框外面套一层 stopPropagation 的壳，避免点确认时误跳详情 */}
              <span onClick={(e) => e.stopPropagation()}>
                <PipeConfirm
                  title={isOnline ? '下线该插件？' : '上线该插件？'}
                  description={isOnline ? OFFLINE_CONFIRM : ONLINE_CONFIRM}
                  okText={isOnline ? '下线插件' : '上线插件'}
                  disabled={!toggleable}
                  placement="bottom"
                  onConfirm={() => onToggleStatus?.(record)}
                >
                  <Button type="link" size="small" danger={isOnline} disabled={!toggleable}>
                    {isOnline ? '下线' : '上线'}
                  </Button>
                </PipeConfirm>
              </span>
            </Tooltip>
          </div>
        );
      },
    },
  ];

  return (
    <Table<PluginItem>
      className="plugin-center__table"
      rowKey="id"
      size="medium"
      columns={columns}
      dataSource={plugins}
      scroll={{ x: 1100 }}
      onRow={(record) => {
        const openable = canOpen?.(record) ?? true;
        return {
          onClick: () => openable && onOpen?.(record),
          className: `plugin-center__table-row${
            openable ? '' : ' plugin-center__table-row--readonly'
          }`,
        };
      }}
      pagination={{
        current: pagination.current,
        pageSize: pagination.pageSize,
        total: pagination.total,
        showSizeChanger: true,
        pageSizeOptions: ['10', '20', '50'],
        showTotal: (total) => `共 ${total} 条`,
        onChange: onPaginationChange,
      }}
    />
  );
}
