import { useEffect, useState } from 'react';
import { Button, Form, Input, Modal, Select, message } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import type { PluginCategory, PluginItem } from '../../data/mockPlugins';
import { MOCK_PERMISSION_CANDIDATES } from '../../data/mockPluginPermissionCandidates';
import {
  PLUGIN_CATEGORY_OPTIONS,
  PLUGIN_ICON_COLORS,
  getPluginIconText,
  validatePluginDescription,
  validatePluginName,
} from '../../utils/pluginUtils';

const DESCRIPTION_MAX = 200;

interface PluginBasicInfoProps {
  plugin: PluginItem;
  onPluginUpdate: (plugin: PluginItem) => void;
}

interface BasicInfoFormValues {
  name: string;
  identifier: string;
  category: Exclude<PluginCategory, 'all'>;
  description: string;
  helpDocUrl: string;
}

function formatOwnerCreatedLabel(developer: string, createdAt: string): string {
  const candidate = MOCK_PERMISSION_CANDIDATES.find(
    (c) => c.type === 'user' && c.name === developer,
  );
  const ownerLabel = candidate?.nickname
    ? `${developer} (${candidate.nickname})`
    : developer;
  const time = createdAt.includes(' ') ? createdAt : `${createdAt} 00:00:00`;
  return `${ownerLabel} 于 ${time} 创建`;
}

function validateHelpDocUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\/.+/i.test(trimmed)) return '请输入有效的 http 或 https 链接';
  return null;
}

function validateBasicDescription(desc: string): string | null {
  if (desc.length > DESCRIPTION_MAX) return `插件简介不超过 ${DESCRIPTION_MAX} 个字符`;
  return null;
}

export function PluginBasicInfo({ plugin, onPluginUpdate }: PluginBasicInfoProps) {
  const [form] = Form.useForm<BasicInfoFormValues>();
  const [iconModalOpen, setIconModalOpen] = useState(false);
  const [draftIconColor, setDraftIconColor] = useState(plugin.iconColor);
  const [draftIconText, setDraftIconText] = useState(plugin.iconText);

  useEffect(() => {
    form.setFieldsValue({
      name: plugin.name,
      identifier: plugin.identifier,
      category: plugin.category,
      description: plugin.description,
      helpDocUrl: plugin.helpDocUrl ?? '',
    });
    setDraftIconColor(plugin.iconColor);
    setDraftIconText(plugin.iconText);
  }, [plugin, form]);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const nameErr = validatePluginName(values.name);
      if (nameErr) {
        form.setFields([{ name: 'name', errors: [nameErr] }]);
        return;
      }
      const descErr = validateBasicDescription(values.description ?? '');
      if (descErr) {
        form.setFields([{ name: 'description', errors: [descErr] }]);
        return;
      }
      const urlErr = validateHelpDocUrl(values.helpDocUrl ?? '');
      if (urlErr) {
        form.setFields([{ name: 'helpDocUrl', errors: [urlErr] }]);
        return;
      }

      const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
      onPluginUpdate({
        ...plugin,
        name: values.name.trim(),
        category: values.category,
        description: values.description.trim(),
        helpDocUrl: values.helpDocUrl.trim() || undefined,
        iconColor: draftIconColor,
        iconText: draftIconText.trim() || getPluginIconText(values.name),
        updatedAt: now,
      });
      message.success('基础信息已保存');
    } catch {
      /* validation failed */
    }
  };

  const handleIconConfirm = () => {
    const text = draftIconText.trim();
    if (!text) {
      message.warning('请输入图标文字');
      return;
    }
    if (text.length > 4) {
      message.warning('图标文字最多 4 个字符');
      return;
    }
    setIconModalOpen(false);
  };

  return (
    <div className="plugin-basic-info">
      <h2 className="plugin-detail__content-title">基础信息</h2>

      <div className="plugin-basic-info__layout">
        <Form form={form} layout="vertical" className="plugin-basic-info__form">
          <Form.Item
            label="插件名称"
            name="name"
            required
            rules={[{ required: true, message: '请输入插件名称' }]}
          >
            <Input placeholder="请输入插件名称" maxLength={30} />
          </Form.Item>

          <Form.Item
            label="插件标识 (Plugin ID)"
            name="identifier"
            required
          >
            <Input disabled className="plugin-basic-info__identifier-input" />
          </Form.Item>

          <Form.Item
            label="插件分类"
            name="category"
            required
            rules={[{ required: true, message: '请选择插件分类' }]}
          >
            <Select placeholder="请选择插件分类" options={PLUGIN_CATEGORY_OPTIONS} />
          </Form.Item>

          <Form.Item label="插件简介" name="description">
            <Input.TextArea
              placeholder="请输入插件简介"
              rows={4}
              maxLength={DESCRIPTION_MAX}
              showCount
            />
          </Form.Item>

          <Form.Item label="帮助文档" name="helpDocUrl">
            <Input placeholder="请输入帮助文档链接" />
          </Form.Item>

          <Form.Item label="所有者">
            <span className="plugin-basic-info__owner-text">
              {formatOwnerCreatedLabel(plugin.developer, plugin.createdAt)}
            </span>
          </Form.Item>
        </Form>

        <aside className="plugin-basic-info__icon-panel">
          <div
            className="plugin-basic-info__icon-preview"
            style={{ backgroundColor: draftIconColor }}
          >
            {draftIconText}
          </div>
          <Button
            className="plugin-basic-info__icon-edit-btn"
            icon={<EditOutlined />}
            onClick={() => setIconModalOpen(true)}
          >
            修改图标
          </Button>
        </aside>
      </div>

      <div className="plugin-basic-info__footer">
        <Button type="primary" onClick={() => void handleSave()}>
          保存
        </Button>
      </div>

      <Modal
        title="修改图标"
        open={iconModalOpen}
        okText="确认"
        cancelText="取消"
        onCancel={() => {
          setDraftIconColor(plugin.iconColor);
          setDraftIconText(plugin.iconText);
          setIconModalOpen(false);
        }}
        onOk={handleIconConfirm}
      >
        <div className="plugin-basic-info__icon-modal">
          <div
            className="plugin-basic-info__icon-preview plugin-basic-info__icon-preview--modal"
            style={{ backgroundColor: draftIconColor }}
          >
            {draftIconText || '图标'}
          </div>
          <Form layout="vertical">
            <Form.Item label="图标文字">
              <Input
                value={draftIconText}
                maxLength={4}
                placeholder="最多 4 个字符"
                onChange={(e) => setDraftIconText(e.target.value)}
              />
            </Form.Item>
            <Form.Item label="背景色">
              <div className="plugin-basic-info__color-list">
                {PLUGIN_ICON_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`plugin-basic-info__color-swatch${
                      draftIconColor === color ? ' plugin-basic-info__color-swatch--active' : ''
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`选择颜色 ${color}`}
                    onClick={() => setDraftIconColor(color)}
                  />
                ))}
              </div>
            </Form.Item>
          </Form>
        </div>
      </Modal>
    </div>
  );
}
