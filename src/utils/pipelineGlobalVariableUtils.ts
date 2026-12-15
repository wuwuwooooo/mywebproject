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
 * 凭证参数在任务里的引用写法（**需求文档口径**）。
 *
 * 参数里存的是凭证标识（如 sitRepo），任务里仍然写 `${参数名}`——
 * 不直接写凭证标识，是为了让「参数名」这层成为稳定的间接引用：
 * 换凭证只改参数默认值，脚本一行都不用动。
 *
 * 注意与 `formatVariableRef` 的区别：那个是原型里演示用的 `${{参数名}}`（重构版本写法），
 * 这个是给现版本开发依据的 `${参数名}`。原型不改写法的原因是它要拿去演示重构形态。
 */
export function formatCredentialVariableRef(variableName: string): string {
  return `\${${variableName}}`;
}

/** 取凭证参数当前指向的凭证标识（空表示未配置） */
export function getCredentialRefValue(variable: PipelineGlobalVariable): string {
  return isCredentialVariableType(variable.type) ? variable.defaultValue.trim() : '';
}

/* ==========================================================================
   凭证组件输入框的取值解析
   ==========================================================================

   同一个输入框两用：选一条凭证落成「固定凭证」，写参数引用落成「引用凭证参数」。
   决定走哪条路的不是某个模式开关，而是输入内容本身的写法 ——
   编排人写字的时候脑子里想的已经是哪一种，让他再点一次模式纯属多余。

   三种写法各有归属（与需求里的消歧规则一致）：
     ${{参数名}}  双花括号只解析成参数，查不到就是参数不存在，不再回退去当凭证
     ${名}        单花括号先查参数，查不到才当凭证标识 —— 兼容存量流水线里
                  直接引用凭证的写法，也让「拼错参数名」不至于报成「凭证不存在」
     裸标识       一律当凭证标识

   例外一条：${{pipeline.credential.<标识>}} 虽然也是双花括号，但它是凭证的
   完整引用写法（凭证管理页「复制引用」给的就是它），按凭证处理 ——
   否则复制出来贴回任务就被当成「不存在的参数」。
   ========================================================================== */

/** 双花括号参数引用 */
const DOUBLE_BRACE_REF = /^\$\{\{([^{}]+)\}\}$/;
/** 单花括号引用：可能是参数，也可能是凭证 */
const SINGLE_BRACE_REF = /^\$\{([^{}]+)\}$/;
/** 凭证完整引用里的固定前缀段（重构写法 ${{pipeline.credential.<标识>}}） */
const CREDENTIAL_REF_SEGMENT = 'pipeline.credential.';

export type CredentialInputKind = 'empty' | 'credential' | 'paramRef';

export interface CredentialInputInspection {
  kind: CredentialInputKind;
  /** 去掉括号后的裸值：凭证标识或参数名 */
  ref: string;
  /** 命中的参数（引用且参数存在时） */
  variable?: PipelineGlobalVariable;
  /**
   * 输入有问题时的提示文案；没问题为 undefined。
   * 分三档用途：参数不存在 / 参数不是凭证类型 / 凭证不存在。
   */
  error?: string;
  /** 输入被当成哪条路：决定提示语与运行时行为 */
  syntax?: 'double' | 'single' | 'bare';
}

/**
 * 解析凭证组件输入框的值。
 *
 * 只做「这条输入指向什么、有没有问题」的判断，不判权限 ——
 * 手写他人的个人凭证标识按需求不拦，真正拦在运行期。
 *
 * `variablesKnown=false` 表示调用方手里没有流水线参数清单（如独立演示画布、
 * 或从 YAML 反推出来的任务）。此时对 `${{...}}` 一律按「引用了一个参数」处理、
 * 不报「参数不存在」：不知道有哪些参数，就无权断言某一个不存在。
 * 凭证完整引用（`${{pipeline.credential.<标识>}}`）不受这个开关影响 ——
 * 它认不认得出是凭证，只取决于凭证中心里有没有这条标识。
 */
export function inspectCredentialInput(
  raw: string,
  variables: PipelineGlobalVariable[],
  credentialExists: (key: string) => boolean,
  variablesKnown = true,
): CredentialInputInspection {
  const value = String(raw ?? '').trim();
  if (!value) return { kind: 'empty', ref: '' };

  const doubleMatch = value.match(DOUBLE_BRACE_REF);
  const singleMatch = value.match(SINGLE_BRACE_REF);
  const byName = (name: string) => variables.find((item) => item.name.trim() === name.trim());

  /* 双花括号：先看是不是凭证完整引用，再按参数解析 */
  if (doubleMatch) {
    const inner = doubleMatch[1].trim();
    /* 凭证管理里「复制引用」给出的就是 ${{pipeline.credential.<标识>}}，
       它是凭证不是参数 —— 双花括号只是重构形态的层级写法 */
    if (inner.startsWith(CREDENTIAL_REF_SEGMENT)) {
      const key = inner.slice(CREDENTIAL_REF_SEGMENT.length).trim();
      if (credentialExists(key)) {
        return { kind: 'credential', ref: key, syntax: 'double' };
      }
      return {
        kind: 'credential',
        ref: key,
        syntax: 'double',
        error: `凭证管理中没有「${key}」这条凭证，请检查拼写`,
      };
    }
    const name = inner;
    const variable = byName(name);
    if (!variable) {
      return {
        kind: 'paramRef',
        ref: name,
        syntax: 'double',
        error: variablesKnown
          ? `当前流水线没有参数「${name}」，请检查参数名或改用凭证标识`
          : undefined,
      };
    }
    if (!isCredentialVariableType(variable.type)) {
      return {
        kind: 'paramRef',
        ref: name,
        variable,
        syntax: 'double',
        error: `参数「${name}」不是凭证类型，执行到该任务时会被拦截`,
      };
    }
    return { kind: 'paramRef', ref: name, variable, syntax: 'double' };
  }

  /* 单花括号：先查参数，查不到再当凭证 */
  if (singleMatch) {
    const name = singleMatch[1].trim();
    const variable = byName(name);
    if (variable) {
      if (!isCredentialVariableType(variable.type)) {
        return {
          kind: 'paramRef',
          ref: name,
          variable,
          syntax: 'single',
          error: `参数「${name}」不是凭证类型，执行到该任务时会被拦截`,
        };
      }
      return { kind: 'paramRef', ref: name, variable, syntax: 'single' };
    }
    if (credentialExists(name)) {
      return { kind: 'credential', ref: name, syntax: 'single' };
    }
    return {
      kind: 'credential',
      ref: name,
      syntax: 'single',
      error: variablesKnown
        ? `凭证管理里没有「${name}」，也不是本流水线的参数，请检查拼写`
        : `凭证管理里没有「${name}」，请检查拼写或先创建`,
    };
  }

  if (!credentialExists(value)) {
    return {
      kind: 'credential',
      ref: value,
      syntax: 'bare',
      error: `凭证管理中没有这个标识，请检查拼写或先创建`,
    };
  }
  return { kind: 'credential', ref: value, syntax: 'bare' };
}

/** 参数引用在原型里的写法：${{参数名}} */
export function formatVariableRef(variableName: string): string {
  return `\${{${variableName}}}`;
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
