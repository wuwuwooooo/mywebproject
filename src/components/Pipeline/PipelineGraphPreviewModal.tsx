import { Modal } from 'antd';
import { PipelineGraphPreview } from './PipelineGraphPreview';

interface PipelineGraphPreviewModalProps {
  open: boolean;
  yamlText: string;
  onClose: () => void;
}

export function PipelineGraphPreviewModal({ open, yamlText, onClose }: PipelineGraphPreviewModalProps) {
  return (
    <Modal
      title="图形化预览"
      open={open}
      onCancel={onClose}
      footer={null}
      width={800}
      className="pipeline-preview-modal"
    >
      <PipelineGraphPreview yamlText={yamlText} />
    </Modal>
  );
}
