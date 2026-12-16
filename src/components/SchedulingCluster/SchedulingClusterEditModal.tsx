import { useState } from 'react';
import { Alert, Button, Form, Input, Modal, Radio, message } from 'antd';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import {
  DEFAULT_SCHEDULING_NAMESPACE,
  SCHEDULING_CLUSTER_AUTH_LABELS,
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

export interface SchedulingClusterSubmitPayload {
  input: SchedulingClusterInput;
  /**
   * 弹窗里测过连接的结果：
   * - `{ ok: true, load }` → 落「已连接」与负载；
   * - `{ ok: false }` → 落「连接失败」；
   * - `undefined` → 没测过，交给存储层按接入信息是否变化决定。
   */
  testResult?: { ok: true; load?: number } | { ok: false };
}

interface SchedulingClusterEditModalProps {
  open: boolean;
  /** 当前生效的那一份接入配置，弹窗打开时据此回填 */
  cluster: SchedulingCluster;
  onSubmit: (payload: SchedulingClusterSubmitPayload) => void;
  onCancel: () => void;
}

/**
 * 修改调度集群接入信息（弹窗，标准表单档 520）。
 *
 * 为什么是弹窗而不是页内表单：概览页只读、修改是中断式的一次性动作
 * （6 个字段、一屏装得下、无二次跳转），命中判定树「编辑：字段 ≤ 一屏 → 弹窗」。
 * 弹窗还带回了「取消」语义——页内常驻表单没有可退回的状态，改一半只能靠「重置」，
 * 两件事其实是同一件，按钮却摆了两处。
 *
 * 只有一个调度集群，所以没有新建 / 编辑的分歧：打开就是改这一份，保存即生效。
 * 凭证明文只提交给平台后端，前端不回显、不落 localStorage。
 */
export function SchedulingClusterEditModal({
  open,
  cluster,
  onSubmit,
  onCancel,
}: SchedulingClusterEditModalProps) {
  const [form] = Form.useForm<SchedulingClusterInput>();
  /** 表单里当前选中的认证方式；与已保存配置的认证方式不同即需重填凭证 */
  const [formAuthType, setFormAuthType] = useState<SchedulingClusterAuthType>(cluster.authType);
  const [testing, setTesting] = useState(false);
  const [testState, setTestState] = useState<{ ok: boolean; text: string; load?: number } | null>(
    null,
  );

  /** 已有凭证且没换认证方式时不必重填；换过认证方式就必须重填（旧凭证对新方式无效） */
  const requireSecret = !cluster.secretConfigured || formAuthType !== cluster.authType;

  const readInput = (): SchedulingClusterInput => {
    const values = form.getFieldsValue(true) as SchedulingClusterInput;
    return {
      ...values,
      namespace: values.namespace?.trim() || DEFAULT_SCHEDULING_NAMESPACE,
    };
  };

  /** 供「测试连接」与「保存」共用：先跑表单规则，再跑接入语义校验 */
  const validateAll = async (): Promise<SchedulingClusterInput | null> => {
    try {
      await form.validateFields();
    } catch {
      return null;
    }
    const input = readInput();
    const error = validateSchedulingClusterInput(input, { requireSecret });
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
      testResult: testState
        ? testState.ok
          ? { ok: true, load: testState.load }
          : { ok: false }
        : undefined,
    });
  };

  return (
    <Modal
      centered
      open={open}
      title="修改接入信息"
      width={MODAL_WIDTH.form}
      /* 按钮文案写动作名（「保存」而不是「确定」） */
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
        const saved = toSchedulingClusterInput(cluster);
        form.setFieldsValue(saved);
        setFormAuthType(saved.authType);
        setTestState(null);
      }}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark="optional"
        className="scheduling-cluster-form"
      >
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
          <Radio.Group
            onChange={(event) => setFormAuthType(event.target.value as SchedulingClusterAuthType)}
          >
            <Radio value="token">{SCHEDULING_CLUSTER_AUTH_LABELS.token}</Radio>
            <Radio value="kubeconfig">{SCHEDULING_CLUSTER_AUTH_LABELS.kubeconfig}</Radio>
          </Radio.Group>
        </Form.Item>

        {formAuthType === 'token' ? (
          <Form.Item
            label="服务账号 Token"
            name="secret"
            tooltip="建议使用只具备任务派发所需权限的独立服务账号"
            rules={[{ required: requireSecret, message: '请填写服务账号 Token' }]}
            extra={
              <span className="scheduling-cluster-form__extra">
                {requireSecret
                  ? '凭证由平台加密存储，保存后不再回显'
                  : '已配置，留空即沿用；更换请直接重新输入'}
              </span>
            }
          >
            <Input.Password
              visibilityToggle={false}
              placeholder={requireSecret ? '粘贴服务账号 Token' : '留空表示沿用已配置的 Token'}
            />
          </Form.Item>
        ) : (
          <Form.Item
            label="Kubeconfig"
            name="secret"
            tooltip="粘贴包含该集群访问凭证的 kubeconfig 内容"
            rules={[{ required: requireSecret, message: '请粘贴 Kubeconfig 内容' }]}
            extra={
              <span className="scheduling-cluster-form__extra">
                {requireSecret
                  ? '凭证由平台加密存储，保存后不再回显'
                  : '已配置，留空即沿用；更换请直接重新粘贴'}
              </span>
            }
          >
            <Input.TextArea
              /* 4 行足够看出 apiVersion 有没有粘全，再多会把弹窗顶出一屏 */
              rows={4}
              placeholder={
                requireSecret
                  ? '粘贴 kubeconfig 内容（需包含 apiVersion）'
                  : '留空表示沿用已配置的 Kubeconfig'
              }
            />
          </Form.Item>
        )}

        <Form.Item
          label="命名空间"
          name="namespace"
          tooltip="流水线任务派发到该命名空间"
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

      {/* 测试放在表单末尾而不是底栏：它不是提交动作，和「取消 / 保存」不是一档。
          底栏留给弹窗默认的两个按钮，不自定义 footer。
          结果提示紧跟按钮，点完眼睛不用往别处找 */}
      <div className="scheduling-cluster-form__test">
        <Button onClick={() => void handleTest()} loading={testing}>
          测试连接
        </Button>
        <span className="scheduling-cluster-form__test-hint">
          改完地址或凭证建议先测一次
        </span>
      </div>

      {testState && (
        <Alert
          className="scheduling-cluster-form__result"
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
