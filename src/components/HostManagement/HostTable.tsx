import { Table, Tooltip } from 'antd';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import { SettingOutlined } from '@ant-design/icons';
import { HOST_ENVIRONMENT_LABEL, type Host } from '../../data/mockHosts';

interface HostTableProps {
  hosts: Host[];
  selectedRowKeys: React.Key[];
  onSelectChange: (keys: React.Key[]) => void;
  pagination: TablePaginationConfig;
  onPaginationChange: (page: number, pageSize: number) => void;
}

export function HostTable({
  hosts,
  selectedRowKeys,
  onSelectChange,
  pagination,
  onPaginationChange,
}: HostTableProps) {
  const columns: ColumnsType<Host> = [
    {
      title: '主机名称',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      render: (name: string, record) => (
        <div className="host-management__host-name">
          <span
            className={`host-management__status-dot host-management__status-dot--${
              record.online ? 'online' : 'offline'
            }`}
          />
          <span>{name}</span>
        </div>
      ),
    },
    {
      title: '主机ID',
      dataIndex: 'id',
      key: 'id',
      width: 280,
      ellipsis: true,
      render: (id: string) => (
        <span style={{ color: 'var(--pipe-text-secondary)', fontSize: 13 }}>{id}</span>
      ),
    },
    {
      title: '运行任务',
      key: 'tasks',
      width: 100,
      render: (_, record) => (
        <Tooltip title={`最大并发 ${record.maxConcurrency}`}>
          <span>
            {record.runningTasks}
            <span style={{ color: 'var(--pipe-text-tertiary)' }}> / {record.maxConcurrency}</span>
          </span>
        </Tooltip>
      ),
    },
    {
      title: '所属主机组',
      dataIndex: 'groupName',
      key: 'groupName',
      width: 150,
      ellipsis: true,
    },
    {
      title: '所属环境',
      dataIndex: 'environment',
      key: 'environment',
      width: 100,
      render: (environment: Host['environment']) => HOST_ENVIRONMENT_LABEL[environment],
    },
    {
      title: '操作系统',
      dataIndex: 'os',
      key: 'os',
      ellipsis: true,
      width: 180,
    },
    {
      title: (
        <span>
          操作
          <SettingOutlined style={{ marginLeft: 8, color: 'var(--pipe-text-tertiary)' }} />
        </span>
      ),
      key: 'action',
      width: 120,
      fixed: 'right',
      render: () => (
        <span>
          <span className="host-management__action-link">管理</span>
          <span className="host-management__action-delete">删除</span>
        </span>
      ),
    },
  ];

  return (
    <Table<Host>
      rowKey="id"
      columns={columns}
      dataSource={hosts}
      rowSelection={{
        selectedRowKeys,
        onChange: onSelectChange,
      }}
      pagination={{
        ...pagination,
        showSizeChanger: true,
        showQuickJumper: true,
        pageSizeOptions: ['10', '20', '50'],
        locale: { items_per_page: '条/页', jump_to: '跳至', page: '页' },
        onChange: onPaginationChange,
      }}
      size="middle"
      scroll={{ x: 1000 }}
    />
  );
}
