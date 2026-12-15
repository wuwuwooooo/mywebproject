/**
 * 通用「选项配置」能力
 *
 * 插件开放平台 1010 迭代：选择器组件的选项来源支持「手动录入 / 调用接口获取 / 引用参数」。
 * 这套配置结构被抽成平台通用能力，下列三处复用同一套数据与交互：
 * ① 全局参数 / 阶段参数的单选、多选
 * ② 插件开放平台 → 表单配置 → 选择器组件
 * ③ 插件开放平台 → 表单配置 → 人工审批 → 审批弹窗内选择类字段的候选值
 */

/** 单个选项 */
export interface OptionItem {
  label: string;
  value: string;
}

/** 选项来源：手动录入 / 调用接口获取 / 引用参数 */
export type OptionSource = 'manual' | 'api' | 'param';

/** 接口请求方法。GET 请求不携带请求体 */
export type OptionRequestMethod = 'GET' | 'POST';

/** 请求头 / 键值对 */
export interface KeyValueItem {
  key: string;
  value: string;
}

/**
 * 操作人身份参数（三个固定参数名）
 *
 * 与流水线内置参数（pipeline.*）并列的独立参数，但语义相反：内置参数描述「这一次运行」，
 * 操作人参数描述「此刻在配置这个任务的人」，属编排态。运行期无此角色，故不进内置参数名册。
 *
 * 只在编排态配置接口（选择器 / 审批弹窗候选项等）的请求头、query、请求体里可引用；
 * 写到运行期上下文（条件判断、其他插件入参）时编排期校验直接拦截，不静默取空值。
 *
 * 注意：当前版本尚未上参数重构，引用写法沿用老版 `${参数名}`，不是 ${{}}。
 */
export const OPERATOR_PARAM_NAMES = {
  username: 'OPERATOR_USERNAME',
  nickname: 'OPERATOR_NICKNAME',
  userId: 'OPERATOR_USERID',
} as const;

/** 三个可取字段的完整引用写法 */
export const OPERATOR_PARAM_REFS = {
  username: '${OPERATOR_USERNAME}',
  nickname: '${OPERATOR_NICKNAME}',
  userId: '${OPERATOR_USERID}',
} as const;

/** 参数弹层展示用的说明 */
export const OPERATOR_PARAM_DOCS: {
  ref: string;
  param: string;
  label: string;
  hint: string;
}[] = [
  {
    ref: OPERATOR_PARAM_REFS.username,
    param: OPERATOR_PARAM_NAMES.username,
    label: '用户名',
    hint: '企业内唯一，适合目标系统做身份过滤与鉴权；用户改名后取值随之变化',
  },
  {
    ref: OPERATOR_PARAM_REFS.nickname,
    param: OPERATOR_PARAM_NAMES.nickname,
    label: '昵称',
    hint: '允许重复、随用户自行修改，仅适合展示，不作唯一标识',
  },
  {
    ref: OPERATOR_PARAM_REFS.userId,
    param: OPERATOR_PARAM_NAMES.userId,
    label: '用户 ID',
    hint: '全局唯一、不随改名变化，但与用户名不互通',
  },
];

/** 是否引用了操作人身份参数 */
export function hasOperatorRef(text: string): boolean {
  return /^\s*\$\{\s*OPERATOR_[A-Z]+\s*}/.test(text);
}

/** 通过接口获取选项的配置 */
export interface RemoteOptionConfig {
  method: OptionRequestMethod;
  /** 接口地址，支持 ${} 引用全局参数 */
  url: string;
  /** 请求头列表 */
  headers: KeyValueItem[];
  /** 请求体（JSON 文本），支持 ${} 引用参数；GET 请求不使用 */
  body: string;
  /** 选项标题提取表达式，如 $.data.list[*].label */
  labelPath: string;
  /** 选项值提取表达式，如 $.data.list[*].value */
  valuePath: string;
  /** 超时时间（秒） */
  timeout: number;
  /**
   * 是否开启远程检索：接口支持按关键字检索时开启。
   * 开启后使用者在选择器中输入的关键字会随请求传给接口，由接口筛选候选项，而不是在前端过滤。
   */
  searchEnabled: boolean;
  /** 接收搜索关键字的参数名，如 keyword；作为查询参数拼接在接口地址后 */
  searchKey: string;
  /** 最近一次「调试」拉取到的选项（原型缓存，不落库） */
  fetchedOptions?: OptionItem[];
}

/** 引用参数作为选项的配置 */
export interface ParamOptionConfig {
  /**
   * 参数名，如 imagelist。
   * 支持引用全局参数、系统参数与插件表单参数；平台在使用时解析该参数的值作为候选项。
   */
  paramName: string;
}

/** 完整的选项配置 */
export interface OptionConfig {
  source: OptionSource;
  /** source = manual 时手动维护的选项 */
  options: OptionItem[];
  /** source = api 时通过接口获取的配置 */
  remote: RemoteOptionConfig;
  /** source = param 时引用的参数 */
  param: ParamOptionConfig;
}

export const OPTION_SOURCE_OPTIONS: { value: OptionSource; label: string }[] = [
  { value: 'manual', label: '手动录入' },
  { value: 'api', label: '调用接口获取' },
  { value: 'param', label: '引用参数' },
];

export const OPTION_REQUEST_METHOD_OPTIONS: { value: OptionRequestMethod; label: string }[] = [
  { value: 'GET', label: 'GET' },
  { value: 'POST', label: 'POST' },
];

/** 选项示例默认最多展示条数 */
export const OPTION_PREVIEW_LIMIT = 5;

/** 默认请求超时（秒） */
export const DEFAULT_OPTION_TIMEOUT = 15;

export function createEmptyOptionItem(): OptionItem {
  return { label: '', value: '' };
}

export function createEmptyHeader(): KeyValueItem {
  return { key: '', value: '' };
}

/** 默认的搜索关键字参数名 */
export const DEFAULT_SEARCH_KEY = 'keyword';

export function createDefaultRemoteOptionConfig(
  partial?: Partial<RemoteOptionConfig>,
): RemoteOptionConfig {
  return {
    method: 'GET',
    url: '',
    headers: [{ key: 'Content-Type', value: 'application/json' }],
    body: '{ "spaceKey": "${spaceKey}" }',
    labelPath: '',
    valuePath: '',
    timeout: DEFAULT_OPTION_TIMEOUT,
    searchEnabled: false,
    searchKey: DEFAULT_SEARCH_KEY,
    ...partial,
  };
}

export function createDefaultParamOptionConfig(
  partial?: Partial<ParamOptionConfig>,
): ParamOptionConfig {
  return {
    paramName: '',
    ...partial,
  };
}

export function createDefaultOptionConfig(partial?: Partial<OptionConfig>): OptionConfig {
  return {
    source: 'manual',
    options: [createEmptyOptionItem()],
    remote: createDefaultRemoteOptionConfig(),
    param: createDefaultParamOptionConfig(),
    ...partial,
  };
}

/** 参数值解析候选选项的结果 */
export interface ParamOptionParseResult {
  options: OptionItem[];
  /** 参数值不是合法的 JSON 数组时为 true，供运行时给出明确提示 */
  invalid: boolean;
}

/**
 * 解析参数值作为候选项
 * 规则：参数值必须是 JSON 数组，元素形如「选项标题:选项值」；
 * 例如 ["a:b","x:y"] 解析出两个选项（标题 a 值 b、标题 x 值 y）。
 * 元素中不含冒号时，标题与值相同。
 */
export function parseParamOptions(raw: string): ParamOptionParseResult {
  const text = raw.trim();
  if (!text) return { options: [], invalid: false };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { options: [], invalid: true };
  }
  if (!Array.isArray(parsed)) return { options: [], invalid: true };

  const options: OptionItem[] = [];
  parsed.forEach((item) => {
    if (typeof item !== 'string') return;
    const line = item.trim();
    if (!line) return;
    const idx = line.indexOf(':');
    if (idx > 0) {
      options.push({ label: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() });
      return;
    }
    options.push({ label: line, value: line });
  });

  return { options, invalid: false };
}

/** 至少填写了选项值的选项才算有效 */
export function getValidOptionItems(options: OptionItem[]): OptionItem[] {
  return options.filter((opt) => opt.value.trim() !== '');
}

/** 切换选项来源时重置对应结构（保留用户已填内容） */
export function switchOptionSource(prev: OptionConfig, source: OptionSource): OptionConfig {
  if (source === prev.source) return prev;
  if (source === 'manual') {
    return {
      ...prev,
      source,
      options: prev.options.length > 0 ? prev.options : [createEmptyOptionItem()],
    };
  }
  return {
    ...prev,
    source,
    remote: {
      ...prev.remote,
      fetchedOptions: prev.remote.fetchedOptions,
    },
  };
}

/** 单选的默认值必须落在候选值内，否则清空 */
export function sanitizeSingleOptionDefault(
  defaultValue: string,
  options: OptionItem[],
): string {
  const values = new Set(options.map((opt) => opt.value));
  return values.has(defaultValue) ? defaultValue : '';
}

/** 多选的默认值数组过滤掉失效项 */
export function sanitizeMultiOptionDefault(
  defaultValues: string[],
  options: OptionItem[],
): string[] {
  const values = new Set(options.map((opt) => opt.value));
  return defaultValues.filter((v) => values.has(v));
}
