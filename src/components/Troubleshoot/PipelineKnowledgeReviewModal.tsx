import { useEffect, useState } from 'react';
import { Button, Input, Modal, Space } from 'antd';
import type { PipelineKnowledgeRecord } from '../../data/pipelineKnowledgeStore';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

interface PipelineKnowledgeReviewModalProps {
  item: PipelineKnowledgeRecord | null;
  open: boolean;
  loading: boolean;
  onCancel: () => void;
  onApprove: (opinion: string) => void;
  onReject: (opinion: string) => void;
}

export function PipelineKnowledgeReviewModal({
  item,
  open,
  loading,
  onCancel,
  onApprove,
  onReject,
}: PipelineKnowledgeReviewModalProps) {
  const [opinion, setOpinion] = useState('');

  useEffect(() => {
    if (open) setOpinion('');
  }, [open, item?.id]);

  return (
    <Modal centered
      title="知识审核"
      open={open}
      onCancel={onCancel}
      footer={
        <Space>
          <Button danger loading={loading} onClick={() => onReject(opinion)}>
            拒绝
          </Button>
          <Button type="primary" loading={loading} onClick={() => onApprove(opinion)}>
            同意
          </Button>
        </Space>
      }
      width={MODAL_WIDTH.form}
      destroyOnHidden
      className="ai-knowledge-audit__review-modal"
    >
      <div className="ai-knowledge-audit__review-form">
        <div className="ai-knowledge-audit__review-label">审核意见</div>
        <Input.TextArea
          rows={5}
          placeholder="请输入审核意见"
          value={opinion}
          onChange={(e) => setOpinion(e.target.value)}
          maxLength={500}
          showCount
        />
      </div>
    </Modal>
  );
}
