import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Form, Input, Modal, Radio, Select, Tooltip, message } from 'antd';
import { CopyOutlined, InfoCircleOutlined, LockOutlined } from '@ant-design/icons';
import {
  CREDENTIAL_CATEGORY_LABEL,
  CREDENTIAL_CATEGORY_OPTIONS,
  CREDENTIAL_FORM_LABEL,
  CREDENTIAL_FORM_OPTIONS,
  CREDENTIAL_KEY_PREFIX,
  CREDENTIAL_MEMBER_OPTIONS,
  CREDENTIAL_SCOPE_DESC,
  CREDENTIAL_TYPE_FIELDS,
  CREDENTIAL_TYPE_USAGE,
  CREDENTIAL_VISIBILITY_LABEL,
  categoryOfType,
  composeCredentialKey,
  composeCredentialType,
  extractKeyBody,
  formatCredentialRef,
  isCredentialKeyTaken,
  isLegacyCredentialType,
  suggestCredentialKey,
  validateKeyBody,
  type Credential,
  type CredentialCategory,
  type CredentialForm,
  type CredentialInput,
  type CredentialScope,
  type CredentialType,
  type CredentialVisibility,
} from '../../data/mockCredentials';

interface CredentialFormModalProps {
  open: boolean;
  /** 为空表示新增 */
  editingItem: Credential | null;
  /** 从哪个级别的新增按钮进入，作为新增时的默认值 */
  defaultScope: CredentialScope;
  /** 当前仅允许维护这些级别（个人凭证不允许管理员代建，由入口控制） */
  allowedScopes: CredentialScope[];
  saving: boolean;
  onCancel: () => void;
  onSubmit: (input: CredentialInput) => void;
}

interface FormValues {
  name: string;
  /** 前缀后的本体，提交时拼成完整标识 */
  keyBody: string;
  scope: CredentialScope;
  /** 凭证大类：代码托管业务凭证 / 通用凭证 */
  category: CredentialCategory;
  /** 仅 category=generic 时有值 */
  form?: CredentialForm;
  description: string;
  expiresAt?: string;
  visibility: CredentialVisibility;
  visibleTo?: string[];
}

/** 内容字段：已配置态不回显，只给「重新输入」；新输入为空表示不修改 */
function SecretInput({
  label,
  required,
  configured,
  placeholder,
  multiline,
  tooltip,
  value,
  onChange,
}: {
  label: string;
  required?: boolean;
  configured: boolean;
  placeholder?: string;
  multiline?: boolean;
  tooltip?: string;
  value?: string;
  onChange?: (value: string) => void;
}) {
  const filled = (value ?? '').length > 0;

  const control = multiline ? (
    <Input.TextArea
      value={value}
      placeholder={
        configured && !filled ? '内容已配置，留空表示不修改' : (placeholder ?? `请输入${label}`)
      }
      rows={3}
      onChange={(e) => onChange?.(e.target.value)}
    />
  ) : (
    <Input.Password
      value={value}
      visibilityToggle={false}
      placeholder={
        configured && !filled ? '内容已配置，留空表示不修改' : (placeholder ?? `请输入${label}`)
      }
      onChange={(e) => onChange?.(e.target.value)}
    />
  );

  return (
    <div className="credential-form__secret">
      <div className="credential-form__secret-label">
        <span className="credential-form__secret-title">
          {required ? <span className="credential-form__required">*</span> : null}
          {label}
          {tooltip ? (
            <Tooltip title={tooltip}>
              <InfoCircleOutlined className="credential-form__secret-tip" />
            </Tooltip>
          ) : null}
        </span>
        {configured && !filled ? (
          <span className="credential-form__secret-badge">
            <LockOutlined /> 已配置
          </span>
        ) : null}
      </div>
      {control}
    </div>
  );
}

export function CredentialFormModal({
  open,
  editingItem,
  defaultScope,
  allowedScopes,
  saving,
  onCancel,
  onSubmit,
}: CredentialFormModalProps) {
  const [form] = Form.useForm<FormValues>();
  const [secrets, setSecrets] = useState<Record<string, string>>({});

  const isEdit = Boolean(editingItem);
  const scope = Form.useWatch('scope', form) ?? defaultScope;
  const category = Form.useWatch('category', form) ?? 'generic';
  const formType = Form.useWatch('form', form) ?? 'ssh_key';
  const visibility = Form.useWatch('visibility', form) ?? 'all';
  const keyValue = Form.useWatch('keyBody', form) ?? '';

  /** 大类 + 形态 → 具体类型；业务凭证的大类就是类型 */
  const type: CredentialType = composeCredentialType(category, formType);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      const cat = categoryOfType(editingItem.type);
      form.setFieldsValue({
        name: editingItem.name,
        keyBody: extractKeyBody(editingItem.key),
        scope: editingItem.scope,
        category: cat,
        form: cat === 'generic' ? (editingItem.type as CredentialForm) : undefined,
        description: editingItem.description,
        expiresAt: editingItem.expiresAt,
        visibility: editingItem.visibility,
        visibleTo: editingItem.visibleTo,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        keyBody: '',
        scope: defaultScope,
        category: 'generic',
        form: 'ssh_key',
        visibility: 'all',
      });
    }
    setSecrets({});
  }, [open, editingItem, defaultScope, form]);

  /** 标识合法时给实时引用预览 */
  const refPreview = useMemo(() => {
    const body = String(keyValue ?? '').trim();
    if (!body || validateKeyBody(body)) return null;
    return formatCredentialRef(composeCredentialKey(body));
  }, [keyValue]);

  const handleCopyRef = async () => {
    if (!refPreview) return;
    const text = refPreview;
    try {
      await navigator.clipboard.writeText(text);
      message.success(`已复制：${text}`);
      return;
    } catch {
      /* 非安全上下文兜底 */
    }
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(el);
      if (ok) {
        message.success(`已复制：${text}`);
        return;
      }
      throw new Error('execCommand failed');
    } catch {
      message.info(`引用写法：${text}`);
    }
  };

  const fields = CREDENTIAL_TYPE_FIELDS[type];

  /** 编辑态：已配置的字段可以留空沿用 */
  const configuredFields = useMemo(
    () => new Set(editingItem?.secretFields ?? []),
    [editingItem],
  );

  const handleOk = async () => {
    const values = await form.validateFields();
    const resolvedType = composeCredentialType(values.category, values.form);

    // 内容字段校验：编辑态已配置的可留空，其余必填
    if (!isEdit || editingItem?.type !== resolvedType) {
      const missing = fields.filter(
        (f) => f.required && f.name !== 'password' && !(secrets[f.name] ?? '').trim(),
      );
      if (missing.length > 0) {
        throw new Error(`请填写${missing.map((f) => f.label).join('、')}`);
      }
    } else {
      const missing = fields.filter(
        (f) => f.required && !configuredFields.has(f.name) && !(secrets[f.name] ?? '').trim(),
      );
      if (missing.length > 0) {
        throw new Error(`请填写${missing.map((f) => f.label).join('、')}`);
      }
    }

    onSubmit({
      key: isEdit ? (editingItem?.key ?? '') : composeCredentialKey(values.keyBody ?? ''),
      name: values.name,
      type: resolvedType,
      scope: values.scope,
      description: values.description ?? '',
      expiresAt: values.expiresAt || undefined,
      visibility: values.visibility,
      visibleTo: values.visibility === 'partial' ? values.visibleTo : undefined,
      secrets,
    });
  };

  const scopeOptions = (Object.keys(CREDENTIAL_SCOPE_DESC) as CredentialScope[])
    .filter((key) => allowedScopes.includes(key))
    .map((key) => ({
      value: key,
      label: key === 'personal' ? '个人' : key === 'space' ? '空间' : '企业',
    }));

  return (
    <Modal
      title={isEdit ? '编辑凭证' : '新建凭证'}
      open={open}
      onCancel={onCancel}
      onOk={() => void handleOk()}
      confirmLoading={saving}
      okText={isEdit ? '保存' : '创建'}
      cancelText="取消"
      destroyOnHidden
      width={560}
      className="credential-form-modal"
    >
      <Form form={form} layout="vertical" requiredMark="optional" className="credential-form">
        <Form.Item
          label="凭证名称"
          name="name"
          rules={[
            { required: true, message: '请输入凭证名称' },
            { max: 64, message: '名称不超过 64 个字符' },
          ]}
          tooltip="调用方在流水线中以名称引用该凭证，建议包含用途与环境，如「生产环境部署私钥」"
        >
          <Input placeholder="请输入凭证名称" maxLength={64} allowClear />
        </Form.Item>

        {/* 标识 = 固定前缀 CREDEN_ + 用户输入的本体，前缀不可编辑 */}
        <Form.Item label="唯一标识" required tooltip="前缀 CREDEN_ 固定不可改；流水线任务里写 ${完整标识} 引用本凭证。标识全局唯一，创建后不可修改。">
          <div className="credential-form__key-row">
            <span className="credential-form__key-prefix">{CREDENTIAL_KEY_PREFIX}</span>
            <Form.Item
              name="keyBody"
              noStyle
              rules={[
                {
                  validator: async (_, value) => {
                    const body = String(value ?? '').trim();
                    const error = validateKeyBody(body);
                    if (error) throw new Error(error);
                    const full = composeCredentialKey(body);
                    // 编辑态标识不可改，无需查重
                    if (!isEdit && isCredentialKeyTaken(full)) {
                      throw new Error('该标识已被其他凭证占用（标识需全局唯一）');
                    }
                  },
                },
              ]}
            >
              <Input
                placeholder="如 sitRepo"
                maxLength={58}
                disabled={isEdit}
                autoComplete="off"
                onPaste={(e) => {
                  // 容忍整体粘贴 ${CREDEN_sitRepo} / CREDEN_sitRepo，只取本体
                  const text = e.clipboardData.getData('text');
                  if (!/CREDEN_|\$\{/.test(text)) return;
                  e.preventDefault();
                  const body = extractKeyBody(
                    text.replace(/[${}]/g, ''),
                  );
                  form.setFieldValue('keyBody', body);
                }}
                onBlur={(e) => {
                  // 新增态：留空时按名称兜底生成一个建议标识本体
                  if (isEdit) return;
                  if (e.target.value.trim()) return;
                  const name = String(form.getFieldValue('name') ?? '').trim();
                  if (!name) return;
                  form.setFieldValue(
                    'keyBody',
                    extractKeyBody(suggestCredentialKey(name, scope)),
                  );
                }}
              />
            </Form.Item>
          </div>
        </Form.Item>

        {refPreview ? (
          <div className="credential-form__ref-preview">
            <span className="credential-form__ref-preview-label">任务中引用</span>
            <button
              type="button"
              className="credential-form__ref-code"
              title="点击复制"
              onClick={() => void handleCopyRef()}
            >
              {refPreview}
              <CopyOutlined className="credential-form__ref-code-copy" />
            </button>
          </div>
        ) : null}

        {isEdit ? (
          <p className="credential-form__key-locked">
            标识创建后不可修改——它已被流水线引用，变更会断开已有引用。
          </p>
        ) : null}

        <Form.Item
          label="所属级别"
          name="scope"
          rules={[{ required: true, message: '请选择所属级别' }]}
          tooltip="级别决定凭证的可见范围与管理人，创建后可在同级别内调整，跨级别需重新创建"
        >
          <Radio.Group optionType="button" buttonStyle="solid" options={scopeOptions} />
        </Form.Item>

        {scope ? (
          <p className="credential-form__scope-desc">{CREDENTIAL_SCOPE_DESC[scope]}</p>
        ) : null}

        <Form.Item
          label="凭证类型"
          name="category"
          rules={[{ required: true, message: '请选择凭证类型' }]}
          tooltip="代码托管业务凭证为历史流水线沿用，凭证内容与平台绑定；通用凭证按凭据形态填写，适用于任意第三方系统"
        >
          <Select
            placeholder="请选择凭证类型"
            options={CREDENTIAL_CATEGORY_OPTIONS}
            onChange={(value: CredentialCategory) => {
              // 从业务凭证切到通用凭证时，给一个默认形态，避免二级选择为空
              if (value === 'generic') {
                form.setFieldValue('form', form.getFieldValue('form') ?? 'ssh_key');
              }
            }}
          />
        </Form.Item>

        {category === 'generic' ? (
          <Form.Item
            label="凭据形态"
            name="form"
            rules={[{ required: true, message: '请选择凭据形态' }]}
            tooltip="决定需要填写的凭证内容字段"
          >
            <Select placeholder="请选择凭据形态" options={CREDENTIAL_FORM_OPTIONS} />
          </Form.Item>
        ) : null}

        {type ? (
          <p className="credential-form__type-desc">
            {isLegacyCredentialType(type)
              ? CREDENTIAL_CATEGORY_LABEL[type as CredentialCategory]
              : `通用凭证 · ${CREDENTIAL_FORM_LABEL[type as CredentialForm]}`}
            ：{CREDENTIAL_TYPE_USAGE[type]}
          </p>
        ) : null}

        {isLegacyCredentialType(type) ? (
          <p className="credential-form__type-legacy-hint">
            该类型为历史流水线沿用的业务凭证，内容字段与平台绑定；新建流水线建议选择「通用凭证」。
          </p>
        ) : null}

        <div className="credential-form__section-title">凭证内容</div>
        <Alert
          type="info"
          showIcon={false}
          title="凭证内容提交后由平台加密存储，页面不再回显明文，也不支持查看或复制。"
          className="credential-form__notice"
        />
        {fields.map((field) => (
          <SecretInput
            key={field.name}
            label={field.label}
            required={field.required}
            multiline={field.multiline}
            tooltip={field.tooltip}
            placeholder={field.placeholder}
            configured={configuredFields.has(field.name) && editingItem?.type === type}
            value={secrets[field.name] ?? ''}
            onChange={(value) => setSecrets((prev) => ({ ...prev, [field.name]: value }))}
          />
        ))}

        {scope !== 'personal' ? (
          <>
            <Form.Item
              label="可见范围"
              name="visibility"
              tooltip="指定成员可见时，仅被选中的成员能在流水线中选择该凭证"
            >
              <Radio.Group>
                <Radio value="all">{CREDENTIAL_VISIBILITY_LABEL.all}</Radio>
                <Radio value="partial">{CREDENTIAL_VISIBILITY_LABEL.partial}</Radio>
              </Radio.Group>
            </Form.Item>
            {visibility === 'partial' ? (
              <Form.Item
                label="可见成员"
                name="visibleTo"
                rules={[{ required: true, message: '请选择可见成员' }]}
              >
                <Select
                  mode="multiple"
                  placeholder="请选择可见成员"
                  options={CREDENTIAL_MEMBER_OPTIONS}
                  optionFilterProp="label"
                  maxTagCount="responsive"
                />
              </Form.Item>
            ) : null}
          </>
        ) : null}

        <Form.Item label="到期时间" name="expiresAt" tooltip="留空表示长期有效；到期前 30 天会标记「即将过期」">
          <Input type="date" />
        </Form.Item>

        <Form.Item label="描述" name="description">
          <Input.TextArea placeholder="说明该凭证的用途（可选）" rows={2} maxLength={200} />
        </Form.Item>

        <div className="credential-form__footer-tip">
          <Button type="link" size="small" style={{ padding: 0, height: 'auto' }}>
            查看凭证使用规范
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
