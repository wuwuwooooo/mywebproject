import type { PluginRuntime } from './mockPlugins';
import type { PluginComponentType } from './pluginComponentLibrary';

/** 前端表单组件定义 */
export interface PluginFormComponent {
  id: string;
  label: string;
  name: string;
  type: PluginComponentType;
  required: boolean;
  placeholder?: string;
  description?: string;
  defaultValue?: string;
  secret?: boolean;
  /** 显示条件：依赖字段 */
  displayField?: string;
  displayOperator?: string;
  displayValue?: string;
}

export type PluginStepType = 'codeClone' | 'artifactUpload' | 'custom';
export type PluginScriptLanguage = 'shell' | 'groovy';

export interface PluginBackendStep {
  id: string;
  type: PluginStepType;
  name: string;
  description?: string;
  packageFile?: string;
  language: PluginScriptLanguage;
  command: string;
}

export interface PluginResourceSpec {
  id: string;
  name: string;
  cpu: number;
  memory: number;
}

export interface PluginK8sRuntimeConfig {
  cluster: string;
  baseImage: string;
  architectures: ('amd64' | 'arm64')[];
  workDir: string;
  runUser: string;
  resourceSpecs: PluginResourceSpec[];
}

export interface PluginHostRuntimeConfig {
  platforms: ('linux' | 'windows')[];
  execMode: 'native' | 'container';
  baseImage?: string;
}

export interface PluginResultTab {
  id: string;
  label: string;
  builtin?: boolean;
}

export interface PluginDevConfig {
  versionId: string;
  version: string;
  description: string;
  runtime: PluginRuntime;
  configComponents: PluginFormComponent[];
  resultComponents: PluginFormComponent[];
  resultTabs: PluginResultTab[];
  steps: PluginBackendStep[];
  k8sConfig: PluginK8sRuntimeConfig;
  hostConfig: PluginHostRuntimeConfig;
  callbackEnabled: boolean;
  callbackScript: string;
  cancelCallbackEnabled: boolean;
  cancelCallbackConfig: PluginCancelCallbackConfig;
}

export type CancelCallMethod = 'POST';

export interface CancelCallHeader {
  key: string;
  value: string;
}

export interface PluginCancelCallbackConfig {
  /** 取消时由平台发起的 HTTP 请求方法 */
  method: CancelCallMethod;
  /** 接口地址，支持变量 ${externalTaskId} 引用运行上下文中的外部任务句柄 */
  url: string;
  /** 请求头（鉴权头、Content-Type 等），key-value 列表 */
  headers: CancelCallHeader[];
  /** 请求体，支持变量 ${externalTaskId} */
  body: string;
  /** 超时（秒），默认 15；超时则标记外部通知失败 */
  timeout: number;
}

export const DEFAULT_CANCEL_CALLBACK_CONFIG: PluginCancelCallbackConfig = {
  method: 'POST',
  url: '',
  headers: [{ key: 'Content-Type', value: 'application/json' }],
  body: '{\n  "reason": "pipeline_canceled"\n}',
  timeout: 15,
};

const DEFAULT_K8S: PluginK8sRuntimeConfig = {
  cluster: '默认集群',
  baseImage: 'docker-hub.gitee.work/gitee-prod/ubuntu:plugin-20',
  architectures: ['amd64', 'arm64'],
  workDir: '/root/workspace',
  runUser: 'root',
  resourceSpecs: [
    { id: 'spec_default', name: '默认规格', cpu: 0.5, memory: 1024 },
  ],
};

const DEFAULT_HOST: PluginHostRuntimeConfig = {
  platforms: ['linux'],
  execMode: 'native',
};

const DEFAULT_RESULT_TABS: PluginResultTab[] = [
  { id: 'task_detail', label: '任务详情', builtin: true },
  { id: 'params', label: '参数', builtin: true },
  { id: 'logs', label: '日志', builtin: true },
];

function defaultInput(label: string, name: string): PluginFormComponent {
  return {
    id: `cmp_${name}`,
    label,
    name,
    type: 'input',
    required: true,
    placeholder: '请输入',
    description: '这里是提示信息',
  };
}

function defaultCustomStep(name: string, command: string): PluginBackendStep {
  return {
    id: `step_${Date.now()}`,
    type: 'custom',
    name,
    description: '',
    language: 'groovy',
    command,
  };
}

export function getPluginDevConfig(
  versionId: string,
  version: string,
  description: string,
  runtime: PluginRuntime,
): PluginDevConfig {
  const stored = DEV_CONFIG_STORE[versionId];
  if (stored) {
    return {
      ...stored,
      configComponents: [...stored.configComponents],
      resultComponents: [...stored.resultComponents],
      resultTabs: [...stored.resultTabs],
      steps: [...stored.steps],
      k8sConfig: {
        ...stored.k8sConfig,
        resourceSpecs: [...stored.k8sConfig.resourceSpecs],
      },
      hostConfig: { ...stored.hostConfig },
    };
  }

  return {
    versionId,
    version,
    description,
    runtime,
    configComponents: [
      defaultInput('第一个数', 'first'),
      defaultInput('第二个数', 'second'),
    ],
    resultComponents: [
      { id: 'cmp_title', label: '结果', name: 'result_title', type: 'title', required: false },
      {
        id: 'cmp_custom_html',
        label: '测试结论',
        name: 'value',
        type: 'customHtml',
        required: false,
        defaultValue: '${value}',
      },
    ],
    resultTabs: [...DEFAULT_RESULT_TABS],
    steps: [
      defaultCustomStep(
        '加法计算',
        'def c = ${first} + ${second}\n\nparam.put("result", c)',
      ),
    ],
    k8sConfig: { ...DEFAULT_K8S, resourceSpecs: [...DEFAULT_K8S.resourceSpecs] },
    hostConfig: { ...DEFAULT_HOST },
    callbackEnabled: false,
    callbackScript: '',
    cancelCallbackEnabled: false,
    cancelCallbackConfig: { ...DEFAULT_CANCEL_CALLBACK_CONFIG },
  };
}

/** AI 创建流程中的占位配置（生成完成前） */
export function createAiPendingDevConfig(versionId: string): PluginDevConfig {
  return {
    versionId,
    version: 'v1.0.0',
    description: 'AI 生成中…',
    runtime: 'serverless',
    configComponents: [],
    resultComponents: [],
    resultTabs: [...DEFAULT_RESULT_TABS],
    steps: [],
    k8sConfig: { ...DEFAULT_K8S, resourceSpecs: [...DEFAULT_K8S.resourceSpecs] },
    hostConfig: { ...DEFAULT_HOST },
    callbackEnabled: false,
    callbackScript: '',
    cancelCallbackEnabled: false,
    cancelCallbackConfig: { ...DEFAULT_CANCEL_CALLBACK_CONFIG },
  };
}

const DEV_CONFIG_STORE: Record<string, PluginDevConfig> = {
  'v1-1': {
    versionId: 'v1-1',
    version: '2.4.1',
    description: '支持多模块 Maven 项目与私服依赖配置',
    runtime: 'k8s',
    configComponents: [
      {
        id: 'cmp_mvn_cmd',
        label: '执行命令',
        name: 'maven_command',
        type: 'commandEditor',
        required: true,
        placeholder: 'mvn clean package',
        description: 'Maven 构建命令',
      },
    ],
    resultComponents: [
      { id: 'cmp_result_title', label: '构建结果', name: 'build_title', type: 'title', required: false },
      {
        id: 'cmp_build_html',
        label: '测试结论',
        name: 'value',
        type: 'customHtml',
        required: false,
        defaultValue: '${value}',
      },
    ],
    resultTabs: [...DEFAULT_RESULT_TABS],
    steps: [
      {
        id: 'step_build',
        type: 'custom',
        name: 'Maven 构建',
        description: '执行 Maven 编译打包',
        language: 'shell',
        command: '${maven_command}',
      },
    ],
    k8sConfig: {
      cluster: '默认集群',
      baseImage: 'maven:3.9-eclipse-temurin-17',
      architectures: ['amd64', 'arm64'],
      workDir: '/root/workspace',
      runUser: 'root',
      resourceSpecs: [
        { id: 'spec_default', name: '默认规格', cpu: 1, memory: 2048 },
      ],
    },
    hostConfig: DEFAULT_HOST,
    callbackEnabled: false,
    callbackScript: '',
    cancelCallbackEnabled: true,
    cancelCallbackConfig: {
      method: 'POST',
      url: 'https://test-platform.example.com/api/v1/tasks/${externalTaskId}/abort',
      headers: [
        { key: 'Content-Type', value: 'application/json' },
        { key: 'Authorization', value: 'Bearer ${credential:cred_test_platform}' },
      ],
      body: '{\n  "reason": "pipeline_canceled",\n  "operator": "${operator}"\n}',
      timeout: 15,
    },
  },
};

export function savePluginDevConfig(config: PluginDevConfig): void {
  DEV_CONFIG_STORE[config.versionId] = {
    ...config,
    configComponents: [...config.configComponents],
    resultComponents: [...config.resultComponents],
    resultTabs: [...config.resultTabs],
    steps: [...config.steps],
    k8sConfig: {
      ...config.k8sConfig,
      resourceSpecs: [...config.k8sConfig.resourceSpecs],
    },
  };
}

export const PLUGIN_RUNTIME_CARDS: {
  value: PluginRuntime;
  title: string;
  description: string;
}[] = [
  {
    value: 'k8s',
    title: 'K8s 集群容器',
    description:
      '插件任务将在 K8s 集群中以容器化方式运行。提供高度一致且隔离的执行环境，支持自定义基础镜像与资源配额。推荐用于绝大多数标准化的编译、测试与构建场景。',
  },
  {
    value: 'host',
    title: '主机',
    description:
      '插件任务将直接在指定的物理机或虚拟机上执行。适用于需要直接访问宿主机硬件资源、强依赖特定操作系统（如 Windows/macOS 原生编译），或无法容器化的传统遗留项目。',
  },
  {
    value: 'serverless',
    title: '函数计算引擎',
    description:
      '插件以 Serverless 无服务器架构极速运行轻量级脚本。无需预配和管理底层资源。适用于第三方 API 调用、消息通知、状态检查等无状态、短周期的任务场景。',
  },
];

export const PLUGIN_STEP_TYPE_LABELS: Record<PluginStepType, string> = {
  codeClone: '代码克隆',
  artifactUpload: '产物上传',
  custom: '自定义步骤',
};

export const CALLBACK_SCRIPT_PLACEHOLDER = `# 解析第三方回调内容
# 可通过 \${varName} 获取前端参数及后端产出参数`;

export const PLUGIN_DEV_MENU_ORDER = [
  'version',
  'environment',
  'steps',
  'form',
  'result',
  'callback',
  'cancelCallback',
] as const;

export type PluginDevMenuKey = (typeof PLUGIN_DEV_MENU_ORDER)[number];
