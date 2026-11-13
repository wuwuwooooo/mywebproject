import {
  ENCRYPTED_VALUE_MASK,
  createDefaultApiOptionsConfig,
  createEmptyVariableOption,
  type PipelineGlobalVariable,
  type PipelineGlobalVariableType,
  type PipelineVariableApiHeader,
  type PipelineVariableApiOptionsConfig,
  type PipelineVariableOption,
  type PipelineVariableOptionSource,
} from '../data/mockPipelineGlobalVariables';

/**
 * 实际随请求发出的请求头。
 *
 * 只发「名称非空」的行：用户点了「添加请求头」但没填名字的空行直接丢掉，
 * 否则会向服务端发一个空 header 名，服务端会 400。
 * 值允许为空（有些鉴权头只靠名称），名称与值都去掉首尾空白。
 */
export function activeVariableHeaders(
  config: PipelineVariableApiOptionsConfig,
): PipelineVariableApiHeader[] {
  return (config.headers ?? [])
    .map((header) => ({ key: header.key.trim(), value: header.value.trim() }))
    .filter((header) => header.key !== '');
}

/**
 * 请求里是否带了鉴权头。
 * 判定与「内网接口需要鉴权」这条演示逻辑配套：名称里含 authorization / token / api-key / x-api-key
 * 任一即视为已鉴权，大小写不敏感。
 */
export function hasAuthHeader(config: PipelineVariableApiOptionsConfig): boolean {
  return activeVariableHeaders(config).some((header) =>
    /authorization|token|api[-_]?key/i.test(header.key),
  );
}

/** 是否为选择类参数（单选 / 多选） */
export function isSelectVariableType(type: PipelineGlobalVariableType): boolean {
  return type === 'select' || type === 'multiSelect';
}

/**
 * 是否为凭证类参数。
 *
 * 凭证参数与文本参数的根本差别不在控件，而在「值是什么」：
 * 文本参数存的是值本身，凭证参数存的是指向凭证中心的一条引用。
 * 因此它不参与加密（凭证本身已由凭证中心加密托管），也不允许存明文。
 */
export function isCredentialVariableType(type: PipelineGlobalVariableType): boolean {
  return type === 'credential';
}

/**
 * 支持加密的参数类型。
 * 凭证参数刻意排除：凭证内容已由凭证中心加密存储，参数里只存引用，
 * 再叠一个加密开关会让人以为这里还有一份密钥要管。
 */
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

/* ── 凭证类参数 ── */

/**
 * 凭证参数在任务里的引用写法。
 *
 * 参数里存的是凭证标识（CREDEN_xxx），任务里仍然写 `${参数名}`——
 * 不直接写凭证标识，是为了让「参数名」这层成为稳定的间接引用：
 * 换凭证只改参数默认值，脚本一行都不用动。
 */
export function formatCredentialVariableRef(variableName: string): string {
  return `\${${variableName}}`;
}

/** 取凭证参数当前指向的凭证标识（空表示未配置） */
export function getCredentialRefValue(variable: PipelineGlobalVariable): string {
  return isCredentialVariableType(variable.type) ? variable.defaultValue.trim() : '';
}

/**
 * 凭证参数是否已配置到一条真实存在的凭证上。
 *
 * 只做「有没有值」的判断，不校验该凭证在这条流水线里是否可见——
 * 可见性依赖当前登录人与分组授权，属于执行期校验，配置期给假通过更糟。
 */
export function isCredentialVariableConfigured(variable: PipelineGlobalVariable): boolean {
  return getCredentialRefValue(variable) !== '';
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
    /**
     * 回显本次请求实际发出的内容（含请求头）。
     * 原型里没有真实请求，靠这段让「请求头到底带上没有」可以被看见——
     * 否则用户填了 Header 也无从判断生效与否。
     */
    request: {
      method: 'GET',
      url: config.url.trim(),
      headers: activeVariableHeaders(config),
    },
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

  /**
   * 演示「请求头是用来鉴权的」：
   * 地址里带 auth / secure / private 字样的接口视为内网受保护接口，
   * 没带鉴权头就直接 401，并在响应里回显实际发出的请求头，
   * 让用户一眼看出「是缺了 Authorization 才被拒」，而不是接口地址写错了。
   */
  if (/auth|secure|private/i.test(url) && !hasAuthHeader(config)) {
    return {
      ok: false,
      options: [],
      responseBody: JSON.stringify(
        {
          code: 401,
          message: 'Unauthorized',
          error: '该接口需要鉴权。请在「请求头」中补充 Authorization / X-Api-Key 等鉴权头',
          request: {
            method: 'GET',
            url,
            headers: activeVariableHeaders(config),
          },
        },
        null,
        2,
      ),
      errorMessage: '接口返回 401：缺少鉴权请求头',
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
