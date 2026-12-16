import { useEffect, useMemo, useState } from 'react';
import { Button, Form, Input, Modal, Select, Space, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { PluginCategory, PluginItem } from '../../data/mockPlugins';
import { addDictionaryItem, listEnabledDictionary } from '../../data/mockTaxonomies';
import {
  generatePluginIdentifier,
  getPluginIconText,
  getRandomIconColor,
  validatePluginDescription,
  validatePluginIdentifier,
  validatePluginName,
} from '../../utils/pluginUtils';
import { createDefaultPermissionConfig } from '../../utils/pluginPermissionUtils';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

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
  /* 就地新建分类的轻量输入：不跳页，建完直接回填到当前表单 */
  const [newCategoryOpen, setNewCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryVersion, setCategoryVersion] = useState(0);

  const categoryOptions = useMemo(
    () =>
      listEnabledDictionary('pluginCategory').map((item) => ({
        value: item.code,
        label: item.name,
      })),
    // categoryVersion 仅用于新建分类后强制重算选项
    [categoryVersion],
  );

  const handleCreateCategory = () => {
    const name = newCategoryName.trim();
    if (!name) {
      message.warning('请输入分类名称');
      return;
    }
    const exists = listEnabledDictionary('pluginCategory').some(
      (item) => item.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (exists) {
      message.warning(`分类「${name}」已存在，可直接从下拉里选择`);
      return;
    }
    const code = `ext_${Date.now().toString(36)}`;
    addDictionaryItem('pluginCategory', { name, code, description: '', sort: 999 });
    form.setFieldValue('category', code);
    setNewCategoryName('');
    setNewCategoryOpen(false);
    setCategoryVersion((v) => v + 1);
    message.success(`分类「${name}」已创建并选用，同时已写入分类字典`);
  };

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
    <Modal centered
      title="新增插件"
      open={open}
      onCancel={onCancel}
      onOk={handleSubmit}
      okText="保存并前往配置"
      cancelText="取消"
      destroyOnHidden
      width={MODAL_WIDTH.form}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item
          label="插件名称"
          name="name"
          rules={[{ required: true, message: '请输入插件名称' }]}
          tooltip="支持 2-30 个字符"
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
          tooltip="插件唯一标识，创建后不可修改"
        >
          <Input
            placeholder="请输入插件标识"
            onChange={() => setIdentifierTouched(true)}
          />
        </Form.Item>
        <Form.Item label="插件分类" required>
          <Space.Compact style={{ width: '100%' }}>
            <Form.Item
              name="category"
              noStyle
              rules={[{ required: true, message: '请选择插件分类' }]}
            >
              <Select
                style={{ width: '100%' }}
                placeholder="请选择插件分类"
                options={categoryOptions}
              />
            </Form.Item>
            <Button
              icon={<PlusOutlined />}
              onClick={() => setNewCategoryOpen((v) => !v)}
              title="新建分类"
            >
              新建
            </Button>
          </Space.Compact>
          <div className="plugin-create__category-hint">
            分类取自「系统设置 → 分类管理」的插件分类字典，新建项会回写该页。
          </div>
        </Form.Item>

        {newCategoryOpen ? (
          <div className="plugin-create__new-category">
            <Space.Compact style={{ width: '100%' }}>
              <Input
                placeholder="新分类名称，如：性能压测"
                value={newCategoryName}
                maxLength={16}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onPressEnter={handleCreateCategory}
              />
              <Button type="primary" onClick={handleCreateCategory}>
                创建并选用
              </Button>
            </Space.Compact>
            <div className="plugin-create__category-hint">
              编码由系统生成，创建后不可修改；重名会拦截，避免同义分类分裂。
            </div>
          </div>
        ) : null}
        <Form.Item
          label="插件简介"
          name="description"
          tooltip="0-50 个字符，非必填"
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
