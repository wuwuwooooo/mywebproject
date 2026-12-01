import { useEffect, useState } from 'react';
import { Alert, Button, Form, Input, Modal, Radio, Space, message } from 'antd';
import {
  DEFAULT_SCHEDULING_NAMESPACE,
  SCHEDULING_CLUSTER_AUTH_LABELS,
  createEmptySchedulingClusterInput,
  toSchedulingClusterInput,
  validateSchedulingClusterInput,
  type SchedulingCluster,
  type SchedulingClusterAuthType,
  type SchedulingClusterInput,
} from '../../data/pipelineSchedulingClusters';
import {
  SchedulingClusterError,
  testSchedulingClusterConnection,
} from '../../utils/schedulingClusterClient';
import '../../styles/systemSettings.css';

export interface SchedulingClusterSubmitPayload {
  input: SchedulingClusterInput;
  /** 本次提交前是否已测试连通（通过则写回「已连接」与负载） */
  testResult?: { load: number };
}

interface SchedulingClusterFormModalProps {
  open: boolean;
  /** 编辑态传入被编辑集群；新增态为空 */
  cluster?: SchedulingCluster | null;
  /** 已存在的集群名称，用于重名校验（编辑时排除自身） */
  existingNames: string[];
  onCancel: () => void;
  onSubmit: (payload: SchedulingClusterSubmitPayload) => void;
}

/**
 * 调度集群接入表单：客户填写 API Server 与认证凭证接入自有集群。
 * 支持「测试连接」先验后存；凭证明文只提交给后端，前端不回显、不落 localStorage。
 */
export function SchedulingClusterFormModal({
  open,
  cluster,
  existingNames,
  onCancel,
  onSubmit,
}: SchedulingClusterFormModalProps) {
  const [form] = Form.useForm<SchedulingClusterInput>();
  const [authType, setAuthType] = useState<SchedulingClusterAuthType>('token');
  const [testing, setTesting] = useState(false);
  const [testState, setTestState] = useState<{ ok: boolean; text: string; load?: number } | null>(
    null,
  );

  const editing = Boolean(cluster);
  /** 新建必须填凭证；编辑时仅在切换认证方式后需重新填写 */
  const requireSecret = !cluster || authType !== cluster.authType;

  useEffect(() => {
    if (!open) return;
    const initial = cluster ? toSchedulingClusterInput(cluster) : createEmptySchedulingClusterInput();
    form.setFieldsValue(initial);
    setAuthType(initial.authType);
    setTestState(null);
  }, [open, cluster, form]);

  const readInput = (): SchedulingClusterInput => {
    const values = form.getFieldsValue(true) as SchedulingClusterInput;
    return {
      ...values,
      namespace: values.namespace?.trim() || DEFAULT_SCHEDULING_NAMESPACE,
    };
  };

  /** 供表单提交与测试共用：先跑表单规则，再跑接入语义校验 */
  const validateAll = async (): Promise<SchedulingClusterInput | null> => {
    try {
      await form.validateFields();
    } catch {
      return null;
    }
    const input = readInput();
    const error = validateSchedulingClusterInput(input, {
      requireSecret,
      existingNames: existingNames.filter((name) => name !== cluster?.name),
    });
    if (error) {
      message.warning(error);
      return null;
    }
    return input;
  };

  const handleTest = async () => {
    const input = await validateAll();
    if (!input) return;
    setTesting(true);
    setTestState(null);
    try {
      const result = await testSchedulingClusterConnection(input, { requireSecret });
      setTestState({ ok: true, text: result.message, load: result.load });
    } catch (error) {
      setTestState({
        ok: false,
        text: error instanceof SchedulingClusterError ? error.message : '连接测试失败，请稍后重试',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = async () => {
    const input = await validateAll();
    if (!input) return;
    onSubmit({
      input,
      testResult: testState?.ok && testState.load !== undefined ? { load: testState.load } : undefined,
    });
  };

  return (
    <Modal
      open={open}
      title={editing ? `配置集群「${cluster?.name}」` : '接入调度集群'}
      width={600}
      centered
      destroyOnHidden
      onCancel={onCancel}
      // antd v6：maskClosable 已废弃，改用 mask.closable
      mask={{ closable: false }}
      footer={
        <div className="scheduling-cluster-form__footer">
          <Button onClick={handleTest} loading={testing}>
            测试连接
          </Button>
          <Space>
            <Button onClick={onCancel}>取消</Button>
            <Button type="primary" onClick={handleSubmit}>
              保存
            </Button>
          </Space>
        </div>
      }
    >
      <p className="scheduling-cluster-form__intro">
        填写集群接入信息后建议先「测试连接」再保存。认证凭证由平台后端加密存储，保存后前端不展示明文。
      </p>

      <Form form={form} layout="vertical" requiredMark="optional" className="scheduling-cluster-form">
        <Form.Item
          label="集群名称"
          name="name"
          rules={[
            { required: true, message: '请填写集群名称' },
            { max: 30, message: '集群名称不超过 30 个字符' },
          ]}
        >
          <Input placeholder="如：生产集群 A" maxLength={30} />
        </Form.Item>

        <Form.Item
          label="API Server 地址"
          name="apiServer"
          tooltip="平台调度器通过该地址访问集群，需保证从平台侧网络可达"
          rules={[
            { required: true, message: '请填写 API Server 地址' },
            { pattern: /^https?:\/\/\S+$/i, message: '需以 http:// 或 https:// 开头' },
          ]}
        >
          <Input placeholder="https://k8s.example.com:6443" />
        </Form.Item>

        <Form.Item label="认证方式" name="authType" rules={[{ required: true }]}>
          <Radio.Group onChange={(event) => setAuthType(event.target.value as SchedulingClusterAuthType)}>
            <Radio value="token">{SCHEDULING_CLUSTER_AUTH_LABELS.token}</Radio>
            <Radio value="kubeconfig">{SCHEDULING_CLUSTER_AUTH_LABELS.kubeconfig}</Radio>
          </Radio.Group>
        </Form.Item>

        {authType === 'token' ? (
          <Form.Item
            label="服务账号 Token"
            name="secret"
            tooltip="建议使用只具备任务派发所需权限的独立服务账号"
            rules={[{ required: requireSecret, message: '请填写服务账号 Token' }]}
          >
            <Input.Password
              visibilityToggle={false}
              placeholder={
                requireSecret ? '粘贴服务账号 Token' : '留空表示沿用已配置的 Token'
              }
            />
          </Form.Item>
        ) : (
          <Form.Item
            label="Kubeconfig"
            name="secret"
            tooltip="粘贴包含该集群访问凭证的 kubeconfig 内容"
            rules={[{ required: requireSecret, message: '请粘贴 Kubeconfig 内容' }]}
          >
            <Input.TextArea
              rows={5}
              placeholder={
                requireSecret
                  ? '粘贴 kubeconfig 内容（需包含 apiVersion）'
                  : '留空表示沿用已配置的 Kubeconfig'
              }
            />
          </Form.Item>
        )}

        <Form.Item
          label="默认命名空间"
          name="namespace"
          tooltip="流水线任务默认派发到该命名空间"
          rules={[
            {
              pattern: /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/,
              message: '只支持小写字母、数字与中划线',
            },
          ]}
        >
          <Input placeholder={DEFAULT_SCHEDULING_NAMESPACE} />
        </Form.Item>

        <Form.Item label="描述" name="description">
          <Input placeholder="选填：用途、归属环境等" maxLength={60} />
        </Form.Item>
      </Form>

      {testState && (
        <Alert
          className="scheduling-cluster-form__result"
          type={testState.ok ? 'success' : 'error'}
          showIcon
          message={testState.text}
        />
      )}
    </Modal>
  );
}
