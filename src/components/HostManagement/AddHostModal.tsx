import { Form, Input, InputNumber, Modal, Radio, Select } from 'antd';
import {
  HOST_ENVIRONMENT_OPTIONS,
  type HostEnvironment,
} from '../../data/mockHosts';
import { listEnabledDictionary } from '../../data/mockTaxonomies';
import type { HostPageScope } from './HostManagement';
import '../../styles/hostManagement.css';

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
  /** 页面作用域：空间设置下只选空间分组 */
  pageScope?: HostPageScope;
  onCancel: () => void;
  onSubmit: (values: AddHostFormValues) => void;
}

/**
 * 添加主机弹窗（宽 600，标准表单档位）。
 *
 * 只收「纳管一台节点」所需的最小信息：归属（分组 / 环境）+ 连接方式（IP / 认证 / 端口）。
 * 主机名与操作系统都由 agent 上报，这里不问——问了也是用户猜的，还会和实际上报值打架。
 *
 * 主机类型目前只有 Linux 一种：保留字段是为了让「多系统纳管」这条演进线在界面上有个位置，
 * 用 extra 说明边界（D3 口径：置灰 / 单选项要给出原因和出路）。
 */
export function AddHostModal({ open, pageScope = 'product', onCancel, onSubmit }: AddHostModalProps) {
  const [form] = Form.useForm<AddHostFormValues>();
  const authMethod = Form.useWatch('authMethod', form);
  const isSpaceScope = pageScope === 'space';

  /* 分组选项取自主机分类字典：分类页新建 / 停用即时反映，且停用项不再可选。
     空间设置下只给空间分组（未分配主机组是企业兜底，也不出现）。 */
  const groupOptions = [
    ...listEnabledDictionary('hostCategory')
      .filter((item) => (isSpaceScope ? item.scope === 'space' : true))
      .map((item) => ({
        label: item.name,
        value: item.id,
      })),
  ];

  return (
    <Modal centered
      open={open}
      title="添加主机"
      width={600}
      okText="提交"
      cancelText="取消"
      destroyOnHidden
      onCancel={onCancel}
      onOk={() => void form.submit()}
      afterOpenChange={(nextOpen) => {
        if (!nextOpen) return;
        form.resetFields();
        form.setFieldsValue({
          hostType: 'linux',
          authMethod: 'password',
          username: 'root',
          sshPort: 22,
        });
      }}
    >
      <Form<AddHostFormValues>
        form={form}
        layout="vertical"
        className="host-add__form"
        onFinish={(values) => onSubmit(values)}
      >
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
          tooltip="环境决定主机承接哪些流水线的任务；生产环境主机会被执行计划的环境校验拦住，不会被误派测试任务。"
          rules={[{ required: true, message: '请选择所属环境' }]}
        >
          <Select placeholder="请选择所属环境" options={HOST_ENVIRONMENT_OPTIONS} />
        </Form.Item>

        <Form.Item
          label="主机类型"
          name="hostType"
          rules={[{ required: true }]}
          extra="当前版本仅支持 Linux 主机，Windows 主机纳管规划中"
        >
          <Radio.Group>
            <Radio.Button value="linux">Linux 主机</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item
          label="IP"
          name="ip"
          rules={[{ required: true, message: '请输入 IP 地址' }]}
          extra="支持一次纳管多个 IP，用分号分隔；主机名将由 agent 上报后回填"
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

        {authMethod === 'password' ? (
          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password placeholder="请输入密码" />
          </Form.Item>
        ) : null}

        <Form.Item label="ssh 端口号" name="sshPort" extra="默认为 22">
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
