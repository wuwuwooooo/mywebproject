/** 全局参数类型 */
export type PipelineGlobalVariableType = 'text' | 'textarea' | 'select' | 'multiSelect';

/** 单选/多选的选项来源 */
export type PipelineVariableOptionSource = 'manual' | 'api';

/** 选项项 */
export interface PipelineVariableOption {
  label: string;
  value: string;
}

/** 通过接口获取选项的配置 */
export interface PipelineVariableApiOptionsConfig {
  /** 接口地址 */
  url: string;
  /** 选项标题提取表达式，如 $.data.list[*].label */
  labelPath: string;
  /** 选项值提取表达式，如 $.data.list[*].value */
  valuePath: string;
  /** 最近一次成功拉取的选项（原型缓存） */
  fetchedOptions?: PipelineVariableOption[];
}

export interface PipelineGlobalVariable {
  id: string;
  name: string;
  type: PipelineGlobalVariableType;
  required: boolean;
  /**
   * 默认值。
   * - text / textarea / select：字符串
   * - multiSelect：多个值用英文逗号分隔
   */
  defaultValue: string;
  description: string;
  /** 是否加密存储；加密后默认值以 8 个 * 占位展示 */
  encrypted?: boolean;
  /** 单选/多选的选项来源 */
  optionSource?: PipelineVariableOptionSource;
  /** 手动设置的选项列表 */
  options?: PipelineVariableOption[];
  /** 接口获取选项配置 */
  apiOptions?: PipelineVariableApiOptionsConfig;
}

export const PIPELINE_GLOBAL_VARIABLE_TYPE_LABELS: Record<PipelineGlobalVariableType, string> = {
  text: '文本',
  textarea: '多行文本',
  select: '单选',
  multiSelect: '多选',
};

export const PIPELINE_GLOBAL_VARIABLE_TYPE_OPTIONS = (
  Object.entries(PIPELINE_GLOBAL_VARIABLE_TYPE_LABELS) as [PipelineGlobalVariableType, string][]
).map(([value, label]) => ({ value, label }));

export const PIPELINE_VARIABLE_OPTION_SOURCE_OPTIONS: {
  value: PipelineVariableOptionSource;
  label: string;
}[] = [
  { value: 'manual', label: '手动录入' },
  { value: 'api', label: '调用接口获取' },
];

/** 加密参数的占位掩码 */
export const ENCRYPTED_VALUE_MASK = '********';

export function createEmptyVariableOption(): PipelineVariableOption {
  return { label: '', value: '' };
}

export function createDefaultApiOptionsConfig(
  partial?: Partial<PipelineVariableApiOptionsConfig>,
): PipelineVariableApiOptionsConfig {
  return {
    url: '',
    labelPath: '',
    valuePath: '',
    ...partial,
  };
}

export const DEFAULT_PIPELINE_GLOBAL_VARIABLES: PipelineGlobalVariable[] = [
  {
    id: 'var-1',
    name: 'DEPLOY_TOKEN',
    type: 'text',
    required: true,
    defaultValue: 'sk-live-demo-token',
    description: '部署访问令牌',
    encrypted: true,
  },
  {
    id: 'var-2',
    name: 'BUILD_SCRIPT',
    type: 'textarea',
    required: false,
    defaultValue: '#!/bin/bash\necho "build"',
    description: '自定义构建脚本',
    encrypted: false,
  },
  {
    id: 'var-3',
    name: 'DEPLOY_ENV',
    type: 'select',
    required: true,
    defaultValue: 'test',
    description: '部署环境',
    optionSource: 'manual',
    options: [
      { label: '测试环境', value: 'test' },
      { label: '预发环境', value: 'staging' },
      { label: '生产环境', value: 'prod' },
    ],
  },
  {
    id: 'var-4',
    name: 'NOTIFY_CHANNELS',
    type: 'multiSelect',
    required: false,
    defaultValue: 'feishu,email',
    description: '通知渠道',
    optionSource: 'api',
    apiOptions: createDefaultApiOptionsConfig({
      url: 'http://xxx/api/v1/notify/channels',
      labelPath: '$.data.list[*].label',
      valuePath: '$.data.list[*].value',
      fetchedOptions: [
        { label: '飞书', value: 'feishu' },
        { label: '邮件', value: 'email' },
        { label: '企业微信', value: 'wecom' },
        { label: '钉钉', value: 'dingtalk' },
      ],
    }),
  },
];

export function createPipelineGlobalVariable(
  partial?: Partial<PipelineGlobalVariable>,
): PipelineGlobalVariable {
  return {
    id: `var-${Date.now()}`,
    name: '',
    type: 'text',
    required: false,
    defaultValue: '',
    description: '',
    encrypted: false,
    ...partial,
  };
}
