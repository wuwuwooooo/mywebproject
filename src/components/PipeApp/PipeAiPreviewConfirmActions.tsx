import { Button } from 'antd';
import { CheckOutlined } from '@ant-design/icons';

interface PipeAiPreviewConfirmActionsProps {
  hint: string;
  confirmLabel: string;
  disabled?: boolean;
  onConfirm: () => void;
}

/** 预览页底部确认区，样式对齐插件标识确认 */
export function PipeAiPreviewConfirmActions({
  hint,
  confirmLabel,
  disabled,
  onConfirm,
}: PipeAiPreviewConfirmActionsProps) {
  return (
    <div className="plugin-ai-id-confirm pipe-ai-preview-confirm">
      <p className="plugin-ai-id-confirm__hint">{hint}</p>
      <div className="plugin-ai-id-confirm__actions">
        <Button
          type="primary"
          icon={<CheckOutlined />}
          onClick={onConfirm}
          disabled={disabled}
          className="plugin-ai-id-confirm__submit"
        >
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
