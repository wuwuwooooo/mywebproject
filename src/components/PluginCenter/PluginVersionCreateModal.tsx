import { useEffect } from 'react';
import { Form, Input, Modal } from 'antd';
import { validatePluginVersion, validateVersionDescription } from '../../utils/pluginUtils';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

export interface PluginVersionFormValues {
  version: string;
  description: string;
}

interface PluginVersionCreateModalProps {
  open: boolean;
  title?: string;
  okText?: string;
  existingVersions: string[];
  initialValues?: Partial<PluginVersionFormValues>;
  onCancel: () => void;
  onSubmit: (values: PluginVersionFormValues) => void;
}

export function PluginVersionCreateModal({
  open,
  title = '新建版本',
  okText = '确定',
  existingVersions,
  initialValues,
  onCancel,
  onSubmit,
}: PluginVersionCreateModalProps) {
  const [form] = Form.useForm<PluginVersionFormValues>();

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        version: initialValues?.version ?? '',
        description: initialValues?.description ?? '初始化创建',
      });
    }
  }, [open, form, initialValues]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      const versionErr = validatePluginVersion(values.version);
      if (versionErr) {
        form.setFields([{ name: 'version', errors: [versionErr] }]);
        return;
      }
      if (existingVersions.includes(values.version.trim())) {
        form.setFields([{ name: 'version', errors: ['版本号已存在'] }]);
        return;
      }
      const descErr = validateVersionDescription(values.description);
      if (descErr) {
        form.setFields([{ name: 'description', errors: [descErr] }]);
        return;
      }
      onSubmit({
        version: values.version.trim(),
        description: values.description.trim(),
      });
    } catch {
      /* validation failed */
    }
  };

  return (
    <Modal centered
      title={title}
      open={open}
      onCancel={onCancel}
      onOk={handleOk}
      okText={okText}
      cancelText="取消"
      destroyOnHidden
      width={MODAL_WIDTH.form}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item
          label="版本号"
          name="version"
          rules={[{ required: true, message: '请输入版本号' }]}
          extra='支持字母、数字、"."、"_"、"-"'
        >
          <Input placeholder="例如 1.0.0" />
        </Form.Item>
        <Form.Item
          label="版本说明"
          name="description"
          rules={[{ required: true, message: '请输入版本说明' }]}
          extra="200 字以内"
        >
          <Input.TextArea placeholder="请输入版本说明" rows={4} maxLength={200} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
}
