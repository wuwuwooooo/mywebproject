import { useMemo, useState } from 'react';
import { Alert, Empty, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Host } from '../../data/mockHosts';
import {
  HOST_GROUP_TASK_STATUS_LABEL,
  countHostGroupTasks,
  type HostGroupTaskRow,
  type HostGroupTaskStatus,
} from '../../data/mockHostGroupTasks';
import { PipeDrawer, PipeTitle } from '../Shared/PipeDrawer';
import '../../styles/hostManagement.css';

interface HostTasksDrawerProps {
  /** 打开的主机；null = 关闭 */
  host: Host | null;
  /** 这台主机上的任务 */
  rows: HostGroupTaskRow[];
  onClose: () => void;
}

const STATUS_ORDER: HostGroupTaskStatus[] = ['queued', 'running', 'done'];

const RESULT_LABEL: Record<'success' | 'failed' | 'cancelled', string> = {
  success: '成功',
  failed: '失败',
  cancelled: '中止',
};

/**
 * 查看主机任务（抽屉，detail 档 680）。
 *
 * 与主机组任务抽屉**同一套版式与分段筛选**（用户口径：与主机组类似），
 * 差别只在作用域：这里只讲**一台机器**上跑过 / 跑着什么。
 *
 * 一个必须解释的差异：单机视图里「排队中」恒为 0。
 * 因为排队中的任务还没被调度到任何主机 —— 不是「这台机器没排队」，而是「还没轮到分给谁」。
 * 所以这一档不做成隐藏，而是在空态里直说原因，否则用户会以为机器坏了。
 */
export function HostTasksDrawer({ host, rows, onClose }: HostTasksDrawerProps) {
  const [statusFilter, setStatusFilter] = useState<HostGroupTaskStatus | 'all'>('running');

  const counts = useMemo(() => countHostGroupTasks(rows), [rows]);
  const filtered = useMemo(
    () => (statusFilter === 'all' ? rows : rows.filter((row) => row.status === statusFilter)),
    [rows, statusFilter],
  );

  const columns: ColumnsType<HostGroupTaskRow> = [
    {
      title: '流水线 / 任务',
      dataIndex: 'pipelineName',
      width: 240,
      render: (_, record) => (
        <div className="host-group-tasks__name-cell">
          <span className="host-group-tasks__pipeline" title={record.pipelineName}>
            {record.pipelineName}
          </span>
          <span className="host-group-tasks__task">
            #{record.runNumber} · {record.stageName} / {record.taskName}
          </span>
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 92,
      render: (status: HostGroupTaskStatus, record) => {
        if (status === 'done' && record.result) {
          return (
            <span className={`host-group-tasks__result host-group-tasks__result--${record.result}`}>
              {RESULT_LABEL[record.result]}
            </span>
          );
        }
        return (
          <span className={`host-group-tasks__status host-group-tasks__status--${status}`}>
            {HOST_GROUP_TASK_STATUS_LABEL[status]}
          </span>
        );
      },
    },
    {
      title: '开始时间',
      dataIndex: 'startedAt',
      width: 160,
      render: (startedAt: string) => <span className="host-group-tasks__time">{startedAt}</span>,
    },
    {
      title: '耗时',
      dataIndex: 'duration',
      width: 110,
      render: (duration: string) => <span className="host-group-tasks__time">{duration}</span>,
    },
    {
      title: '触发人',
      dataIndex: 'triggerUser',
      width: 100,
      ellipsis: true,
    },
  ];

  return (
    <PipeDrawer
      open={host != null}
      onClose={onClose}
      tier="detail"
      title={
        <PipeTitle
          title="主机任务"
          suffix={host ? `${host.name} · 单机` : undefined}
        />
      }
    >
      <div className="host-group-tasks">
        <div className="host-group-tasks__tabs">
          {STATUS_ORDER.map((status) => (
            <button
              key={status}
              type="button"
              className={`host-group-tasks__tab${
                statusFilter === status ? ' host-group-tasks__tab--active' : ''
              }`}
              onClick={() => setStatusFilter(status)}
            >
              {HOST_GROUP_TASK_STATUS_LABEL[status]}
              <span className="host-group-tasks__tab-count">{counts[status]}</span>
            </button>
          ))}
          <button
            type="button"
            className={`host-group-tasks__tab${
              statusFilter === 'all' ? ' host-group-tasks__tab--active' : ''
            }`}
            onClick={() => setStatusFilter('all')}
          >
            全部
            <span className="host-group-tasks__tab-count">{rows.length}</span>
          </button>
        </div>

        {/* 排队中恒为 0 是正常现象，不是故障：任务还没被派到主机 */}
        {statusFilter === 'queued' ? (
          <Alert
            type="info"
            showIcon
            message="排队中的任务还没有派到具体主机"
            description="它们正在等空闲节点，属于「待调度」；一旦被派到这台机器，就会出现在「运行中」。"
          />
        ) : null}

        <Table
          rowKey="key"
          size="middle"
          columns={columns}
          dataSource={filtered}
          className="host-group-tasks__table"
          pagination={
            filtered.length > 10
              ? {
                  pageSize: 10,
                  size: 'small',
                  showSizeChanger: false,
                  showTotal: (total) => `共 ${total} 条`,
                }
              : false
          }
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  statusFilter === 'queued'
                    ? '排队中的任务不落在具体主机上，这里为空是正常的'
                    : statusFilter === 'running'
                      ? rows.length === 0
                        ? '这台主机还没有跑过任务'
                        : '当前没有运行中的任务，切到「已完成」查看更多'
                      : `暂无${
                          statusFilter === 'all'
                            ? ''
                            : HOST_GROUP_TASK_STATUS_LABEL[statusFilter]
                        }任务`
                }
              />
            ),
          }}
          scroll={{ x: 702 }}
        />
      </div>
    </PipeDrawer>
  );
}
