import { useEffect } from 'react';
import { Form, Modal, Radio, Select } from 'antd';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import {
  CREDENTIAL_GROUP_OPTIONS,
  CREDENTIAL_SCOPE_LABEL,
  CREDENTIAL_SPACE_OPTIONS,
  CREDENTIAL_VISIBILITY_LABEL,
  credentialOwnerText,
  type Credential,
  type CredentialVisibility,
} from '../../data/mockCredentials';
import '../../styles/credentialManagement.css';

/** 权限管理只动授权，不碰凭证内容 */
export interface CredentialPermissionPatch {
  visibility: CredentialVisibility;
  visibleGroups?: string[];
  visibleSpaces?: string[];
}

interface CredentialPermissionModalProps {
  open: boolean;
  /** 为空表示未选中凭证 */
  item: Credential | null;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (patch: CredentialPermissionPatch) => void;
}

interface FormValues {
  visibility: CredentialVisibility;
  visibleGroups?: string[];
  visibleSpaces?: string[];
}

/**
 * 凭证权限管理（列表「更多 → 权限管理」）。
 *
 * 与「编辑凭证」分开的理由：授权会随团队变化反复调整，而凭证内容基本只在轮换时动，
 * 把两者塞在同一个表单里，每次加一个分组都得把整张表单翻一遍、还容易误改内容。
 *
 * 授权对象有两层：
 *   流水线分组 —— 空间凭证与企业凭证都有，被授权分组下的流水线才能引用；
 *   空间       —— 只有企业凭证有，限定这条凭证能在哪些空间里被引用（留空 = 全部空间）。
 */
export function CredentialPermissionModal({
  open,
  item,
  saving,
  onCancel,
  onSubmit,
}: CredentialPermissionModalProps) {
  const [form] = Form.useForm<FormValues>();
  const visibility = Form.useWatch('visibility', form) ?? 'all';
  const isEnterprise = item?.scope === 'enterprise';

  useEffect(() => {
    if (!open || !item) return;
    form.setFieldsValue({
      visibility: item.visibility,
      visibleGroups: item.visibleGroups,
      visibleSpaces: item.visibleSpaces,
    });
  }, [open, item, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    onSubmit({
      visibility: values.visibility,
      visibleGroups: values.visibility === 'groups' ? values.visibleGroups : undefined,
      visibleSpaces: isEnterprise ? values.visibleSpaces : undefined,
    });
  };

  return (
    <Modal
      title="权限管理"
      open={open}
      onCancel={onCancel}
      onOk={() => void handleOk().catch(() => undefined)}
      confirmLoading={saving}
      okText="保存"
      cancelText="取消"
      destroyOnHidden
      centered
      width={MODAL_WIDTH.form}
      className="credential-permission-modal"
    >
      {item ? (
        <>
          <p className="credential-permission__target">
            {item.name}
            <span className="credential-permission__target-meta">
              {CREDENTIAL_SCOPE_LABEL[item.scope]} · {credentialOwnerText(item)}
            </span>
          </p>

          <Form form={form} layout="vertical" requiredMark="optional">
            <Form.Item
              label="授权范围"
              name="visibility"
              tooltip="授权对象是流水线分组，不是人：被授权分组下的流水线才能引用这条凭证。所有流水线 = 该级别范围内不限制"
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

            {isEnterprise ? (
              <Form.Item
                label="可使用空间"
                name="visibleSpaces"
                tooltip="企业凭证默认对所有空间开放；这里选中的空间数量即为可见范围，留空表示全部空间。清空并保存即恢复「全部空间」"
              >
                <Select
                  mode="multiple"
                  allowClear
                  placeholder="留空表示全部空间可用"
                  options={CREDENTIAL_SPACE_OPTIONS}
                  optionFilterProp="label"
                  maxTagCount="responsive"
                />
              </Form.Item>
            ) : null}

            <p className="credential-permission__note">
              {item.scope === 'space'
                ? `本条凭证归属「${credentialOwnerText(item)}」，只能授权给本空间的流水线分组使用。`
                : '企业凭证可跨空间引用：先限定可使用空间，再决定是否收窄到指定分组。'}
            </p>
          </Form>
        </>
      ) : null}
    </Modal>
  );
}
