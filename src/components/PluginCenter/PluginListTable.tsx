import { Button, Table, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { PluginItem } from '../../data/mockPlugins';
import {
  PLUGIN_CATEGORY_LABELS,
  PLUGIN_PERMISSION_LABELS,
  PLUGIN_STATUS_LABELS,
} from '../../data/mockPlugins';
import { PluginIcon } from './PluginIcon';
import { formatPluginActivityTime } from '../../utils/pluginUtils';
import { formatUsernameLabel } from '../../utils/pluginPermissionUtils';

interface PluginListTableProps {
  plugins: PluginItem[];
  pagination: { current: number; pageSize: number; total: number };
  onPaginationChange: (page: number, pageSize: number) => void;
  onToggleStatus?: (plugin: PluginItem) => void;
  onOpen?: (plugin: PluginItem) => void;
  canManage?: (plugin: PluginItem) => boolean;
}

export function PluginListTable({
  plugins,
  pagination,
  onPaginationChange,
  onToggleStatus,
  onOpen,
  canManage,
}: PluginListTableProps) {
  const columns: ColumnsType<PluginItem> = [
    {
      title: '插件',
      key: 'plugin',
      width: 260,
      render: (_, record) => (
        <div className="plugin-center__table-plugin">
          <PluginIcon color={record.iconColor} text={record.iconText} size="small" />
          <div>
            <div className="plugin-center__table-name">{record.name}</div>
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
      render: (category: PluginItem['category']) => PLUGIN_CATEGORY_LABELS[category],
    },
    {
      title: '插件权限',
      dataIndex: 'permission',
      key: 'permission',
      width: 110,
      render: (permission: PluginItem['permission']) => (
        <span
          className={`plugin-center__permission-tag plugin-center__permission-tag--table${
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
        const manageable = canManage?.(record) ?? true;
        return (
          <div className="plugin-center__table-actions">
            <Tooltip title={manageable ? undefined : '无管理权限'}>
              <Button
                type="link"
                size="small"
                disabled={!manageable}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpen?.(record);
                }}
              >
                查看
              </Button>
            </Tooltip>
            <Tooltip title={manageable ? undefined : '无管理权限'}>
              <Button
                type="link"
                size="small"
                danger={isOnline}
                disabled={!manageable}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleStatus?.(record);
                }}
              >
                {isOnline ? '下线' : '上线'}
              </Button>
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
      size="middle"
      columns={columns}
      dataSource={plugins}
      scroll={{ x: 1100 }}
      onRow={(record) => {
        const manageable = canManage?.(record) ?? true;
        return {
          onClick: () => manageable && onOpen?.(record),
          className: `plugin-center__table-row${
            manageable ? '' : ' plugin-center__table-row--readonly'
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
