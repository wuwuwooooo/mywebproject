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
  | 'credential'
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
}

export const PLUGIN_COMPONENT_TYPES: PluginComponentTypeItem[] = [
  { type: 'input', label: '输入框', category: 'basic', pages: ['config'] },
  { type: 'textarea', label: '多行文本', category: 'basic', pages: ['config'] },
  { type: 'commandEditor', label: '命令编辑器', category: 'basic', pages: ['config'] },
  { type: 'select', label: '选择器', category: 'basic', pages: ['config'] },
  { type: 'remoteSelect', label: '远程选择器', category: 'basic', pages: ['config'] },
  { type: 'radio', label: '单选', category: 'basic', pages: ['config'] },
  { type: 'checkbox', label: '复选框', category: 'basic', pages: ['config'] },
  { type: 'switch', label: '开关', category: 'basic', pages: ['config'] },
  { type: 'autoList', label: '自增列表', category: 'basic', pages: ['config'] },
  { type: 'credential', label: '选择凭证', category: 'business', pages: ['config'] },
  { type: 'artifactUpload', label: '产物上传', category: 'business', pages: ['config'] },
  { type: 'approval', label: '人工审批', category: 'business', pages: ['config'] },
  { type: 'fileUpload', label: '文件上传', category: 'business', pages: ['config'] },
  { type: 'codeScan', label: '代码扫描', category: 'business', pages: ['config'] },
  { type: 'title', label: '标题', category: 'basic', pages: ['result'] },
  { type: 'text', label: '文本', category: 'basic', pages: ['result'] },
  { type: 'customHtml', label: '自定义 HTML', category: 'basic', pages: ['result'] },
  { type: 'report', label: '报告', category: 'basic', pages: ['result'] },
  { type: 'table', label: '表格', category: 'basic', pages: ['result'] },
];

export const PLUGIN_COMPONENT_TYPE_LABELS: Record<PluginComponentType, string> =
  Object.fromEntries(PLUGIN_COMPONENT_TYPES.map((c) => [c.type, c.label])) as Record<
    PluginComponentType,
    string
  >;

export function getComponentsForPage(page: 'config' | 'result'): PluginComponentTypeItem[] {
  return PLUGIN_COMPONENT_TYPES.filter((c) => c.pages.includes(page));
}

export function generateComponentName(): string {
  return `field_${Math.random().toString(36).slice(2, 8)}`;
}
