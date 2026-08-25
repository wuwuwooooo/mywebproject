import { useEffect } from 'react';
import { Form, Input, InputNumber, Modal, Radio, Select } from 'antd';
import {
  HOST_ENVIRONMENT_OPTIONS,
  HOST_GROUPS,
  type HostEnvironment,
} from '../../data/mockHosts';

export interface AddHostFormValues {
  groupId: string;
  environment: HostEnvironment;
  hostType: 'linux';
  ip: string;
  authMethod: 'password' | 'ssh_key';
  username: string;
  password?: string;
  sshPort?: number;
}

interface AddHostModalProps {
  open: boolean;
  onCancel: () => void;
  onSubmit: (values: AddHostFormValues) => void;
}

export function AddHostModal({ open, onCancel, onSubmit }: AddHostModalProps) {
  const [form] = Form.useForm<AddHostFormValues>();
  const authMethod = Form.useWatch('authMethod', form);

  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({
        hostType: 'linux',
        authMethod: 'password',
        username: 'root',
        sshPort: 22,
      });
    }
  }, [open, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      onSubmit(values);
    } catch {
      /* validation failed */
    }
  };

  const groupOptions = HOST_GROUPS.filter((g) => g.id !== 'all').map((g) => ({
    label: g.name,
    value: g.id,
  }));

  return (
    <Modal
      title="填写主机信息"
      open={open}
      onCancel={onCancel}
      onOk={handleSubmit}
      okText="开始添加"
      cancelText="关闭"
      destroyOnClose
      width={640}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item
          label="所属分组"
          name="groupId"
          rules={[{ required: true, message: '请选择所属分组' }]}
        >
          <Select placeholder="请选择分组" options={groupOptions} />
        </Form.Item>

        <Form.Item
          label="所属环境"
          name="environment"
          rules={[{ required: true, message: '请选择所属环境' }]}
        >
          <Select placeholder="请选择所属环境" options={HOST_ENVIRONMENT_OPTIONS} />
        </Form.Item>

        <Form.Item label="主机类型" name="hostType" rules={[{ required: true }]}>
          <Radio.Group>
            <Radio.Button value="linux">Linux 主机</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item
          label="IP"
          name="ip"
          rules={[{ required: true, message: '请输入 IP 地址' }]}
          extra="请输入 IP，如 127.0.0.1；多个 IP 用分号分隔"
        >
          <Input.TextArea placeholder="请输入 IP，如 127.0.0.1；x.x.x.x" rows={3} />
        </Form.Item>

        <Form.Item label="认证方式" name="authMethod" rules={[{ required: true }]}>
          <Radio.Group>
            <Radio value="password">密码</Radio>
            <Radio value="ssh_key">SSH 密钥</Radio>
          </Radio.Group>
        </Form.Item>

        <Form.Item
          label="用户名"
          name="username"
          rules={[{ required: true, message: '请输入用户名' }]}
        >
          <Input placeholder="请输入用户名" />
        </Form.Item>

        {authMethod === 'password' && (
          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password placeholder="请输入密码" />
          </Form.Item>
        )}

        <Form.Item label="ssh 端口号" name="sshPort">
          <InputNumber
            placeholder="请输入端口号，默认为 22"
            min={1}
            max={65535}
            style={{ width: '100%' }}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
