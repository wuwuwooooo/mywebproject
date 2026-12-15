import { useMemo, useState } from 'react';
import { Button, Empty, Space, Table, Tabs, Tag, Tooltip, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { AuditOutlined } from '@ant-design/icons';
import { PageContainer } from '../../layouts/PageContainer';
import { useSider } from '../../layouts/siderContext';
import {
  CURRENT_APPROVER,
  examineTypeLabel,
  filterByView,
  haveIReviewed,
  isMyApproval,
  isMyTurn,
  MOCK_APPROVAL_TICKETS,
  type ApprovalTicket,
  type ApprovalViewKey,
} from '../../data/mockApprovals';
import {
  ApprovalDecisionModal,
  type ApprovalDecisionPayload,
} from './ApprovalDecisionModal';
import '../../styles/approvalTodo.css';
import { PipeDrawer } from '../Shared/PipeDrawer';

/**
 * 审批待办（iPipe-16744 原型）。
 *
 * ★ 这页在产品里**已经存在**（《Pipe 功能清单》5.4.7 / 2024-07-25），
 *   本需求不改它的交互；把它在原型里补出来，是为了给「接口按审批单维度给数据」
 *   一个实物对照——接口的四个视图口径与这页的四个页签完全一致。
 */
export function ApprovalTodoPage() {
  const { collapsed, toggleCollapsed } = useSider();
  const [tickets, setTickets] = useState<ApprovalTicket[]>(MOCK_APPROVAL_TICKETS);
  const [view, setView] = useState<ApprovalViewKey>('pending');
  const [detail, setDetail] = useState<ApprovalTicket | null>(null);
  const [deciding, setDeciding] = useState<ApprovalTicket | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const counts = useMemo(
    () => ({
      all: filterByView(tickets, 'all').length,
      created: filterByView(tickets, 'created').length,
      pending: filterByView(tickets, 'pending').length,
      reviewed: filterByView(tickets, 'reviewed').length,
    }),
    [tickets],
  );

  const rows = useMemo(() => filterByView(tickets, view), [tickets, view]);

  /**
   * 审批落库（原型本地模拟）。
   * 口径按已确认的产品规则：
   *   - 任一审批人驳回 → 立即驳回（卡位任务失败、运行随之结束），不再等其他审批人；
   *   - 或签：任一人通过即整单通过；
   *   - 会签：全部通过才整单通过，否则仍为待审批。
   */
  const applyDecision = (payload: ApprovalDecisionPayload) => {
    setTickets((prev) =>
      prev.map((ticket) => {
        if (ticket.id !== payload.ticketId) return ticket;
        const decidedAt = '2026-12-03 10:31:05';
        const steps = ticket.steps.map((step) =>
          step.userId === CURRENT_APPROVER.userId
            ? {
                ...step,
                conclusion: payload.conclusion,
                decidedAt,
                comment: payload.comment || undefined,
              }
            : step,
        );
        let status = ticket.status;
        if (payload.conclusion === 'fail') {
          status = 'rejected';
        } else if (ticket.examineType === 'any') {
          status = 'approved';
        } else {
          status = steps.every((step) => step.conclusion === 'pass') ? 'approved' : 'pending';
        }
        return { ...ticket, steps, status, values: { ...ticket.values, ...payload.values } };
      }),
    );
    const verb = payload.conclusion === 'pass' ? '通过' : '驳回';
    message.success(
      payload.conclusion === 'pass'
        ? `已${verb} ${payload.ticketId}；接口场景下平台将据此继续或结束该次运行。`
        : `已${verb} ${payload.ticketId}；卡位任务失败，运行随之结束。`,
    );
    setDeciding(null);
    setDetail(null);
  };

  const columns: ColumnsType<ApprovalTicket> = [
    {
      title: '审批单号',
      dataIndex: 'id',
      width: 168,
      render: (value: string, record) => (
        <button
          type="button"
          className="approval-table__id"
          onClick={() => setDetail(record)}
        >
          {value}
        </button>
      ),
    },
    {
      title: '流水线',
      dataIndex: 'pipelineName',
      render: (value: string, record) => (
        <div className="approval-table__pipeline">
          <span className="approval-table__pipeline-name">{value}</span>
          <span className="approval-table__pipeline-sub">
            #{record.runNumber} · {record.groupName}
          </span>
        </div>
      ),
    },
    { title: '卡位任务', dataIndex: 'gateTask', width: 180 },
    { title: '触发人', dataIndex: 'triggerUser', width: 100 },
    { title: '提交时间', dataIndex: 'createdAt', width: 168 },
    {
      title: '审批方式',
      dataIndex: 'examineType',
      width: 132,
      render: (value: ApprovalTicket['examineType']) => (
        <span className="approval-table__examine">{examineTypeLabel(value)}</span>
      ),
    },
    {
      title: '审批进度',
      key: 'progress',
      width: 168,
      render: (_, record) => {
        const done = record.steps.filter((step) => step.conclusion !== 'pending').length;
        return (
          <span className="approval-table__progress">
            <span className="approval-table__progress-num">
              {done}/{record.steps.length}
            </span>
            <span className="approval-table__progress-names">
              {record.steps
                .map((step) => (step.conclusion === 'pending' ? `${step.nickname}(待)` : step.nickname))
                .join('、')}
            </span>
          </span>
        );
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (value: ApprovalTicket['status']) => {
        const map = {
          pending: { label: '待审批', cls: 'is-pending' },
          approved: { label: '已通过', cls: 'is-approved' },
          rejected: { label: '已驳回', cls: 'is-rejected' },
        } as const;
        return (
          <Tag className={`approval-status ${map[value].cls}`} bordered={false}>
            {map[value].label}
          </Tag>
        );
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 116,
      render: (_, record) => {
        const canDecide = record.status === 'pending' && isMyTurn(record);
        const reason =
          record.status !== 'pending'
            ? '该审批单已结束'
            : !isMyApproval(record)
              ? '你不是这条审批单的审批人，无权审批'
              : haveIReviewed(record)
                ? '你已经就这条审批单提交过结论'
                : '';
        return (
          <Space size={4}>
            <Tooltip title={reason}>
              <span>
                <Button
                  type="link"
                  size="small"
                  disabled={!canDecide}
                  onClick={() => setDeciding(record)}
                >
                  审批
                </Button>
              </span>
            </Tooltip>
            <Button type="link" size="small" onClick={() => setDetail(record)}>
              详情
            </Button>
          </Space>
        );
      },
    },
  ];

  return (
    <PageContainer
      title="审批待办"
      collapsed={collapsed}
      onToggleSider={toggleCollapsed}
      helpStorageKey="help:审批待办"
      helpContent={
        <div>
          集中查看流水线人工卡位的审批单：<b>全部 / 我发起 / 待我审核 / 已审核</b> 四个视角，
          支持审批通过、驳回与填写审批意见。
          <div style={{ marginTop: 6 }}>
            iPipe-16744 的接口沿用这组维度与动作——集成方在自有系统里看到的就是这页的数据。
          </div>
        </div>
      }
      extra={
        <Tooltip
          title={
            selectedIds.length === 0
              ? '先勾选待审批的审批单'
              : `已选 ${selectedIds.length} 条`
          }
        >
          <span>
            <Button
              size="small"
              disabled={selectedIds.length === 0}
              onClick={() => message.info('演示：批量审批走同一条审批能力，逐条提交结论')}
            >
              批量审批
            </Button>
          </span>
        </Tooltip>
      }
    >
      <Tabs
        size="small"
        activeKey={view}
        onChange={(key) => setView(key as ApprovalViewKey)}
        items={[
          { key: 'all', label: `全部（${counts.all}）` },
          { key: 'created', label: `我发起（${counts.created}）` },
          { key: 'pending', label: `待我审核（${counts.pending}）` },
          { key: 'reviewed', label: `已审核（${counts.reviewed}）` },
        ]}
      />

      <Table
        rowKey="id"
        size="middle"
        className="approval-table"
        columns={columns}
        dataSource={rows}
        pagination={false}
        rowSelection={{
          selectedRowKeys: selectedIds,
          onChange: (keys) => setSelectedIds(keys as string[]),
          getCheckboxProps: (record) => ({
            disabled: !(record.status === 'pending' && isMyTurn(record)),
          }),
        }}
        locale={{
          emptyText: (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="该视角下暂无审批单" />
          ),
        }}
      />

      {/* 详情抽屉：保持列表上下文，不跳页 */}
      <PipeDrawer
        open={detail !== null}
        onClose={() => setDetail(null)}
        tier="detail"
        title={
          <span className="approval-drawer__title">
            <AuditOutlined /> 审批单 {detail?.id}
          </span>
        }
        extra={
          detail && (
            <Button
              type="primary"
              size="small"
              disabled={!(detail.status === 'pending' && isMyTurn(detail))}
              onClick={() => setDeciding(detail)}
            >
              审批
            </Button>
          )
        }
      >
        {detail && (
          <div className="approval-drawer">
            <div className="approval-drawer__object">
              <div className="approval-drawer__row">
                <span className="approval-drawer__key">流水线</span>
                <span className="approval-drawer__value">
                  {detail.pipelineName}
                  <span className="approval-drawer__sub">
                    #{detail.runNumber} · {detail.groupName}
                  </span>
                </span>
              </div>
              <div className="approval-drawer__row">
                <span className="approval-drawer__key">卡位任务</span>
                <span className="approval-drawer__value">{detail.gateTask}</span>
              </div>
              <div className="approval-drawer__row">
                <span className="approval-drawer__key">触发人</span>
                <span className="approval-drawer__value">{detail.triggerUser}</span>
              </div>
              <div className="approval-drawer__row">
                <span className="approval-drawer__key">提交时间</span>
                <span className="approval-drawer__value">{detail.createdAt}</span>
              </div>
              <div className="approval-drawer__row">
                <span className="approval-drawer__key">审批方式</span>
                <span className="approval-drawer__value">
                  {examineTypeLabel(detail.examineType)}
                </span>
              </div>
              <div className="approval-drawer__row">
                <span className="approval-drawer__key">结论参数</span>
                <span className="approval-drawer__value approval-drawer__value--mono">
                  {detail.resultParam}
                </span>
              </div>
            </div>

            <div className="approval-drawer__section-title">审批进度（会签按提交顺序）</div>
            {detail.steps.map((step) => (
              <div key={step.userId} className="approval-drawer__step">
                <span className="approval-drawer__step-name">{step.nickname}</span>
                <span className="approval-drawer__step-dept">{step.department}</span>
                <span
                  className={
                    step.conclusion === 'pass'
                      ? 'approval-drawer__step-conclusion is-pass'
                      : step.conclusion === 'fail'
                        ? 'approval-drawer__step-conclusion is-fail'
                        : 'approval-drawer__step-conclusion is-pending'
                  }
                >
                  {step.conclusion === 'pass' ? '通过' : step.conclusion === 'fail' ? '驳回' : '待审批'}
                </span>
                {step.decidedAt && (
                  <span className="approval-drawer__step-time">{step.decidedAt}</span>
                )}
                {step.comment && (
                  <div className="approval-drawer__step-comment">{step.comment}</div>
                )}
              </div>
            ))}

            <div className="approval-drawer__section-title">审批弹窗内容</div>
            {detail.fields.map((field) => (
              <div key={field.name} className="approval-drawer__field">
                <span className="approval-drawer__field-label">
                  {field.required && <span className="approval-drawer__required">*</span>}
                  {field.label}
                </span>
                <span className="approval-drawer__field-value">
                  {detail.values?.[field.name] ?? '—'}
                </span>
              </div>
            ))}
          </div>
        )}
      </PipeDrawer>

      <ApprovalDecisionModal
        ticket={deciding}
        open={deciding !== null}
        onClose={() => setDeciding(null)}
        onSubmit={applyDecision}
      />
    </PageContainer>
  );
}
