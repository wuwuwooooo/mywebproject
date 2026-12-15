import { Form, Input, InputNumber, Modal } from 'antd';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import type { Host } from '../../data/mockHosts';
import '../../styles/hostManagement.css';

export interface EditHostFormValues {
  name: string;
  description: string;
  /** 单机并发上限：这台机器同时能跑几个任务 */
  maxConcurrency: number;
}

interface EditHostModalProps {
  open: boolean;
  host: Host | null;
  /** 其它主机已用的名字：重名会让「按主机名看任务」失去意义，在这里就拦住 */
  existingNames: string[];
  onCancel: () => void;
  onSubmit: (values: EditHostFormValues) => void;
}

/**
 * 编辑主机（弹窗，标准表单档位）。
 *
 * 只管三件事：**展示名 / 备注 / 并发上限** —— 都是平台侧可写的配置。
 * 其余字段一律不在这里改：
 *   · 所属分组 / 环境 → 决定调度范围，改它等于换一台机器，走「纳管」而不是「编辑」；
 *   · 操作系统 / 主机规格 / 网卡 → agent 上报，平台不能改，改也没用（下次心跳就覆盖）；
 *   · IP / 认证信息 → 连接参数，改它要重新握手，同样不是「编辑」能解决的。
 * 这条边界必须写清楚：用户看到「编辑」就以为什么都能改，改不了的要能解释为什么。
 */
export function EditHostModal({
  open,
  host,
  existingNames,
  onCancel,
  onSubmit,
}: EditHostModalProps) {
  const [form] = Form.useForm<EditHostFormValues>();

  return (
    <Modal centered
      open={open}
      title={host ? `编辑主机：${host.name}` : '编辑主机'}
      width={MODAL_WIDTH.form}
      okText="保存"
      cancelText="取消"
      destroyOnHidden
      onCancel={onCancel}
      onOk={() => void form.submit()}
      afterOpenChange={(nextOpen) => {
        if (!nextOpen) return;
        form.setFieldsValue({
          name: host?.name ?? '',
          description: host?.description ?? '',
          maxConcurrency: host?.maxConcurrency ?? 3,
        });
      }}
    >
      <Form<EditHostFormValues>
        form={form}
        layout="vertical"
        className="host-edit__form"
        onFinish={(values) =>
          onSubmit({
            name: values.name.trim(),
            description: values.description?.trim() ?? '',
            maxConcurrency: values.maxConcurrency,
          })
        }
      >
        <Form.Item
          label="主机名称"
          name="name"
          tooltip="平台里展示的名字，可改。agent 上报的原始 HostName 不受影响，可在「配置」里查看。"
          rules={[
            { required: true, message: '请输入主机名称' },
            { max: 64, message: '主机名称不超过 64 个字符' },
            {
              validator: (_, value: string | undefined) => {
                const name = (value ?? '').trim();
                if (name && existingNames.includes(name)) {
                  return Promise.reject(new Error('主机名称已存在，请换一个'));
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <Input placeholder="请输入主机名称" maxLength={64} />
        </Form.Item>

        <Form.Item
          label="描述"
          name="description"
          tooltip="说明这台机器的专属用途，列表 hover 与配置详情里都能看到"
          rules={[{ max: 60, message: '描述不超过 60 个字' }]}
        >
          <Input.TextArea placeholder="如：生产发布主力节点，只接生产部署任务" rows={2} />
        </Form.Item>

        <Form.Item
          label="任务并发限制"
          name="maxConcurrency"
          tooltip="这台主机同时能跑多少个任务。调到低于正在运行的任务数时，已跑的任务不会被打断，只是不再接新任务。"
          rules={[{ required: true, message: '请输入任务并发限制' }]}
          extra={
            host
              ? `当前已运行 ${host.runningTasks} 个任务，建议不低于这个数`
              : undefined
          }
        >
          <InputNumber min={1} max={20} step={1} style={{ width: 160 }} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
