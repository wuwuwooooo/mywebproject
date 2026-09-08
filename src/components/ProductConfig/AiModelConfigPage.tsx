import { useEffect, useState } from 'react';
import {
  Button,
  Form,
  Input,
  InputNumber,
  Row,
  Col,
  Space,
  message,
} from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import type { AiModelConfigState } from '../../data/mockAiModelConfig';
import {
  resolveGeneralConnection,
  resolveEmbeddingConnection,
  validateGeneralModel,
  validateEmbeddingModel,
  loadAiModelConfig,
  saveAiModelConfig,
  setSessionKeys,
  formatAiModelConfigError,
} from '../../utils/aiModelStore';
import { testAiModelConnection, testEmbeddingModelConnection } from '../../utils/aiModelClient';
import '../../styles/aiModelConfig.css';

/** 密钥输入：不回显、已配置后仅显示状态、修改需重新输入 */
function SecretKeyField({
  value,
  configured,
  onChange,
  placeholder,
}: {
  value: string;
  configured: boolean;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(value.length > 0);

  if (!editing && configured) {
    return (
      <div className="secret-key secret-key--set">
        <span className="secret-key__chip">
          <LockIcon />
          已配置
        </span>
        <Button
          type="link"
          size="small"
          onClick={() => {
            setEditing(true);
            onChange('');
          }}
        >
          重新输入
        </Button>
        <span className="secret-key__hint">密钥由平台后端加密存储，前端不展示明文</span>
      </div>
    );
  }

  return (
    <Input.Password
      value={value}
      placeholder={placeholder ?? '请输入 API Key 或 Access Token'}
      visibilityToggle={false}
      onChange={(event) => {
        onChange(event.target.value);
        if (!editing) setEditing(true);
      }}
    />
  );
}

function LockIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" style={{ marginRight: 4 }}>
      <path
        d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm3 8H9V7a3 3 0 0 1 6 0v3Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function AiModelConfigPage() {
  const [state, setState] = useState<AiModelConfigState>(() => loadAiModelConfig());
  const [form] = Form.useForm();

  const [sharedKey, setSharedKey] = useState('');

  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    form.setFieldsValue({
      baseUrl: state.credential.baseUrl,
      timeoutSeconds: state.credential.timeoutSeconds,
      chatModelName: state.chat.modelName,
      embeddingModelName: state.embedding.modelName,
      maxTokens: state.chat.maxTokens,
      temperature: state.chat.temperature,
    });
    // 仅在首次挂载时回填非密钥字段；密钥永不回显
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 用表单当前值与已输入的密钥组装完整状态（密钥不写回 state，仅经会话缓存传递） */
  const buildState = (): AiModelConfigState => {
    const v = form.getFieldsValue(true) as Record<string, unknown>;
    return {
      credential: {
        baseUrl: (v.baseUrl as string) ?? '',
        timeoutSeconds: (v.timeoutSeconds as number) ?? 30,
        keyConfigured: sharedKey ? true : state.credential.keyConfigured,
      },
      chat: {
        modelName: (v.chatModelName as string) ?? '',
        maxTokens: (v.maxTokens as number) ?? 4096,
        temperature: (v.temperature as number) ?? 0.3,
      },
      embedding: {
        modelName: (v.embeddingModelName as string) ?? '',
      },
    };
  };

  const handleSave = async () => {
    try {
      await form.validateFields(['baseUrl']);
      if (!sharedKey && !state.credential.keyConfigured) {
        message.warning('请填写 API Key');
        return;
      }
      const next = buildState();
      setSaving(true);
      saveAiModelConfig(next, sharedKey);
      setState(next);
      message.success('AI 模型配置已保存');
    } catch (error) {
      if ((error as { errorFields?: unknown }).errorFields) return;
      message.error(formatAiModelConfigError(error));
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    try {
      await form.validateFields(['baseUrl']);
      if (!sharedKey && !state.credential.keyConfigured) {
        message.warning('请填写 API Key');
        return;
      }

      // 用当前输入框里（尚未保存）的密钥做一次测试
      setSessionKeys(sharedKey || undefined);
      const temp = buildState();
      const labels: string[] = [];
      const tests: Promise<string>[] = [];

      if (temp.chat.modelName.trim()) {
        const errGen = validateGeneralModel(temp);
        if (errGen) {
          message.warning(errGen);
          return;
        }
        labels.push('对话模型');
        tests.push(testAiModelConnection(resolveGeneralConnection(temp)));
      }

      if (temp.embedding.modelName.trim()) {
        const errEmb = validateEmbeddingModel(temp);
        if (errEmb) {
          message.warning(errEmb);
          return;
        }
        labels.push('嵌入模型');
        tests.push(testEmbeddingModelConnection(resolveEmbeddingConnection(temp)));
      }

      if (tests.length === 0) {
        message.warning('请至少填写一个模型名称以测试连接');
        return;
      }

      setTesting(true);
      const results = await Promise.all(tests);
      message.success(labels.map((label, index) => `${label}：${results[index]}`).join('；'));
    } catch (error) {
      if ((error as { errorFields?: unknown }).errorFields) return;
      message.error(formatAiModelConfigError(error));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="ai-model-config">
      <div className="ai-model-config__header">
        <h2 className="ai-model-config__title">
          <RobotOutlined className="ai-model-config__title-icon" />
          AI 模型配置
        </h2>
      </div>

      <p className="ai-model-config__intro">
        用于 Pipe AI 调用：<b>对话/生成模型</b>负责流水线生成、插件开发等；<b>嵌入模型</b>负责 AI 智能排错。
      </p>

      <section className="ai-model-config__card">
        <Form form={form} layout="vertical" className="ai-model-config__form">
          {/* 基础配置：接入地址、API Key、请求超时 */}
          <div className="ai-model-config__group">
            <h3 className="ai-model-config__group-title">基础配置</h3>
            <Row gutter={24}>
              <Col xs={24} lg={24}>
                <Form.Item
                  label="接入地址（Base URL）"
                  tooltip="接口协议：OpenAI 兼容（Chat Completions / Embeddings）"
                  name="baseUrl"
                  rules={[{ required: true, message: '请输入接入地址' }]}
                >
                  <Input placeholder="https://gateway.example.com/v1" />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={24}>
              <Col xs={24} lg={24}>
                <Form.Item
                  label="API Key"
                  tooltip="API Key 输入后不回显，保存后前端不展示明文；由平台后端加密存储。"
                >
                  <SecretKeyField
                    value={sharedKey}
                    configured={state.credential.keyConfigured}
                    onChange={setSharedKey}
                  />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={24}>
              <Col xs={24} lg={24}>
                <Form.Item label="请求超时（秒）" name="timeoutSeconds">
                  <InputNumber min={5} max={300} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
          </div>

          {/* 对话模型：对话/生成模型名称、温度、最大 Token 数 */}
          <div className="ai-model-config__group">
            <h3 className="ai-model-config__group-title">对话模型</h3>
            <Row gutter={24}>
              <Col xs={24} lg={24}>
                <Form.Item label="对话/生成模型名称" name="chatModelName">
                  <Input placeholder="gpt-4o" />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={24}>
              <Col xs={24} lg={24}>
                <Form.Item label="温度" name="temperature">
                  <InputNumber min={0} max={1} step={0.1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={24}>
              <Col xs={24} lg={24}>
                <Form.Item label="最大 Token 数" name="maxTokens">
                  <InputNumber min={256} max={128000} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
          </div>

          {/* 嵌入模型 */}
          <div className="ai-model-config__group">
            <h3 className="ai-model-config__group-title">嵌入模型</h3>
            <Row gutter={24}>
              <Col xs={24} lg={24}>
                <Form.Item label="嵌入模型名称" name="embeddingModelName">
                  <Input placeholder="text-embedding-3-small" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <div className="ai-model-config__form-actions">
            <Space>
              <Button onClick={handleTest} loading={testing}>
                测试连接
              </Button>
              <Button type="primary" onClick={handleSave} loading={saving}>
                保存配置
              </Button>
            </Space>
          </div>
        </Form>

      </section>
    </div>
  );
}
