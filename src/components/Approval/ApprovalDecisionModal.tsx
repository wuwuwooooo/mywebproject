import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Input, Modal, Select, Space, Switch, Tag, Tooltip } from 'antd';
import { AuditOutlined, CheckCircleFilled, CloseCircleFilled, ClockCircleFilled } from '@ant-design/icons';
import {
  CURRENT_APPROVER,
  examineTypeLabel,
  isMyTurn,
  type ApprovalFieldSpec,
  type ApprovalTicket,
} from '../../data/mockApprovals';
import '../../styles/approvalTodo.css';

/** 一次审批提交：结论 + 审批意见 + 审批弹窗字段值 */
export interface ApprovalDecisionPayload {
  ticketId: string;
  conclusion: 'pass' | 'fail';
  comment: string;
  values: Record<string, string>;
}

interface ApprovalDecisionModalProps {
  ticket: ApprovalTicket | null;
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: ApprovalDecisionPayload) => void;
}

function StepTag({ conclusion }: { conclusion: 'pending' | 'pass' | 'fail' }) {
  if (conclusion === 'pass') {
    return (
      <Tag className="approval-step__tag approval-step__tag--pass" bordered={false}>
        <CheckCircleFilled /> 通过
      </Tag>
    );
  }
  if (conclusion === 'fail') {
    return (
      <Tag className="approval-step__tag approval-step__tag--fail" bordered={false}>
        <CloseCircleFilled /> 驳回
      </Tag>
    );
  }
  return (
    <Tag className="approval-step__tag approval-step__tag--pending" bordered={false}>
      <ClockCircleFilled /> 待审批
    </Tag>
  );
}

/** 审批弹窗字段：控件形态由字段配置决定，选择类字段的候选值同样由配置给出 */
function FieldControl({
  field,
  value,
  onChange,
}: {
  field: ApprovalFieldSpec;
  value: string;
  onChange: (next: string) => void;
}) {
  if (field.control === 'switch') {
    return (
      <Switch
        size="small"
        checked={value === 'true'}
        onChange={(checked) => onChange(String(checked))}
      />
    );
  }
  if (field.control === 'select') {
    return (
      <Select
        size="middle"
        style={{ width: '100%' }}
        placeholder={field.placeholder}
        value={value || undefined}
        onChange={onChange}
        options={field.options}
      />
    );
  }
  return (
    <Input.TextArea
      rows={3}
      placeholder={field.placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/**
 * 人工卡位审批弹窗（iPipe-16744 原型）。
 *
 * 页面侧与运行侧共用同一个组件：需求要求「接口审批行为与页面审批一致」，
 * 因此两边必须是同一份字段与同一套校验，不能各写一份。
 */
export function ApprovalDecisionModal({
  ticket,
  open,
  onClose,
  onSubmit,
}: ApprovalDecisionModalProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [comment, setComment] = useState('');

  /** 换审批单就重置表单，避免上一张单的填写内容串到下一张 */
  useEffect(() => {
    if (!open) return;
    setValues({});
    setComment('');
  }, [open, ticket?.id]);

  const myTurn = ticket ? isMyTurn(ticket) : false;

  /** 通过前置校验：必填的弹窗字段都要有值（接口侧是同一套校验，见方案边界） */
  const requiredFields = useMemo(
    () => (ticket ? ticket.fields.filter((field) => field.required) : []),
    [ticket],
  );
  const missing = requiredFields.filter((field) => !values[field.name]);

  if (!ticket) return null;

  const submit = (conclusion: 'pass' | 'fail') => {
    onSubmit({ ticketId: ticket.id, conclusion, comment, values });
  };

  return (
    <Modal centered
      open={open}
      onCancel={onClose}
      width={600}
      title={
        <span className="approval-modal__title">
          <AuditOutlined /> 人工卡位审批
        </span>
      }
      footer={
        <Space>
          <Button onClick={onClose}>取消</Button>
          <Tooltip title={myTurn ? '' : '你不是这条审批单的待审审批人，无权审批'}>
            <Button danger disabled={!myTurn} onClick={() => submit('fail')}>
              驳回
            </Button>
          </Tooltip>
          <Tooltip
            title={
              !myTurn
                ? '你不是这条审批单的待审审批人，无权审批'
                : missing.length > 0
                  ? `请先填写：${missing.map((field) => field.label).join('、')}`
                  : ''
            }
          >
            <Button type="primary" disabled={!myTurn || missing.length > 0} onClick={() => submit('pass')}>
              通过
            </Button>
          </Tooltip>
        </Space>
      }
    >
      {/* 卡位对象：先说清「在审谁」，再说「审什么」 */}
      <div className="approval-modal__object">
        <div className="approval-modal__object-row">
          <span className="approval-modal__object-key">流水线</span>
          <span className="approval-modal__object-value">
            {ticket.pipelineName}
            <span className="approval-modal__object-sub">
              #{ticket.runNumber} · {ticket.groupName}
            </span>
          </span>
        </div>
        <div className="approval-modal__object-row">
          <span className="approval-modal__object-key">卡位任务</span>
          <span className="approval-modal__object-value">{ticket.gateTask}</span>
        </div>
        <div className="approval-modal__object-row">
          <span className="approval-modal__object-key">审批单号</span>
          <span className="approval-modal__object-value approval-modal__object-value--mono">
            {ticket.id}
          </span>
        </div>
      </div>

      {!myTurn && (
        <Alert
          type="warning"
          showIcon
          className="approval-modal__alert"
          title="你无权审批这条审批单"
          description={
            ticket.steps.some((step) => step.userId === CURRENT_APPROVER.userId)
              ? '你已经就这条审批单提交过结论，同一审批人不能重复审批。'
              : '审批人由卡位的「人工审批」组件配置决定；当前登录用户不在该卡位的审批人列表中。'
          }
        />
      )}

      {/* 审批进度：会签场景必须能看出「还差谁」 */}
      <div className="approval-modal__section">
        <div className="approval-modal__section-head">
          <span className="approval-modal__section-title">审批进度</span>
          <Tag className="approval-modal__examine-tag" bordered={false}>
            {examineTypeLabel(ticket.examineType)}
          </Tag>
        </div>
        <div className="approval-step-list">
          {ticket.steps.map((step) => (
            <div key={step.userId} className="approval-step">
              <span className="approval-step__order" aria-hidden />
              <div className="approval-step__main">
                <div className="approval-step__head">
                  <span className="approval-step__name">{step.nickname}</span>
                  <span className="approval-step__dept">{step.department}</span>
                  <StepTag conclusion={step.conclusion} />
                </div>
                {step.comment && <div className="approval-step__comment">{step.comment}</div>}
                {step.decidedAt && (
                  <div className="approval-step__time">{step.decidedAt}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 待填字段：由本次卡位的「审批弹窗」配置决定 */}
      <div className="approval-modal__section">
        <div className="approval-modal__section-head">
          <span className="approval-modal__section-title">审批弹窗内容</span>
          <span className="approval-modal__section-hint">
            由插件「人工审批」组件的审批弹窗配置决定
          </span>
        </div>
        <div className="approval-form">
          {ticket.fields.map((field) => {
            if (field.name.endsWith('_comment')) return null; // 审批意见在底部单独放
            return (
              <div key={field.name} className="approval-form__row">
                <label className="approval-form__label">
                  {field.required && <span className="approval-form__required">*</span>}
                  {field.label}
                </label>
                <div className="approval-form__control">
                  <FieldControl
                    field={field}
                    value={values[field.name] ?? ''}
                    onChange={(next) => setValues((prev) => ({ ...prev, [field.name]: next }))}
                  />
                  {field.description && (
                    <div className="approval-form__desc">{field.description}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="approval-modal__section">
        <div className="approval-modal__section-head">
          <span className="approval-modal__section-title">审批意见</span>
        </div>
        <Input.TextArea
          rows={3}
          placeholder="填写审批意见（选填）"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </div>
    </Modal>
  );
}
