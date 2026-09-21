import { PLUGIN_COMPONENT_TYPE_LABELS } from '../data/pluginComponentLibrary';
import type { PluginComponentType } from '../data/pluginComponentLibrary';
import type { ApprovalField } from '../data/mockPluginDevConfig';
import { createDefaultOptionConfig, getValidOptionItems } from '../data/optionConfig';
import type { OptionConfig } from '../data/optionConfig';

/**
 * 选择类字段的候选值来源
 *
 * 与插件表单的选择器完全一致：**以选项配置的来源为准**（手动录入 / 调用接口获取 / 引用参数），
 * 不存在独立的「内置数据源」。
 */
export function resolveFieldSource(field: ApprovalField) {
  return resolveFieldOptionConfig(field).source;
}

/** 字段类型 → 审批结果中的值类型 */
export function approvalFieldValueType(
  type: PluginComponentType,
  multiple?: boolean,
): string {
  if (type === 'checkbox' || type === 'autoList') return 'string[]';
  /* 选择器配成多选后，参数同样以数组形式传递（与插件表单的选择器一致） */
  if (type === 'select' && multiple) return 'string[]';
  if (type === 'switch') return 'boolean';
  return 'string';
}

/** 审批弹窗字段的候选值配置，未配置时返回空的手动录入配置 */
export function resolveFieldOptionConfig(field: ApprovalField): OptionConfig {
  return field.optionConfig ?? createDefaultOptionConfig();
}

/** 审批弹窗字段候选值来源的展示文案 */
export function approvalFieldSourceText(field: ApprovalField): string {
  const source = resolveFieldSource(field);
  const config = resolveFieldOptionConfig(field);
  if (source === 'api') {
    return config.remote.url ? `调用接口获取 · ${config.remote.url}` : '调用接口获取';
  }
  if (source === 'param') {
    return config.param.paramName ? `引用参数 · ${config.param.paramName}` : '引用参数';
  }
  const count = getValidOptionItems(config.options).length;
  return count > 0 ? `手动录入 ${count} 项` : '手动录入';
}

/** 选择类字段的候选值来源说明 */
function valueSourceText(field: ApprovalField): string {
  const source = resolveFieldSource(field);
  if (!['select', 'remoteSelect', 'radio', 'checkbox', 'autoList'].includes(field.type)) {
    return '';
  }
  if (source === 'api') {
    return `候选值由「${resolveFieldOptionConfig(field).remote.url || '插件接口'}」返回`;
  }
  if (source === 'param') {
    return `候选值来自参数「${resolveFieldOptionConfig(field).param.paramName || '未指定参数'}」`;
  }
  return `候选值 ${getValidOptionItems(resolveFieldOptionConfig(field).options).length} 项，手动录入`;
}

/** 一条使用参数：参数名 + 说明 */
export interface ApprovalParamItem {
  /** 使用参数名（人工审批组件标识_弹窗字段标识） */
  name: string;
  /** 说明：组件标题 · 字段类型 · 必填性 · 候选值来源 */
  desc: string;
  /** 字段自身的提示信息 */
  note?: string;
  /** 值类型 */
  valueType: string;
  /** 内置参数在配置面板中是否隐藏（仍由平台提供，仅不展示给开发者） */
  hidden?: boolean;
}

/**
 * 审批弹窗内所有字段统一以「人工审批组件标识_弹窗字段标识」作为使用参数名，
 * 步骤配置中直接引用该参数名即可拿到审批人填写的内容。
 */
export function buildApprovalParams(fields: ApprovalField[]): ApprovalParamItem[] {
  return fields.map((field) => {
    const typeText =
      field.type === 'select' && field.multiple
        ? `${PLUGIN_COMPONENT_TYPE_LABELS[field.type]}（多选）`
        : PLUGIN_COMPONENT_TYPE_LABELS[field.type];
    const parts = [field.label, typeText, field.required ? '必填' : '选填'];
    const source = valueSourceText(field);
    if (source) parts.push(source);
    return {
      name: field.name,
      desc: parts.join(' · '),
      note: field.description || undefined,
      valueType: approvalFieldValueType(field.type, field.multiple),
    };
  });
}

/**
 * 审批结果参数：由平台固定提供，插件开发者无需配置，
 * 参数名同样以人工审批组件标识为前缀。
 */
export function buildApprovalResultParams(prefix: string): ApprovalParamItem[] {
  return [
    {
      name: 'APPROVAL_FINAL_RESULT',
      desc: '审批结论 · 通过 Pass / 拒绝 Fail',
      valueType: 'string',
    },
    {
      name: `${prefix}_approvers`,
      desc: '参与本次审批的人员，会签按提交顺序排列',
      valueType: 'string[]',
      hidden: true,
    },
    {
      name: `${prefix}_approvedAt`,
      desc: '审批完成时间 · 如 2026-09-15 10:41:53',
      valueType: 'string',
      hidden: true,
    },
  ];
}
