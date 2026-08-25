import { useEffect, useState } from 'react';
import {
  Button,
  Col,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  message,
} from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import {
  AI_MODEL_PROVIDER_OPTIONS,
  type AiModelConnectionConfig,
} from '../../data/mockAiModelConfig';
import { testAiModelConnection } from '../../utils/aiModelClient';
import {
  formatAiModelConfigError,
  loadAiModelConnection,
  saveAiModelConnection,
  validateAiModelConnection,
} from '../../utils/aiModelStore';
import '../../styles/aiModelConfig.css';

type ConnectionFormValues = AiModelConnectionConfig;

/** 前 5 位与后 5 位明文展示，中间其余位以 * 展示；长度不足时全部脱敏 */
function maskApiKey(value: string): string {
  if (!value) return '';
  if (value.length <= 10) return '*'.repeat(value.length);
  return `${value.slice(0, 5)}${'*'.repeat(value.length - 10)}${value.slice(-5)}`;
}

interface ApiKeyMaskedInputProps {
  value?: string;
  onChange?: (value: string) => void;
}

/** API Key 输入框：不允许切换为明文，失焦后按脱敏格式展示 */
function ApiKeyMaskedInput({ value = '', onChange }: ApiKeyMaskedInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <Input
      value={focused ? value : maskApiKey(value)}
      onChange={(event) => onChange?.(event.target.value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      placeholder="输入 API Key 或 Access Token"
    />
  );
}

export function AiModelConfigPage() {
  const [form] = Form.useForm<ConnectionFormValues>();
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    form.setFieldsValue(loadAiModelConnection());
  }, [form]);

  const handleTestConnection = async () => {
    try {
      const values = await form.validateFields();
      const error = validateAiModelConnection(values);
      if (error) {
        message.warning(error);
        return;
      }
      setTesting(true);
      await testAiModelConnection(values);
      message.success('连接测试成功，模型响应正常');
    } catch (error) {
      message.error(formatAiModelConfigError(error));
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const error = validateAiModelConnection(values);
      if (error) {
        message.warning(error);
        return;
      }
      setSaving(true);
      saveAiModelConnection(values);
      message.success('AI 模型配置已保存，Pipe AI 将使用该接入点');
    } catch {
      message.warning('请先完善必填的连接配置');
    } finally {
      setSaving(false);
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

      <section className="ai-model-config__card">
        <div className="ai-model-config__card-header">
          <p className="ai-model-config__card-desc">
            配置私有化 AI 模型接入点，Pipe AI 的流水线生成、智能排错、插件创建与对话助手均通过该模型提供服务，支持
            OpenAI 兼容接口格式。
          </p>
        </div>

        <Form form={form} layout="vertical" className="ai-model-config__form">
          <Row gutter={24}>
            <Col xs={24} lg={12}>
              <Form.Item
                label="接口提供商"
                name="provider"
                rules={[{ required: true, message: '请选择接口提供商' }]}
              >
                <Select options={AI_MODEL_PROVIDER_OPTIONS} />
              </Form.Item>
              <Form.Item
                label="API 地址"
                name="apiUrl"
                rules={[{ required: true, message: '请输入 API 地址' }]}
              >
                <Input placeholder="https://api.example.com/v1/chat/completions" />
              </Form.Item>
              <Form.Item
                label="API Key"
                name="apiKey"
                rules={[{ required: true, message: '请输入 API Key' }]}
              >
                <ApiKeyMaskedInput />
              </Form.Item>
            </Col>
            <Col xs={24} lg={12}>
              <Form.Item
                label="模型名称"
                name="modelName"
                rules={[{ required: true, message: '请输入模型名称' }]}
              >
                <Input placeholder="gpt-4o" />
              </Form.Item>
              <Form.Item label="最大 Token 数" name="maxTokens">
                <InputNumber min={256} max={128000} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item label="请求超时（秒）" name="timeoutSeconds">
                <InputNumber min={5} max={300} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
        </Form>

        <div className="ai-model-config__form-actions">
          <Space>
            <Button onClick={handleTestConnection} loading={testing}>
              测试连接
            </Button>
            <Button type="primary" onClick={handleSave} loading={saving}>
              保存配置
            </Button>
          </Space>
        </div>
      </section>
    </div>
  );
}
