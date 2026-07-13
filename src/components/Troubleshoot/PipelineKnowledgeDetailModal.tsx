import { Button, Descriptions, Modal, Space, Tag } from 'antd';
import {
  KNOWLEDGE_SOURCE_LABELS,
  KNOWLEDGE_STATUS_LABELS,
  getKnowledgePipelineRefs,
  isKnowledgeEditable,
  type PipelineKnowledgeRecord,
} from '../../data/pipelineKnowledgeStore';
import { formatKnowledgeSubmitter, formatKnowledgeReviewer } from '../../utils/troubleshootKnowledgeUtils';
import { KnowledgePipelineList } from './KnowledgePipelineList';

interface PipelineKnowledgeDetailModalProps {
  item: PipelineKnowledgeRecord | null;
  processingId: string | null;
  onClose: () => void;
  onEdit?: (item: PipelineKnowledgeRecord) => void;
  onApprove?: (item: PipelineKnowledgeRecord) => void;
  onReject?: (item: PipelineKnowledgeRecord) => void;
}

export function PipelineKnowledgeDetailModal({
  item,
  processingId,
  onClose,
  onEdit,
  onApprove,
  onReject,
}: PipelineKnowledgeDetailModalProps) {
  const isPending = item?.status === 'pending_review';
  const isProcessing = Boolean(item && processingId === item.id);
  const editable = item ? isKnowledgeEditable(item) : false;

  return (
    <Modal
      title="知识库明细"
      open={Boolean(item)}
      onCancel={onClose}
      footer={
        <Space>
          <Button onClick={onClose}>关闭</Button>
          {editable && onEdit && item && (
            <Button onClick={() => onEdit(item)}>编辑</Button>
          )}
          {isPending && onReject && item && (
            <Button danger loading={isProcessing} onClick={() => onReject(item)}>
              拒绝
            </Button>
          )}
          {isPending && onApprove && item && (
            <Button type="primary" loading={isProcessing} onClick={() => onApprove(item)}>
              同意入库
            </Button>
          )}
        </Space>
      }
      width={760}
      destroyOnClose
    >
      {item && (
        <div className="ai-knowledge-audit__detail">
          <Descriptions column={2} size="small" className="ai-knowledge-audit__meta">
            <Descriptions.Item label="场景">{item.scenarioLabel}</Descriptions.Item>
            <Descriptions.Item label="知识来源">
              <Tag>{KNOWLEDGE_SOURCE_LABELS[item.sourceType]}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="状态">
              <Tag
                color={
                  item.status === 'pending_review'
                    ? 'processing'
                    : item.status === 'published'
                      ? 'success'
                      : 'error'
                }
              >
                {KNOWLEDGE_STATUS_LABELS[item.status]}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="置信度">{item.confidenceScore}%</Descriptions.Item>
            {getKnowledgePipelineRefs(item).length > 0 && (
              <Descriptions.Item label="关联流水线" span={2}>
                <KnowledgePipelineList pipelines={getKnowledgePipelineRefs(item)} />
              </Descriptions.Item>
            )}
            <Descriptions.Item label="知识 ID" span={2}>
              <code className="ai-knowledge-audit__code">{item.id}</code>
            </Descriptions.Item>
            {(item.submittedByName || item.submittedByUsername) && (
              <Descriptions.Item label="提交人">{formatKnowledgeSubmitter(item)}</Descriptions.Item>
            )}
            {item.submittedAt && (
              <Descriptions.Item label="提交时间">{item.submittedAt}</Descriptions.Item>
            )}
            {(item.reviewedByName || item.reviewedByUsername) && (
              <Descriptions.Item label="审核人">{formatKnowledgeReviewer(item)}</Descriptions.Item>
            )}
            {item.reviewedAt && (
              <Descriptions.Item label="审核时间">{item.reviewedAt}</Descriptions.Item>
            )}
            {item.tags.length > 0 && (
              <Descriptions.Item label="标签" span={2}>
                {item.tags.map((tag) => (
                  <Tag key={tag}>{tag}</Tag>
                ))}
              </Descriptions.Item>
            )}
          </Descriptions>

          <section>
            <h4>一句话诊断</h4>
            <p>{item.oneLineDiagnosis}</p>
          </section>
          <section>
            <h4>根因分析</h4>
            <p>{item.rootCause}</p>
          </section>
          <section>
            <h4>修复指南</h4>
            <p>{item.fixGuide}</p>
          </section>
          {item.logPatternStrings.length > 0 && (
            <section>
              <h4>日志匹配规则</h4>
              <p className="ai-knowledge-audit__patterns">
                {item.logPatternStrings.map((pattern) => (
                  <code key={pattern} className="ai-knowledge-audit__code">
                    {pattern}
                  </code>
                ))}
              </p>
            </section>
          )}
        </div>
      )}
    </Modal>
  );
}
