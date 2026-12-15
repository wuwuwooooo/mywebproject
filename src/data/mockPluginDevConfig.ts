import type { PluginRuntime } from './mockPlugins';
import type { PluginComponentType } from './pluginComponentLibrary';
import {
  createDefaultOptionConfig,
  type OptionConfig,
  type OptionItem,
} from './optionConfig';

/** 候选项 */
export interface ApprovalOption {
  label: string;
  value: string;
}

/**
 * 审批弹窗中的待填字段
 * —— 选中「人工审批」组件后，由插件开发者自定义审批弹窗的内容
 */
export interface ApprovalField {
  id: string;
  label: string;
  /** 组件唯一标识：插件脚本按此读取审批人填写的内容 */
  name: string;
  /** 字段类型，限定为审批弹窗可用的基础组件子集 */
  type: PluginComponentType;
  required: boolean;
  placeholder?: string;
  description?: string;
  /** 内置字段（审批意见）不可删除 */
  builtin?: boolean;
  /**
   * 选择模式：选择器字段可配单选 / 多选（与插件表单的选择器组件一致）
   * 多选时该参数以数组形式传给插件脚本
   */
  multiple?: boolean;
  /** 默认值（单选，仅手动录入的选项支持） */
  defaultValue?: string;
  /** 默认值（多选，仅手动录入的选项支持） */
  defaultValues?: string[];
  /**
   * 候选值配置（手动录入 / 调用接口获取 / 引用参数）
   * 1010 迭代：与插件表单的选择器组件、全局参数复用同一套选项配置结构
   */
  optionConfig?: OptionConfig;
  /** 显示条件：依赖同一弹窗内的其他字段 */
  displayField?: string;
  displayOperator?: string;
  displayValue?: string;
}

export type ApprovalExamineType = 'all' | 'any';

export interface ApprovalUser {
  id: string;
  name: string;
  nickname?: string;
  department?: string;
}

/** 人工审批组件配置 */
export interface ApprovalComponentConfig {
  /** 会签 all / 或签 any */
  examineType: ApprovalExamineType;
  examineUsers: ApprovalUser[];
  /**
   * 人工卡点提示：由使用者在配置人工卡位任务时填写，不由插件开发者配置。
   * 原型保留该字段仅用于兼容历史演示数据，审批弹窗顶部只读展示。
   */
  tips?: ApprovalOption[];
  /** 审批弹窗待填内容 */
  fields: ApprovalField[];
}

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
  /** type = approval 时的人工审批配置 */
  approval?: ApprovalComponentConfig;
  /**
   * 1010 迭代：选择器组件的模式。
   * true = 多选（组件值以数组传给插件脚本），false / 缺省 = 单选
   */
  multiple?: boolean;
  /**
   * 1010 迭代：选择器组件的选项配置（手动录入 / 调用接口获取）
   * 与全局参数、审批弹窗候选项复用同一套结构
   */
  optionConfig?: OptionConfig;
  /** 多选时的默认值（保持数组类型） */
  defaultValues?: string[];
  /**
   * type = keyValue 时的键值对配置。
   * 用于「触发流水线」插件的触发参数这类 key=value 列表。
   */
  keyValue?: PluginFormKeyValueConfig;
}

/* ==========================================================================
   iPipe-16645：参数键值对
   —— 「触发流水线」插件的触发参数就是这种形态
   ========================================================================== */

/** 键值对里的一行 */
export interface PluginFormKeyValueEntry {
  key: string;
  value: string;
}

/**
 * 表单里的参数值类型。
 * 基础组件是字符串 / 字符串数组 / 布尔，键值对组件是一个 `{key,value}` 数组。
 * 放在数据层定义，让任务模型与渲染器引用同一份，避免两处各写一个联合类型。
 */
export type PluginFormValue = string | string[] | boolean | PluginFormKeyValueEntry[];

export type PluginFormValues = Record<string, PluginFormValue>;

/** 键值对组件的展示与校验配置 */
export interface PluginFormKeyValueConfig {
  /** 键列标题，如「参数名」 */
  keyLabel?: string;
  /** 值列标题，如「参数值」 */
  valueLabel?: string;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  /**
   * 值下方的可用变量提示。
   * 用一句话说清 value 里能写什么变量——这是「传分支」能被发现的关键：
   * 用户不需要知道平台内部有哪些变量，照着提示抄即可。
   */
  variableHint?: string;
  /** 最多可加多少行，不填不限制 */
  maxItems?: number;
  /** 是否允许出现重复的 key（默认不允许，保存时校验） */
  allowDuplicateKey?: boolean;
  /** 键的命名规则提示，不填用默认规则 */
  keyRule?: string;
  /** 空列表时的引导文案 */
  emptyText?: string;
}

/** 键值对默认的空行 */
export function createEmptyKeyValueEntry(): PluginFormKeyValueEntry {
  return { key: '', value: '' };
}

/**
 * key 的命名规则：字母开头，可含字母 / 数字 / 下划线。
 * 与帮助手册里「变量名称需满足以字母开头，可包含字母、数字和下划线」保持一致，
 * 因为触发参数的 key 就是下游要用来引用的参数名。
 */
export const KEY_VALUE_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/;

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
  /*
   * 这里刻意没有 cluster 字段：一个企业只接一个调度集群，插件版本不存集群名快照。
   * 插件开发环境页只读展示当前集群，换集群在「资源管理 → 调度集群」改。
   */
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

/* ==========================================================================
   人工审批组件：默认配置与工厂方法
   ========================================================================== */

/** 审批弹窗内置字段：审批意见（固定展示在审批弹窗首位，不可删除） */
export const BUILTIN_APPROVAL_COMMENT_FIELD: ApprovalField = {
  id: 'af_approve_comment',
  label: '审批意见',
  name: 'manualApproval_approveComment',
  type: 'textarea',
  required: false,
  placeholder: '请输入审批意见',
  description: '内置字段，最多 200 字',
  builtin: true,
};

export function createApprovalConfig(): ApprovalComponentConfig {
  return {
    examineType: 'all',
    examineUsers: [],
    fields: [{ ...BUILTIN_APPROVAL_COMMENT_FIELD }],
  };
}

/** 新建人工审批组件 */
export function createApprovalComponent(): PluginFormComponent {
  return {
    id: `cmp_approval_${Date.now()}`,
    label: '人工审批',
    name: 'manualApproval',
    type: 'approval',
    required: false,
    description: '人工卡位',
    approval: createApprovalConfig(),
  };
}

/* ==========================================================================
   1010 迭代：选择器组件
   —— 选项来源支持「手动录入 / 调用接口获取」，选择模式支持单选、多选
   ========================================================================== */

/** 新建选择器组件（默认手动录入 · 单选） */
export function createSelectComponent(): PluginFormComponent {
  return {
    id: `cmp_select_${Date.now()}`,
    label: '选择器',
    name: 'selectField',
    type: 'select',
    required: false,
    multiple: false,
    description: '',
    optionConfig: createDefaultOptionConfig(),
  };
}

/** 选择器演示：手动录入的选项 */
function manualSelectOptions(): OptionItem[] {
  return [
    { label: 'JDK 8', value: '8' },
    { label: 'JDK 11', value: '11' },
    { label: 'JDK 17', value: '17' },
    { label: 'JDK 21', value: '21' },
  ];
}

/** 选择器演示：调用接口获取的选项（原型缓存一次调试结果，实际不落库） */
function remoteSelectOptionConfig(): OptionConfig {
  const config = createDefaultOptionConfig({ source: 'api' });
  return {
    ...config,
    remote: {
      ...config.remote,
      method: 'POST',
      url: 'https://pipe-api.example.com/api/v1/build/nodes?space=osc',
      headers: [
        { key: 'Content-Type', value: 'application/json' },
        { key: 'Authorization', value: 'Bearer ${osc_giteeCodeToken}' },
        /* 目标系统要求请求头带操作人身份：直接引用操作人参数，平台在发请求时解析 */
        { key: 'X-User', value: '${OPERATOR_USERNAME}' },
      ],
      body: '{ "spaceKey": "${spaceKey}", "arch": "amd64" }',
      labelPath: '$.data.list[*].label',
      valuePath: '$.data.list[*].value',
      /* 接口支持按关键字检索：使用者输入关键字后由接口筛选候选项 */
      searchEnabled: true,
      searchKey: 'keyword',
      fetchedOptions: [
        { label: 'node-a（北京一区）', value: 'node-a' },
        { label: 'node-b（北京一区）', value: 'node-b' },
        { label: 'node-c（上海二区）', value: 'node-c' },
        { label: 'node-d（上海二区）', value: 'node-d' },
        { label: 'node-e（广州三区）', value: 'node-e' },
        { label: 'node-f（广州三区）', value: 'node-f' },
        { label: 'node-g（新加坡）', value: 'node-g' },
      ],
    },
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

/** 人工审批类插件的配置模板（配置页面首个组件即人工审批） */
function buildApprovalDemoConfig(
  versionId: string,
  version: string,
  description: string,
  runtime: PluginRuntime,
  approval: ApprovalComponentConfig,
  stepCommand: string,
): PluginDevConfig {
  return {
    versionId,
    version,
    description,
    runtime,
    configComponents: [
      {
        id: 'cmp_approval_main',
        label: '人工审批',
        name: 'manualApproval',
        type: 'approval',
        required: false,
        description: '人工卡位',
        approval,
      },
    ],
    resultComponents: [
      { id: 'cmp_result_title', label: '执行结果', name: 'result_title', type: 'title', required: false },
      {
        id: 'cmp_result_html',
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
        id: 'step_after_approval',
        type: 'custom',
        name: '按审批结果执行',
        description: '读取审批人填写的内容',
        language: 'shell',
        command: stepCommand,
      },
    ],
    k8sConfig: { ...DEFAULT_K8S, resourceSpecs: [...DEFAULT_K8S.resourceSpecs] },
    hostConfig: { ...DEFAULT_HOST },
    callbackEnabled: false,
    callbackScript: '',
    cancelCallbackEnabled: false,
    cancelCallbackConfig: { ...DEFAULT_CANCEL_CALLBACK_CONFIG },
  };
}

/** 制品晋级插件：审批弹窗中勾选上游产出中已通过手工测试的镜像 */
const ARTIFACT_PROMOTION_APPROVAL: ApprovalComponentConfig = {
  examineType: 'all',
  examineUsers: [
    { id: 'user-qianqi', name: 'qianqi', nickname: '钱七', department: '测试部' },
    { id: 'user-zhaoliu', name: 'zhaoliu', nickname: '赵六', department: '运维部' },
  ],
  fields: [
    { ...BUILTIN_APPROVAL_COMMENT_FIELD },
    {
      id: 'af_promote_images',
      label: '选择晋级镜像',
      name: 'manualApproval_promoteImages',
      type: 'checkbox',
      required: true,
      placeholder: '请选择通过手工测试的镜像',
      description: '候选项来自上游构建任务产出的镜像（引用参数 upstreamArtifacts），可多选',
      optionConfig: createDefaultOptionConfig({
        source: 'param',
        param: { paramName: 'upstreamArtifacts' },
      }),
    },
    {
      id: 'af_skip_regression',
      label: '是否跳过回归',
      name: 'manualApproval_skipRegression',
      type: 'switch',
      required: true,
      description: '开启后本次晋级不触发回归测试',
    },
    {
      id: 'af_promote_note',
      label: '晋级备注',
      name: 'manualApproval_promoteNote',
      type: 'input',
      required: false,
      placeholder: '选填，例如：仅晋级已灰度验证的镜像',
    },
  ],
};

/** 人工审批插件：选择发布窗口 + 填写变更单号 */
const MANUAL_APPROVAL_CONFIG_DEMO: ApprovalComponentConfig = {
  examineType: 'any',
  examineUsers: [{ id: 'user-zhangsan', name: 'zhangsan', nickname: '张三', department: '研发一部' }],
  fields: [
    { ...BUILTIN_APPROVAL_COMMENT_FIELD },
    {
      id: 'af_release_window',
      label: '发布窗口',
      name: 'manualApproval_releaseWindow',
      type: 'select',
      required: true,
      description: '由审批人指定本次变更的执行窗口',
      optionConfig: createDefaultOptionConfig({
        options: [
          { label: '立即发布', value: 'now' },
          { label: '今晚 22:00', value: 'tonight' },
          { label: '明早 09:00', value: 'tomorrow' },
        ],
      }),
    },
    /* 候选值来自参数：与表单配置的选择器一致 */
    {
      id: 'af_target_cluster',
      label: '目标集群',
      name: 'manualApproval_targetCluster',
      type: 'select',
      required: true,
      description: '从上游产出参数中选择本次发布的集群',
      optionConfig: createDefaultOptionConfig({
        source: 'param',
        param: { paramName: 'deployTargets' },
      }),
    },
    {
      id: 'af_change_no',
      label: '变更单号',
      name: 'manualApproval_changeNo',
      type: 'input',
      required: true,
      placeholder: '请输入 IT 变更单号',
    },
    {
      id: 'af_notify_biz',
      label: '是否通知业务方',
      name: 'manualApproval_notifyBiz',
      type: 'switch',
      required: false,
      description: '开启后变更完成后自动通知业务负责人',
    },
  ],
};

/** 演示用：取出制品晋级插件的人工审批组件（运行态审批弹窗演示复用） */
export function getApprovalDemoComponent(): PluginFormComponent {
  return {
    id: 'cmp_approval_main',
    label: '人工审批',
    name: 'manualApproval',
    type: 'approval',
    required: false,
    description: '人工卡位',
    approval: ARTIFACT_PROMOTION_APPROVAL,
  };
}

/** 镜像发布审批：审批人从上游产出镜像列表中选择本次发布镜像（与运行页「执行中选择镜像」弹窗对应） */
const RELEASE_APPROVAL_DEMO: ApprovalComponentConfig = {
  examineType: 'any',
  examineUsers: [
    { id: 'user-zhangsan', name: 'zhangsan', nickname: '张三', department: '研发一部' },
    { id: 'user-lisi', name: 'lisi', nickname: '李四', department: '运维部' },
  ],
  fields: [
    { ...BUILTIN_APPROVAL_COMMENT_FIELD },
    {
      id: 'af_target_image',
      label: '选择发布镜像',
      name: 'manualApproval_targetImage',
      type: 'select',
      required: true,
      placeholder: '请从上游产出的镜像列表中选择本次要发布的镜像',
      description: '候选值来自上游任务产出的镜像列表（引用参数 imagelist）',
      optionConfig: createDefaultOptionConfig({
        source: 'param',
        param: { paramName: 'imagelist' },
      }),
    },
    {
      id: 'af_release_window',
      label: '发布窗口',
      name: 'manualApproval_releaseWindow',
      type: 'select',
      required: true,
      description: '由审批人指定本次发布的执行窗口（手动录入）',
      optionConfig: createDefaultOptionConfig({
        options: [
          { label: '立即发布', value: 'now' },
          { label: '今晚 22:00', value: 'tonight' },
          { label: '明早 09:00', value: 'tomorrow' },
        ],
      }),
    },
    {
      id: 'af_target_cluster',
      label: '目标集群',
      name: 'manualApproval_targetCluster',
      type: 'select',
      required: true,
      description: '候选值来自上游任务产出的集群列表（引用参数 deployTargets）',
      optionConfig: createDefaultOptionConfig({
        source: 'param',
        param: { paramName: 'deployTargets' },
      }),
    },
    {
      id: 'af_notify_biz',
      label: '是否通知业务方',
      name: 'manualApproval_notifyBiz',
      type: 'switch',
      required: false,
      description: '开启后发布完成自动通知业务负责人',
    },
  ],
};

/**
 * 制品晋级卡位：严格贴合方案文档
 * —— 流水线跑至本插件时任务挂起，审批人从「上游构建产出的镜像列表（引用参数 imagelist）」中
 * 勾选本次要晋级的镜像，提交后回调解析取 ${manualApproval_targetImage} 调用制品晋级接口。
 */
const ARTIFACT_PROMOTION_GATE_APPROVAL: ApprovalComponentConfig = {
  examineType: 'any',
  examineUsers: [
    { id: 'user-tester1', name: 'tester1', nickname: '测试同学甲', department: '测试部' },
  ],
  fields: [
    { ...BUILTIN_APPROVAL_COMMENT_FIELD },
    {
      id: 'af_target_image',
      label: '选择晋级镜像',
      name: 'manualApproval_targetImage',
      type: 'select',
      multiple: true,
      required: true,
      placeholder: '请选择通过测试的镜像',
      description: '候选值来自上游构建任务产出的镜像列表（引用参数 imagelist），可多选',
      optionConfig: createDefaultOptionConfig({
        source: 'param',
        param: { paramName: 'imagelist' },
      }),
    },
  ],
};

const DEV_CONFIG_STORE: Record<string, PluginDevConfig> = {
  /**
   * 1010 迭代演示：选择器组件
   * —— 「构建 JDK 版本」手动录入 · 单选 · 带默认值；「构建节点」调用接口获取 · 多选
   */
  'v1-2': {
    versionId: 'v1-2',
    version: '2.5.0',
    description: '支持多模块并行编译；表单新增选择器组件，选项支持手动录入与调用接口获取',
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
      {
        id: 'cmp_build_jdk',
        label: '构建 JDK 版本',
        name: 'build_jdk',
        type: 'select',
        required: true,
        multiple: false,
        description: '选择本次编译使用的 JDK 版本',
        defaultValue: '17',
        optionConfig: createDefaultOptionConfig({ options: manualSelectOptions() }),
      },
      {
        id: 'cmp_build_nodes',
        label: '构建节点',
        name: 'build_nodes',
        type: 'select',
        required: false,
        multiple: true,
        description: '从构建节点池中选择多个执行节点',
        optionConfig: remoteSelectOptionConfig(),
      },
      /* 1010 迭代新增能力演示：选择器组件（引用参数 · 单选） */
      {
        id: 'cmp_target_image',
        label: '目标镜像',
        name: 'target_image',
        type: 'select',
        required: true,
        multiple: false,
        description: '从上游产出参数中选择本次要发布的镜像',
        optionConfig: createDefaultOptionConfig({
          source: 'param',
          param: { paramName: 'imagelist' },
        }),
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
        description: '按所选 JDK 版本在指定节点上执行编译',
        language: 'shell',
        command:
          'export JAVA_HOME=/opt/jdk-${build_jdk}\n${maven_command}\necho "构建节点：${build_nodes}"\necho "目标镜像：${target_image}"',
      },
    ],
    k8sConfig: {
      baseImage: 'docker-hub.gitee.work/gitee-prod/ubuntu:plugin-20',
      architectures: ['amd64', 'arm64'],
      workDir: '/root/workspace',
      runUser: 'root',
      resourceSpecs: [{ id: 'spec_default', name: '默认规格', cpu: 1, memory: 2048 }],
    },
    hostConfig: { ...DEFAULT_HOST },
    callbackEnabled: false,
    callbackScript: '',
    cancelCallbackEnabled: false,
    cancelCallbackConfig: { ...DEFAULT_CANCEL_CALLBACK_CONFIG },
  },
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
        { key: 'Authorization', value: 'Bearer ${walkthrough_sonarToken}' },
      ],
      body: '{\n  "reason": "pipeline_canceled",\n  "operator": "${operator}"\n}',
      timeout: 15,
    },
  },
  /** 制品晋级：人工审批组件已配置自定义审批弹窗内容（本期新增能力示例） */
  'v13-1': buildApprovalDemoConfig(
    'v13-1',
    '1.2.0',
    '支持自定义审批弹窗内容：可勾选上游产出中通过手工测试的镜像后晋级',
    'k8s',
    ARTIFACT_PROMOTION_APPROVAL,
    'echo "晋级镜像：${manualApproval_promoteImages}"\necho "跳过回归：${manualApproval_skipRegression}"\necho "备注：${manualApproval_promoteNote}"',
  ),
  /** 人工审批：人工审批组件已配置自定义审批弹窗内容（本期新增能力示例） */
  'v10-1': buildApprovalDemoConfig(    'v10-1',
    '1.1.0',
    '支持自定义审批弹窗内容：审批人可指定发布窗口并登记变更单号',
    'serverless',
    MANUAL_APPROVAL_CONFIG_DEMO,
    'echo "发布窗口：${manualApproval_releaseWindow}"\necho "变更单号：${manualApproval_changeNo}"',
  ),
  /** 镜像发布审批：与流水线运行页「执行中选择镜像」人工卡位弹窗对应的插件配置 demo（含选择器） */
  'v16-1': buildApprovalDemoConfig(
    'v16-1',
    '1.1.0',
    '支持生产发布前人工审批：审批人从上游产出镜像列表中选择本次发布镜像，并指定目标集群与发布窗口',
    'k8s',
    RELEASE_APPROVAL_DEMO,
    'echo "发布镜像：${manualApproval_targetImage}"\necho "目标集群：${manualApproval_targetCluster}"\necho "发布窗口：${manualApproval_releaseWindow}"\necho "通知业务方：${manualApproval_notifyBiz}"',
  ),
  /** 制品晋级卡位：人工审批弹窗内「选择器」引用上游镜像参数 imagelist，审批后晋级（贴合方案文档） */
  'v17-1': {
    versionId: 'v17-1',
    version: '1.0.0',
    description:
      '制品晋级卡位：流水线跑至本插件时任务挂起，审批人从上游产出的镜像列表中勾选通过测试的镜像，提交后晋级到生产制品库',
    runtime: 'k8s',
    configComponents: [
      {
        id: 'cmp_approval_gate',
        label: '人工卡位审批',
        name: 'manualApproval',
        type: 'approval',
        required: false,
        description: '人工卡位：任务挂起等待审批',
        approval: ARTIFACT_PROMOTION_GATE_APPROVAL,
      },
    ],
    resultComponents: [
      { id: 'cmp_result_title', label: '执行结果', name: 'result_title', type: 'title', required: false },
      {
        id: 'cmp_result_html',
        label: '晋级结果',
        name: 'value',
        type: 'customHtml',
        required: false,
        defaultValue: '${value}',
      },
    ],
    resultTabs: [...DEFAULT_RESULT_TABS],
    steps: [
      {
        id: 'step_gen_imagelist',
        type: 'custom',
        name: '生成镜像列表参数',
        description: '读取上游构建产物，拼接镜像候选值并输出为 imagelist 参数',
        language: 'groovy',
        command:
          '// 读取上游构建任务输出的镜像产物环境变量\ndef armImage = System.getenv("GITEE_IPIPE_PIPELINE_RAM") ?: "xxx:arm-3765"\ndef amdImage = System.getenv("GITEE_IPIPE_PIPELINE_AMD") ?: "xxxxxx:amd-3765"\n// 拼接镜像候选值（标题:值）并序列化为 JSON 数组输出为全局参数 imagelist\ndef images = ["ARM 镜像:" + armImage, "AMD 镜像:" + amdImage]\nparam.put("imagelist", new groovy.json.JsonBuilder(images).toString())',
      },
      {
        id: 'step_promote',
        type: 'custom',
        name: '按审批结果晋级',
        description: '读取审批人选择的镜像，调用制品晋级接口',
        language: 'shell',
        command:
          'echo "晋级镜像：${manualApproval_targetImage}"\n# 调用制品晋级接口，将审批人勾选的镜像晋级到生产制品库\ncurl -X POST https://repo.example.com/api/v1/promote -H "Content-Type: application/json" -d "{\\"images\\": ${manualApproval_targetImage}}"',
      },
    ],
    k8sConfig: { ...DEFAULT_K8S, resourceSpecs: [...DEFAULT_K8S.resourceSpecs] },
    hostConfig: { ...DEFAULT_HOST },
    callbackEnabled: true,
    callbackScript:
      '# 解析审批人选择的镜像，调用制品晋级接口完成晋级\nIMAGES="${manualApproval_targetImage}"\necho "晋级镜像列表：${IMAGES}"\ncurl -X POST https://repo.example.com/api/v1/promote -d "{\\"images\\": ${IMAGES}}"',
    cancelCallbackEnabled: false,
    cancelCallbackConfig: { ...DEFAULT_CANCEL_CALLBACK_CONFIG },
  },
  /**
   * iPipe-16645：触发流水线。
   *
   * 表单就三块，与帮助手册《触发流水线》一致：所属项目 / 被触发流水线 / 触发参数。
   * 「传递分支」刻意不占新字段——它落在触发参数里：参数值写 `${CI_COMMIT_BRANCH}`，
   * 父流水线本次运行的分支就随触发参数传给下游。下游侧不需要平台额外造「接收参数」，
   * 因为下游的流水线源会自动接收上游流水线的非同名参数（见帮助手册「源系统参数-流水线源」）。
   */
  'v18-1': {
    versionId: 'v18-1',
    version: '1.0.0',
    description: '触发指定流水线并传递触发参数；参数值支持引用本流水线变量',
    runtime: 'serverless',
    configComponents: [
      {
        id: 'cmp_trigger_project',
        label: '所属项目',
        name: 'project',
        type: 'select',
        required: true,
        multiple: false,
        defaultValue: 'grp-pipe',
        placeholder: '请选择所属项目',
        description: '默认当前项目空间，支持跨空间选择；切换所属项目后需重新选择被触发流水线',
        optionConfig: createDefaultOptionConfig({
          options: [
            { label: 'Pipe项目', value: 'grp-pipe' },
            { label: 'pipe产品走查_备用空间', value: 'grp-walkthrough' },
            { label: 'osc全局_共享', value: 'grp-osc' },
            { label: '研发一组', value: 'grp-dev' },
            { label: '运维组', value: 'grp-ops' },
          ],
        }),
      },
      {
        id: 'cmp_trigger_pipelines',
        label: '被触发流水线',
        name: 'pipelines',
        type: 'select',
        required: true,
        multiple: true,
        placeholder: '请选择被触发的流水线，支持多选',
        description:
          '支持选择多条；被触发流水线全部成功时本任务才成功，任一失败则本任务失败',
        optionConfig: createDefaultOptionConfig({
          options: [
            { label: 'Pipe_Java_编译构建-日常', value: 'pl-pipe-001' },
            { label: 'Pipe_Maven_编译构建-Release', value: 'pl-pipe-002' },
            { label: 'Pipe_前端_编译构建', value: 'pl-pipe-003' },
            { label: '前端构建部署流水线-日常环境', value: 'pl-pipe-005' },
            { label: '安全扫描流水线', value: 'pl-008' },
          ],
        }),
      },
      {
        id: 'cmp_trigger_params',
        label: '触发参数',
        name: 'triggerParams',
        type: 'keyValue',
        required: false,
        description: '传给下游的触发参数，下游按同名参数接收；参数值支持引用本流水线的变量',
        keyValue: {
          keyLabel: '参数名',
          valueLabel: '参数值',
          keyPlaceholder: '下游接收的参数名，如 BRANCH',
          valuePlaceholder: '参数值，可写变量，如 ${CI_COMMIT_BRANCH}',
          variableHint:
            '传分支：参数值填 ${CI_COMMIT_BRANCH}，父流水线本次运行的分支就会传给下游；下游的流水线源会自动接收上游的非同名参数',
          emptyText:
            '暂无触发参数。若下游需要接收本流水线的分支等上下文，请点击下方按钮添加一条参数',
          maxItems: 20,
        },
      },
    ],
    resultComponents: [
      { id: 'cmp_trigger_title', label: '触发结果', name: 'result_title', type: 'title', required: false },
    ],
    resultTabs: [...DEFAULT_RESULT_TABS],
    steps: [],
    k8sConfig: { ...DEFAULT_K8S, resourceSpecs: [...DEFAULT_K8S.resourceSpecs] },
    hostConfig: { ...DEFAULT_HOST },
    callbackEnabled: false,
    callbackScript: '',
    cancelCallbackEnabled: false,
    cancelCallbackConfig: { ...DEFAULT_CANCEL_CALLBACK_CONFIG },
  },
  /**
   * Rancher 对接：osc helm 部署。
   *
   * 表单四块，都是「部署到哪 + 部署什么」：
   * 集群（候选取自当前编排人在 Rancher 上的权限）/ 命名空间（手填）/ Chart 路径（代码源目录）/
   * Release 名。Chart 仓储地址不在这里填 —— 它由流水线已选定的代码源决定。
   */
  'v19-1': {
    versionId: 'v19-1',
    version: '1.0.0',
    description: '把代码源目录里的 Helm Chart 部署到所选 Rancher 集群，按所选凭证托管的身份执行',
    runtime: 'k8s',
    configComponents: [
      {
        id: 'cmp_helm_cluster',
        label: '集群',
        name: 'cluster',
        type: 'rancherCluster',
        required: true,
        description: '只列出你在 Rancher 上有权访问的集群',
      },
      {
        /**
         * 凭证字段的演示位：直选一条凭证就是「固定凭证」，写 ${{参数名}} 就是
         * 「引用凭证类型参数」。两者共用同一个输入框，差别只在运行时能不能换。
         * 这里的默认值是引用参数 DEPLOY_KEY —— 演示「换账号改一处参数」那条路。
         */
        id: 'cmp_helm_credential',
        label: 'Rancher 凭证',
        name: 'rancherCredential',
        type: 'credential',
        required: true,
        placeholder: '选一条凭证，或写参数引用',
        defaultValue: '${{DEPLOY_KEY}}',
        description:
          '凭证内容由「凭证管理」托管，这里只引用标识。写 ${{参数名}} 引用凭证类型参数即可运行时更换；也可直接选一条凭证固定使用',
      },
      {
        id: 'cmp_helm_namespace',
        label: '命名空间',
        name: 'namespace',
        type: 'input',
        required: true,
        placeholder: '如 order-service',
        description: '部署目标命名空间；须已存在于所选集群中，平台不自动创建',
      },
      {
        id: 'cmp_helm_chart_path',
        label: 'Chart 路径',
        name: 'chartPath',
        type: 'input',
        required: true,
        placeholder: '如 deploy/charts/order-service',
        description: '相对本流水线代码源根目录的 Chart 目录；Chart 仓储地址由流水线代码源决定',
      },
      {
        id: 'cmp_helm_release',
        label: 'Release 名',
        name: 'releaseName',
        type: 'input',
        required: true,
        placeholder: '如 order-service',
        description: 'Helm release 名，同一集群同一命名空间内唯一；与已有 release 同名时按升级处理',
      },
      {
        id: 'cmp_helm_values',
        label: 'values 文件',
        name: 'valuesFiles',
        type: 'input',
        required: false,
        placeholder: '如 deploy/charts/order-service/values-prod.yaml',
        description:
          '多个文件用英文逗号分隔，按顺序覆盖 Chart 自带 values；留空表示只用 Chart 默认值',
      },
    ],
    resultComponents: [
      { id: 'cmp_helm_result_title', label: '部署结果', name: 'result_title', type: 'title', required: false },
      {
        id: 'cmp_helm_result_html',
        label: '部署结论',
        name: 'value',
        type: 'customHtml',
        required: false,
        defaultValue: '${value}',
      },
    ],
    resultTabs: [...DEFAULT_RESULT_TABS],
    steps: [
      {
        id: 'step_helm_deploy',
        type: 'custom',
        name: '在 Rancher 上执行 helm 升级',
        description: '按凭证托管身份登录 Rancher，对所选集群执行 helm upgrade --install',
        language: 'shell',
        command:
          '# 平台按所选凭证托管身份登录 Rancher；脚本里不出现任何凭证\nhelm upgrade --install ${releaseName} ${chartPath} \\\n  --namespace ${namespace} --create-namespace=false \\\n  -f ${valuesFiles} --wait --timeout 10m',
      },
    ],
    k8sConfig: { ...DEFAULT_K8S, resourceSpecs: [...DEFAULT_K8S.resourceSpecs] },
    hostConfig: { ...DEFAULT_HOST },
    callbackEnabled: false,
    callbackScript: '',
    cancelCallbackEnabled: false,
    cancelCallbackConfig: { ...DEFAULT_CANCEL_CALLBACK_CONFIG },
  },
  /**
   * Rancher 对接：osc k8s 部署。
   *
   * 形态是「新建或更新工作负载」：选集群、填命名空间与工作负载名，
   * 再给镜像、副本数与容器端口。已有同名工作负载时按更新处理（滚动更新），
   * 不存在时创建。刻意不做 YAML 清单粘贴 —— 那等于把 kubectl 塞进表单。
   */
  'v20-1': {
    versionId: 'v20-1',
    version: '1.0.0',
    description: '新建或更新所选 Rancher 集群里的工作负载，按所选凭证托管的身份执行',
    runtime: 'k8s',
    configComponents: [
      {
        id: 'cmp_k8s_cluster',
        label: '集群',
        name: 'cluster',
        type: 'rancherCluster',
        required: true,
        description: '只列出你在 Rancher 上有权访问的集群',
      },
      {
        /**
         * 与 helm 部署同样的凭证位，默认值改成直选一条固定凭证 ——
         * 两个部署插件一个演示「引用参数」、一个演示「固定凭证」，
         * 两条路径的差别在界面上能直接对着看。
         */
        id: 'cmp_k8s_credential',
        label: 'Rancher 凭证',
        name: 'rancherCredential',
        type: 'credential',
        required: true,
        placeholder: '选一条凭证，或写参数引用',
        defaultValue: 'osc_prodDeployKey',
        description:
          '凭证内容由「凭证管理」托管，这里只引用标识。固定使用这一条凭证、运行时不可更换；要按人换账号请改成写 ${{参数名}} 引用凭证类型参数',
      },
      {
        id: 'cmp_k8s_namespace',
        label: '命名空间',
        name: 'namespace',
        type: 'input',
        required: true,
        placeholder: '如 payment-service',
        description: '工作负载所在命名空间；须已存在于所选集群中，平台不自动创建',
      },
      {
        id: 'cmp_k8s_workload_kind',
        label: '工作负载类型',
        name: 'workloadKind',
        type: 'radio',
        required: true,
        defaultValue: 'Deployment',
        optionConfig: createDefaultOptionConfig({
          options: [
            { label: 'Deployment', value: 'Deployment' },
            { label: 'StatefulSet', value: 'StatefulSet' },
          ],
        }),
        description: '本期只支持无状态与有状态两类；DaemonSet 按节点铺开，不按副本数滚动，不在本期范围',
      },
      {
        id: 'cmp_k8s_workload_name',
        label: '工作负载名',
        name: 'workloadName',
        type: 'input',
        required: true,
        placeholder: '如 payment-api',
        description: '已存在则更新镜像与副本数并触发滚动更新；不存在则按这些参数新建',
      },
      {
        id: 'cmp_k8s_image',
        label: '镜像',
        name: 'image',
        type: 'input',
        required: true,
        placeholder: '如 registry.osc.internal/payment-api:3.4.0',
        description: '完整镜像地址含 tag；用 latest 时平台不拦，但日志会提示无法定位版本',
      },
      {
        id: 'cmp_k8s_replicas',
        label: '副本数',
        name: 'replicas',
        type: 'input',
        required: true,
        defaultValue: '2',
        placeholder: '如 2',
        description: '更新已有工作负载时以这里填的值为准，不会增量叠加',
      },
      {
        id: 'cmp_k8s_port',
        label: '容器端口',
        name: 'containerPort',
        type: 'input',
        required: false,
        placeholder: '如 8080',
        description: '仅新建工作负载时使用；更新已有工作负载时忽略，沿用集群里的现有配置',
      },
    ],
    resultComponents: [
      { id: 'cmp_k8s_result_title', label: '部署结果', name: 'result_title', type: 'title', required: false },
      {
        id: 'cmp_k8s_result_html',
        label: '部署结论',
        name: 'value',
        type: 'customHtml',
        required: false,
        defaultValue: '${value}',
      },
    ],
    resultTabs: [...DEFAULT_RESULT_TABS],
    steps: [
      {
        id: 'step_k8s_apply',
        type: 'custom',
        name: '在 Rancher 上应用工作负载',
        description: '按凭证托管身份登录 Rancher，创建或更新工作负载并等待副本就绪',
        language: 'shell',
        command:
          '# 平台按所选凭证托管身份登录 Rancher；脚本里不出现任何凭证\nrancher kubectl -n ${namespace} set image ${workloadKind}/${workloadName} \\\n  ${workloadName}=${image}\nrancher kubectl -n ${namespace} scale ${workloadKind}/${workloadName} --replicas=${replicas}',
      },
    ],
    k8sConfig: { ...DEFAULT_K8S, resourceSpecs: [...DEFAULT_K8S.resourceSpecs] },
    hostConfig: { ...DEFAULT_HOST },
    callbackEnabled: false,
    callbackScript: '',
    cancelCallbackEnabled: false,
    cancelCallbackConfig: { ...DEFAULT_CANCEL_CALLBACK_CONFIG },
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
