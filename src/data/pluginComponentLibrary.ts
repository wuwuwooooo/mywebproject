/** 组件库：基础 + 业务组件类型 */
export type PluginComponentCategory = 'basic' | 'business';

export type PluginComponentType =
  | 'input'
  | 'textarea'
  | 'commandEditor'
  | 'select'
  | 'remoteSelect'
  | 'radio'
  | 'checkbox'
  | 'switch'
  | 'autoList'
  | 'keyValue'
  | 'credential'
  /**
   * Rancher 集群选择器。
   *
   * 候选项不是插件开发者配的，也不是使用者手动录入的，而是平台按**当前编排人**
   * 在 Rancher 上的权限实时拉回来的集群列表。插件开发者只能声明「这是一个集群选择器」
   * 以及它是否必填，改不了候选来源 —— 这一点与普通选择器（选项来源可选）根本不同。
   */
  | 'rancherCluster'
  | 'artifactUpload'
  | 'privateRepo'
  | 'repoUrl'
  | 'artifactRepo'
  | 'qualityGate'
  | 'approval'
  | 'fileUpload'
  | 'singleFileUpload'
  | 'codeScan'
  | 'title'
  | 'text'
  | 'customHtml'
  | 'report'
  | 'artifact'
  | 'table';

export interface PluginComponentTypeItem {
  type: PluginComponentType;
  label: string;
  category: PluginComponentCategory;
  /** 可用于配置页面 / 结果页面 */
  pages: ('config' | 'result')[];
  /**
   * 是否在「添加组件」列表中隐藏。
   * 1010 迭代：选择器组件已支持手动录入 / 调用接口获取两种选项来源，
   * 「远程选择器」能力被完全覆盖，不再作为新建组件开放；类型本身保留，存量插件配置照常解析与运行。
   */
  hidden?: boolean;
}

export const PLUGIN_COMPONENT_TYPES: PluginComponentTypeItem[] = [
  { type: 'input', label: '输入框', category: 'basic', pages: ['config'] },
  { type: 'textarea', label: '多行文本', category: 'basic', pages: ['config'] },
  { type: 'commandEditor', label: '命令编辑器', category: 'basic', pages: ['config'] },
  { type: 'select', label: '选择器', category: 'basic', pages: ['config'] },
  {
    type: 'remoteSelect',
    label: '远程选择器',
    category: 'basic',
    pages: ['config'],
    hidden: true,
  },
  { type: 'radio', label: '单选', category: 'basic', pages: ['config'] },
  { type: 'checkbox', label: '复选框', category: 'basic', pages: ['config'] },
  { type: 'switch', label: '开关', category: 'basic', pages: ['config'] },
  { type: 'autoList', label: '自增列表', category: 'basic', pages: ['config'] },
  /**
   * iPipe-16645：参数键值对。
   * 「触发流水线」插件的「触发参数」就是这种形态：一行一个 key=value，
   * value 允许写 `${变量}`，用来把父流水线的运行上下文（如本次分支）传给下游。
   */
  { type: 'keyValue', label: '参数键值对', category: 'basic', pages: ['config'] },
  { type: 'credential', label: '选择凭证', category: 'business', pages: ['config'] },
  /**
   * Rancher 集群选择器：候选项由平台按编排人权限实时拉取，
   * 开发者不用、也不能配置选项来源。
   */
  { type: 'rancherCluster', label: 'Rancher 集群选择器', category: 'business', pages: ['config'] },
  { type: 'artifactUpload', label: '产物上传', category: 'business', pages: ['config'] },
  { type: 'approval', label: '人工审批', category: 'business', pages: ['config'] },
  { type: 'fileUpload', label: '文件上传', category: 'business', pages: ['config'] },
  { type: 'codeScan', label: '代码扫描', category: 'business', pages: ['config'] },
  { type: 'title', label: '标题', category: 'basic', pages: ['result'] },
  { type: 'text', label: '文本', category: 'basic', pages: ['result'] },
  { type: 'customHtml', label: '自定义HTML', category: 'basic', pages: ['result'] },
  { type: 'report', label: '报告', category: 'basic', pages: ['result'] },
  { type: 'table', label: '表格', category: 'basic', pages: ['result'] },
];

export const PLUGIN_COMPONENT_TYPE_LABELS: Record<PluginComponentType, string> =
  Object.fromEntries(PLUGIN_COMPONENT_TYPES.map((c) => [c.type, c.label])) as Record<
    PluginComponentType,
    string
  >;

export function getComponentsForPage(page: 'config' | 'result'): PluginComponentTypeItem[] {
  return PLUGIN_COMPONENT_TYPES.filter((c) => c.pages.includes(page) && !c.hidden);
}

export function generateComponentName(): string {
  return `field_${Math.random().toString(36).slice(2, 8)}`;
}

/* ==========================================================================
   审批弹窗待填内容：可添加的字段类型
   —— 只开放基础组件子集；命令编辑器与全部业务组件不适用于审批弹窗
   ========================================================================== */

/** 可在审批弹窗中使用的组件类型（基础组件子集） */
export const APPROVAL_FIELD_TYPE_LIST: PluginComponentType[] = [
  'input',
  'textarea',
  'select',
  'remoteSelect',
  'radio',
  'checkbox',
  'switch',
  'autoList',
];

/** 审批弹窗中不开放的类型 */
export const APPROVAL_EXCLUDED_TYPE_LIST: PluginComponentType[] = [
  'commandEditor',
  'credential',
  'rancherCluster',
  'artifactUpload',
  'privateRepo',
  'repoUrl',
  'artifactRepo',
  'qualityGate',
  'approval',
  'fileUpload',
  'singleFileUpload',
  'codeScan',
];

export function getApprovalFieldTypes(): PluginComponentTypeItem[] {
  return APPROVAL_FIELD_TYPE_LIST.map((t) =>
    PLUGIN_COMPONENT_TYPES.find((c) => c.type === t),
  ).filter((c): c is PluginComponentTypeItem => !!c && !c.hidden);
}

export function getApprovalExcludedTypes(): PluginComponentTypeItem[] {
  return APPROVAL_EXCLUDED_TYPE_LIST.map((t) =>
    PLUGIN_COMPONENT_TYPES.find((c) => c.type === t),
  ).filter((c): c is PluginComponentTypeItem => Boolean(c));
}

export function isApprovalFieldType(type: PluginComponentType): boolean {
  return APPROVAL_FIELD_TYPE_LIST.includes(type);
}

/* ---- 候选值来源 ---- */

/** 需要配置候选值的字段类型（选择类字段） */
export const APPROVAL_OPTION_TYPE_LIST: PluginComponentType[] = [
  'select',
  'remoteSelect',
  'radio',
  'checkbox',
  'autoList',
];

export function needValueSource(type: PluginComponentType): boolean {
  return APPROVAL_OPTION_TYPE_LIST.includes(type);
}
