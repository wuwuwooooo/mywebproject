import { useEffect, useState } from 'react';
import { Form, Input, Modal, Radio } from 'antd';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import { validatePluginVersion, validateVersionDescription } from '../../utils/pluginUtils';

export type PluginDevSaveMode = 'overwrite' | 'create';

export interface PluginDevSaveFormValues {
  mode: PluginDevSaveMode;
  version?: string;
  description?: string;
}

interface PluginDevSaveModalProps {
  open: boolean;
  /** 已发布仅可创建新版本；未发布/驳回可选覆盖或新建 */
  allowOverwrite: boolean;
  currentVersion: string;
  currentDescription: string;
  existingVersions: string[];
  onCancel: () => void;
  onSubmit: (values: PluginDevSaveFormValues) => void;
}

function suggestNextVersion(current: string, existing: string[]): string {
  const parts = current.split('.');
  const last = parts[parts.length - 1];
  if (parts.length > 0 && /^\d+$/.test(last)) {
    const nextParts = [...parts];
    nextParts[nextParts.length - 1] = String(Number(last) + 1);
    const candidate = nextParts.join('.');
    if (!existing.includes(candidate)) return candidate;
  }
  let suffix = 1;
  let candidate = `${current}.${suffix}`;
  while (existing.includes(candidate)) {
    suffix += 1;
    candidate = `${current}.${suffix}`;
  }
  return candidate;
}

export function PluginDevSaveModal({
  open,
  allowOverwrite,
  currentVersion,
  currentDescription,
  existingVersions,
  onCancel,
  onSubmit,
}: PluginDevSaveModalProps) {
  const [form] = Form.useForm<PluginDevSaveFormValues>();
  const [mode, setMode] = useState<PluginDevSaveMode>(allowOverwrite ? 'overwrite' : 'create');
  const createOnly = !allowOverwrite;

  useEffect(() => {
    if (!open) return;
    const initialMode: PluginDevSaveMode = allowOverwrite ? 'overwrite' : 'create';
    setMode(initialMode);
    form.setFieldsValue({
      mode: initialMode,
      version: suggestNextVersion(currentVersion, existingVersions),
      description: currentDescription || '初始化创建',
    });
  }, [open, allowOverwrite, currentVersion, currentDescription, existingVersions, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      const effectiveMode = createOnly ? 'create' : values.mode;
      if (effectiveMode === 'overwrite') {
        onSubmit({ mode: 'overwrite' });
        return;
      }

      const version = (values.version ?? '').trim();
      const description = (values.description ?? '').trim();
      const versionErr = validatePluginVersion(version);
      if (versionErr) {
        form.setFields([{ name: 'version', errors: [versionErr] }]);
        return;
      }
      if (existingVersions.includes(version)) {
        form.setFields([{ name: 'version', errors: ['版本号已存在'] }]);
        return;
      }
      const descErr = validateVersionDescription(description);
      if (descErr) {
        form.setFields([{ name: 'description', errors: [descErr] }]);
        return;
      }
      onSubmit({ mode: 'create', version, description });
    } catch {
      /* validation failed */
    }
  };

  const showVersionFields = createOnly || mode === 'create';

  return (
    <Modal
      title={createOnly ? '创建为新版本' : '保存版本'}
      open={open}
      centered
      onCancel={onCancel}
      onOk={() => void handleOk()}
      okText={createOnly ? '创建版本' : '保存版本'}
      cancelText="取消"
      destroyOnHidden
      width={MODAL_WIDTH.confirm}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        {!createOnly && (
          <Form.Item name="mode" label="保存方式" rules={[{ required: true, message: '请选择保存方式' }]}>
            <Radio.Group
              onChange={(e) => {
                const next = e.target.value as PluginDevSaveMode;
                setMode(next);
                form.setFieldValue('mode', next);
                if (next === 'create') {
                  form.setFieldsValue({
                    version: suggestNextVersion(currentVersion, existingVersions),
                    description: currentDescription || '初始化创建',
                  });
                }
              }}
            >
              <Radio value="overwrite">覆盖当前版本</Radio>
              <Radio value="create">创建为新版本</Radio>
            </Radio.Group>
          </Form.Item>
        )}

        {showVersionFields && (
          <>
            <Form.Item
              label="版本号"
              name="version"
              rules={[{ required: true, message: '请输入版本号' }]}
              extra='支持字母、数字、"."、"_"、"-"'
            >
              <Input placeholder="例如 1.0.1" />
            </Form.Item>
            <Form.Item
              label="版本说明"
              name="description"
              rules={[{ required: true, message: '请输入版本说明' }]}
              extra="200 字以内"
            >
              <Input.TextArea placeholder="请输入版本说明" rows={4} maxLength={200} showCount />
            </Form.Item>
          </>
        )}
      </Form>
    </Modal>
  );
}
