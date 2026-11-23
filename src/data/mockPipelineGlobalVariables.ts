import { getTriggerEventLabel, getTriggerValue } from './mockPipelineSources';

/** 全局参数类型 */
export type PipelineGlobalVariableType =
  | 'text'
  | 'textarea'
  | 'select'
  | 'multiSelect'
  | 'credential';

/** 单选/多选的选项来源 */
export type PipelineVariableOptionSource = 'manual' | 'api';

/** 选项项 */
export interface PipelineVariableOption {
  label: string;
  value: string;
}

/** 接口请求头一行 */
export interface PipelineVariableApiHeader {
  key: string;
  value: string;
}

/** 通过接口获取选项的配置 */
export interface PipelineVariableApiOptionsConfig {
  /** 接口地址 */
  url: string;
  /**
   * 请求头。用于内网网关 / 开放平台的鉴权（如 `Authorization: Bearer xxx`、`X-Api-Key`），
   * 值支持通过 `${参数名}` 引用本流水线的全局参数——这样令牌不必写死在配置里。
   */
  headers?: PipelineVariableApiHeader[];
  /** 选项标题提取表达式，如 $.data.list[*].label */
  labelPath: string;
  /** 选项值提取表达式，如 $.data.list[*].value */
  valuePath: string;
  /** 最近一次成功拉取的选项（原型缓存） */
  fetchedOptions?: PipelineVariableOption[];
}

export interface PipelineGlobalVariable {
  id: string;
  name: string;
  type: PipelineGlobalVariableType;
  required: boolean;
  /**
   * 是否可设置为运行参数。
   * 开启后，执行流水线时可在此处覆盖参数值（覆盖优先级高于全局默认值）。
   */
  runtimeParam?: boolean;
  /**
   * 默认值。
   * - text / textarea / select：字符串
   * - multiSelect：多个值用英文逗号分隔
   */
  defaultValue: string;
  description: string;
  /** 是否加密存储；加密后默认值以 8 个 * 占位展示 */
  encrypted?: boolean;
  /** 单选/多选的选项来源 */
  optionSource?: PipelineVariableOptionSource;
  /** 手动设置的选项列表 */
  options?: PipelineVariableOption[];
  /** 接口获取选项配置 */
  apiOptions?: PipelineVariableApiOptionsConfig;
}

/* ── 内置系统参数（只读，由平台注入） ── */

/**
 * 系统参数按用途分组。
 * 参数一多就不能再平铺成一长条：用户来找「分支名」和来找「这次是谁触发的」
 * 是两个完全不同的问题，靠分组把同类参数放在一起，比加排序规则更有效。
 */
export type PipelineBuiltinVariableGroup = 'trigger' | 'commit' | 'runtime';

export interface PipelineBuiltinVariable {
  name: string;
  description: string;
  /** 取值示例，原型只做展示 */
  example: string;
  group: PipelineBuiltinVariableGroup;
  /** 本期新增的参数，表格里给一个标记 */
  isNew?: boolean;
}

export const PIPELINE_BUILTIN_GROUP_LABELS: Record<PipelineBuiltinVariableGroup, string> = {
  trigger: '触发信息',
  commit: '代码信息',
  runtime: '流水线与构建',
};

export const PIPELINE_BUILTIN_GROUP_ORDER: PipelineBuiltinVariableGroup[] = [
  'trigger',
  'commit',
  'runtime',
];

/**
 * 参数名、说明与示例值均取自帮助手册《流水线参数说明》（PipelineParam.md），
 * 触发信息另外对齐了接口文档里的 trigger 字段（API.md）。
 * 命名统一用平台的 AGILE_ 前缀：同一张表里出现两套前缀，用户会以为分属两个系统。
 */
export const PIPELINE_BUILTIN_VARIABLES: PipelineBuiltinVariable[] = [
  {
    name: 'AGILE_TRIGGER_USER',
    description: '流水线触发人账号',
    example: 'xlyqa_1022',
    group: 'trigger',
    isNew: true,
  },
  {
    name: 'AGILE_TRIGGER_USER_NAME',
    description: '流水线触发人姓名',
    example: '超管',
    group: 'trigger',
    isNew: true,
  },
  {
    name: 'AGILE_TRIGGER_MODE',
    description: '触发方式',
    example: 'AUTO',
    group: 'trigger',
    isNew: true,
  },
  {
    name: 'AGILE_TRIGGER_EVENT',
    description: '触发方式为自动时的具体事件',
    example: 'push',
    group: 'trigger',
    isNew: true,
  },
  {
    name: 'AGILE_MODULE_TYPE',
    description: '物料源类型',
    example: 'GITEE',
    group: 'commit',
  },
  {
    name: 'AGILE_MODULE_NAME',
    description: '代码库路径',
    example: 'enterprise__pipedemo/java_maven_pipe_repo',
    group: 'commit',
  },
  {
    name: 'AGILE_COMPILE_BRANCH',
    description: '目标分支（即 merge 分支），标签构建时取标签名',
    example: 'uat-2021Q1',
    group: 'commit',
  },
  {
    name: 'AGILE_REVISION',
    description: '目标 commit id（即 merge commit id）',
    example: 'bdce63e40e952df068fe649675b5e4e62ee93e3f',
    group: 'commit',
  },
  {
    name: 'AGILE_SOURCE_BRANCH',
    description: '针对 PR 有效，源分支',
    example: 'feature/order-split',
    group: 'commit',
  },
  {
    name: 'AGILE_SOURCE_REVISION',
    description: '针对 PR 有效，源 commit id',
    example: '4f1c9a2e7b3d5c6a8e0f1b2c3d4e5f60718293a4',
    group: 'commit',
  },
  {
    name: 'AGILE_COMMENTS',
    description: '提交说明',
    example: 'fix: 修复参数覆盖逻辑',
    group: 'commit',
  },
  {
    name: 'AGILE_CODE_SUBMITTER',
    description: '代码提交人',
    example: 'osc-admin',
    group: 'commit',
  },
  {
    name: 'IPIPE_TEAM_ID',
    description: '关联的 TEAM 事项 ID',
    example: '"TEAM-001","TEAM-002"',
    group: 'commit',
  },
  {
    name: 'AGILE_PIPELINE_NAME',
    description: '流水线名称',
    example: '前端构建部署流水线',
    group: 'runtime',
  },
  {
    name: 'AGILE_PIPELINE_TYPE',
    description: '流水线类型',
    example: 'MODULE',
    group: 'runtime',
  },
  {
    name: 'AGILE_PIPELINE_BUILD_NUMBER',
    description: '流水线构建编号，同一流水线内自增',
    example: '1',
    group: 'runtime',
  },
  {
    name: 'AGILE_PIPELINE_BUILD_ID',
    description: '流水线构建 ID',
    example: '996018',
    group: 'runtime',
  },
  {
    name: 'AGILE_COMPANY',
    description: '公司',
    example: 'xlyqa_1022',
    group: 'runtime',
  },
  {
    name: 'AGILE_WORKSPACE',
    description: '项目',
    example: 'easydltest',
    group: 'runtime',
  },
];

/* ── AGILE_TRIGGER_MODE：触发方式取值 ── */

/**
 * 触发方式是「谁把这条流水线叫起来的」，只有四类：
 * 自动触发（AUTO）、手动运行（MANUAL）、定时触发（TIMER）、
 * 接口调用（WEBHOOK）。
 *
 * 上游流水线**不是**独立触发方式：它在流水线源上配置，属于自动触发的一个事件
 * （「上游流水线完成」）。把它列成第五种方式，会让用户以为要在「触发与运行」里
 * 单独开一个上游开关，而实际入口在源卡里 —— 界面上找不到对应配置。
 * 因此下方 alias 表里 parent_pipeline / pipeline 统一落到 AUTO。
 *
 * 刻意不照搬外部 CI 平台的取值表：本平台没有 DAST、ChatOps、多项目流水线这些入口，
 * 把别人的枚举搬过来会让用户去找一个界面上根本没有的功能。
 */
export interface PipelineTriggerValueDef {
  value: string;
  label: string;
  description: string;
}

export const PIPELINE_TRIGGER_SOURCE_VALUES: PipelineTriggerValueDef[] = [
  {
    value: 'AUTO',
    label: '自动触发',
    description: '源上监听的变更事件命中匹配规则时自动执行；上游流水线跑完也走这里（事件为「上游流水线完成」）',
  },
  {
    value: 'MANUAL',
    label: '手动运行',
    description: '在界面点「运行」执行，可自选分支与参数',
  },
  {
    value: 'TIMER',
    label: '定时触发',
    description: '定时策略到点执行，分支取流水线的默认分支',
  },
  {
    value: 'WEBHOOK',
    label: '接口调用',
    description: '外部系统用接口地址或访问令牌调用流水线',
  },
];

/**
 * 按取值取触发方式的界面文案。
 *
 * 运行记录、列表列头等处都显示「自动触发 / 手动运行 / 定时触发 / 接口调用」，
 * 这些文字只有这里一份；别处再写死就会和参数文档的说法慢慢岔开。
 */
export function triggerSourceLabel(value: string): string {
  return PIPELINE_TRIGGER_SOURCE_VALUES.find((item) => item.value === value)?.label ?? value;
}

/* ── AGILE_TRIGGER_EVENT：触发事件取值 ── */

/**
 * 事件取值清单从流水线源的事件定义派生（见 `mockPipelineSources.ts`），
 * 这里只做转出，不再手写第二份 —— 两边各存一份的话，改了源卡上的事件、
 * 忘了改参数文档，用户就会照着一份过期清单去勾一个不存在的选项。
 */
export {
  PIPELINE_TRIGGER_EVENT_VALUES,
  type PipelineTriggerEventValueDef as PipelineTriggerEventDef,
} from './mockPipelineSources';

/* ── 外部平台的触发方式怎么落到本平台 ── */

export interface PipelineTriggerAliasRow {
  /** 外部平台的触发方式写法 */
  alias: string;
  /** 对应到本平台的触发方式 */
  mode: string;
  /** 本平台没有这个入口时，给一句怎么办 */
  note: string;
}

/**
 * 用户往往带着别的平台的用法过来（push、merge_request、schedule…）。
 * 与其把那些值直接当成本平台取值，不如明确给一张对应表：
 * 能落地的落到对应方式，落不了地的直接说清楚，免得他配完发现不生效。
 */
export const PIPELINE_TRIGGER_ALIAS_ROWS: PipelineTriggerAliasRow[] = [
  { alias: 'push', mode: 'AUTO', note: `事件为「${getTriggerEventLabel('codeCommit')}」` },
  { alias: 'merge_request', mode: 'AUTO', note: `事件为「${getTriggerEventLabel('createUpdatePR')}」` },
  { alias: 'external_pull_request', mode: 'AUTO', note: `事件为「${getTriggerEventLabel('createUpdatePR')}」` },
  { alias: 'createTag', mode: 'AUTO', note: `事件为「${getTriggerEventLabel('createTag')}」` },
  { alias: 'schedule', mode: 'TIMER', note: '用定时策略配置执行时间' },
  { alias: 'web', mode: 'MANUAL', note: '界面点「运行」' },
  { alias: 'webide', mode: 'MANUAL', note: '界面点「运行」' },
  { alias: 'api', mode: 'WEBHOOK', note: '调流水线接口触发' },
  { alias: 'trigger', mode: 'WEBHOOK', note: '用访问令牌调接口' },
  { alias: 'parent_pipeline', mode: 'AUTO', note: `在流水线源上开启自动触发，事件选「${getTriggerEventLabel('pipelineSucceeded')}」` },
  { alias: 'pipeline', mode: 'AUTO', note: `在流水线源上开启自动触发，事件选「${getTriggerEventLabel('pipelineSucceeded')}」` },
  { alias: 'chat', mode: '—', note: '本平台暂无 ChatOps 入口' },
  { alias: 'external', mode: '—', note: '外部 CI 可改用接口调用接入' },
  { alias: 'ondemand_dast_scan', mode: '—', note: '本平台暂无 DAST 扫描入口' },
  { alias: 'ondemand_dast_validation', mode: '—', note: '本平台暂无 DAST 验证入口' },
  { alias: 'security_orchestration_policy', mode: '—', note: '本平台暂无扫描执行策略' },
];

/* ── 两条参数在不同触发链路下的取值对照 ── */

export interface PipelineTriggerDemoRow {
  /** 触发链路，用用户能看懂的动作用语 */
  scenario: string;
  mode: string;
  event: string;
  /** 该链路下触发人取到什么 */
  triggerUser: string;
}

export const PIPELINE_TRIGGER_DEMO_ROWS: PipelineTriggerDemoRow[] = [
  {
    scenario: '开发把改动直接推到监听分支',
    mode: 'AUTO',
    event: getTriggerValue('codeCommit'),
    triggerUser: '提交人账号',
  },
  {
    scenario: '往监听分支创建或更新 PR',
    mode: 'AUTO',
    event: getTriggerValue('createUpdatePR'),
    triggerUser: '提交人账号',
  },
  {
    scenario: '创建命中规则的标签',
    mode: 'AUTO',
    event: getTriggerValue('createTag'),
    triggerUser: '提交人账号',
  },
  {
    scenario: 'JFrog 制品库命中路径有新版本',
    mode: 'AUTO',
    event: getTriggerValue('artifactPush'),
    triggerUser: '空',
  },
  {
    scenario: '上游流水线跑完触发当前流水线',
    mode: 'AUTO',
    event: getTriggerValue('pipelineSucceeded'),
    triggerUser: '空',
  },
  {
    scenario: '集成交付单状态变化且命中环境规则',
    mode: 'AUTO',
    event: getTriggerValue('deliveryChanged'),
    triggerUser: '空',
  },
  {
    scenario: '在流水线详情页点「运行」',
    mode: 'MANUAL',
    event: '—',
    triggerUser: '当前登录人',
  },
  {
    scenario: '定时策略到点执行',
    mode: 'TIMER',
    event: '—',
    triggerUser: '空',
  },
  {
    scenario: '外部系统调接口地址',
    mode: 'WEBHOOK',
    event: '—',
    triggerUser: '空',
  },
  {
    scenario: '发布平台调流水线接口',
    mode: 'WEBHOOK',
    event: '—',
    triggerUser: '空',
  },
];

export const PIPELINE_GLOBAL_VARIABLE_TYPE_LABELS: Record<PipelineGlobalVariableType, string> = {
  text: '文本',
  textarea: '多行文本',
  select: '单选',
  multiSelect: '多选',
  credential: '凭证',
};

export const PIPELINE_GLOBAL_VARIABLE_TYPE_OPTIONS = (
  Object.entries(PIPELINE_GLOBAL_VARIABLE_TYPE_LABELS) as [PipelineGlobalVariableType, string][]
).map(([value, label]) => ({ value, label }));

export const PIPELINE_VARIABLE_OPTION_SOURCE_OPTIONS: {
  value: PipelineVariableOptionSource;
  label: string;
}[] = [
  { value: 'manual', label: '手动录入' },
  { value: 'api', label: '调用接口获取' },
];

/** 加密参数的占位掩码 */
export const ENCRYPTED_VALUE_MASK = '********';

export function createEmptyVariableOption(): PipelineVariableOption {
  return { label: '', value: '' };
}

export function createEmptyVariableHeader(): PipelineVariableApiHeader {
  return { key: '', value: '' };
}

/**
 * 把任意来源的 headers 兜成规范数组。
 * 从 YAML 反序列化进来时它可能是 undefined / 非数组 / 元素缺字段，
 * 在这里一次性收口，省得下游每个消费点各自判空。
 */
export function normalizeVariableHeaders(raw: unknown): PipelineVariableApiHeader[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      key: String(item.key ?? ''),
      value: String(item.value ?? ''),
    }));
}

export function createDefaultApiOptionsConfig(
  partial?: Partial<PipelineVariableApiOptionsConfig>,
): PipelineVariableApiOptionsConfig {
  return {
    url: '',
    labelPath: '',
    valuePath: '',
    ...partial,
    /* headers 放最后：无论 partial 传进来什么，出去的一定是规范数组 */
    headers: normalizeVariableHeaders((partial as { headers?: unknown } | undefined)?.headers),
  };
}

export const DEFAULT_PIPELINE_GLOBAL_VARIABLES: PipelineGlobalVariable[] = [
  {
    id: 'var-1',
    name: 'DEPLOY_TOKEN',
    type: 'text',
    required: true,
    runtimeParam: true,
    defaultValue: 'sk-live-demo-token',
    description: '部署访问令牌',
    encrypted: true,
  },
  {
    id: 'var-2',
    name: 'BUILD_SCRIPT',
    type: 'textarea',
    required: false,
    runtimeParam: false,
    defaultValue: '#!/bin/bash\necho "build"',
    description: '自定义构建脚本',
    encrypted: false,
  },
  {
    id: 'var-3',
    name: 'DEPLOY_ENV',
    type: 'select',
    required: true,
    runtimeParam: true,
    defaultValue: 'test',
    description: '部署环境',
    optionSource: 'manual',
    options: [
      { label: '测试环境', value: 'test' },
      { label: '预发环境', value: 'staging' },
      { label: '生产环境', value: 'prod' },
    ],
  },
  {
    id: 'var-4',
    name: 'NOTIFY_CHANNELS',
    type: 'multiSelect',
    required: false,
    runtimeParam: false,
    defaultValue: 'feishu,email',
    description: '通知渠道',
    optionSource: 'api',
    apiOptions: createDefaultApiOptionsConfig({
      url: 'http://xxx/api/v1/notify/channels',
      /* 内网网关鉴权：令牌不写死，用 ${} 引用本流水线的加密参数 DEPLOY_TOKEN */
      headers: [
        { key: 'Authorization', value: 'Bearer ${DEPLOY_TOKEN}' },
        { key: 'X-Api-Version', value: 'v1' },
      ],
      labelPath: '$.data.list[*].label',
      valuePath: '$.data.list[*].value',
      fetchedOptions: [
        { label: '飞书', value: 'feishu' },
        { label: '邮件', value: 'email' },
        { label: '企业微信', value: 'wecom' },
        { label: '钉钉', value: 'dingtalk' },
      ],
    }),
  },
  {
    /**
     * 示例凭证参数：默认值存的是凭证标识，不是凭证内容。
     * 之所以给一条现成的，是因为「凭证」这个类型第一次出现时，
     * 用户不知道默认值该填什么（手填内容？填名称？），给个真实可用的例子最快。
     */
    id: 'var-5',
    name: 'DEPLOY_KEY',
    type: 'credential',
    required: true,
    runtimeParam: true,
    defaultValue: 'CREDEN_sitRepo',
    description: '部署用密钥，取自凭证中心',
  },
];

export function createPipelineGlobalVariable(
  partial?: Partial<PipelineGlobalVariable>,
): PipelineGlobalVariable {
  return {
    id: `var-${Date.now()}`,
    name: '',
    type: 'text',
    required: false,
    runtimeParam: false,
    defaultValue: '',
    description: '',
    encrypted: false,
    ...partial,
  };
}
