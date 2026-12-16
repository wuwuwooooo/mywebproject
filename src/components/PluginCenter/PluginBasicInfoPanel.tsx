import { useEffect, useMemo, useState } from 'react';
import { Button, Form, Input, Select, message } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import type { PluginItem } from '../../data/mockPlugins';
import { listEnabledDictionary } from '../../data/mockTaxonomies';
import {
  PLUGIN_ICON_COLORS,
  getPluginIconText,
  validatePluginDescription,
  validatePluginName,
} from '../../utils/pluginUtils';
import { formatUsernameLabel } from '../../utils/pluginPermissionUtils';
import { PluginIcon } from './PluginIcon';

const HELP_DOC_PATTERN = /^https?:\/\//;

interface PluginBasicInfoPanelProps {
  plugin: PluginItem;
  /** 是否允许修改：系统预置插件恒为 false */
  editable: boolean;
  onSave: (plugin: PluginItem) => void;
}

/** 基础信息表单值 */
interface BasicFormValues {
  name: string;
  category: string;
  description?: string;
  helpDocUrl?: string;
}

function nowStr() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * 基础信息
 *
 * 系统预置插件的这四项都随平台版本走，改动会在下次升级时被覆盖，
 * 所以整页只读（`editable=false`），顶部说明原因；
 * 企业自建插件可改，保存后回写列表。
 *
 * 插件标识一律只读：创建时定终身，改它会让已有流水线 YAML 里的
 * `plugin: <标识>@<版本>` 全部失效。
 */
export function PluginBasicInfoPanel({ plugin, editable, onSave }: PluginBasicInfoPanelProps) {
  const [form] = Form.useForm<BasicFormValues>();
  const [iconColor, setIconColor] = useState(plugin.iconColor);
  const [iconText, setIconText] = useState(plugin.iconText);
  const [iconTextTouched, setIconTextTouched] = useState(false);

  const categoryOptions = useMemo(
    () =>
      listEnabledDictionary('pluginCategory').map((item) => ({
        value: item.code,
        label: item.name,
      })),
    [],
  );

  /* 插件切换（例如复制后跳到副本）时，表单与图标选择要跟着换掉，
     否则会停在上一份插件的数据上，看着像没保存成功 */
  useEffect(() => {
    form.setFieldsValue({
      name: plugin.name,
      category: plugin.category,
      description: plugin.description,
      helpDocUrl: plugin.helpDocUrl,
    });
    setIconColor(plugin.iconColor);
    setIconText(plugin.iconText);
    setIconTextTouched(false);
  }, [plugin, form]);

  const handleNameChange = (name: string) => {
    if (!iconTextTouched) {
      setIconText(getPluginIconText(name));
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const nameErr = validatePluginName(values.name);
      if (nameErr) {
        form.setFields([{ name: 'name', errors: [nameErr] }]);
        return;
      }
      const descErr = validatePluginDescription(values.description ?? '');
      if (descErr) {
        form.setFields([{ name: 'description', errors: [descErr] }]);
        return;
      }
      if (values.helpDocUrl && !HELP_DOC_PATTERN.test(values.helpDocUrl.trim())) {
        form.setFields([{ name: 'helpDocUrl', errors: ['请输入 http/https 开头的链接'] }]);
        return;
      }

      onSave({
        ...plugin,
        name: values.name.trim(),
        category: values.category as PluginItem['category'],
        description: values.description?.trim() ?? '',
        helpDocUrl: values.helpDocUrl?.trim() || undefined,
        iconColor,
        iconText: iconText.trim() || getPluginIconText(values.name),
        updatedAt: nowStr(),
      });
      message.success('基础信息已保存');
    } catch {
      /* 校验未通过，错误已渲染到表单项上 */
    }
  };

  return (
    <div className="plugin-basic">
      <div className="plugin-detail__content-header">
        <div className="plugin-detail__content-heading">
          <h2 className="plugin-detail__content-title">基础信息</h2>
          <p className="plugin-detail__content-tip">
            名称、分类、简介与帮助文档用于插件在列表和编排页的展示；插件标识创建后不可修改。
          </p>
        </div>
        {editable ? (
          <Button type="primary" onClick={handleSave}>
            保存
          </Button>
        ) : null}
      </div>

      {!editable ? (
        <div className="plugin-detail__notice">
          <InfoCircleOutlined className="plugin-detail__notice-icon" />
          <span>该插件为系统预置，基础信息随产品版本升级维护，不支持修改。</span>
        </div>
      ) : null}

      <Form<BasicFormValues>
        form={form}
        layout="vertical"
        className="plugin-basic__form"
        disabled={!editable}
      >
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

        <Form.Item label="插件标识" tooltip="插件唯一标识，创建后不可修改">
          <Input value={plugin.identifier} disabled />
        </Form.Item>

        <Form.Item
          label="插件分类"
          name="category"
          rules={[{ required: true, message: '请选择插件分类' }]}
          tooltip="分类取自「系统设置 → 分类管理」的插件分类字典"
        >
          <Select placeholder="请选择插件分类" options={categoryOptions} />
        </Form.Item>

        <Form.Item
          label="插件简介"
          name="description"
          tooltip="0-50 个字符，非必填"
        >
          <Input.TextArea placeholder="请输入插件简介" rows={3} maxLength={50} showCount />
        </Form.Item>

        <Form.Item
          label="帮助文档链接"
          name="helpDocUrl"
          tooltip="非必填；填写后在编排页任务面板提供「查看文档」入口"
        >
          <Input placeholder="https://" />
        </Form.Item>

        <Form.Item label="图标">
          <div className="plugin-basic__icon-row">
            <PluginIcon color={iconColor} text={iconText} size="large" />
            <div className="plugin-basic__icon-controls">
              <div className="plugin-basic__icon-colors">
                {PLUGIN_ICON_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`plugin-basic__icon-color${
                      iconColor === color ? ' plugin-basic__icon-color--active' : ''
                    }`}
                    style={{ background: color }}
                    disabled={!editable}
                    aria-label={`选择图标颜色 ${color}`}
                    onClick={() => setIconColor(color)}
                  />
                ))}
              </div>
              <Input
                className="plugin-basic__icon-text"
                value={iconText}
                placeholder="图标文字，最多 4 个字符"
                maxLength={4}
                disabled={!editable}
                onChange={(e) => {
                  setIconTextTouched(true);
                  setIconText(e.target.value);
                }}
              />
            </div>
          </div>
        </Form.Item>
      </Form>

      {/* 归属与时间线：只读事实，编辑入口在「权限管理」里 */}
      <div className="plugin-basic__meta">
        <div className="plugin-basic__meta-item">
          <span className="plugin-basic__meta-label">所有者</span>
          <span className="plugin-basic__meta-value">{formatUsernameLabel(plugin.developer)}</span>
        </div>
        <div className="plugin-basic__meta-item">
          <span className="plugin-basic__meta-label">创建时间</span>
          <span className="plugin-basic__meta-value">{plugin.createdAt}</span>
        </div>
        <div className="plugin-basic__meta-item">
          <span className="plugin-basic__meta-label">最后更新</span>
          <span className="plugin-basic__meta-value">{plugin.updatedAt}</span>
        </div>
      </div>
    </div>
  );
}
