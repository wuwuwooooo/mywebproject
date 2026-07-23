import { Form, Input, Modal } from 'antd';
import { useEffect } from 'react';
import {
  SPACE_CONFIG_KEY_PATTERN,
  getSpaceConfigParamByKey,
  type SpaceConfigParam,
  type SpaceConfigParamInput,
} from '../../data/mockSpaceConfigs';

interface ConfigParamFormModalProps {
  open: boolean;
  editingItem: SpaceConfigParam | null;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (input: SpaceConfigParamInput) => void;
}

export function ConfigParamFormModal({
  open,
  editingItem,
  saving,
  onCancel,
  onSubmit,
}: ConfigParamFormModalProps) {
  const [form] = Form.useForm<SpaceConfigParamInput>();
  const isEdit = Boolean(editingItem);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      form.setFieldsValue({
        key: editingItem.key,
        value: editingItem.value,
        description: editingItem.description,
      });
    } else {
      form.resetFields();
    }
  }, [open, editingItem, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    onSubmit({
      key: values.key.trim(),
      value: values.value,
      description: values.description?.trim() ?? '',
    });
  };

  return (
    <Modal
      title={isEdit ? '编辑配置参数' : '添加配置参数'}
      open={open}
      onCancel={onCancel}
      onOk={() => void handleOk()}
      confirmLoading={saving}
      okText={isEdit ? '保存' : '添加'}
      cancelText="取消"
      destroyOnClose
      width={520}
    >
      <Form form={form} layout="vertical" requiredMark="optional" className="config-management__form">
        <Form.Item
          name="key"
          label="参数名称"
          validateTrigger={['onChange', 'onBlur']}
          rules={[
            { required: true, message: '请输入参数名称' },
            {
              pattern: SPACE_CONFIG_KEY_PATTERN,
              message: '仅支持字母、数字、下划线，且不能以数字开头',
            },
            {
              validator: async (_, value) => {
                const trimmed = String(value ?? '').trim();
                if (!trimmed) return;
                const existing = getSpaceConfigParamByKey(trimmed);
                if (existing && existing.id !== editingItem?.id) {
                  throw new Error('参数名称已存在，请更换名称');
                }
              },
            },
          ]}
        >
          <Input placeholder="请输入参数名称，如ARTIFACT_REPO_URL" maxLength={64} allowClear />
        </Form.Item>
        <Form.Item
          name="value"
          label="参数值"
          rules={[{ required: true, message: '请输入参数值' }]}
        >
          <Input.TextArea
            placeholder="请输入参数值"
            rows={3}
            maxLength={2048}
            showCount
          />
        </Form.Item>
        <Form.Item name="description" label="描述">
          <Input.TextArea
            placeholder="请输入参数用途说明（可选）"
            rows={2}
            maxLength={200}
            showCount
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
