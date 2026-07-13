import { useEffect } from 'react';
import { Form, Input, Modal, Select, message } from 'antd';
import type { CustomKnowledgeInput, PipelineKnowledgeRecord } from '../../data/pipelineKnowledgeStore';
import type { TroubleshootScenario } from '../../data/mockTroubleshootKnowledge';
import { SCENARIO_OPTIONS } from '../../utils/troubleshootKnowledgeUtils';

interface PipelineKnowledgeFormModalProps {
  open: boolean;
  editingItem: PipelineKnowledgeRecord | null;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (input: CustomKnowledgeInput) => void;
}

interface FormValues {
  scenario: TroubleshootScenario;
  oneLineDiagnosis: string;
  rootCause: string;
  fixGuide: string;
  logPatternStrings: string;
  tags: string;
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

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      form.setFieldsValue({
        scenario: editingItem.scenario,
        oneLineDiagnosis: editingItem.oneLineDiagnosis,
        rootCause: editingItem.rootCause,
        fixGuide: editingItem.fixGuide,
        logPatternStrings: editingItem.logPatternStrings.join('\n'),
        tags: editingItem.tags.join(', '),
      });
    } else {
      form.resetFields();
    }
  }, [open, editingItem, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      onSubmit({
        scenario: values.scenario,
        oneLineDiagnosis: values.oneLineDiagnosis.trim(),
        rootCause: values.rootCause.trim(),
        fixGuide: values.fixGuide.trim(),
        logPatternStrings: parseLines(values.logPatternStrings ?? ''),
        tags: parseLines(values.tags ?? ''),
      });
    } catch {
      message.warning('请完整填写必填项');
    }
  };

  return (
    <Modal
      title={isEdit ? '编辑知识' : '新增自定义知识'}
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
          name="scenario"
          label="绑定场景"
          rules={[{ required: true, message: '请选择场景' }]}
        >
          <Select placeholder="请选择场景" options={SCENARIO_OPTIONS} />
        </Form.Item>
        <Form.Item
          name="oneLineDiagnosis"
          label="一句话诊断"
          rules={[{ required: true, message: '请输入一句话诊断' }]}
        >
          <Input.TextArea rows={2} placeholder="概括首要失败原因" />
        </Form.Item>
        <Form.Item
          name="rootCause"
          label="根因分析"
          rules={[{ required: true, message: '请输入根因分析' }]}
        >
          <Input.TextArea rows={4} placeholder="分类列举可能的根因" />
        </Form.Item>
        <Form.Item
          name="fixGuide"
          label="修复指南"
          rules={[{ required: true, message: '请输入修复指南' }]}
        >
          <Input.TextArea rows={4} placeholder="分步骤描述修复操作" />
        </Form.Item>
        <Form.Item
          name="logPatternStrings"
          label="日志匹配规则"
          extra="每行一条正则，用于 AI 排错时自动匹配该知识"
        >
          <Input.TextArea rows={3} placeholder="cannot find symbol&#10;Compilation failure" />
        </Form.Item>
        <Form.Item name="tags" label="标签" extra="多个标签用逗号分隔">
          <Input placeholder="maven, compile" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
