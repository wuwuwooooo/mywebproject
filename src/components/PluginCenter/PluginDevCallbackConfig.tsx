import { Button, Form, Input, Modal, Switch, Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { CALLBACK_SCRIPT_PLACEHOLDER } from '../../data/mockPluginDevConfig';

interface PluginDevCallbackConfigProps {
  enabled: boolean;
  script: string;
  onChange: (patch: { callbackEnabled?: boolean; callbackScript?: string }) => void;
  readonly?: boolean;
}

export function PluginDevCallbackConfig({
  enabled,
  script,
  onChange,
  readonly,
}: PluginDevCallbackConfigProps) {
  const showPreview = () => {
    Modal.info({
      title: '调用示例',
      width: 520,
      content: (
        <pre className="plugin-dev__callback-preview">{`POST /api/plugin/callback
{
  "pipelineId": "\${PIPELINE_ID}",
  "buildId": "\${BUILD_ID}",
  "taskId": "\${TASK_ID}",
  "data": { ... }
}`}</pre>
      ),
    });
  };

  return (
    <div className="plugin-dev__panel plugin-dev__panel--callback">
      <div className="plugin-dev__callback-header">
        <h3 className="plugin-dev__section-title">
          回调解析{' '}
          <Tooltip title="第三方可在插件执行过程中调用插件传递数据">
            <QuestionCircleOutlined className="plugin-dev__help-icon" />
          </Tooltip>
        </h3>
        <Button className="plugin-detail__outline-btn plugin-detail__outline-btn--primary" onClick={showPreview}>
          预览调用示例
        </Button>
      </div>

      <Switch
        checked={enabled}
        disabled={readonly}
        onChange={(checked) => onChange({ callbackEnabled: checked })}
      />

      {enabled && (
        <Form layout="vertical" className="plugin-dev__form plugin-dev__form--wide plugin-dev__callback-form">
          <Form.Item label="解析规则" required>
            <Input.TextArea
              className="plugin-dev__code-editor plugin-dev__code-editor--dark"
              rows={18}
              value={script}
              placeholder={CALLBACK_SCRIPT_PLACEHOLDER}
              disabled={readonly}
              onChange={(e) => onChange({ callbackScript: e.target.value })}
            />
          </Form.Item>
        </Form>
      )}
    </div>
  );
}
