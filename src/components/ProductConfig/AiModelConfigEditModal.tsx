import { useState } from 'react';
import { Alert, Button, Form, Input, InputNumber, Modal, message } from 'antd';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import type { AiModelConfigState } from '../../data/mockAiModelConfig';
import {
  resolveGeneralConnection,
  resolveEmbeddingConnection,
  validateGeneralModel,
  validateEmbeddingModel,
  setSessionKeys,
  formatAiModelConfigError,
} from '../../utils/aiModelStore';
import { testAiModelConnection, testEmbeddingModelConnection } from '../../utils/aiModelClient';
import '../../styles/aiModelConfig.css';

/** 弹窗里提交出去的配置：非密钥字段 + 本次新输入的密钥（留空表示沿用） */
export interface AiModelConfigSubmitPayload {
  config: AiModelConfigState;
  sharedKey?: string;
}

interface AiModelConfigEditModalProps {
  open: boolean;
  /** 当前生效的那一份配置，弹窗打开时据此回填 */
  config: AiModelConfigState;
  onSubmit: (payload: AiModelConfigSubmitPayload) => void;
  onCancel: () => void;
}

/**
 * 修改 AI 模型配置（弹窗，标准表单档 520）。
 *
 * 为什么是弹窗而不是页内常驻表单：配置页只读、修改是中断式的一次性动作
 * （基础 + 对话 + 嵌入三组、共 7 个字段，单列一屏可容纳、无二次跳转），
 * 命中判定树「编辑：字段 ≤ 一屏 → 弹窗」，与调度集群「修改接入信息」同构。
 * 弹窗带回「取消」语义——页内常驻表单改一半只能靠「重置」，两件事其实是同一件。
 *
 * 安全口径：API Key 不回显、保存后前端不展示明文，由平台后端加密存储；
 * 已配置时留空即沿用，更换直接重新输入。
 */
export function AiModelConfigEditModal({
  open,
  config,
  onSubmit,
  onCancel,
}: AiModelConfigEditModalProps) {
  const [form] = Form.useForm();
  /** 本次新输入的密钥明文，只经会话缓存传递，不写回 state */
  const [sharedKey, setSharedKey] = useState('');
  const [testing, setTesting] = useState(false);
  const [testState, setTestState] = useState<{ ok: boolean; text: string } | null>(null);

  /** 已有密钥时不必重填；留空即沿用已配置的密钥 */
  const requireKey = !config.credential.keyConfigured;

  /** 用表单当前值与本次输入的密钥组装完整状态（密钥不写回，仅经会话缓存传递） */
  const buildState = (): AiModelConfigState => {
    const v = form.getFieldsValue(true) as Record<string, unknown>;
    return {
      credential: {
        baseUrl: (v.baseUrl as string) ?? '',
        timeoutSeconds: (v.timeoutSeconds as number) ?? 30,
        keyConfigured: sharedKey ? true : config.credential.keyConfigured,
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

  /** 供「测试连接」与「保存」共用：先跑表单规则，再跑密钥必填校验 */
  const validateAll = async (): Promise<AiModelConfigState | null> => {
    try {
      await form.validateFields(['baseUrl']);
    } catch {
      return null;
    }
    if (!sharedKey && !config.credential.keyConfigured) {
      message.warning('请填写 API Key');
      return null;
    }
    return buildState();
  };

  const handleTest = async () => {
    const temp = await validateAll();
    if (!temp) return;

    // 用当前输入框里（尚未保存）的密钥做一次测试
    setSessionKeys(sharedKey || undefined);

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
    setTestState(null);
    try {
      const results = await Promise.all(tests);
      setTestState({
        ok: true,
        text: labels.map((label, index) => `${label}：${results[index]}`).join('；'),
      });
    } catch (error) {
      setTestState({ ok: false, text: formatAiModelConfigError(error) });
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = async () => {
    const next = await validateAll();
    if (!next) return;
    onSubmit({ config: next, sharedKey: sharedKey || undefined });
  };

  return (
    <Modal
      centered
      open={open}
      title="修改 AI 模型配置"
      width={MODAL_WIDTH.form}
      okText="保存"
      cancelText="取消"
      destroyOnHidden
      /* 录入类弹窗不响应蒙层点击关闭：一次误点就白填一屏。
         antd v6 的 maskClosable 已弃用，改写 mask.closable（家族口径见 PipeDrawer） */
      mask={{ closable: false }}
      onCancel={onCancel}
      onOk={() => void handleSubmit()}
      /* 每次打开都按当前生效配置回填：关闭时组件已销毁，不能指望挂载时那一次 initialValues */
      afterOpenChange={(nextOpen) => {
        if (!nextOpen) return;
        form.setFieldsValue({
          baseUrl: config.credential.baseUrl,
          timeoutSeconds: config.credential.timeoutSeconds,
          chatModelName: config.chat.modelName,
          maxTokens: config.chat.maxTokens,
          temperature: config.chat.temperature,
          embeddingModelName: config.embedding.modelName,
        });
        setSharedKey('');
        setTestState(null);
      }}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark="optional"
        className="ai-model-config-form"
      >
        {/* 基础配置：接入地址、API Key、请求超时 */}
        <div className="ai-model-config-form__group">
          <h3 className="ai-model-config-form__group-title">基础配置</h3>
          <Form.Item
            label="接入地址（Base URL）"
            tooltip="接口协议：OpenAI 兼容（Chat Completions / Embeddings）"
            name="baseUrl"
            rules={[{ required: true, message: '请输入接入地址' }]}
          >
            <Input placeholder="https://gateway.example.com/v1" />
          </Form.Item>
          <Form.Item
            label="API Key"
            tooltip="API Key 输入后不回显，保存后前端不展示明文；由平台后端加密存储。"
            rules={[{ required: requireKey, message: '请填写 API Key' }]}
            extra={
              <span className="ai-model-config-form__extra">
                {requireKey ? '密钥由平台加密存储，保存后不再回显' : '已配置，留空即沿用；更换请直接重新输入'}
              </span>
            }
          >
            <Input.Password
              visibilityToggle={false}
              value={sharedKey}
              placeholder={requireKey ? '请输入 API Key 或 Access Token' : '留空表示沿用已配置的 API Key'}
              onChange={(event) => setSharedKey(event.target.value)}
            />
          </Form.Item>
          <Form.Item label="请求超时（秒）" name="timeoutSeconds">
            <InputNumber min={5} max={300} style={{ width: '100%' }} />
          </Form.Item>
        </div>

        {/* 对话模型：对话/生成模型名称、温度、最大 Token 数 */}
        <div className="ai-model-config-form__group">
          <h3 className="ai-model-config-form__group-title">对话模型</h3>
          <Form.Item label="对话/生成模型名称" name="chatModelName">
            <Input placeholder="gpt-4o" />
          </Form.Item>
          <Form.Item label="温度" name="temperature">
            <InputNumber min={0} max={1} step={0.1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="最大 Token 数" name="maxTokens">
            <InputNumber min={256} max={128000} style={{ width: '100%' }} />
          </Form.Item>
        </div>

        {/* 嵌入模型 */}
        <div className="ai-model-config-form__group">
          <h3 className="ai-model-config-form__group-title">嵌入模型</h3>
          <Form.Item label="嵌入模型名称" name="embeddingModelName">
            <Input placeholder="text-embedding-3-small" />
          </Form.Item>
        </div>
      </Form>

      {/* 测试放在表单末尾而不是底栏：它不是提交动作，和「取消 / 保存」不是一档。
          结果提示紧跟按钮，点完眼睛不用往别处找 */}
      <div className="ai-model-config-form__test">
        <Button onClick={() => void handleTest()} loading={testing}>
          测试连接
        </Button>
        <span className="ai-model-config-form__test-hint">改完地址或密钥建议先测一次</span>
      </div>

      {testState && (
        <Alert
          className="ai-model-config-form__result"
          type={testState.ok ? 'success' : 'error'}
          showIcon
          closable
          title={testState.text}
          onClose={() => setTestState(null)}
        />
      )}
    </Modal>
  );
}
