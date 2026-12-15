import { Alert, Form, Input, Modal, Select } from 'antd';
import {
  TEMPLATE_PERMISSION_LABELS,
  type PipelineTemplate,
  type PipelineTemplatePermission,
} from '../../data/mockPipelineTemplates';
import {
  getTemplateCategoryCode,
  getTemplateCategoryName,
  listTemplateCategoryOptions,
} from '../../data/mockTaxonomies';
import '../../styles/templateManagement.css';

export interface TemplateEditValues {
  name: string;
  description: string;
  permission: PipelineTemplatePermission;
  /** 模板分类编码；空串表示未分类 */
  categoryCode: string;
}

interface TemplateEditModalProps {
  open: boolean;
  /** 正在编辑的模板；null 表示没有目标（弹窗此时不会打开） */
  template: PipelineTemplate | null;
  onCancel: () => void;
  onSubmit: (values: TemplateEditValues) => void;
  /**
   * 非空表示该模板存在未修复的问题，此时**不允许保存**。
   * 需求文档：插件不存在时「未修正时：模板不允许保存、不允许对应流水线运行」。
   */
  blockedReason?: string | null;
}

const PERMISSION_OPTIONS: { value: PipelineTemplatePermission; label: string }[] = [
  { value: 'enterprise', label: `${TEMPLATE_PERMISSION_LABELS.enterprise}（企业内全部空间可用）` },
  { value: 'space', label: `${TEMPLATE_PERMISSION_LABELS.space}（仅本空间可用）` },
];

/**
 * 编辑模板弹窗（宽 600，标准表单档位）。
 *
 * 只放开**名称 / 描述 / 模板权限**三项：编排、公共配置、全局参数属于模板内容，
 * 改内容要落到流水线，入口在流水线侧，不在这个轻量弹窗里做，避免出现「改了一半」的模板。
 *
 * 权限一项的口径写进 tooltip：模板权限由创建 / 导入入口决定，这里只是在本环境内调整，
 * 不影响已经导出的文件（导出文件本来就不带权限）。
 */
export function TemplateEditModal({
  open,
  template,
  onCancel,
  onSubmit,
  blockedReason = null,
}: TemplateEditModalProps) {
  const [form] = Form.useForm<TemplateEditValues>();

  /**
   * 分类选项 = 启用中的分类 + 本模板当前归属的那个（即使已停用）。
   * 少了后半段，停用分类下的模板打开弹窗会显示裸编码，用户看不出自己在哪个分类里。
   */
  const categoryOptions = (() => {
    const base = listTemplateCategoryOptions();
    const currentCode = template ? getTemplateCategoryCode(template.id) : undefined;
    if (currentCode && !base.some((o) => o.value === currentCode)) {
      base.unshift({
        value: currentCode,
        label: `${getTemplateCategoryName(template!.id)}（已停用）`,
      });
    }
    return base;
  })();

  return (
    <Modal centered
      open={open}
      title="编辑模板"
      width={600}
      okText="保存"
      cancelText="取消"
      destroyOnHidden
      onCancel={onCancel}
      onOk={() => void form.submit()}
      okButtonProps={{ disabled: Boolean(blockedReason) }}
      afterOpenChange={(nextOpen) => {
        if (!nextOpen || !template) return;
        form.setFieldsValue({
          name: template.name,
          description: template.description,
          permission: template.permission,
          categoryCode: getTemplateCategoryCode(template.id) ?? '',
        });
      }}
    >
      {blockedReason ? (
        <Alert
          type="error"
          showIcon
          className="template-edit__blocked"
          message={blockedReason}
        />
      ) : null}
      <Form<TemplateEditValues>
        form={form}
        layout="vertical"
        className="template-edit__form"
        onFinish={(values) => onSubmit({ ...values, name: values.name.trim() })}
      >
        <Form.Item
          label="模板名称"
          name="name"
          rules={[{ required: true, message: '请输入模板名称' }]}
        >
          <Input placeholder="如：Java Maven 标准构建" maxLength={60} />
        </Form.Item>

        <Form.Item
          label="模板描述"
          name="description"
          tooltip="一句话说明这个模板解决什么场景，选择模板时用来帮同事做判断。"
          rules={[{ max: 120, message: '模板描述不超过 120 个字' }]}
        >
          <Input.TextArea rows={3} placeholder="如：编译构建 + 单元测试 + 代码扫描 + 制品归档" />
        </Form.Item>

        <Form.Item
          label="模板分类"
          name="categoryCode"
          tooltip="分类取自「系统设置 → 分类与标签 → 模板分类」；停用的分类不会出现在下拉里，已归入的模板展示不变。"
        >
          <Select
            allowClear
            placeholder="未分类"
            options={categoryOptions}
          />
        </Form.Item>

        <Form.Item
          label="模板权限"
          name="permission"
          tooltip="模板权限由创建 / 导入入口决定，此处仅在本环境内调整；导出文件不携带权限，导入后按目标入口重新判定。"
        >
          <Select options={PERMISSION_OPTIONS} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
