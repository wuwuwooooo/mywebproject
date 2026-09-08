import type { PluginCategory, PluginRuntime } from '../data/mockPlugins';
import type { PluginItem } from '../data/mockPlugins';
import type {
  PluginBackendStep,
  PluginDevConfig,
  PluginFormComponent,
  PluginK8sRuntimeConfig,
} from '../data/mockPluginDevConfig';
import { DEFAULT_CANCEL_CALLBACK_CONFIG } from '../data/mockPluginDevConfig';
import {
  analyzePrompt,
  buildFormComponentsFromPrompt,
  buildResultComponentsFromAnalysis,
  buildStepsFromPrompt,
  type PromptAnalysis,
} from './aiPromptAnalyzer';
import {
  generatePluginIdentifier,
  getPluginIconText,
  getRandomIconColor,
  extractPluginIdentifierFromPrompt,
  canUseExplicitPluginIdentifier,
} from './pluginUtils';
import { createDefaultPermissionConfig } from './pluginPermissionUtils';
import { invokePipeAiModel, PIPE_AI_SYSTEM_PROMPT } from './aiModelClient';
import { ensureAiModelConfigured, formatAiModelConfigError } from './aiModelStore';

export interface AiPluginBlueprint {
  name: string;
  identifier: string;
  category: Exclude<PluginCategory, 'all'>;
  description: string;
  versionDescription: string;
  runtime: PluginRuntime;
  configComponents: PluginFormComponent[];
  resultComponents: PluginFormComponent[];
  steps: PluginBackendStep[];
  callbackEnabled: boolean;
  callbackScript: string;
  k8sConfig?: Partial<PluginK8sRuntimeConfig>;
  /** AI 生成说明，用于预览展示 */
  summary: string;
  suggestions: string[];
}

const GENERATION_STEPS = [
  '正在理解您的插件需求…',
  '正在推断运行环境与插件分类…',
  '正在生成表单组件与参数定义…',
  '正在编排后端执行步骤…',
  '正在配置结果展示与回调解析…',
  '生成完成，请确认插件信息',
];

export function getAiGenerationSteps(): string[] {
  return [...GENERATION_STEPS];
}

export const AI_PROMPT_EXAMPLES = [
  '创建一个 Maven 构建插件，支持自定义 mvn 命令',
  '创建一个代码扫描插件，对接 SonarQube 并展示扫描报告',
  '调用第三方测试平台执行测试套件，需填写平台地址、访问凭证和测试套件 ID，并回显测试结果和测试报告',
  '创建一个 HTTP API 调用插件，需要配置请求 URL、方法和请求体',
  '创建一个 Shell 脚本执行插件，在主机上运行自定义脚本',
  '创建一个K8s部署插件，支持根据代码库中存放的部署yaml和集群信息进行部署',
];

function uid(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function inputField(label: string, name: string, opts?: Partial<PluginFormComponent>): PluginFormComponent {
  return {
    id: uid('cmp'),
    label,
    name,
    type: 'input',
    required: true,
    placeholder: `请输入${label}`,
    description: opts?.description ?? '',
    ...opts,
  };
}

function textareaField(label: string, name: string, opts?: Partial<PluginFormComponent>): PluginFormComponent {
  return {
    id: uid('cmp'),
    label,
    name,
    type: 'textarea',
    required: false,
    placeholder: `请输入${label}`,
    ...opts,
  };
}

function customStep(name: string, command: string, language: 'shell' | 'groovy' = 'groovy'): PluginBackendStep {
  return {
    id: uid('step'),
    type: 'custom',
    name,
    description: '',
    language,
    command,
  };
}

function defaultResult(title: string, textLabel: string, paramRef: string): PluginFormComponent[] {
  return [
    { id: uid('cmp'), label: title, name: 'result_title', type: 'title', required: false },
    {
      id: uid('cmp'),
      label: textLabel,
      name: 'result_text',
      type: 'text',
      required: false,
      defaultValue: `\${${paramRef}}`,
    },
  ];
}

type TemplateMatcher = {
  keywords: string[];
  build: (prompt: string) => Omit<AiPluginBlueprint, 'identifier' | 'summary' | 'suggestions'>;
};

const TEMPLATES: TemplateMatcher[] = [
  {
    keywords: ['http', 'api', '接口', '请求', '回调', 'webhook'],
    build: () => ({
      name: 'HTTP API 调用',
      category: 'tool',
      description: '调用第三方 HTTP API 并解析响应结果',
      versionDescription: 'AI 生成：支持配置 URL、方法与请求体',
      runtime: 'serverless',
      configComponents: [
        inputField('请求 URL', 'request_url', { required: true }),
        inputField('请求方法', 'request_method', { defaultValue: 'POST', required: true }),
        textareaField('请求体', 'request_body'),
        inputField('超时时间(秒)', 'timeout', { defaultValue: '30', required: false }),
      ],
      resultComponents: defaultResult('调用结果', '响应内容', 'response_body'),
      steps: [
        customStep(
          '发送 HTTP 请求',
          `def url = "\${request_url}"
def method = "\${request_method}" ?: "POST"
def body = "\${request_body}" ?: ""
// 模拟 HTTP 调用并回传结果
param.put("response_body", "请求已发送至 " + url)`,
        ),
      ],
      callbackEnabled: true,
      callbackScript: `# 解析 API 回调响应
# response = JSON.parse(callbackBody)
# param.put("status", response.status)`,
    }),
  },
  {
    keywords: ['shell', '脚本', 'bash', '主机', '命令'],
    build: () => ({
      name: 'Shell 脚本执行',
      category: 'tool',
      description: '在主机或容器中执行 Shell 脚本',
      versionDescription: 'AI 生成：支持自定义 Shell 脚本内容',
      runtime: 'host',
      configComponents: [
        textareaField('脚本内容', 'script_content', {
          required: true,
          placeholder: '#!/bin/bash\necho "Hello"',
        }),
        inputField('工作目录', 'work_dir', { defaultValue: '/root/workspace', required: false }),
      ],
      resultComponents: defaultResult('执行结果', '脚本输出', 'script_output'),
      steps: [
        customStep(
          '执行 Shell 脚本',
          `#!/bin/bash
cd \${work_dir}
\${script_content}`,
          'shell',
        ),
      ],
      callbackEnabled: false,
      callbackScript: '',
    }),
  },
  {
    keywords: ['钉钉', '通知', '消息', '推送', '企微', '飞书'],
    build: () => ({
      name: '消息通知',
      category: 'tool',
      description: '将流水线执行结果推送至 IM 群',
      versionDescription: 'AI 生成：支持 Webhook 与自定义消息内容',
      runtime: 'serverless',
      configComponents: [
        inputField('Webhook 地址', 'webhook_url', { required: true, secret: true }),
        textareaField('消息内容', 'message_content', { required: true }),
      ],
      resultComponents: defaultResult('推送结果', '推送状态', 'notify_status'),
      steps: [
        customStep(
          '发送通知',
          `def webhook = "\${webhook_url}"
def content = "\${message_content}"
param.put("notify_status", "消息已推送至 " + webhook)`,
        ),
      ],
      callbackEnabled: false,
      callbackScript: '',
    }),
  },
  {
    keywords: ['加', '减', '乘', '除', '计算', '相加', '数学', '运算'],
    build: () => ({
      name: '数值计算',
      category: 'tool',
      description: '对输入数值进行简单运算并输出结果',
      versionDescription: 'AI 生成：两数相加计算插件',
      runtime: 'serverless',
      configComponents: [
        inputField('第一个数', 'first', { description: '请输入第一个加数' }),
        inputField('第二个数', 'second', { description: '请输入第二个加数' }),
      ],
      resultComponents: defaultResult('结果', '计算结果', 'result'),
      steps: [
        customStep(
          '加法计算',
          `def c = \${first} + \${second}

param.put("result", c)`,
        ),
      ],
      callbackEnabled: false,
      callbackScript: '',
    }),
  },
  {
    keywords: ['maven', '构建', '编译', 'java', 'gradle', 'npm', '打包'],
    build: (prompt) => {
      const isGradle = /gradle/i.test(prompt);
      const isNpm = /npm|node/i.test(prompt);
      const name = isNpm ? 'NPM 构建' : isGradle ? 'Gradle 构建' : 'Maven 构建';
      const cmd = isNpm ? 'npm run build' : isGradle ? './gradlew build' : 'mvn clean package';
      const image = isNpm
        ? 'node:20-alpine'
        : isGradle
          ? 'gradle:8-jdk17'
          : 'maven:3.9-eclipse-temurin-17';
      return {
        name,
        category: 'build',
        description: `${name}插件，支持自定义构建命令`,
        versionDescription: `AI 生成：${name}标准编译打包流程`,
        runtime: 'k8s',
        configComponents: [
          {
            id: uid('cmp'),
            label: '执行命令',
            name: 'build_command',
            type: 'commandEditor',
            required: true,
            defaultValue: cmd,
            description: '构建命令',
          },
        ],
        resultComponents: [
          { id: uid('cmp'), label: '构建结果', name: 'build_title', type: 'title', required: false },
          {
            id: uid('cmp'),
            label: '产物路径',
            name: 'artifact_path',
            type: 'text',
            required: false,
            defaultValue: '${artifact_path}',
          },
        ],
        steps: [
          customStep('执行构建', '${build_command}', 'shell'),
        ],
        callbackEnabled: false,
        callbackScript: '',
        k8sConfig: {
          baseImage: image,
          architectures: ['amd64'],
          workDir: '/root/workspace',
          runUser: 'root',
          resourceSpecs: [{ id: uid('spec'), name: '默认规格', cpu: 1, memory: 2048 }],
        },
      };
    },
  },
  {
    keywords: ['扫描', 'sonar', '安全', '漏洞', '质量'],
    build: () => ({
      name: '代码质量扫描',
      category: 'security',
      description: '对接代码扫描服务并展示质量报告',
      versionDescription: 'AI 生成：SonarQube 代码质量扫描',
      runtime: 'k8s',
      configComponents: [
        inputField('项目 Key', 'project_key', { required: true }),
        inputField('SonarQube 地址', 'sonar_url', { required: true }),
        inputField('质量门禁', 'quality_gate', { defaultValue: 'Sonar way', required: false }),
      ],
      resultComponents: [
        { id: uid('cmp'), label: '扫描报告', name: 'scan_title', type: 'title', required: false },
        { id: uid('cmp'), label: '质量评分', name: 'quality_score', type: 'text', required: false, defaultValue: '${quality_score}' },
        { id: uid('cmp'), label: '详细报告', name: 'scan_report', type: 'report', required: false },
      ],
      steps: [
        customStep(
          '执行代码扫描',
          `def projectKey = "\${project_key}"
def sonarUrl = "\${sonar_url}"
param.put("quality_score", "扫描任务已提交至 " + sonarUrl)`,
        ),
      ],
      callbackEnabled: false,
      callbackScript: '',
      k8sConfig: {
        baseImage: 'sonarsource/sonar-scanner-cli:latest',
        resourceSpecs: [{ id: uid('spec'), name: '默认规格', cpu: 1, memory: 4096 }],
      },
    }),
  },
  {
    keywords: ['部署', 'k8s', 'kubectl', '发布', 'rollout'],
    build: () => ({
      name: 'K8s 应用部署',
      category: 'deploy',
      description: '通过 kubectl 实现应用滚动更新',
      versionDescription: 'AI 生成：K8s 滚动部署插件',
      runtime: 'host',
      configComponents: [
        inputField('命名空间', 'namespace', { defaultValue: 'default' }),
        inputField('Deployment 名称', 'deployment_name', { required: true }),
        inputField('镜像地址', 'image', { required: true }),
      ],
      resultComponents: defaultResult('部署结果', '部署状态', 'deploy_status'),
      steps: [
        customStep(
          '滚动更新',
          `kubectl set image deployment/\${deployment_name} app=\${image} -n \${namespace}
kubectl rollout status deployment/\${deployment_name} -n \${namespace}
param.put("deploy_status", "部署成功")`,
          'shell',
        ),
      ],
      callbackEnabled: false,
      callbackScript: '',
    }),
  },
  {
    keywords: ['测试', '单元测试', 'junit', 'pytest'],
    build: () => ({
      name: '单元测试执行',
      category: 'test',
      description: '运行单元测试并收集覆盖率报告',
      versionDescription: 'AI 生成：单元测试执行与结果收集',
      runtime: 'k8s',
      configComponents: [
        inputField('测试命令', 'test_command', { defaultValue: 'mvn test', required: true }),
        inputField('覆盖率阈值(%)', 'coverage_threshold', { defaultValue: '80', required: false }),
      ],
      resultComponents: [
        { id: uid('cmp'), label: '测试结果', name: 'test_title', type: 'title', required: false },
        { id: uid('cmp'), label: '通过率', name: 'pass_rate', type: 'text', required: false, defaultValue: '${pass_rate}' },
        { id: uid('cmp'), label: '覆盖率', name: 'coverage', type: 'text', required: false, defaultValue: '${coverage}' },
      ],
      steps: [
        customStep('执行单元测试', '${test_command}', 'shell'),
      ],
      callbackEnabled: false,
      callbackScript: '',
      k8sConfig: {
        baseImage: 'maven:3.9-eclipse-temurin-17',
        resourceSpecs: [{ id: uid('spec'), name: '默认规格', cpu: 1, memory: 2048 }],
      },
    }),
  },
];

function matchTemplate(prompt: string): TemplateMatcher | null {
  const lower = prompt.toLowerCase();
  let best: { template: TemplateMatcher; score: number } | null = null;
  for (const template of TEMPLATES) {
    const score = template.keywords.reduce(
      (acc, kw) => acc + (lower.includes(kw.toLowerCase()) ? 1 : 0),
      0,
    );
    if (score > 0 && (!best || score > best.score)) {
      best = { template, score };
    }
  }
  return best?.template ?? null;
}

function extractNameFromPrompt(prompt: string): string | null {
  const m = prompt.match(/(?:叫做|名为|名称[是为：:]\s*|创建(?:一个)?)\s*[「"']?([^「"'\n，,。]{2,20})/);
  return m?.[1]?.trim() ?? null;
}

export function inferPluginNameFromPrompt(prompt: string): string {
  const custom = extractNameFromPrompt(prompt);
  if (custom) return custom;
  const trimmed = prompt.slice(0, 24).replace(/[，,。；;]/g, '');
  return trimmed.length >= 2 ? trimmed : 'AI 新插件';
}

export function createDraftPluginForAiCreate(
  existingIdentifiers: string[],
  developer: string,
): PluginItem {
  const name = 'AI 新插件';
  let identifier = generatePluginIdentifier(name);
  let suffix = 1;
  while (existingIdentifiers.includes(identifier)) {
    identifier = `${generatePluginIdentifier(name)}_${suffix}`;
    suffix += 1;
  }
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const permissionConfig = createDefaultPermissionConfig(developer);
  return {
    id: `p_${Date.now()}`,
    name,
    identifier,
    description: 'AI 创建的插件',
    category: 'tool',
    permission: permissionConfig.usage.visibility,
    permissionConfig,
    status: 'offline',
    iconColor: getRandomIconColor(identifier),
    iconText: getPluginIconText(name),
    developer,
    createdAt: now,
    updatedAt: now,
    isBuiltIn: false,
  };
}

function buildGenericBlueprint(prompt: string): Omit<AiPluginBlueprint, 'identifier' | 'summary' | 'suggestions'> {
  const analysis = analyzePrompt(prompt);
  const formComponents = buildFormComponentsFromPrompt(prompt);
  if (formComponents.length >= 1) {
    return buildPromptDrivenBlueprint(prompt, analysis, formComponents);
  }
  const customName = extractNameFromPrompt(prompt);
  return {
    name: customName ?? '自定义插件',
    category: 'tool',
    description: prompt.slice(0, 50) || 'AI 生成的自定义插件',
    versionDescription: `AI 生成：${prompt.slice(0, 80)}`,
    runtime: 'serverless',
    configComponents: [
      inputField('输入参数', 'input_param', { required: true, description: '主要输入参数' }),
      textareaField('附加说明', 'extra_notes'),
    ],
    resultComponents: defaultResult('执行结果', '输出内容', 'output'),
    steps: [
      customStep(
        '执行逻辑',
        `def input = "\${input_param}"
// 根据业务需求处理 input
param.put("output", "处理完成: " + input)`,
      ),
    ],
    callbackEnabled: false,
    callbackScript: '',
  };
}

function getK8sConfigForAnalysis(
  analysis: PromptAnalysis,
  prompt: string,
): Partial<PluginK8sRuntimeConfig> | undefined {
  if (analysis.runtime !== 'k8s') return undefined;
  const p = prompt.toLowerCase();
  const isNpm = /npm|node/.test(p);
  const isGradle = /gradle/.test(p);
  const isSonar = analysis.hasScan;
  const baseImage = isSonar
    ? 'sonarsource/sonar-scanner-cli:latest'
    : isNpm
      ? 'node:20-alpine'
      : isGradle
        ? 'gradle:8-jdk17'
        : 'maven:3.9-eclipse-temurin-17';
  const memory = isSonar ? 4096 : 2048;
  return {
    baseImage,
    architectures: ['amd64'],
    workDir: '/root/workspace',
    runUser: 'root',
    resourceSpecs: [{ id: uid('spec'), name: '默认规格', cpu: 1, memory }],
  };
}

function buildPromptDrivenBlueprint(
  prompt: string,
  analysis: PromptAnalysis,
  formComponents: PluginFormComponent[],
): Omit<AiPluginBlueprint, 'identifier' | 'summary' | 'suggestions'> {
  const steps = buildStepsFromPrompt(prompt, analysis, formComponents);
  const resultComponents = buildResultComponentsFromAnalysis(analysis, formComponents);
  const callbackEnabled =
    (analysis.hasHttpApi || (analysis.hasThirdPartyCall && analysis.hasTestSuite)) && !analysis.hasNotify;

  return {
    name: analysis.suggestedName,
    category: analysis.category,
    description: prompt.slice(0, 50) || analysis.primaryAction,
    versionDescription: `AI 生成：${prompt.slice(0, 80)}`,
    runtime: analysis.runtime,
    configComponents: formComponents,
    resultComponents,
    steps,
    callbackEnabled,
    callbackScript: callbackEnabled
      ? `# 解析第三方平台回调响应
# response = JSON.parse(callbackBody)
# param.put("execution_status", response.status)
# param.put("test_report_url", response.reportUrl)`
      : '',
    k8sConfig: getK8sConfigForAnalysis(analysis, prompt),
  };
}

function mergeFormComponents(
  templateFields: PluginFormComponent[],
  promptFields: PluginFormComponent[],
): PluginFormComponent[] {
  const seen = new Set<string>();
  const merged: PluginFormComponent[] = [];
  for (const field of [...promptFields, ...templateFields]) {
    if (seen.has(field.name)) continue;
    seen.add(field.name);
    merged.push(field);
  }
  return merged;
}

function buildSuggestions(blueprint: Omit<AiPluginBlueprint, 'identifier' | 'summary' | 'suggestions'>): string[] {
  const tips: string[] = [];
  if (blueprint.runtime === 'k8s') {
    tips.push('可在「环境配置」中调整基础镜像与资源规格');
  }
  if (blueprint.configComponents.length > 3) {
    tips.push('表单组件较多，建议在「表单配置」中检查显示条件与校验规则');
  }
  if (blueprint.callbackEnabled) {
    tips.push('已启用回调解析，可在「回调解析」中完善解析脚本');
  }
  tips.push('生成后可在各配置页继续微调，确认无误后发布版本');
  return tips;
}

export function generatePluginBlueprint(
  prompt: string,
  options?: { existingIdentifiers?: string[] },
): AiPluginBlueprint {
  const trimmed = prompt.trim();
  const existingIdentifiers = options?.existingIdentifiers ?? [];
  const analysis = analyzePrompt(trimmed);
  const promptFields = buildFormComponentsFromPrompt(trimmed);
  const template = matchTemplate(trimmed);

  let base: Omit<AiPluginBlueprint, 'identifier' | 'summary' | 'suggestions'>;
  let generationMode: 'prompt' | 'template' | 'generic';

  if (analysis.promptDriven && promptFields.length >= 1) {
    const mergedFields =
      template && promptFields.length < 3
        ? mergeFormComponents(template.build(trimmed).configComponents, promptFields)
        : promptFields;
    base = buildPromptDrivenBlueprint(trimmed, analysis, mergedFields);
    // 模板仅补充 k8s 等环境配置，不覆盖步骤与表单
    if (template && analysis.runtime === 'k8s' && !base.k8sConfig) {
      const templateBase = template.build(trimmed);
      base.k8sConfig = templateBase.k8sConfig;
    }
    generationMode = 'prompt';
  } else if (template) {
    base = template.build(trimmed);
    generationMode = 'template';
  } else {
    base = buildGenericBlueprint(trimmed);
    generationMode = base.configComponents.some((c) => c.name !== 'input_param') ? 'prompt' : 'generic';
  }

  const customName = extractNameFromPrompt(trimmed);
  const name = customName ?? base.name;
  const explicitIdentifier = extractPluginIdentifierFromPrompt(trimmed);
  let identifier: string;
  if (explicitIdentifier) {
    identifier = explicitIdentifier;
  } else {
    identifier = generatePluginIdentifier(name);
    let suffix = 1;
    while (existingIdentifiers.includes(identifier)) {
      identifier = `${generatePluginIdentifier(name)}_${suffix}`;
      suffix += 1;
    }
  }

  const fieldLabels = base.configComponents.map((c) => c.label).join('、');
  const stepNames = base.steps.map((s) => s.name).join('、');
  const summary =
    generationMode === 'prompt'
      ? `已根据描述解析需求：生成 ${base.configComponents.length} 个表单字段（${fieldLabels}），编排 ${base.steps.length} 个步骤（${stepNames}）。步骤脚本已引用表单参数。`
      : generationMode === 'template'
        ? `已识别为「${base.category}」类插件，匹配参考模板：${base.name}。共生成 ${base.configComponents.length} 个表单组件、${base.steps.length} 个执行步骤。`
        : `未匹配到明确字段，已生成通用插件骨架。建议创建后在开发页完善配置。`;

  return {
    ...base,
    name,
    identifier,
    summary,
    suggestions: buildSuggestions(base),
  };
}

export async function generatePluginBlueprintAsync(
  prompt: string,
  onStep?: (stepIndex: number, message: string) => void,
  options?: { existingIdentifiers?: string[] },
): Promise<AiPluginBlueprint> {
  ensureAiModelConfigured();
  const steps = getAiGenerationSteps();
  for (let i = 0; i < steps.length - 1; i += 1) {
    onStep?.(i, steps[i]);
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 300));
  }
  onStep?.(steps.length - 1, steps[steps.length - 1]);
  await new Promise((r) => setTimeout(r, 300));

  const blueprint = generatePluginBlueprint(prompt, options);

  try {
    const aiSummary = await invokePipeAiModel(
      `插件需求：${prompt.trim()}\n\n请用 1～2 句话概括插件用途与关键参数，不要输出 JSON。`,
      `${PIPE_AI_SYSTEM_PROMPT}\n你正在协助生成 Pipe 插件配置，请聚焦插件能力与用户需填写的参数。`,
      { maxTokens: 180 },
    );
    return {
      ...blueprint,
      summary: `${aiSummary}\n\n${blueprint.summary}`,
    };
  } catch (error) {
    throw new Error(formatAiModelConfigError(error));
  }
}

/** Prompt 含显式标识且通过校验时，跳过标识确认步骤 */
export function shouldSkipPluginIdentifierConfirm(
  prompt: string,
  blueprint: AiPluginBlueprint,
  existingIdentifiers: string[],
): boolean {
  const explicitId = extractPluginIdentifierFromPrompt(prompt.trim());
  if (!explicitId) return false;
  if (explicitId !== blueprint.identifier.trim()) return false;
  return canUseExplicitPluginIdentifier(explicitId, existingIdentifiers);
}

/** 将当前开发配置转为预览蓝图 */
export function devConfigToBlueprint(
  plugin: Pick<PluginItem, 'name' | 'identifier' | 'description' | 'category'>,
  config: PluginDevConfig,
  summary?: string,
): AiPluginBlueprint {
  return {
    name: plugin.name,
    identifier: plugin.identifier,
    category: plugin.category,
    description: plugin.description,
    versionDescription: config.description,
    runtime: config.runtime,
    configComponents: config.configComponents.map((c) => ({ ...c })),
    resultComponents: config.resultComponents.map((c) => ({ ...c })),
    steps: config.steps.map((s) => ({ ...s })),
    callbackEnabled: config.callbackEnabled,
    callbackScript: config.callbackScript,
    k8sConfig:
      config.runtime === 'k8s'
        ? {
            ...config.k8sConfig,
            architectures: [...config.k8sConfig.architectures],
            resourceSpecs: config.k8sConfig.resourceSpecs.map((s) => ({ ...s })),
          }
        : undefined,
    summary:
      summary ??
      `当前配置共 ${config.configComponents.length} 个表单字段、${config.steps.length} 个执行步骤、${config.resultComponents.length} 个结果组件。`,
    suggestions: [],
  };
}

export function blueprintToDevConfig(
  versionId: string,
  version: string,
  blueprint: AiPluginBlueprint,
): PluginDevConfig {
  const defaultK8s = {
    cluster: '默认集群',
    baseImage: 'docker-hub.gitee.work/gitee-prod/ubuntu:plugin-20',
    architectures: ['amd64' as const],
    workDir: '/root/workspace',
    runUser: 'root',
    resourceSpecs: [{ id: uid('spec'), name: '默认规格', cpu: 0.5, memory: 1024 }],
  };

  return {
    versionId,
    version: version.startsWith('v') ? version : `v${version}`,
    description: blueprint.versionDescription,
    runtime: blueprint.runtime,
    configComponents: blueprint.configComponents.map((c) => ({ ...c })),
    resultComponents: blueprint.resultComponents.map((c) => ({ ...c })),
    resultTabs: [
      { id: 'task_detail', label: '任务详情', builtin: true },
      { id: 'params', label: '参数', builtin: true },
      { id: 'logs', label: '日志', builtin: true },
    ],
    steps: blueprint.steps.map((s) => ({ ...s })),
    k8sConfig: {
      ...defaultK8s,
      ...blueprint.k8sConfig,
      architectures: blueprint.k8sConfig?.architectures ?? defaultK8s.architectures,
      resourceSpecs: blueprint.k8sConfig?.resourceSpecs ?? defaultK8s.resourceSpecs,
    },
    hostConfig: { platforms: ['linux'], execMode: 'native' },
    callbackEnabled: blueprint.callbackEnabled,
    callbackScript: blueprint.callbackScript,
    cancelCallbackEnabled: false,
    cancelCallbackConfig: { ...DEFAULT_CANCEL_CALLBACK_CONFIG },
  };
}

export function createPluginItemFromBlueprint(
  blueprint: AiPluginBlueprint,
  developer: string,
) {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  return {
    id: `p_${Date.now()}`,
    name: blueprint.name.trim(),
    identifier: blueprint.identifier.trim(),
    description: blueprint.description.trim(),
    category: blueprint.category,
    permission: 'enterprise_public' as const,
    status: 'offline' as const,
    iconColor: getRandomIconColor(blueprint.identifier),
    iconText: getPluginIconText(blueprint.name),
    developer,
    createdAt: now,
    updatedAt: now,
    isBuiltIn: false,
  };
}
