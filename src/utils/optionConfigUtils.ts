import {
  DEFAULT_SEARCH_KEY,
  OPTION_PREVIEW_LIMIT,
  type OptionItem,
  type RemoteOptionConfig,
} from '../data/optionConfig';

/** 「调试」接口的结果 */
export interface RemoteOptionDebugResult {
  /** 按提取规则解析出的选项（解析失败时为空） */
  options: OptionItem[];
  /** 接口响应体（JSON 文本，便于填写提取规则 / 查看报错） */
  responseBody: string;
  ok: boolean;
  errorMessage?: string;
}

/**
 * 把搜索关键字作为查询参数拼到接口地址后
 * keyword 为空（或未开启远程检索）时原样返回
 */
export function buildRemoteRequestUrl(config: RemoteOptionConfig, keyword?: string): string {
  const url = config.url.trim();
  if (!config.searchEnabled || !keyword) return url;
  const key = config.searchKey.trim() || DEFAULT_SEARCH_KEY;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}${key}=${encodeURIComponent(keyword)}`;
}

/** 原型：模拟接口按关键字筛选候选项（真实实现由接口自行过滤） */
export function filterOptionItems(items: OptionItem[], keyword: string): OptionItem[] {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return items;
  return items.filter(
    (opt) =>
      opt.label.toLowerCase().includes(kw) ||
      opt.value.toLowerCase().includes(kw),
  );
}

/** 构造请求体预览，让调试面板能直观看到实际发出的请求 */
function buildRequestPreview(
  config: RemoteOptionConfig,
  keyword?: string,
): Record<string, unknown> {
  const preview: Record<string, unknown> = {
    method: config.method,
    url: buildRemoteRequestUrl(config, keyword),
  };
  const headers = config.headers.filter((h) => h.key.trim() !== '');
  if (headers.length > 0) {
    preview.headers = Object.fromEntries(headers.map((h) => [h.key.trim(), h.value]));
  }
  if (config.method !== 'GET' && config.body.trim()) {
    preview.body = config.body;
  }
  return preview;
}

function buildMockResponsePayload(
  config: RemoteOptionConfig,
  options: OptionItem[],
  keyword?: string,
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
    request: buildRequestPreview(config, keyword),
    data: {
      list,
      total: list.length,
      ...(keyword ? { keyword } : {}),
    },
  };
}

/** 按接口地址关键字返回不同候选集，方便原型演示 */
function resolveMockOptions(url: string): OptionItem[] {
  if (/jdk|java|version/i.test(url)) {
    return [
      { label: 'JDK 8', value: '8' },
      { label: 'JDK 11', value: '11' },
      { label: 'JDK 17', value: '17' },
      { label: 'JDK 21', value: '21' },
    ];
  }

  if (/env|deploy/i.test(url)) {
    return [
      { label: '开发环境', value: 'dev' },
      { label: '测试环境', value: 'test' },
      { label: '预发环境', value: 'staging' },
      { label: '生产环境', value: 'prod' },
    ];
  }

  if (/node|host|agent|machine/i.test(url)) {
    return [
      { label: 'node-a（北京一区）', value: 'node-a' },
      { label: 'node-b（北京一区）', value: 'node-b' },
      { label: 'node-c（上海二区）', value: 'node-c' },
      { label: 'node-d（上海二区）', value: 'node-d' },
      { label: 'node-e（广州三区）', value: 'node-e' },
      { label: 'node-f（广州三区）', value: 'node-f' },
      { label: 'node-g（新加坡）', value: 'node-g' },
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

/**
 * 原型：调试接口，返回响应体与按提取规则解析后的选项
 * 真实实现由平台后端发起请求，前端只消费结果
 * keyword 传入时不走缓存、由「接口」按关键字过滤（模拟远程检索）
 */
export async function fetchRemoteOptions(
  config: RemoteOptionConfig,
  keyword?: string,
): Promise<RemoteOptionDebugResult> {
  await new Promise((resolve) => setTimeout(resolve, 400));

  const url = config.url.trim();
  if (!url) {
    return {
      ok: false,
      options: [],
      responseBody: JSON.stringify({ code: 400, message: '请先填写接口地址', data: null }, null, 2),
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

  /* 开启远程检索时，候选项由「接口」按关键字过滤 */
  const options =
    config.searchEnabled && keyword
      ? filterOptionItems(resolveMockOptions(url), keyword)
      : resolveMockOptions(url);
  const responseBody = JSON.stringify(
    buildMockResponsePayload(config, options, config.searchEnabled ? keyword : undefined),
    null,
    2,
  );

  if (!config.labelPath.trim() || !config.valuePath.trim()) {
    return {
      ok: false,
      options: [],
      responseBody,
      errorMessage: '请完善提取规则后再解析选项',
    };
  }

  return { ok: true, options, responseBody };
}

/** 调试结果的摘要文案 */
export function describeDebugOptions(options: OptionItem[]): string {
  if (options.length === 0) return '暂无解析结果';
  return options.length > OPTION_PREVIEW_LIMIT
    ? `共获取${options.length}条，仅展示前${OPTION_PREVIEW_LIMIT}条`
    : `共获取${options.length}条`;
}
