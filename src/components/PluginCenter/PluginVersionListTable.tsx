import { Button, Dropdown, Table } from 'antd';
import type { MenuProps } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { MoreOutlined } from '@ant-design/icons';
import type { PluginItem } from '../../data/mockPlugins';
import type { PluginVersionItem, PluginVersionStatus } from '../../data/mockPluginVersions';
import {
  PLUGIN_VERSION_RUNTIME_LABELS,
  PLUGIN_VERSION_STATUS_LABELS,
} from '../../data/mockPluginVersions';
import { formatPluginActivityTime } from '../../utils/pluginUtils';
import { formatUsernameLabel } from '../../utils/pluginPermissionUtils';

interface PluginVersionListTableProps {
  plugin: PluginItem;
  versions: PluginVersionItem[];
  auditEnabled: boolean;
  onConfigure: (version: PluginVersionItem) => void;
  onCopy: (version: PluginVersionItem) => void;
  onDelete: (version: PluginVersionItem) => void;
  onPublish: (version: PluginVersionItem) => void;
  onUnpublish: (version: PluginVersionItem) => void;
  onSubmitReview: (version: PluginVersionItem) => void;
  onWithdrawReview: (version: PluginVersionItem) => void;
  onResubmitReview: (version: PluginVersionItem) => void;
}

function getStatusTagClass(status: PluginVersionStatus): string {
  switch (status) {
    case 'published':
      return 'plugin-center__version-status-tag--published';
    case 'reviewing':
      return 'plugin-center__version-status-tag--reviewing';
    case 'rejected':
      return 'plugin-center__version-status-tag--rejected';
    default:
      return 'plugin-center__version-status-tag--unpublished';
  }
}

function buildMoreMenuItems(
  record: PluginVersionItem,
  auditEnabled: boolean,
  handlers: Omit<PluginVersionListTableProps, 'plugin' | 'versions' | 'auditEnabled'>,
): MenuProps['items'] {
  const items: NonNullable<MenuProps['items']> = [];

  const push = (key: string, label: string, onClick: () => void, danger = false) => {
    items.push({ key, label, danger, onClick: ({ domEvent }) => { domEvent.stopPropagation(); onClick(); } });
  };

  switch (record.status) {
    case 'unpublished':
      push('copy', '复制', () => handlers.onCopy(record));
      push('delete', '删除', () => handlers.onDelete(record), true);
      if (auditEnabled) {
        push('submit', '提交审核', () => handlers.onSubmitReview(record));
      } else {
        push('publish', '发布', () => handlers.onPublish(record));
      }
      break;
    case 'reviewing':
      push('withdraw', '撤回审核', () => handlers.onWithdrawReview(record));
      break;
    case 'rejected':
      push('copy', '复制', () => handlers.onCopy(record));
      push('delete', '删除', () => handlers.onDelete(record), true);
      if (auditEnabled) {
        push('resubmit', '重新提交审核', () => handlers.onResubmitReview(record));
      } else {
        push('publish', '发布', () => handlers.onPublish(record));
      }
      break;
    case 'published':
      push('copy', '复制', () => handlers.onCopy(record));
      push('unpublish', '取消发布', () => handlers.onUnpublish(record), true);
      break;
    default:
      break;
  }

  return items;
}

export function PluginVersionListTable({
  plugin,
  versions,
  auditEnabled,
  ...handlers
}: PluginVersionListTableProps) {
  const columns: ColumnsType<PluginVersionItem> = [
    {
      title: '版本号',
      dataIndex: 'version',
      key: 'version',
      width: 120,
      render: (version: string, record) => (
        <Button
          type="link"
          className="plugin-center__version-link"
          onClick={() => handlers.onConfigure(record)}
        >
          v{version}
        </Button>
      ),
    },
    {
      title: '运行环境',
      dataIndex: 'runtime',
      key: 'runtime',
      width: 130,
      render: (runtime: PluginVersionItem['runtime']) => (
        <span className="plugin-center__runtime-tag">
          {PLUGIN_VERSION_RUNTIME_LABELS[runtime]}
        </span>
      ),
    },
    {
      title: '所有者',
      key: 'owner',
      width: 200,
      ellipsis: true,
      render: (_, record) => (
        <span title={`${record.updatedBy} (${formatUsernameLabel(plugin.developer)})`}>
          {record.updatedBy} ({formatUsernameLabel(plugin.developer)})
        </span>
      ),
    },
    {
      title: '最后一次更新',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 180,
      render: (time: string) => formatPluginActivityTime(time),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: PluginVersionStatus) => (
        <span className={`plugin-center__version-status-tag ${getStatusTagClass(status)}`}>
          {PLUGIN_VERSION_STATUS_LABELS[status]}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      fixed: 'right',
      align: 'right',
      render: (_, record) => {
        const menuItems = buildMoreMenuItems(record, auditEnabled, handlers);
        return (
          <div className="plugin-center__version-actions">
            <Button type="link" size="small" onClick={() => handlers.onConfigure(record)}>
              配置
            </Button>
            {menuItems && menuItems.length > 0 && (
              <Dropdown menu={{ items: menuItems }} trigger={['click']}>
                <Button
                  type="text"
                  size="small"
                  className="plugin-center__version-more"
                  icon={<MoreOutlined />}
                  onClick={(e) => e.stopPropagation()}
                />
              </Dropdown>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Table<PluginVersionItem>
      className="plugin-center__table plugin-center__version-table"
      rowKey="id"
      size="middle"
      columns={columns}
      dataSource={versions}
      pagination={false}
    />
  );
}
