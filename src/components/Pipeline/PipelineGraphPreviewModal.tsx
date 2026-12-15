import { Modal } from 'antd';
import { PipelineGraphPreview } from './PipelineGraphPreview';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

interface PipelineGraphPreviewModalProps {
  open: boolean;
  yamlText: string;
  onClose: () => void;
}

export function PipelineGraphPreviewModal({ open, yamlText, onClose }: PipelineGraphPreviewModalProps) {
  return (
    <Modal centered
      title="图形化预览"
      open={open}
      onCancel={onClose}
      footer={null}
      width={MODAL_WIDTH.complexForm}
      className="pipeline-preview-modal"
    >
      <PipelineGraphPreview yamlText={yamlText} />
    </Modal>
  );
}
