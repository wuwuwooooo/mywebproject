import { useState } from 'react';
import { Button, Form, Input, Switch, Tooltip } from 'antd';
import {
  CheckOutlined,
  CopyOutlined,
  ExpandOutlined,
  QuestionCircleOutlined,
  ShrinkOutlined,
} from '@ant-design/icons';
import { CALLBACK_SCRIPT_PLACEHOLDER } from '../../data/mockPluginDevConfig';
import { PipeDrawer } from '../Shared/PipeDrawer';

interface PluginDevCallbackConfigProps {
  enabled: boolean;
  script: string;
  onChange: (patch: { callbackEnabled?: boolean; callbackScript?: string }) => void;
  readonly?: boolean;
}

/** 调用示例（原型示意数据） */
const CALLBACK_API_URL =
  'http://sit.gitee.work/new-jobcenter/open-api/plugin/v1/callback-parser/trigger';

/** BODY 示例：字段 + 行尾说明 */
const CALLBACK_BODY_LINES: Array<{ code: string; comment?: string }> = [
  { code: '{' },
  {
    code: '  "pipelineId": 1234567890,',
    comment: '// 流水线id，可通过系统参数 ${{pipeline.info.id}} 获取',
  },
  {
    code: '  "buildNumber": 42,',
    comment: '// 流水线的构建序号，可通过系统参数 ${{pipeline.trigger.build_number}} 获取',
  },
  {
    code: '  "realJobBuildId": 9876543210,',
    comment: '// 实际执行任务的构建id，由平台在回调时下发，参数名册中没有对应项',
  },
  { code: '  "variables": [', comment: '// 要传给插件的参数列表' },
  { code: '    {' },
  { code: '      "key": "callbackParams",', comment: '// 参数名，解析规则中按此取值' },
  {
    code: '      "value": "{\\"statusCode\\":200,\\"message\\":\\"扫描通过\\",\\"data\\":...}"',
    comment: '// 参数值',
  },
  { code: '    }' },
  { code: '  ]' },
  { code: '}' },
];

const BODY_TEXT = CALLBACK_BODY_LINES.map((l) => `${l.code}${l.comment ?? ''}`).join('\n');

export function PluginDevCallbackConfig({
  enabled,
  script,
  onChange,
  readonly,
}: PluginDevCallbackConfigProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [copied, setCopied] = useState<'url' | 'body' | null>(null);

  const copy = (key: 'url' | 'body', text: string) => {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopied(key);
    window.setTimeout(() => setCopied((cur) => (cur === key ? null : cur)), 1500);
  };

  const copyIcon = (key: 'url' | 'body') =>
    copied === key ? <CheckOutlined /> : <CopyOutlined />;

  return (
    <div className="plugin-dev__panel plugin-dev__panel--callback">
      <div className="plugin-dev__callback-header">
        <h3 className="plugin-dev__section-title">
          回调解析{' '}
          <Tooltip title="第三方可在插件执行过程中调用插件传递数据">
            <QuestionCircleOutlined className="plugin-dev__help-icon" />
          </Tooltip>
        </h3>
        <Button
          className="plugin-detail__outline-btn plugin-detail__outline-btn--primary"
          onClick={() => setPreviewOpen(true)}
        >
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

      <PipeDrawer
        title="调用示例"
        tier={wide ? 'readme' : 'detail'}
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        mask={false}
        className="plugin-dev__callback-drawer"
        afterOpenChange={(open) => {
          if (!open) {
            setWide(false);
            setCopied(null);
          }
        }}
      >
        {/* URL */}
        <div className="plugin-dev__api-row">
          <div className="plugin-dev__api-label">URL</div>
          <div className="plugin-dev__api-value">
            <span className="plugin-dev__api-text" title={CALLBACK_API_URL}>
              {CALLBACK_API_URL}
            </span>
            <Button
              type="text"
              size="small"
              className="plugin-dev__api-copy"
              icon={copyIcon('url')}
              onClick={() => copy('url', CALLBACK_API_URL)}
            />
          </div>
        </div>

        {/* METHOD */}
        <div className="plugin-dev__api-row">
          <div className="plugin-dev__api-label">METHOD</div>
          <div className="plugin-dev__api-value">
            <span className="plugin-dev__api-text plugin-dev__api-text--method">POST</span>
          </div>
        </div>

        {/* BODY */}
        <div className="plugin-dev__api-row plugin-dev__api-row--body">
          <div className="plugin-dev__api-label">BODY</div>
          <div className="plugin-dev__api-body">
            <div className="plugin-dev__api-body-head">
              <Button
                type="text"
                size="small"
                className="plugin-dev__api-copy"
                icon={copyIcon('body')}
                onClick={() => copy('body', BODY_TEXT)}
              />
            </div>
            <div className="plugin-dev__api-code">
              <div className="plugin-dev__api-code-body">
                {CALLBACK_BODY_LINES.map((line, idx) => (
                  <div className="plugin-dev__api-code-line" key={idx}>
                    <span className="plugin-dev__api-code-ln">{idx + 1}</span>
                    <span className="plugin-dev__api-code-text">
                      {line.code}
                      {line.comment && (
                        <span className="plugin-dev__api-code-comment">{line.comment}</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
              <Button
                type="text"
                size="small"
                className="plugin-dev__api-expand"
                icon={wide ? <ShrinkOutlined /> : <ExpandOutlined />}
                onClick={() => setWide((v) => !v)}
              />
            </div>
          </div>
        </div>

        {/* 使用说明 */}
        <div className="plugin-dev__usage">
          <div className="plugin-dev__usage-title">使用说明</div>
          <ul className="plugin-dev__usage-list">
            <li>
              调用接口时，<code>variables</code> 中需要传递的信息需按 JSON 数组的方式传递{' '}
              <code>key</code>、<code>value</code>。
            </li>
            <li>
              在「解析规则」中可通过 <code>binding.getVariable("keyName")</code> 的方式获取{' '}
              <code>value</code> 值使用，其中 <code>keyName</code> 为 <code>variables</code>{' '}
              中传入的 <code>key</code>。
            </li>
          </ul>
        </div>
      </PipeDrawer>
    </div>
  );
}
