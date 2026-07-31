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

/** 原型：调试接口并返回响应体与解析后的选项 */
export interface PipelineVariableApiDebugResult {
  /** 解析出的选项（解析失败时为空） */
  options: PipelineVariableOption[];
  /** 接口响应体（JSON 文本，便于填写提取规则 / 查看报错） */
  responseBody: string;
  /** 是否解析成功 */
  ok: boolean;
  /** 失败原因 */
  errorMessage?: string;
}

function buildMockResponsePayload(
  config: PipelineVariableApiOptionsConfig,
  options: PipelineVariableOption[],
): Record<string, unknown> {
  const list = options.map((opt) => ({
    label: opt.label,
    value: opt.value,
    name: opt.label,
    id: opt.value,
  }));
  return {
    code: 0,
    message: 'ok',
    data: {
      list,
      total: list.length,
      url: config.url.trim(),
      extract: {
        labelPath: config.labelPath.trim() || null,
        valuePath: config.valuePath.trim() || null,
      },
    },
  };
}

function resolveMockOptions(url: string): PipelineVariableOption[] {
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

  if (/fail|error|500/i.test(url)) {
    return [];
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

export async function fetchVariableOptionsFromApi(
  config: PipelineVariableApiOptionsConfig,
): Promise<PipelineVariableApiDebugResult> {
  await new Promise((resolve) => setTimeout(resolve, 400));

  const url = config.url.trim();
  if (!url) {
    return {
      ok: false,
      options: [],
      responseBody: JSON.stringify(
        { code: 400, message: '请先填写接口地址', data: null },
        null,
        2,
      ),
      errorMessage: '请先填写接口地址',
    };
  }

  if (/fail|error|500/i.test(url)) {
    return {
      ok: false,
      options: [],
      responseBody: JSON.stringify(
        {
          code: 500,
          message: 'Internal Server Error',
          error: '模拟接口调用失败，请检查接口地址或服务状态',
          path: url,
        },
        null,
        2,
      ),
      errorMessage: '接口调用失败（HTTP 500）',
    };
  }

  const options = resolveMockOptions(url);
  const responseBody = JSON.stringify(buildMockResponsePayload(config, options), null, 2);

  if (!config.labelPath.trim() || !config.valuePath.trim()) {
    return {
      ok: false,
      options: [],
      responseBody,
      errorMessage: '请完善提取规则后再解析选项',
    };
  }

  return {
    ok: true,
    options,
    responseBody,
  };
}
