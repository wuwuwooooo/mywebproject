import type { PluginCategory, PluginRuntime } from '../data/mockPlugins';
import type { PluginBackendStep, PluginFormComponent } from '../data/mockPluginDevConfig';
import type { PluginComponentType } from '../data/pluginComponentLibrary';

export interface PromptAnalysis {
  /** 是否应根据 prompt 动态生成（而非整包套用模板） */
  promptDriven: boolean;
  suggestedName: string;
  category: Exclude<PluginCategory, 'all'>;
  runtime: PluginRuntime;
  hasThirdPartyCall: boolean;
  hasTestSuite: boolean;
  hasHttpApi: boolean;
  hasNotify: boolean;
  hasBuild: boolean;
  hasShell: boolean;
  hasScan: boolean;
  hasDeploy: boolean;
  hasCompute: boolean;
  primaryAction: string;
  templateHint: string | null;
}

interface FieldRule {
  keywords: string[];
  label: string;
  name: string;
  type?: PluginComponentType;
  required?: boolean;
  secret?: boolean;
  defaultValue?: string;
  placeholder?: string;
  description?: string;
}

/** 按匹配优先级排列（越具体越靠前） */
const FIELD_RULES: FieldRule[] = [
  {
    keywords: ['测试套件名称', '套件名称', 'suite name'],
    label: '测试套件名称',
    name: 'test_suite_name',
    required: false,
    placeholder: '请输入测试套件名称',
  },
  {
    keywords: ['测试套件', 'test suite', 'test_suite', '套件 id', 'suite id'],
    label: '测试套件 ID',
    name: 'test_suite_id',
    required: true,
    placeholder: '请输入测试套件 ID',
    description: '第三方平台中的测试套件标识',
  },
  {
    keywords: ['第三方平台', '平台地址', '平台 api', 'platform api', 'platform url'],
    label: '第三方平台地址',
    name: 'platform_api_url',
    required: true,
    placeholder: 'https://api.example.com',
  },
  {
    keywords: ['请求 url', 'request url', 'api url', 'api地址', '接口地址', 'endpoint', '服务地址'],
    label: '请求 URL',
    name: 'request_url',
    required: true,
    placeholder: 'https://api.example.com/v1/invoke',
  },
  {
    keywords: ['请求方法', 'http方法', 'method'],
    label: '请求方法',
    name: 'request_method',
    defaultValue: 'POST',
    required: true,
  },
  {
    keywords: ['请求体', 'request body', 'body', 'payload', '参数体'],
    label: '请求体',
    name: 'request_body',
    type: 'textarea',
    placeholder: 'JSON 或文本请求体',
  },
  {
    keywords: ['webhook', '回调地址', '通知地址'],
    label: 'Webhook 地址',
    name: 'webhook_url',
    secret: true,
    required: true,
  },
  {
    keywords: ['token', 'api key', 'access key', '密钥', '访问密钥', '认证', '凭证', 'apitoken'],
    label: '访问凭证',
    name: 'api_token',
    secret: true,
    required: true,
    placeholder: '请输入 API Token 或密钥',
  },
  {
    keywords: ['超时', 'timeout'],
    label: '超时时间(秒)',
    name: 'timeout',
    defaultValue: '30',
    required: false,
  },
  {
    keywords: ['消息内容', '通知内容', 'message', '推送内容'],
    label: '消息内容',
    name: 'message_content',
    type: 'textarea',
    required: true,
  },
  {
    keywords: ['项目 key', 'project key', 'project_key'],
    label: '项目 Key',
    name: 'project_key',
    required: true,
  },
  {
    keywords: ['sonar', 'sonarqube', '扫描地址', '质量门禁'],
    label: 'SonarQube 地址',
    name: 'sonar_url',
    required: true,
  },
  {
    keywords: ['脚本内容', 'shell', 'bash脚本'],
    label: '脚本内容',
    name: 'script_content',
    type: 'textarea',
    required: true,
    placeholder: '#!/bin/bash',
  },
  {
    keywords: ['工作目录', 'workdir', 'work dir'],
    label: '工作目录',
    name: 'work_dir',
    defaultValue: '/root/workspace',
  },
  {
    keywords: ['构建命令', 'mvn', 'maven命令', 'npm命令', 'gradle'],
    label: '执行命令',
    name: 'build_command',
    type: 'commandEditor',
    required: true,
  },
  {
    keywords: ['命名空间', 'namespace'],
    label: '命名空间',
    name: 'namespace',
    defaultValue: 'default',
  },
  {
    keywords: ['deployment', '部署名称'],
    label: 'Deployment 名称',
    name: 'deployment_name',
    required: true,
  },
  {
    keywords: ['镜像地址', 'image', '镜像名'],
    label: '镜像地址',
    name: 'image',
    required: true,
  },
  {
    keywords: ['第一个数', '第一个数字', 'first'],
    label: '第一个数',
    name: 'first',
    required: true,
  },
  {
    keywords: ['第二个数', '第二个数字', 'second'],
    label: '第二个数',
    name: 'second',
    required: true,
  },
];

const PHRASE_FIELD_MAP: Record<string, Omit<FieldRule, 'keywords'>> = {
  url: { label: '请求 URL', name: 'request_url', required: true },
  地址: { label: '请求 URL', name: 'request_url', required: true },
  方法: { label: '请求方法', name: 'request_method', defaultValue: 'POST', required: true },
  请求体: { label: '请求体', name: 'request_body', type: 'textarea' },
  body: { label: '请求体', name: 'request_body', type: 'textarea' },
  测试套件: { label: '测试套件 ID', name: 'test_suite_id', required: true },
  套件: { label: '测试套件 ID', name: 'test_suite_id', required: true },
  token: { label: '访问凭证', name: 'api_token', secret: true, required: true },
  密钥: { label: '访问凭证', name: 'api_token', secret: true, required: true },
  凭证: { label: '访问凭证', name: 'api_token', secret: true, required: true },
  webhook: { label: 'Webhook 地址', name: 'webhook_url', secret: true, required: true },
  消息: { label: '消息内容', name: 'message_content', type: 'textarea', required: true },
  脚本: { label: '脚本内容', name: 'script_content', type: 'textarea', required: true },
  命令: { label: '执行命令', name: 'build_command', type: 'commandEditor', required: true },
};

function uid(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function normalizePrompt(prompt: string): string {
  return prompt.toLowerCase().replace(/\s+/g, ' ');
}

function matchesKeyword(prompt: string, keyword: string): boolean {
  const k = keyword.toLowerCase();
  if (k.includes(' ')) return prompt.includes(k);
  return new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(prompt);
}

function ruleToComponent(rule: FieldRule): PluginFormComponent {
  return {
    id: uid('cmp'),
    label: rule.label,
    name: rule.name,
    type: rule.type ?? 'input',
    required: rule.required ?? false,
    placeholder: rule.placeholder ?? `请输入${rule.label}`,
    description: rule.description ?? '',
    defaultValue: rule.defaultValue,
    secret: rule.secret,
  };
}

function extractExplicitFieldPhrases(prompt: string): string[] {
  const patterns = [
    /(?:需要)?(?:配置|输入|填写|支持)([^。；;\n]+)/i,
    /(?:包括|包含)([^。；;\n]+)/i,
  ];
  const phrases: string[] = [];
  for (const pattern of patterns) {
    const m = prompt.match(pattern);
    if (!m?.[1]) continue;
    const parts = m[1]
      .split(/[、,，和与及\s]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && !/插件|创建|一个/.test(s));
    phrases.push(...parts);
  }
  return phrases;
}

function mapPhraseToRule(phrase: string): FieldRule | null {
  const lower = phrase.toLowerCase();
  for (const [key, rule] of Object.entries(PHRASE_FIELD_MAP)) {
    if (lower.includes(key)) {
      return { keywords: [], ...rule };
    }
  }
  for (const rule of FIELD_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw.toLowerCase()))) {
      return rule;
    }
  }
  return null;
}

export function extractFieldRulesFromPrompt(prompt: string): FieldRule[] {
  const normalized = normalizePrompt(prompt);
  const seen = new Set<string>();
  const rules: FieldRule[] = [];

  const addRule = (rule: FieldRule) => {
    if (seen.has(rule.name)) return;
    seen.add(rule.name);
    rules.push(rule);
  };

  for (const phrase of extractExplicitFieldPhrases(prompt)) {
    const rule = mapPhraseToRule(phrase);
    if (rule) addRule(rule);
  }

  for (const rule of FIELD_RULES) {
    if (rule.keywords.some((kw) => matchesKeyword(normalized, kw))) {
      addRule(rule);
    }
  }

  // 意图补全：第三方 + 测试套件
  if (
    (normalized.includes('第三方') || normalized.includes('external')) &&
    (normalized.includes('测试套件') || normalized.includes('test suite') || normalized.includes('suite'))
  ) {
    addRule({
      keywords: [],
      label: '第三方平台地址',
      name: 'platform_api_url',
      required: true,
      placeholder: 'https://api.example.com',
    });
    addRule({
      keywords: [],
      label: '访问凭证',
      name: 'api_token',
      secret: true,
      required: true,
    });
    addRule({
      keywords: [],
      label: '测试套件 ID',
      name: 'test_suite_id',
      required: true,
      description: '待执行的测试套件标识',
    });
    if (!seen.has('test_suite_name')) {
      addRule({
        keywords: [],
        label: '测试套件名称',
        name: 'test_suite_name',
        required: false,
      });
    }
  }

  // HTTP/API 调用缺省字段
  if (
    (normalized.includes('http') || normalized.includes('api') || normalized.includes('接口')) &&
    (normalized.includes('调用') || normalized.includes('请求') || normalized.includes('invoke'))
  ) {
    if (!seen.has('request_url')) {
      addRule({ keywords: [], label: '请求 URL', name: 'request_url', required: true });
    }
    if (!seen.has('request_method')) {
      addRule({
        keywords: [],
        label: '请求方法',
        name: 'request_method',
        defaultValue: 'POST',
        required: true,
      });
    }
  }

  // 通知类缺省
  if (normalized.includes('通知') || normalized.includes('推送') || normalized.includes('webhook')) {
    if (!seen.has('webhook_url')) {
      addRule({ keywords: [], label: 'Webhook 地址', name: 'webhook_url', secret: true, required: true });
    }
    if (!seen.has('message_content')) {
      addRule({
        keywords: [],
        label: '消息内容',
        name: 'message_content',
        type: 'textarea',
        required: true,
      });
    }
  }

  return rules;
}

export function buildFormComponentsFromPrompt(prompt: string): PluginFormComponent[] {
  const rules = extractFieldRulesFromPrompt(prompt);
  return rules.map(ruleToComponent);
}

function inferCategory(prompt: string): Exclude<PluginCategory, 'all'> {
  const p = normalizePrompt(prompt);
  if (/扫描|sonar|漏洞|安全/.test(p)) return 'security';
  if (/测试|test|junit|pytest|套件/.test(p)) return 'test';
  if (/构建|编译|maven|gradle|npm|打包/.test(p)) return 'build';
  if (/部署|发布|kubectl|rollout/.test(p)) return 'deploy';
  return 'tool';
}

function inferRuntime(prompt: string, category: Exclude<PluginCategory, 'all'>): PluginRuntime {
  const p = normalizePrompt(prompt);
  if (/主机|shell|bash|kubectl|物理机/.test(p)) return 'host';
  if (/k8s|容器|镜像|编译|构建|扫描|maven|gradle/.test(p) || category === 'build' || category === 'security') {
    return 'k8s';
  }
  if (/api|http|通知|webhook|计算|第三方|serverless|函数/.test(p)) return 'serverless';
  return 'serverless';
}

function inferName(prompt: string, analysis: Partial<PromptAnalysis>): string {
  const custom = prompt.match(/(?:叫做|名为|名称[是为：:]\s*|创建(?:一个)?)\s*[「"']?([^「"'\n，,。]{2,24})/);
  if (custom?.[1]) return custom[1].trim();

  if (analysis.hasTestSuite && analysis.hasThirdPartyCall) return '第三方测试套件执行';
  if (analysis.hasHttpApi) return 'HTTP API 调用';
  if (analysis.hasNotify) return '消息通知';
  if (analysis.hasBuild) return '构建插件';
  if (analysis.hasShell) return 'Shell 脚本执行';
  if (analysis.hasScan) return '代码质量扫描';
  if (analysis.hasDeploy) return 'K8s 应用部署';
  if (analysis.hasCompute) return '数值计算';

  const trimmed = prompt.slice(0, 24).replace(/[，,。；;]/g, '');
  return trimmed.length >= 2 ? trimmed : '自定义插件';
}

export function analyzePrompt(prompt: string): PromptAnalysis {
  const p = normalizePrompt(prompt);
  const hasTestSuite = /测试套件|test suite|test_suite|套件/.test(p);
  const hasThirdPartyCall =
    /第三方|external|开放平台/.test(p) && /调用|执行|invoke|trigger|run/.test(p);
  const hasHttpApi =
    (/http|api|接口|rest/.test(p) && /调用|请求|invoke/.test(p)) || /webhook/.test(p);
  const hasNotify = /通知|推送|钉钉|企微|飞书|message/.test(p);
  const hasBuild = /maven|gradle|npm|构建|编译|打包/.test(p);
  const hasShell = /shell|bash|脚本/.test(p) && !hasBuild;
  const hasScan = /扫描|sonar|漏洞|质量门禁/.test(p);
  const hasDeploy = /部署|kubectl|rollout|发布/.test(p);
  const hasCompute = /加|减|乘|除|计算|相加|运算/.test(p);

  const fieldRules = extractFieldRulesFromPrompt(prompt);
  const promptDriven =
    fieldRules.length >= 2 ||
    hasThirdPartyCall ||
    (hasTestSuite && hasThirdPartyCall) ||
    extractExplicitFieldPhrases(prompt).length > 0;

  const category = inferCategory(prompt);
  const runtime = inferRuntime(prompt, category);

  let primaryAction = '执行业务逻辑';
  if (hasThirdPartyCall && hasTestSuite) primaryAction = '调用第三方平台执行测试套件';
  else if (hasHttpApi) primaryAction = '发送 HTTP 请求';
  else if (hasNotify) primaryAction = '发送通知';
  else if (hasBuild) primaryAction = '执行构建';
  else if (hasShell) primaryAction = '执行 Shell 脚本';
  else if (hasScan) primaryAction = '执行代码扫描';
  else if (hasDeploy) primaryAction = '执行部署';
  else if (hasCompute) primaryAction = '执行计算';

  return {
    promptDriven,
    suggestedName: inferName(prompt, {
      hasTestSuite,
      hasThirdPartyCall,
      hasHttpApi,
      hasNotify,
      hasBuild,
      hasShell,
      hasScan,
      hasDeploy,
      hasCompute,
    }),
    category,
    runtime,
    hasThirdPartyCall,
    hasTestSuite,
    hasHttpApi,
    hasNotify,
    hasBuild,
    hasShell,
    hasScan,
    hasDeploy,
    hasCompute,
    primaryAction,
    templateHint: null,
  };
}

function fieldNames(components: PluginFormComponent[]): Set<string> {
  return new Set(components.map((c) => c.name));
}

function ref(name: string): string {
  return `\${${name}}`;
}

export function buildStepsFromPrompt(
  prompt: string,
  analysis: PromptAnalysis,
  formComponents: PluginFormComponent[],
): PluginBackendStep[] {
  const names = fieldNames(formComponents);

  if (analysis.hasThirdPartyCall && analysis.hasTestSuite) {
    const platformUrl = names.has('platform_api_url') ? ref('platform_api_url') : ref('request_url');
    const token = names.has('api_token') ? ref('api_token') : '""';
    const suiteId = names.has('test_suite_id') ? ref('test_suite_id') : '""';
    const suiteName = names.has('test_suite_name') ? ref('test_suite_name') : '""';

    return [
      {
        id: uid('step'),
        type: 'custom',
        name: '调用第三方平台执行测试套件',
        description: '根据表单中的套件信息调用第三方平台执行接口',
        language: 'groovy',
        command: `def platformUrl = "${platformUrl}"
def token = "${token}"
def suiteId = "${suiteId}"
def suiteName = "${suiteName}"

// 调用第三方平台「执行测试套件」接口
def executeUrl = platformUrl.replaceAll("/$", "") + "/api/v1/test-suites/" + suiteId + "/execute"
def payload = [
  suiteId: suiteId,
  suiteName: suiteName,
  triggerSource: "gitee-pipe"
]

// TODO: 替换为真实 HTTP 客户端调用
// def response = http.post(executeUrl, payload, token)
param.put("execution_id", "exec-" + suiteId)
param.put("execution_status", "已提交至第三方平台执行")
param.put("platform_url", platformUrl)
param.put("test_report_url", platformUrl + "/reports/" + suiteId)`,
      },
    ];
  }

  if (analysis.hasHttpApi && names.has('request_url')) {
    return [
      {
        id: uid('step'),
        type: 'custom',
        name: '发送 HTTP 请求',
        description: '根据表单参数调用 HTTP 接口',
        language: 'groovy',
        command: `def url = "${ref('request_url')}"
def method = "${names.has('request_method') ? ref('request_method') : 'POST'}"
def body = "${names.has('request_body') ? ref('request_body') : ''}"
def token = "${names.has('api_token') ? ref('api_token') : ''}"

// 调用第三方 HTTP 接口
param.put("response_body", "已向 " + url + " 发送 " + method + " 请求")
param.put("request_status", "success")`,
      },
    ];
  }

  if (analysis.hasNotify && names.has('webhook_url')) {
    return [
      {
        id: uid('step'),
        type: 'custom',
        name: '发送通知',
        language: 'groovy',
        command: `def webhook = "${ref('webhook_url')}"
def content = "${names.has('message_content') ? ref('message_content') : ''}"
param.put("notify_status", "消息已推送至 " + webhook)`,
      },
    ];
  }

  if (analysis.hasBuild && names.has('build_command')) {
    return [
      {
        id: uid('step'),
        type: 'custom',
        name: '执行构建',
        language: 'shell',
        command: ref('build_command'),
      },
    ];
  }

  if (analysis.hasShell && names.has('script_content')) {
    return [
      {
        id: uid('step'),
        type: 'custom',
        name: '执行 Shell 脚本',
        language: 'shell',
        command: `#!/bin/bash
cd ${names.has('work_dir') ? ref('work_dir') : '/root/workspace'}
${ref('script_content')}`,
      },
    ];
  }

  if (analysis.hasCompute && names.has('first') && names.has('second')) {
    return [
      {
        id: uid('step'),
        type: 'custom',
        name: '加法计算',
        language: 'groovy',
        command: `def c = ${ref('first')} + ${ref('second')}

param.put("result", c)`,
      },
    ];
  }

  // 根据表单字段生成通用步骤，引用所有主要输入
  const mainFields = formComponents.filter((c) => c.required || c.type === 'input').slice(0, 4);
  const bindings = mainFields.map((f) => `def ${f.name} = "${ref(f.name)}"`).join('\n');
  const outputKey = mainFields[0]?.name ?? 'output';

  return [
    {
      id: uid('step'),
      type: 'custom',
      name: analysis.primaryAction,
      description: prompt.slice(0, 80),
      language: 'groovy',
      command: `${bindings}

// 根据表单参数执行业务逻辑
param.put("${outputKey}", "已处理: " + ${outputKey})`,
    },
  ];
}

export function buildResultComponentsFromAnalysis(
  analysis: PromptAnalysis,
  formComponents: PluginFormComponent[],
): PluginFormComponent[] {
  const items: PluginFormComponent[] = [
    { id: uid('cmp'), label: '执行结果', name: 'result_title', type: 'title', required: false },
  ];

  if (analysis.hasThirdPartyCall && analysis.hasTestSuite) {
    items.push(
      {
        id: uid('cmp'),
        label: '执行 ID',
        name: 'execution_id',
        type: 'text',
        required: false,
        defaultValue: '${execution_id}',
      },
      {
        id: uid('cmp'),
        label: '执行状态',
        name: 'execution_status',
        type: 'text',
        required: false,
        defaultValue: '${execution_status}',
      },
      {
        id: uid('cmp'),
        label: '测试报告',
        name: 'test_report',
        type: 'report',
        required: false,
      },
    );
    return items;
  }

  if (analysis.hasHttpApi) {
    items.push({
      id: uid('cmp'),
      label: '响应内容',
      name: 'response_text',
      type: 'text',
      required: false,
      defaultValue: '${response_body}',
    });
    return items;
  }

  const mainField = formComponents.find((c) => c.required) ?? formComponents[0];
  const paramRef = mainField?.name ?? 'output';
  items.push({
    id: uid('cmp'),
    label: '输出内容',
    name: 'result_text',
    type: 'text',
    required: false,
    defaultValue: `\${${paramRef}}`,
  });
  return items;
}
