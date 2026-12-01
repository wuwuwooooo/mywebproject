import { Button, Drawer, Form, Input } from 'antd';
import type { HostGroup } from '../../data/mockHosts';
import '../../styles/hostManagement.css';

export interface HostGroupFormValues {
  name: string;
  description: string;
}

interface HostGroupEditDrawerProps {
  open: boolean;
  /** null = 新建分组 */
  group: HostGroup | null;
  /** 已存在的分组名：重名会让「按分组看主机」失去意义，在这里就拦住 */
  existingNames: string[];
  onCancel: () => void;
  onSubmit: (values: HostGroupFormValues) => void;
}

/**
 * 新建 / 编辑主机分组（宽 480，与流水线分组编辑同一形态的抽屉）。
 *
 * 两个字段：名称 + 描述。分组只是「把这些主机圈在一起」，权限与调度策略都不在分组上，
 * 所以不做独立配置页；但名称之外留一个描述位，便于同事看懂这一组是干什么的。
 */
export function HostGroupEditDrawer({
  open,
  group,
  existingNames,
  onCancel,
  onSubmit,
}: HostGroupEditDrawerProps) {
  const [form] = Form.useForm<HostGroupFormValues>();
  const isCreating = group == null;

  return (
    <Drawer
      open={open}
      onClose={onCancel}
      width={480}
      destroyOnHidden
      className="host-group-edit-drawer"
      title={isCreating ? '新建分组' : `编辑分组：${group?.name ?? ''}`}
      footer={
        <div className="host-group-edit__footer">
          <Button onClick={onCancel}>取消</Button>
          <Button type="primary" onClick={() => void form.submit()}>
            保存
          </Button>
        </div>
      }
    >
      <Form<HostGroupFormValues>
        form={form}
        layout="vertical"
        className="host-group-edit__form"
        initialValues={{ name: group?.name ?? '', description: group?.description ?? '' }}
        onFinish={(values) =>
          onSubmit({ name: values.name.trim(), description: values.description?.trim() ?? '' })
        }
      >
        <div className="host-group-edit__section">
          <span className="host-group-edit__section-bar" />
          <span className="host-group-edit__section-title">基本信息</span>
        </div>

        <Form.Item
          label="名称"
          name="name"
          rules={[
            { required: true, message: '请输入分组名称' },
            { max: 30, message: '分组名称不超过 30 个字' },
            {
              validator: (_, value: string | undefined) => {
                const name = (value ?? '').trim();
                if (name && existingNames.includes(name)) {
                  return Promise.reject(new Error('分组名称已存在，请换一个'));
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <Input placeholder="请输入分组名称" maxLength={30} />
        </Form.Item>

        <Form.Item label="描述" name="description" tooltip="一句话说明这一组主机是干什么的，看分组列表时能少问一句">
          <Input.TextArea placeholder="请输入分组描述" autoSize={{ minRows: 4, maxRows: 8 }} />
        </Form.Item>
      </Form>
    </Drawer>
  );
}
