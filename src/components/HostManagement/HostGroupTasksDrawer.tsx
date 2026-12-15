import { useMemo, useState } from 'react';
import { Empty, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { HostGroup } from '../../data/mockHosts';
import {
  HOST_GROUP_TASK_STATUS_LABEL,
  countHostGroupTasks,
  type HostGroupTaskRow,
  type HostGroupTaskStatus,
} from '../../data/mockHostGroupTasks';
import { PipeDrawer, PipeTitle } from '../Shared/PipeDrawer';
import '../../styles/hostManagement.css';

interface HostGroupTasksDrawerProps {
  /** 打开的分组；null = 关闭 */
  group: HostGroup | null;
  /** 该分组（含全部子分组）上的任务 */
  rows: HostGroupTaskRow[];
  onClose: () => void;
}

const STATUS_ORDER: HostGroupTaskStatus[] = ['queued', 'running', 'done'];

/* 结果标签：成功绿 / 失败红 / 中止灰。未结束的任务不出现这一格内容 */
const RESULT_LABEL: Record<'success' | 'failed' | 'cancelled', string> = {
  success: '成功',
  failed: '失败',
  cancelled: '中止',
};

/**
 * 查看主机组任务（抽屉）—— 回答「这一组机器现在在忙什么」。
 *
 * 为什么是抽屉而不是弹窗：这是一次**只读排查**，用户点开看几条之后还要回到列表里
 * 接着纳管 / 删主机，不该被中断流程（v7.0「看详情用抽屉」，走 detail 档不带蒙层）。
 *
 * 三个维度做成抽屉顶部的分段筛选而不是三个页签：页签在视觉上把「排队中 / 运行中 /
 * 已完成」说成三件互斥的事，实际它们是同一批任务的三种状态，切着看才是用户的动线。
 * 常态停在「运行中」——打开这个抽屉的人，九成是在问「现在跑着什么」。
 *
 * 口径：
 *   · 一行 = 一个流水线任务（不是一次运行），同一次运行的多个任务会落在不同主机上；
 *   · 排队中的任务**还没有派到主机**，主机列显示「待调度」，不编一个假主机名；
 *   · 计数带上当前分组的子树汇总（父组点进来能看到子组机器上的任务）。
 */
export function HostGroupTasksDrawer({ group, rows, onClose }: HostGroupTasksDrawerProps) {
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
      width: 220,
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
      title: '主机',
      dataIndex: 'hostName',
      width: 150,
      render: (hostName: string) =>
        hostName ? (
          <span className="host-group-tasks__host">{hostName}</span>
        ) : (
          <span className="host-group-tasks__muted">待调度</span>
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
      /* 排队中的任务还没开始，这一列对本行无意义；标题按实际语义写「开始时间」，
         排队行给「—」而不是编一个时间 */
      title: '开始时间',
      dataIndex: 'startedAt',
      width: 160,
      render: (startedAt: string) => <span className="host-group-tasks__time">{startedAt}</span>,
    },
    {
      /* 同一列两种读法：运行中/已完成是「耗时」，排队中是「已等待」——标题把两义都写出来，
         免得用户看到排队行的「已等待 3 分」以为它已经跑了 3 分钟 */
      title: '耗时 / 已等待',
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
      open={group != null}
      onClose={onClose}
      tier="detail"
      title={
        <PipeTitle
          title="主机组任务"
          suffix={group ? `${group.name} · 含子分组` : undefined}
        />
      }
    >
      <div className="host-group-tasks">
        {/* 分段筛选用 antd 的 Segmented 语义（本文件自绘，避免与页内其他分段控件样式打架） */}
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
                  rows.length === 0
                    ? '该分组下暂无任务：主机都空闲着'
                    : statusFilter === 'running'
                      ? '当前没有运行中的任务，切到「排队中」或「已完成」查看更多'
                      : `暂无${
                          statusFilter === 'all'
                            ? ''
                            : HOST_GROUP_TASK_STATUS_LABEL[statusFilter]
                        }任务`
                }
              />
            ),
          }}
          scroll={{ x: 832 }}
        />
      </div>
    </PipeDrawer>
  );
}
