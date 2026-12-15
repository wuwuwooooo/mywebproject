import { Button } from 'antd';
import { PipeDrawer } from '../Shared/PipeDrawer';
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

interface PipelineKnowledgeDetailDrawerProps {
  item: PipelineKnowledgeRecord | null;
  processingId: string | null;
  onClose: () => void;
  onEdit?: (item: PipelineKnowledgeRecord) => void;
  onReview?: (item: PipelineKnowledgeRecord) => void;
  onDelete?: (item: PipelineKnowledgeRecord) => void;
}

/**
 * 知识明细抽屉（宽 680，详情档位）。
 *
 * 承载力口径变更（2026-12-10，判定树见 Shared/pipeContainers.ts）：
 *   原来用弹窗（720）承载，违反「详情查看用抽屉」——弹窗会中断当前流程、蒙层压住列表，
 *   而这里恰恰是「在审核列表里逐条看知识、看完继续审下一条」的动线，
 *   看完必须回到列表原位置（含筛选与翻页），所以改用抽屉。
 *
 * 能力逐项保留：关闭 / 调整（待审）/ 编辑 / 删除 / 审核，一个不少。
 */
export function PipelineKnowledgeDetailDrawer({
  item,
  processingId,
  onClose,
  onEdit,
  onReview,
  onDelete,
}: PipelineKnowledgeDetailDrawerProps) {
  const isPending = item?.status === 'pending_review';
  const isProcessing = Boolean(item && processingId === item.id);
  const editable = item ? isKnowledgeEditable(item) : false;

  return (
    <PipeDrawer
      open={Boolean(item)}
      onClose={onClose}
      title="知识明细"
      tier="detail"
      footer={
        <>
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
        </>
      }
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
    </PipeDrawer>
  );
}
