import { useEffect, useMemo } from 'react';
import { Form, Input, Modal, Select, message } from 'antd';
import type { CustomKnowledgeInput, PipelineKnowledgeRecord } from '../../data/pipelineKnowledgeStore';
import { PLUGINS } from '../../data/mockPlugins';

interface PipelineKnowledgeFormModalProps {
  open: boolean;
  editingItem: PipelineKnowledgeRecord | null;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (input: CustomKnowledgeInput) => void;
}

interface FormValues {
  scenarioLabel: string;
  pluginId: string;
  oneLineDiagnosis: string;
  logPatternStrings: string;
  rootCause: string;
  fixGuide: string;
}

function parseLines(value: string): string[] {
  return value
    .split(/[\n,，]/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function PipelineKnowledgeFormModal({
  open,
  editingItem,
  saving,
  onCancel,
  onSubmit,
}: PipelineKnowledgeFormModalProps) {
  const [form] = Form.useForm<FormValues>();
  const isEdit = Boolean(editingItem);

  const pluginOptions = useMemo(
    () =>
      PLUGINS.map((plugin) => ({
        value: plugin.id,
        label: plugin.name,
        searchText: `${plugin.name} ${plugin.identifier}`,
      })),
    [],
  );

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      form.setFieldsValue({
        scenarioLabel: editingItem.scenarioLabel,
        pluginId: editingItem.pluginId,
        oneLineDiagnosis: editingItem.oneLineDiagnosis,
        logPatternStrings: editingItem.logPatternStrings.join('\n'),
        rootCause: editingItem.rootCause,
        fixGuide: editingItem.fixGuide,
      });
    } else {
      form.resetFields();
    }
  }, [open, editingItem, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      onSubmit({
        scenarioLabel: values.scenarioLabel.trim(),
        pluginId: values.pluginId,
        oneLineDiagnosis: values.oneLineDiagnosis.trim(),
        rootCause: values.rootCause.trim(),
        fixGuide: values.fixGuide.trim(),
        logPatternStrings: parseLines(values.logPatternStrings ?? ''),
        tags: [],
      });
    } catch {
      message.warning('请完整填写必填项');
    }
  };

  return (
    <Modal
      title={isEdit ? '编辑知识' : '新增知识'}
      open={open}
      onCancel={onCancel}
      onOk={() => void handleOk()}
      confirmLoading={saving}
      okText={isEdit ? '保存' : '创建'}
      width={640}
      destroyOnClose
    >
      <Form form={form} layout="vertical" className="ai-knowledge-audit__form">
        <Form.Item
          name="scenarioLabel"
          label="场景"
          rules={[{ required: true, message: '请输入场景' }]}
        >
          <Input placeholder="请输入场景，如任务名称" maxLength={80} showCount />
        </Form.Item>
        <Form.Item
          name="pluginId"
          label="类型"
          rules={[{ required: true, message: '请选择类型' }]}
          extra="选择插件类型，AI 排错时将按该类型过滤匹配知识"
        >
          <Select
            showSearch
            placeholder="请选择插件"
            options={pluginOptions}
            optionFilterProp="searchText"
            filterOption={(input, option) =>
              String(option?.searchText ?? option?.label ?? '')
                .toLowerCase()
                .includes(input.trim().toLowerCase())
            }
          />
        </Form.Item>
        <Form.Item
          name="oneLineDiagnosis"
          label="问题描述"
          rules={[{ required: true, message: '请输入问题描述' }]}
        >
          <Input.TextArea rows={2} placeholder="概括失败现象或首要问题" />
        </Form.Item>
        <Form.Item
          name="logPatternStrings"
          label="日志匹配规则"
          rules={[{ required: true, message: '请输入日志匹配规则' }]}
          extra="每行一条关键字或正则，用于 AI 排错时自动匹配该知识"
        >
          <Input.TextArea rows={3} placeholder={"cannot find symbol\nCompilation failure"} />
        </Form.Item>
        <Form.Item
          name="rootCause"
          label="根因分析"
          rules={[{ required: true, message: '请输入根因分析' }]}
        >
          <Input.TextArea rows={4} placeholder="说明导致失败的根本原因" />
        </Form.Item>
        <Form.Item
          name="fixGuide"
          label="解决方案"
          rules={[{ required: true, message: '请输入解决方案' }]}
        >
          <Input.TextArea rows={4} placeholder="分步骤描述可操作的修复方案" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
