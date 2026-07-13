import { useEffect, useState } from 'react';
import { Form, Input, Modal, Select } from 'antd';
import type { PluginCategory, PluginItem } from '../../data/mockPlugins';
import {
  generatePluginIdentifier,
  getPluginIconText,
  getRandomIconColor,
  PLUGIN_CATEGORY_OPTIONS,
  validatePluginDescription,
  validatePluginIdentifier,
  validatePluginName,
} from '../../utils/pluginUtils';
import { createDefaultPermissionConfig } from '../../utils/pluginPermissionUtils';

export interface PluginCreateFormValues {
  name: string;
  identifier: string;
  category: Exclude<PluginCategory, 'all'>;
  description?: string;
}

interface PluginCreateModalProps {
  open: boolean;
  existingIdentifiers: string[];
  onCancel: () => void;
  onSaveAndConfigure: (values: PluginCreateFormValues) => void;
}

export function PluginCreateModal({
  open,
  existingIdentifiers,
  onCancel,
  onSaveAndConfigure,
}: PluginCreateModalProps) {
  const [form] = Form.useForm<PluginCreateFormValues>();
  const [identifierTouched, setIdentifierTouched] = useState(false);

  useEffect(() => {
    if (open) {
      form.resetFields();
      setIdentifierTouched(false);
    }
  }, [open, form]);

  const handleNameChange = (name: string) => {
    if (!identifierTouched) {
      form.setFieldValue('identifier', generatePluginIdentifier(name));
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const nameErr = validatePluginName(values.name);
      if (nameErr) {
        form.setFields([{ name: 'name', errors: [nameErr] }]);
        return;
      }
      const idErr = validatePluginIdentifier(values.identifier);
      if (idErr) {
        form.setFields([{ name: 'identifier', errors: [idErr] }]);
        return;
      }
      if (existingIdentifiers.includes(values.identifier)) {
        form.setFields([{ name: 'identifier', errors: ['插件标识已存在'] }]);
        return;
      }
      const descErr = validatePluginDescription(values.description ?? '');
      if (descErr) {
        form.setFields([{ name: 'description', errors: [descErr] }]);
        return;
      }
      onSaveAndConfigure(values);
    } catch {
      /* validation failed */
    }
  };

  return (
    <Modal
      title="新增插件"
      open={open}
      onCancel={onCancel}
      onOk={handleSubmit}
      okText="保存并前往配置"
      cancelText="取消"
      destroyOnClose
      width={520}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item
          label="插件名称"
          name="name"
          rules={[{ required: true, message: '请输入插件名称' }]}
          extra="支持 2-30 个字符"
        >
          <Input
            placeholder="请输入插件名称"
            maxLength={30}
            onChange={(e) => handleNameChange(e.target.value)}
          />
        </Form.Item>
        <Form.Item
          label="插件标识"
          name="identifier"
          rules={[{ required: true, message: '请输入插件标识' }]}
          extra="插件唯一标识，创建后不可修改"
        >
          <Input
            placeholder="请输入插件标识"
            onChange={() => setIdentifierTouched(true)}
          />
        </Form.Item>
        <Form.Item
          label="插件分类"
          name="category"
          rules={[{ required: true, message: '请选择插件分类' }]}
        >
          <Select placeholder="请选择插件分类" options={PLUGIN_CATEGORY_OPTIONS} />
        </Form.Item>
        <Form.Item
          label="插件简介"
          name="description"
          extra="0-50 个字符，非必填"
        >
          <Input.TextArea placeholder="请输入插件简介" rows={3} maxLength={50} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export function createPluginFromForm(
  values: PluginCreateFormValues,
  developer: string,
): PluginItem {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const permissionConfig = createDefaultPermissionConfig(developer);
  return {
    id: `p_${Date.now()}`,
    name: values.name.trim(),
    identifier: values.identifier.trim(),
    description: values.description?.trim() ?? '',
    category: values.category,
    permission: permissionConfig.usage.visibility,
    permissionConfig,
    status: 'offline',
    iconColor: getRandomIconColor(values.identifier),
    iconText: getPluginIconText(values.name),
    developer,
    createdAt: now,
    updatedAt: now,
    isBuiltIn: false,
  };
}
