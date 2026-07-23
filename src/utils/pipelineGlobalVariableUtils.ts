import {
  ENCRYPTED_VALUE_MASK,
  createDefaultApiOptionsConfig,
  createEmptyVariableOption,
  type PipelineGlobalVariable,
  type PipelineGlobalVariableType,
  type PipelineVariableApiOptionsConfig,
  type PipelineVariableOption,
  type PipelineVariableOptionSource,
} from '../data/mockPipelineGlobalVariables';

/** 是否为选择类参数（单选 / 多选） */
export function isSelectVariableType(type: PipelineGlobalVariableType): boolean {
  return type === 'select' || type === 'multiSelect';
}

/** 支持加密的参数类型 */
export function supportsVariableEncryption(type: PipelineGlobalVariableType): boolean {
  return type === 'text' || type === 'textarea';
}

/** 加密参数的展示值 */
export function getVariableDisplayValue(variable: PipelineGlobalVariable): string {
  if (variable.encrypted && variable.defaultValue) {
    return ENCRYPTED_VALUE_MASK;
  }
  return variable.defaultValue;
}

/** 解析多选默认值为数组 */
export function parseMultiSelectDefaultValue(defaultValue: string): string[] {
  if (!defaultValue.trim()) return [];
  return defaultValue
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/** 将多选默认值数组序列化为字符串 */
export function stringifyMultiSelectDefaultValue(values: string[]): string {
  return values.join(',');
}

/** 获取当前可用于默认值选择的选项 */
export function resolveVariableOptions(variable: PipelineGlobalVariable): PipelineVariableOption[] {
  if (!isSelectVariableType(variable.type)) return [];
  if (variable.optionSource === 'api') {
    return variable.apiOptions?.fetchedOptions ?? [];
  }
  return (variable.options ?? []).filter((opt) => opt.value.trim() !== '');
}

/** 有效手动选项（至少有选项值） */
export function getValidManualOptions(options: PipelineVariableOption[]): PipelineVariableOption[] {
  return options.filter((opt) => opt.value.trim() !== '');
}

/** 类型切换 / 补丁时规范化选项与加密字段 */
export function normalizeVariableEncryption(
  variable: PipelineGlobalVariable,
): PipelineGlobalVariable {
  let next = variable;

  if (!supportsVariableEncryption(next.type) && next.encrypted) {
    next = { ...next, encrypted: false };
  }

  if (!isSelectVariableType(next.type)) {
    if (next.optionSource || next.options || next.apiOptions) {
      const { optionSource: _os, options: _opts, apiOptions: _api, ...rest } = next;
      return rest;
    }
    return next;
  }

  const optionSource: PipelineVariableOptionSource = next.optionSource ?? 'manual';
  const options =
    optionSource === 'manual'
      ? next.options && next.options.length > 0
        ? next.options
        : [createEmptyVariableOption()]
      : undefined;
  const apiOptions =
    optionSource === 'api' ? next.apiOptions ?? createDefaultApiOptionsConfig() : undefined;

  return {
    ...next,
    optionSource,
    options,
    apiOptions,
  };
}

/** 切换选项来源时的字段重置（弹窗草稿内使用） */
export function createOptionDraftBySource(
  optionSource: PipelineVariableOptionSource,
  prev?: {
    options?: PipelineVariableOption[];
    apiOptions?: PipelineVariableApiOptionsConfig;
  },
): {
  optionSource: PipelineVariableOptionSource;
  options?: PipelineVariableOption[];
  apiOptions?: PipelineVariableApiOptionsConfig;
} {
  if (optionSource === 'manual') {
    return {
      optionSource: 'manual',
      options:
        prev?.options && prev.options.length > 0 ? prev.options : [createEmptyVariableOption()],
      apiOptions: undefined,
    };
  }
  return {
    optionSource: 'api',
    options: undefined,
    apiOptions: prev?.apiOptions ?? createDefaultApiOptionsConfig(),
  };
}

/** 根据已保存选项过滤默认值，移除失效项 */
export function sanitizeDefaultValueForOptions(
  type: PipelineGlobalVariableType,
  defaultValue: string,
  options: PipelineVariableOption[],
): string {
  const values = new Set(options.map((opt) => opt.value));
  if (type === 'multiSelect') {
    return stringifyMultiSelectDefaultValue(
      parseMultiSelectDefaultValue(defaultValue).filter((v) => values.has(v)),
    );
  }
  return values.has(defaultValue) ? defaultValue : '';
}

/** 原型：根据接口配置模拟拉取选项 */
export async function fetchVariableOptionsFromApi(
  config: PipelineVariableApiOptionsConfig,
): Promise<PipelineVariableOption[]> {
  await new Promise((resolve) => setTimeout(resolve, 400));

  const url = config.url.trim();
  if (!url) {
    throw new Error('请先填写接口地址');
  }
  if (!config.labelPath.trim() || !config.valuePath.trim()) {
    throw new Error('请完善提取规则');
  }

  if (/env|deploy/i.test(url)) {
    return [
      { label: '开发环境', value: 'dev' },
      { label: '测试环境', value: 'test' },
      { label: '预发环境', value: 'staging' },
      { label: '生产环境', value: 'prod' },
    ];
  }

  if (/branch|git/i.test(url)) {
    return [
      { label: 'master', value: 'master' },
      { label: 'develop', value: 'develop' },
      { label: 'release/1.0', value: 'release/1.0' },
    ];
  }

  if (/notify|channel/i.test(url)) {
    return [
      { label: '飞书', value: 'feishu' },
      { label: '邮件', value: 'email' },
      { label: '企业微信', value: 'wecom' },
      { label: '钉钉', value: 'dingtalk' },
      { label: '短信', value: 'sms' },
      { label: 'Webhook', value: 'webhook' },
    ];
  }

  return [
    { label: '选项 A', value: 'option_a' },
    { label: '选项 B', value: 'option_b' },
    { label: '选项 C', value: 'option_c' },
    { label: '选项 D', value: 'option_d' },
    { label: '选项 E', value: 'option_e' },
    { label: '选项 F', value: 'option_f' },
    { label: '选项 G', value: 'option_g' },
  ];
}
