import { useEffect, useMemo, useState } from 'react';
import { Button, Form, Input, Modal, Radio, Select, Tooltip, message } from 'antd';
import {
  CopyOutlined,
  DeleteOutlined,
  InfoCircleOutlined,
  LockOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  CREDENTIAL_CATEGORY_LABEL,
  CREDENTIAL_CATEGORY_OPTIONS,
  CREDENTIAL_FORM_LABEL,
  CREDENTIAL_FORM_OPTIONS,
  CREDENTIAL_GROUP_OPTIONS,
  CREDENTIAL_REF_PREFIX,
  CREDENTIAL_NS_SEPARATOR,
  CREDENTIAL_SCOPE_DESC,
  CREDENTIAL_SERVICE_URL_HINT,
  CREDENTIAL_SERVICE_URL_MAX,
  CREDENTIAL_SLUG_MAX,
  CREDENTIAL_SPACE_OPTIONS,
  CREDENTIAL_TYPE_FIELDS,
  CREDENTIAL_TYPE_USAGE,
  CREDENTIAL_VISIBILITY_LABEL,
  categoryOfType,
  composeCredentialKey,
  composeCredentialType,
  credentialNamespaceOf,
  credentialNamespaceSource,
  extractKeySlug,
  formatCredentialRef,
  isCredentialKeyTaken,
  isLegacyCredentialType,
  parseCredentialKey,
  sanitizeCredentialPart,
  suggestCredentialSlug,
  validateCredentialServiceUrl,
  validateCredentialSlug,
  validateCustomSecretKey,
  type Credential,
  type CredentialCategory,
  type CredentialForm,
  type CredentialInput,
  type CredentialScope,
  type CredentialType,
  type CredentialVisibility,
} from '../../data/mockCredentials';

/** 自定义形态的一行键值对 */
interface CustomSecretPair {
  key: string;
  value: string;
}

/**
 * 编辑态下自定义凭证的初始行：已配置的字段名铺成行（内容留空 = 沿用），
 * 新建时给一行空行，省得用户还要先点一次「添加字段」。
 */
function initialCustomPairs(item: Credential | null): CustomSecretPair[] {
  if (item && item.type === 'custom' && item.secretFields.length > 0) {
    return item.secretFields.map((key) => ({ key, value: '' }));
  }
  return [{ key: '', value: '' }];
}

/**
 * 自定义形态的键值对编辑区。
 *
 * 已配置过的字段名只读：改字段名等于先删后加，放开编辑会让旧内容静默丢失。
 * 想换名字就删掉这一行再添加一行。
 */
function CustomSecretEditor({
  pairs,
  configuredKeys,
  duplicateKeys,
  invalidKeys,
  onChange,
}: {
  pairs: CustomSecretPair[];
  configuredKeys: Set<string>;
  duplicateKeys: string[];
  invalidKeys: string[];
  onChange: (pairs: CustomSecretPair[]) => void;
}) {
  const update = (index: number, patch: Partial<CustomSecretPair>) => {
    onChange(pairs.map((pair, i) => (i === index ? { ...pair, ...patch } : pair)));
  };
  const remove = (index: number) => {
    onChange(pairs.filter((_, i) => i !== index));
  };
  const rowError = (pair: CustomSecretPair): string | null => {
    const key = pair.key.trim();
    if (!key) return pair.value.trim() ? '请先填写字段名' : null;
    if (invalidKeys.includes(key)) return validateCustomSecretKey(key);
    if (duplicateKeys.includes(key)) return '字段名与上面的重复';
    return null;
  };

  return (
    <div className="credential-form__custom">
      {pairs.length > 0 ? (
        <div className="credential-form__custom-head">
          <span>字段名</span>
          <span>内容</span>
          <span />
        </div>
      ) : null}
      {pairs.map((pair, index) => {
        const key = pair.key.trim();
        const configured = configuredKeys.has(key);
        const error = rowError(pair);
        return (
          <div key={`${key}-${index}`} className="credential-form__custom-item">
            <div className="credential-form__custom-row">
              <Tooltip title={configured ? '已配置的字段名不可修改，需要改名请删除本行后重新添加' : ''}>
                <Input
                  value={pair.key}
                  placeholder="如 accessKeyId"
                  maxLength={64}
                  disabled={configured}
                  onChange={(e) => update(index, { key: e.target.value })}
                />
              </Tooltip>
              <Input.Password
                value={pair.value}
                visibilityToggle={false}
                placeholder={configured ? '内容已配置，留空表示不修改' : '请输入内容'}
                onChange={(e) => update(index, { value: e.target.value })}
              />
              <Tooltip title={configured ? '删除该字段：已配置的内容会一并移除' : '删除该字段'}>
                <Button
                  type="text"
                  size="small"
                  icon={<DeleteOutlined />}
                  aria-label="删除字段"
                  onClick={() => remove(index)}
                />
              </Tooltip>
            </div>
            {error ? <p className="credential-form__custom-error">{error}</p> : null}
          </div>
        );
      })}
      <Button
        type="dashed"
        size="small"
        icon={<PlusOutlined />}
        onClick={() => onChange([...pairs, { key: '', value: '' }])}
      >
        添加字段
      </Button>
    </div>
  );
}

interface CredentialFormModalProps {
  open: boolean;
  /** 为空表示新增 */
  editingItem: Credential | null;
  /** 从哪个级别的新增按钮进入，作为新增时的默认值 */
  defaultScope: CredentialScope;
  /** 新增空间级凭证时的默认归属空间（跟随页面的所属空间筛选） */
  defaultSpaceKey: string;
  /**
   * 当前可创建的级别。两种来源：
   * - 没有「管理所有凭证」权限点时只含 personal（空间 / 企业一级不可建）；
   * - 有权限点时三级都在，但空间项仍置灰，因为空间凭证只能在目标空间里创建。
   */
  allowedScopes: CredentialScope[];
  /**
   * 页面作用域，决定「空间」这一项的处置：
   * - `product`  空间项置灰并提示去目标空间创建（空间凭证不在这里建）；
   * - `space`    空间项可选，且归属空间锁定为当前空间。
   */
  pageScope?: 'product' | 'space';
  /** space 作用域下锁定的归属空间 */
  lockedSpaceKey?: string;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (input: CredentialInput) => void;
}

interface FormValues {
  name: string;
  /** 命名空间之后的标识段，提交时与命名空间拼成完整标识 */
  keySlug: string;
  scope: CredentialScope;
  /** 仅空间级需要：归属空间，决定命名空间段 */
  spaceKey?: string;
  /** 凭证大类：代码托管业务凭证 / 通用凭证 */
  category: CredentialCategory;
  /** 仅 category=generic 时有值 */
  form?: CredentialForm;
  /**
   * 服务地址，可留空。
   * 留空 = 不在这里定死地址，引用该凭证的任务由插件自己填写。
   */
  serviceUrl?: string;
  description: string;
  visibility: CredentialVisibility;
  visibleGroups?: string[];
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
  defaultSpaceKey,
  allowedScopes,
  pageScope = 'product',
  lockedSpaceKey,
  saving,
  onCancel,
  onSubmit,
}: CredentialFormModalProps) {
  const isSpaceScope = pageScope === 'space';
  const [form] = Form.useForm<FormValues>();
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  /** 自定义形态的键值对，顺序即展示顺序 */
  const [customPairs, setCustomPairs] = useState<CustomSecretPair[]>([]);

  /**
   * 新增时的默认归属空间。
   *
   * 空间设置下必须锁在当前空间：那一页建出来的凭证只能属于本空间，
   * 归属空间一改就等于在别的空间里凭空建了一条，与本页语义冲突。
   * 产品设置下则跟随列表的「所属空间」筛选。
   */
  const fallbackSpaceKey = lockedSpaceKey ?? defaultSpaceKey;

  const isEdit = Boolean(editingItem);
  const scope = Form.useWatch('scope', form) ?? defaultScope;
  const category = Form.useWatch('category', form) ?? 'generic';
  const formType = Form.useWatch('form', form) ?? 'ssh_key';
  const visibility = Form.useWatch('visibility', form) ?? 'all';
  const keySlug = Form.useWatch('keySlug', form) ?? '';
  /** 空间级凭证的归属空间：命名空间段取它，缺了拼不出标识 */
  const spaceKey = Form.useWatch('spaceKey', form) ?? fallbackSpaceKey;

  /** 命名空间的来源说明：个人=用户名，空间=所属空间的标识，企业=企业标识 */
  const namespaceSource = credentialNamespaceSource(scope, spaceKey);
  /** 编辑中的旧格式标识：没有命名空间段，整串只读展示 */
  const editingLegacy = isEdit && parseCredentialKey(editingItem?.key ?? '').legacy;

  /** 大类 + 形态 → 具体类型；业务凭证的大类就是类型 */
  const type: CredentialType = composeCredentialType(category, formType);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      const cat = categoryOfType(editingItem.type);
      form.setFieldsValue({
        name: editingItem.name,
        keySlug: extractKeySlug(editingItem.key),
        scope: editingItem.scope,
        spaceKey: editingItem.spaceKey,
        category: cat,
        form: cat === 'generic' ? (editingItem.type as CredentialForm) : undefined,
        serviceUrl: editingItem.serviceUrl ?? '',
        description: editingItem.description,
        visibility: editingItem.visibility,
        visibleGroups: editingItem.visibleGroups,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        keySlug: '',
        scope: defaultScope,
        // 新增空间级凭证时默认落在当前筛选的空间上（空间设置下锁死在本空间），避免每次都重新选
        spaceKey: fallbackSpaceKey,
        category: 'generic',
        form: 'ssh_key',
        // 默认不维护服务地址：多数凭证会被不同任务指向不同地址，要定死地址的人自然会填
        serviceUrl: '',
        visibility: 'all',
      });
    }
    setSecrets(
      // 编辑态先把已配置的字段名铺成空值占位：提交时它们代表「沿用原内容」，
      // 没出现在这里的原字段则视为被移除（自定义形态删字段靠的就是这条）
      editingItem ? Object.fromEntries(editingItem.secretFields.map((name) => [name, ''])) : {},
    );
    setCustomPairs(initialCustomPairs(editingItem));
  }, [open, editingItem, defaultScope, fallbackSpaceKey, form]);

  /** 标识合法时给实时引用预览 */
  const refPreview = useMemo(() => {
    // 旧格式标识没有命名空间段，直接展示它原本的引用写法
    if (editingLegacy) return formatCredentialRef(editingItem?.key ?? '');
    const slug = String(keySlug ?? '').trim();
    if (!slug || validateCredentialSlug(slug)) return null;
    return formatCredentialRef(composeCredentialKey(scope, slug, spaceKey));
  }, [editingLegacy, editingItem, keySlug, scope, spaceKey]);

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

  /** 自定义形态字段名的实时体检：重名与非法字符要在行上直接标出来 */
  const customKeyStats = useMemo(() => {
    const counts = new Map<string, number>();
    customPairs.forEach((pair) => {
      const key = pair.key.trim();
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return {
      duplicates: [...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key),
      invalid: [
        ...new Set(
          customPairs
            .map((pair) => pair.key.trim())
            .filter((key) => key && validateCustomSecretKey(key)),
        ),
      ],
    };
  }, [customPairs]);

  const handleOk = async () => {
    const values = await form.validateFields();
    const resolvedType = composeCredentialType(values.category, values.form);

    /* 兜底：产品设置下级别被 UI 置灰了，但万一有别的路径把 space 提上来，这里再拦一次。
       空间设置那一侧本来就该建空间凭证，不拦 */
    if (!isEdit && values.scope === 'space' && !isSpaceScope) {
      throw new Error('空间凭证需在目标空间内创建：请前往目标空间的空间设置 → 凭证管理新建');
    }

    let submittedSecrets: Record<string, string>;

    if (resolvedType === 'custom') {
      // 只保留真正写过的行：两边都空的行是「添加字段」后没填，直接忽略
      const rows = customPairs.filter((pair) => pair.key.trim() || pair.value.trim());
      if (rows.length === 0) throw new Error('请至少添加一个字段');
      if (rows.some((pair) => !pair.key.trim())) throw new Error('有字段还没填字段名');
      if (customKeyStats.duplicates.length > 0) {
        throw new Error(`字段名不能重复：${customKeyStats.duplicates.join('、')}`);
      }
      if (customKeyStats.invalid.length > 0) {
        throw new Error(validateCustomSecretKey(customKeyStats.invalid[0]) ?? '字段名不合法');
      }
      // 新字段必须填内容；已配置字段留空表示沿用
      const blank = rows.find(
        (pair) => !configuredFields.has(pair.key.trim()) && !pair.value.trim(),
      );
      if (blank) throw new Error(`请填写「${blank.key.trim()}」的内容`);

      submittedSecrets = rows.reduce<Record<string, string>>((acc, pair) => {
        acc[pair.key.trim()] = pair.value;
        return acc;
      }, {});
    } else {
      // 只提交当前形态的字段，避免切换形态后残留上一形态的字段名
      const allowed = new Set(fields.map((field) => field.name));
      submittedSecrets = Object.fromEntries(
        Object.entries(secrets).filter(([name]) => allowed.has(name)),
      );
      // 内容字段校验：编辑态已配置的可留空，其余必填
      if (!isEdit || editingItem?.type !== resolvedType) {
        const missing = fields.filter(
          (f) => f.required && f.name !== 'password' && !(submittedSecrets[f.name] ?? '').trim(),
        );
        if (missing.length > 0) {
          throw new Error(`请填写${missing.map((f) => f.label).join('、')}`);
        }
      } else {
        const missing = fields.filter(
          (f) => f.required && !configuredFields.has(f.name) && !(submittedSecrets[f.name] ?? '').trim(),
        );
        if (missing.length > 0) {
          throw new Error(`请填写${missing.map((f) => f.label).join('、')}`);
        }
      }
    }

    onSubmit({
      key: isEdit
        ? (editingItem?.key ?? '')
        : composeCredentialKey(values.scope, values.keySlug ?? '', values.spaceKey),
      name: values.name,
      type: resolvedType,
      scope: values.scope,
      // 空间级凭证的归属空间：创建后不可改（标识里已编码）
      spaceKey: values.scope === 'space' ? values.spaceKey : undefined,
      description: values.description ?? '',
      visibility: values.visibility,
      visibleGroups: values.visibility === 'groups' ? values.visibleGroups : undefined,
      secrets: submittedSecrets,
      // 服务地址不属于密钥内容，每次提交都整体覆盖：清空即退回「由插件填写」
      serviceUrl: values.serviceUrl ?? '',
    });
  };

  /**
   * 确定按钮的兜底：handleOk 里的业务校验（内容没填、字段名重复等）是抛错表达，
   * 不接住的话会变成静默失败——用户点了确定却什么都没发生。
   * 表单自身的校验错误已经画在对应字段上，这里不重复提示。
   */
  const handleConfirm = () => {
    handleOk().catch((error: unknown) => {
      if (typeof error === 'object' && error !== null && 'errorFields' in error) return;
      message.error(error instanceof Error ? error.message : '保存失败');
    });
  };

  /**
   * 所属级别的选项。
   *
   * 两个约束叠在一起：
   *   ① 没有「管理所有凭证」权限点时只剩个人级（allowedScopes 只含 personal）；
   *   ② 产品设置这一侧不建空间凭证——空间凭证只能在目标空间里建。
   * 所以空间项在有权限点时也要列出来但置灰，并写明去哪儿建：直接删掉的话，
   * 用户会以为产品设置压根不支持空间凭证，反而去别处乱找。
   * 空间设置那一侧反过来：空间可选且就是默认项，因为那一页本来就是建空间凭证的地方。
   */
  const scopeOptions = (Object.keys(CREDENTIAL_SCOPE_DESC) as CredentialScope[])
    .filter((key) => allowedScopes.includes(key))
    .map((key) => ({
      value: key,
      label: key === 'personal' ? '个人' : key === 'space' ? '空间' : '企业',
      // 空间侧不锁空间项；产品设置下空间项置灰（编辑既有空间凭证除外）
      disabled: key === 'space' && !isEdit && !isSpaceScope,
    }));
  return (
    <Modal centered
      title={isEdit ? '编辑凭证' : '新建凭证'}
      open={open}
      onCancel={onCancel}
      onOk={handleConfirm}
      confirmLoading={saving}
      okText={isEdit ? '保存' : '创建'}
      cancelText="取消"
      destroyOnHidden
      width={720}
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
          tooltip="名称只用于列表与详情展示，不参与引用；引用凭证请用唯一标识。建议包含用途与环境，如「生产环境部署私钥」"
        >
          <Input placeholder="请输入凭证名称" maxLength={64} allowClear />
        </Form.Item>

        {/* 级别在前：命名空间段由级别决定，选完级别才能拼出完整标识。
            级别的定位说明不再单独占一行，收进标签 Tooltip——长表单里最贵的就是这种解释性小字 */}
        <Form.Item
          label="所属级别"
          name="scope"
          rules={[{ required: true, message: '请选择所属级别' }]}
          tooltip={`${CREDENTIAL_SCOPE_DESC[scope]} 级别决定命名空间：个人取登录用户名、空间取空间标识、企业取企业标识${
            isEdit ? '；标识里已编码级别，创建后不能跨级别迁移' : ''
          }。`}
          extra={
            !isEdit && !isSpaceScope && allowedScopes.includes('space')
              ? '空间凭证需在目标空间内创建：请前往目标空间的空间设置 → 凭证管理新建。'
              : undefined
          }
        >
          <Radio.Group
            optionType="button"
            buttonStyle="solid"
            options={scopeOptions}
            disabled={isEdit}
            onChange={() => {
              // 命名空间跟着级别变：已填的标识段要在新命名空间里重新查重
              if (String(form.getFieldValue('keySlug') ?? '').trim()) {
                void form.validateFields(['keySlug']).catch(() => {});
              }
            }}
          />
        </Form.Item>

        {/* 空间级必须落到具体空间：管理页汇总多个空间的凭证，命名空间段就取所属空间。
            个人 / 企业级没有这一项。空间设置那一侧归属空间锁定为当前空间，不可选 */}
        {scope === 'space' ? (
          <Form.Item
            label="所属空间"
            name="spaceKey"
            rules={[{ required: true, message: '请选择所属空间' }]}
            tooltip={
              isSpaceScope
                ? '空间设置下建的凭证固定归属当前空间；它决定标识的命名空间段'
                : '空间级凭证归属到某一个空间：它决定标识的命名空间段，也决定这条凭证在哪个空间里被引用。标识里已编码所属空间，创建后不能跨空间迁移'
            }
          >
            {/*
              * 空间设置下归属空间锁死在本空间：Select 必须保留（Form.Item 靠它承载 spaceKey 的值，
              * 换成纯文字展示会让提交时的 spaceKey 变成空值），只是禁用并收窄可选范围到当前空间。
              */}
            <Select
              placeholder="请选择所属空间"
              options={isSpaceScope ? CREDENTIAL_SPACE_OPTIONS.filter((o) => o.value === fallbackSpaceKey) : CREDENTIAL_SPACE_OPTIONS}
              disabled={isEdit || isSpaceScope}
              onChange={() => {
                // 命名空间跟着所属空间变：已填的标识段要在新命名空间里重新查重
                if (String(form.getFieldValue('keySlug') ?? '').trim()) {
                  void form.validateFields(['keySlug']).catch(() => {});
                }
              }}
            />
          </Form.Item>
        ) : null}

        {/* 标识 = 命名空间段（只读，取自所属级别／所属空间）+ 标识段（字母数字，其余符号自动剔除）。
            CREDEN_ 前缀已取消，前缀改由引用写法 ${{pipeline.credential.…}} 承担，
            所以这里不再在输入框前挂一段固定前缀。
            「创建后不可改」与旧标识说明都收进 Tooltip，不再各占一行 */}
        <Form.Item
          label="唯一标识"
          required
          tooltip={`命名空间段由所属级别（空间级为所属空间）决定，不可编辑；标识段只支持字母和数字，其他符号自动剔除；引用时写 \${{${CREDENTIAL_REF_PREFIX}<标识>}}。${
            editingLegacy
              ? '这是命名空间规则之前创建的旧标识，仍可正常引用；命名空间段无法补写，如需统一格式请新建凭证并迁移引用。'
              : isEdit
                ? '标识创建后不可修改——它已被流水线引用，变更会断开已有引用。'
                : '标识创建后不可修改。'
          }`}
        >
          {editingLegacy ? (
            <div className="credential-form__key-row">
              <Input
                className="credential-form__key-legacy"
                value={editingItem?.key ?? ''}
                disabled
              />
            </div>
          ) : (
            <div className="credential-form__key-row">
              <Tooltip title={`命名空间取自${namespaceSource}，非法符号已剔除`}>
                <span className="credential-form__key-ns">
                  {credentialNamespaceOf(scope, spaceKey)}
                  {CREDENTIAL_NS_SEPARATOR}
                </span>
              </Tooltip>
              <Form.Item
                name="keySlug"
                noStyle
                normalize={(value) => sanitizeCredentialPart(String(value ?? ''))}
                rules={[
                  {
                    validator: async (_, value) => {
                      const error = validateCredentialSlug(String(value ?? ''));
                      if (error) throw new Error(error);
                      // 编辑态标识不可改，无需查重
                      if (isEdit) return;
                      const full = composeCredentialKey(scope, String(value ?? ''), spaceKey);
                      if (isCredentialKeyTaken(full)) {
                        throw new Error(
                          `该标识在本命名空间（${credentialNamespaceOf(scope, spaceKey)}）内已被占用`,
                        );
                      }
                    },
                  },
                ]}
              >
                <Input
                  placeholder="如 giteeCodeToken（仅字母与数字）"
                  maxLength={CREDENTIAL_SLUG_MAX}
                  disabled={isEdit}
                  autoComplete="off"
                  onPaste={(e) => {
                    // 容忍整体粘贴 ${CREDEN_osc_giteeCodeToken} / CREDEN_osc_giteeCodeToken
                    const text = e.clipboardData.getData('text');
                    if (!/CREDEN_|\$\{/.test(text)) return;
                    e.preventDefault();
                    form.setFieldValue('keySlug', extractKeySlug(text));
                  }}
                  onBlur={(e) => {
                    // 新增态：留空时按名称兜底生成一个建议标识段
                    if (isEdit) return;
                    if (String(e.target.value ?? '').trim()) return;
                    const name = String(form.getFieldValue('name') ?? '').trim();
                    if (!name) return;
                    form.setFieldValue('keySlug', suggestCredentialSlug(name, scope, spaceKey));
                  }}
                />
              </Form.Item>
            </div>
          )}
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

        <Form.Item
          label="凭证类型"
          name="category"
          rules={[{ required: true, message: '请选择凭证类型' }]}
          tooltip={`代码托管业务凭证为历史流水线沿用，凭证内容与平台绑定；通用凭证按凭据形态填写，适用于任意第三方系统，新建建议优先使用。当前选择——${
            isLegacyCredentialType(type)
              ? CREDENTIAL_CATEGORY_LABEL[type as CredentialCategory]
              : `通用凭证 · ${CREDENTIAL_FORM_LABEL[formType as CredentialForm]}`
          }：${CREDENTIAL_TYPE_USAGE[type]}`}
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
            tooltip={`决定需要填写的凭证内容字段；自定义形态的字段名与内容全部由你自己增删。当前选择——${
              CREDENTIAL_FORM_LABEL[formType as CredentialForm]
            }：${CREDENTIAL_TYPE_USAGE[formType as CredentialType]}`}
          >
            <Select
              placeholder="请选择凭据形态"
              options={CREDENTIAL_FORM_OPTIONS}
              onChange={(value: CredentialForm) => {
                // 编辑态切到自定义：把原有字段名铺成行，避免切形态就把内容丢了
                if (value === 'custom' && isEdit && editingItem && customPairs.length === 0) {
                  setCustomPairs(editingItem.secretFields.map((key) => ({ key, value: '' })));
                }
              }}
            />
          </Form.Item>
        ) : null}

        {/* 只有业务凭证才提示「历史沿用」：条件性警告留一行，其余类型说明都进了上面的 Tooltip */}
        {isLegacyCredentialType(type) ? (
          <p className="credential-form__type-legacy-hint">
            该类型为历史流水线沿用的业务凭证，内容字段与平台绑定；新建流水线建议选择「通用凭证」。
          </p>
        ) : null}

        {/* 服务地址：与「凭证内容」分开——它决定访问谁，不是密钥，不加密也不需要重新输入 */}
        <Form.Item
          label={
            <span className="credential-form__label-badge-wrap">
              服务地址
              <span className="credential-form__new-badge">本期新增</span>
            </span>
          }
          name="serviceUrl"
          tooltip={CREDENTIAL_SERVICE_URL_HINT}
          rules={[
            {
              validator: async (_, value) => {
                const error = validateCredentialServiceUrl(String(value ?? ''));
                if (error) throw new Error(error);
              },
            },
          ]}
        >
          <Input
            placeholder="留空则由插件自己填写，如 https://gitlab.example.com"
            maxLength={CREDENTIAL_SERVICE_URL_MAX}
            allowClear
            autoComplete="off"
          />
        </Form.Item>

        {/* 加密说明收进分区标题的 Tooltip：它是一句硬约束，不值得占两行高度 */}
        <div className="credential-form__section-title">
          凭证内容
          <Tooltip
            title={
              type === 'custom'
                ? '字段名与内容都由你自己定义，提交后由平台加密存储，页面不再回显明文。'
                : '凭证内容提交后由平台加密存储，页面不再回显明文，也不支持查看或复制。'
            }
          >
            <InfoCircleOutlined className="credential-form__section-tip" />
          </Tooltip>
        </div>
        {type === 'custom' ? (
          <CustomSecretEditor
            pairs={customPairs}
            configuredKeys={configuredFields}
            duplicateKeys={customKeyStats.duplicates}
            invalidKeys={customKeyStats.invalid}
            onChange={setCustomPairs}
          />
        ) : (
          fields.map((field) => (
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
          ))
        )}

        {scope !== 'personal' ? (
          <>
            <Form.Item
              label="可见范围"
              name="visibility"
              tooltip="授权对象是流水线分组，不是人：被授权分组下的流水线才能引用该凭证"
            >
              <Radio.Group>
                <Radio value="all">{CREDENTIAL_VISIBILITY_LABEL.all}</Radio>
                <Radio value="groups">{CREDENTIAL_VISIBILITY_LABEL.groups}</Radio>
              </Radio.Group>
            </Form.Item>
            {visibility === 'groups' ? (
              <Form.Item
                label="授权分组"
                name="visibleGroups"
                rules={[{ required: true, message: '请选择授权分组' }]}
              >
                <Select
                  mode="multiple"
                  placeholder="请选择可引用该凭证的流水线分组"
                  options={CREDENTIAL_GROUP_OPTIONS}
                  optionFilterProp="label"
                  maxTagCount="responsive"
                />
              </Form.Item>
            ) : null}
          </>
        ) : null}

        <Form.Item label="描述" name="description">
          <Input.TextArea placeholder="说明该凭证的用途（可选）" rows={2} maxLength={200} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
