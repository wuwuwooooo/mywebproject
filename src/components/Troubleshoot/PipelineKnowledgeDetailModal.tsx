import { Button, Modal, Space } from 'antd';
import {
  KNOWLEDGE_SOURCE_LABELS,
  KNOWLEDGE_STATUS_LABELS,
  isKnowledgeEditable,
  type PipelineKnowledgeRecord,
} from '../../data/pipelineKnowledgeStore';
import {
  formatKnowledgeReviewer,
  formatKnowledgeSubmitter,
} from '../../utils/troubleshootKnowledgeUtils';

interface PipelineKnowledgeDetailModalProps {
  item: PipelineKnowledgeRecord | null;
  processingId: string | null;
  onClose: () => void;
  onEdit?: (item: PipelineKnowledgeRecord) => void;
  onReview?: (item: PipelineKnowledgeRecord) => void;
  onDelete?: (item: PipelineKnowledgeRecord) => void;
}

export function PipelineKnowledgeDetailModal({
  item,
  processingId,
  onClose,
  onEdit,
  onReview,
  onDelete,
}: PipelineKnowledgeDetailModalProps) {
  const isPending = item?.status === 'pending_review';
  const isProcessing = Boolean(item && processingId === item.id);
  const editable = item ? isKnowledgeEditable(item) : false;

  return (
    <Modal
      title="知识明细"
      open={Boolean(item)}
      onCancel={onClose}
      footer={
        <Space>
          <Button onClick={onClose}>关闭</Button>
          {editable && onEdit && item && (
            <Button onClick={() => onEdit(item)}>{isPending ? '调整' : '编辑'}</Button>
          )}
          {editable && onDelete && item && (
            <Button danger onClick={() => onDelete(item)}>
              删除
            </Button>
          )}
          {isPending && onReview && item && (
            <Button type="primary" loading={isProcessing} onClick={() => onReview(item)}>
              审核
            </Button>
          )}
        </Space>
      }
      width={720}
      destroyOnClose
      className="ai-knowledge-audit__detail-modal"
    >
      {item && (
        <div className="ai-knowledge-audit__detail-body">
          <div className="ai-knowledge-audit__detail-summary">
            <div className="ai-knowledge-audit__detail-summary-title">{item.scenarioLabel}</div>
            <div className="ai-knowledge-audit__detail-meta">
              来源：{KNOWLEDGE_SOURCE_LABELS[item.sourceType]}
              {' · '}
              状态：{KNOWLEDGE_STATUS_LABELS[item.status]}
              {' · '}
              提交人：{formatKnowledgeSubmitter(item)}
              {item.submittedAt ? `（${item.submittedAt}）` : ''}
              {item.reviewedByName || item.reviewedByUsername
                ? ` · 审批人：${formatKnowledgeReviewer(item)}${item.reviewedAt ? `（${item.reviewedAt}）` : ''}`
                : ''}
            </div>
          </div>

          <div className="ai-knowledge-audit__detail-cards">
            <section className="ai-knowledge-audit__detail-card">
              <h4>问题描述</h4>
              <p>{item.oneLineDiagnosis}</p>
            </section>
            <section className="ai-knowledge-audit__detail-card">
              <h4>根因分析</h4>
              <p>{item.rootCause}</p>
            </section>
            <section className="ai-knowledge-audit__detail-card">
              <h4>解决方案</h4>
              <p>{item.fixGuide}</p>
            </section>
          </div>
        </div>
      )}
    </Modal>
  );
}
