import { useMemo, useState } from 'react';
import { Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import {
  POOL_TASK_STATUS_LABEL,
  type PoolTask,
  type PoolTaskStatus,
} from '../../data/mockPoolTasks';
import { getPoolTaskStats, getTasksByStatus } from '../../utils/poolTaskUtils';
import { HostTabs } from './HostTabs';

interface PoolTaskPanelProps {
  poolId: string;
}

const STATUS_ICON: Record<PoolTaskStatus, React.ReactNode> = {
  queued: <ClockCircleOutlined style={{ color: '#faad14' }} />,
  running: <LoadingOutlined style={{ color: 'var(--pipe-primary)' }} />,
  completed: <CheckCircleOutlined style={{ color: 'var(--pipe-success)' }} />,
};

const STATUS_TAG_COLOR: Record<PoolTaskStatus, string> = {
  queued: 'warning',
  running: 'processing',
  completed: 'success',
};

export function PoolTaskPanel({ poolId }: PoolTaskPanelProps) {
  const [activeStatus, setActiveStatus] = useState<PoolTaskStatus>('queued');

  const taskStats = useMemo(() => getPoolTaskStats(poolId), [poolId]);

  const tasks = useMemo(
    () => getTasksByStatus(poolId, activeStatus),
    [poolId, activeStatus],
  );

  const statusTabs = [
    { key: 'queued', label: '排队中', count: taskStats.queued },
    { key: 'running', label: '运行中', count: taskStats.running },
    { key: 'completed', label: '已完成', count: taskStats.completed },
  ];

  const columns: ColumnsType<PoolTask> = [
    {
      title: '流水线名称',
      dataIndex: 'pipelineName',
      key: 'pipelineName',
      width: 180,
      render: (name: string) => <span style={{ fontWeight: 500 }}>{name}</span>,
    },
    {
      title: '构建编号',
      dataIndex: 'buildNumber',
      key: 'buildNumber',
      width: 100,
      render: (num: number) => <span style={{ color: 'var(--pipe-text-secondary)' }}>#{num}</span>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: PoolTaskStatus) => (
        <Tag icon={STATUS_ICON[status]} color={STATUS_TAG_COLOR[status]}>
          {POOL_TASK_STATUS_LABEL[status]}
        </Tag>
      ),
    },
    {
      title: '当前阶段',
      dataIndex: 'stage',
      key: 'stage',
      width: 120,
    },
    {
      title: '执行主机',
      dataIndex: 'hostName',
      key: 'hostName',
      width: 150,
      render: (hostName?: string) =>
        hostName ? (
          hostName
        ) : (
          <span style={{ color: 'var(--pipe-text-tertiary)' }}>待分配</span>
        ),
    },
    {
      title: '触发人',
      dataIndex: 'triggerBy',
      key: 'triggerBy',
      width: 100,
    },
    {
      title: '入队时间',
      dataIndex: 'queuedAt',
      key: 'queuedAt',
      width: 160,
      render: (time: string) => (
        <span style={{ color: 'var(--pipe-text-secondary)', fontSize: 13 }}>{time}</span>
      ),
    },
    {
      title: activeStatus === 'completed' ? '完成时间' : '耗时',
      key: 'timeInfo',
      width: 160,
      render: (_: unknown, record: PoolTask) => {
        if (record.status === 'completed' && record.completedAt) {
          return (
            <span style={{ color: 'var(--pipe-text-secondary)', fontSize: 13 }}>
              {record.completedAt}
            </span>
          );
        }
        if (record.duration) {
          return <span>{record.duration}</span>;
        }
        return <span style={{ color: 'var(--pipe-text-tertiary)' }}>—</span>;
      },
    },
  ];

  return (
    <div className="host-management__task-page">
      <HostTabs
        activeKey={activeStatus}
        onChange={(key) => setActiveStatus(key as PoolTaskStatus)}
        tabs={statusTabs}
      />

      <div className="host-management__task-table-wrap host-management__task-table-wrap--page">
        <Table<PoolTask>
          rowKey="id"
          columns={columns}
          dataSource={tasks}
          pagination={false}
          size="middle"
          locale={{ emptyText: `暂无${POOL_TASK_STATUS_LABEL[activeStatus]}任务` }}
          scroll={{ x: 980 }}
        />
      </div>
    </div>
  );
}
