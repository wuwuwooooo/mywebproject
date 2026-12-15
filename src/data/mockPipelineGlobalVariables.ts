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
 * 系统参数按「来源」分段。
 *
 * 旧体系按用途分「触发信息 / 代码信息 / 流水线与构建」，问题是看到 AGILE_XXX
 * 判断不出属于哪一层、在哪个阶段可用；同一个 AGILE_ 前缀横跨全局、源、插件三类。
 * 新体系把来源做成命名结构的第二段，表里就按这一段分组，看到名字第二段即知归属。
 */
export type PipelineBuiltinSource = 'info' | 'trigger' | 'source' | 'output';

/**
 * 产出时机三档。
 * 判定标准只有一条：任务开始前是否已就绪。
 * - static：创建时确定，运行中不变
 * - startup：触发时一次性填充，本次运行内不变，任务开始前已就绪
 * - runtime：依赖执行进度，插件结束时才写入
 */
export type PipelineBuiltinTiming = 'static' | 'startup' | 'runtime';

export interface PipelineBuiltinVariable {
  name: string;
  description: string;
  /** 取值示例，原型只做展示 */
  example: string;
  source: PipelineBuiltinSource;
  timing: PipelineBuiltinTiming;
  /** 只对个别物料源生效时，在这里写清适用范围 */
  scope?: string;
}

export const PIPELINE_BUILTIN_SOURCE_LABELS: Record<PipelineBuiltinSource, string> = {
  info: '基础信息',
  trigger: '触发',
  source: '物料',
  output: '插件产出',
};

export const PIPELINE_BUILTIN_SOURCE_ORDER: PipelineBuiltinSource[] = [
  'info',
  'trigger',
  'source',
  'output',
];

export const PIPELINE_BUILTIN_SOURCE_DESC: Record<PipelineBuiltinSource, string> = {
  info: '流水线自身属性，创建时确定',
  trigger: '本次运行的输入信息，触发时填充',
  source: '本次执行消费的物料，按源标识再分一层',
  output: '插件声明的产出，字段名与类型在插件元数据中声明',
};

export const PIPELINE_BUILTIN_TIMING_MARKS: Record<PipelineBuiltinTiming, string> = {
  static: '① 静态',
  startup: '② 启动时就绪',
  runtime: '③ 运行中写入',
};

export const PIPELINE_BUILTIN_TIMING_HINTS: Record<PipelineBuiltinTiming, string> = {
  static: '创建时确定，运行中不变化，运行开始前已就绪',
  startup: '触发时一次性填充，本次运行内固定，任务开始前已就绪',
  runtime: '插件结束时才写入，按执行位置推导可见范围，越界即非法',
};

/**
 * 静态参数按三段命名（pipeline.来源.字段）；
 * 运行时参数四段（pipeline.来源.对象.字段），最多再嵌套一级。
 * source 的第二级是源标识（如 CODE_A），output 的字段名由插件元数据声明。
 */
export const PIPELINE_BUILTIN_VARIABLES: PipelineBuiltinVariable[] = [
  /* ① pipeline.info —— 静态，四项 */
  {
    name: 'pipeline.info.name',
    description: '流水线名称',
    example: '前端构建部署流水线',
    source: 'info',
    timing: 'static',
  },
  {
    name: 'pipeline.info.space',
    description: '所属空间，创建时选定不可变更',
    example: 'easydltest',
    source: 'info',
    timing: 'static',
  },
  {
    name: 'pipeline.info.enterprise',
    description: '所属企业，多租户场景的顶层归属',
    example: 'xlyqa_1022',
    source: 'info',
    timing: 'static',
  },
  {
    name: 'pipeline.info.id',
    description: '流水线 ID，平台生成且全局唯一',
    example: '996018',
    source: 'info',
    timing: 'static',
  },

  /* ② pipeline.trigger —— 启动时就绪，七项 */
  {
    name: 'pipeline.trigger.type',
    description: '触发类型，闭集七个',
    example: 'manual / schedule / webhook / event / api / mcp / cli',
    source: 'trigger',
    timing: 'startup',
  },
  {
    name: 'pipeline.trigger.event',
    description: '具体事件，仅 type = event 时有值',
    example: 'push / merge_request / tag / upstream_pipeline',
    source: 'trigger',
    timing: 'startup',
  },
  {
    name: 'pipeline.trigger.source',
    description: '本次由哪一路源的事件引发，取源标识，单值',
    example: 'CODE_A',
    source: 'trigger',
    timing: 'startup',
    scope: '仅 event 类触发有值',
  },
  {
    name: 'pipeline.trigger.actor',
    description: '触发人标识',
    example: 'xlyqa_1022',
    source: 'trigger',
    timing: 'startup',
    scope: '定时 / webhook / api / mcp / cli 触发时可能为空',
  },
  {
    name: 'pipeline.trigger.ref',
    description: '触发分支或标签，非代码类触发时为空',
    example: 'master（分支） / v1.0（tag）',
    source: 'trigger',
    timing: 'startup',
  },
  {
    name: 'pipeline.trigger.pr.number',
    description: 'PR 编号，仅 event = merge_request 时有值',
    example: '18',
    source: 'trigger',
    timing: 'startup',
    scope: '仅 event = merge_request 有值',
  },
  {
    name: 'pipeline.trigger.build_number',
    description: '本次运行的构建号，常用作镜像标签的一部分',
    example: '1',
    source: 'trigger',
    timing: 'startup',
  },

  /* ② pipeline.source —— 启动时就绪，按源标识再分一层 */
  {
    name: 'pipeline.source.<源标识>.source_type',
    description: '物料源类型',
    example: 'code / artifact / pipeline',
    source: 'source',
    timing: 'startup',
    scope: '全部物料源',
  },
  {
    name: 'pipeline.source.<源标识>.selection',
    description: '选取方式；code 为 commit / merge_request / tag，artifact 为 artifact / image，pipeline 为 run',
    example: 'commit',
    source: 'source',
    timing: 'startup',
    scope: '全部物料源',
  },
  {
    name: 'pipeline.source.<源标识>.ref',
    description: '选中的引用',
    example: 'feature/order-split',
    source: 'source',
    timing: 'startup',
    scope: '代码源：分支名或 Tag 名',
  },
  {
    name: 'pipeline.source.<源标识>.revision',
    description: '选中的提交',
    example: 'bdce63e40e952df068fe649675b5e4e62ee93e3f',
    source: 'source',
    timing: 'startup',
    scope: '代码源：commit id',
  },
  {
    name: 'pipeline.source.<源标识>.pr_number',
    description: '选中的合并请求',
    example: '18',
    source: 'source',
    timing: 'startup',
    scope: '代码源：按 MR 选取时有值',
  },
  {
    name: 'pipeline.source.<源标识>.committer',
    description: '提交人',
    example: 'osc-admin',
    source: 'source',
    timing: 'startup',
    scope: '代码源',
  },
  {
    name: 'pipeline.source.<源标识>.commit_message',
    description: '提交信息',
    example: 'fix: 修复参数覆盖逻辑',
    source: 'source',
    timing: 'startup',
    scope: '代码源',
  },
  {
    name: 'pipeline.source.<源标识>.artifact_url',
    description: '制品地址',
    example: 'https://repo.example.com/generic/app/1.0.0.jar',
    source: 'source',
    timing: 'startup',
    scope: '制品源（通用制品）',
  },
  {
    name: 'pipeline.source.<源标识>.artifact_version',
    description: '制品版本',
    example: '1.0.0',
    source: 'source',
    timing: 'startup',
    scope: '制品源（通用制品）',
  },
  {
    name: 'pipeline.source.<源标识>.image_url',
    description: '镜像地址',
    example: 'registry.example.com/base/app',
    source: 'source',
    timing: 'startup',
    scope: '制品源（镜像）',
  },
  {
    name: 'pipeline.source.<源标识>.image_version',
    description: '镜像版本',
    example: '1.0.0',
    source: 'source',
    timing: 'startup',
    scope: '制品源（镜像）',
  },
  {
    name: 'pipeline.source.<源标识>.pipeline_run_id',
    description: '上游运行标识',
    example: '24',
    source: 'source',
    timing: 'startup',
    scope: '流水线源',
  },
  {
    name: 'pipeline.source.<源标识>.run_conclusion',
    description: '上游那次运行的结论',
    example: '成功 / 失败 / 已取消 / 跳过',
    source: 'source',
    timing: 'startup',
    scope: '流水线源',
  },
  {
    name: 'pipeline.source.<源标识>.output.<字段>',
    description: '源透传的值，例如上游流水线源传递的参数',
    example: 'pipeline.source.PIPE_UP.output.image_tag',
    source: 'source',
    timing: 'startup',
    scope: '全部物料源',
  },

  /* ③ pipeline.output —— 运行中写入 */
  {
    name: 'pipeline.output.<字段>',
    description: '插件声明的输出值，字段名与类型在插件元数据中声明，运行时写入',
    example: 'pipeline.output.artifact_path',
    source: 'output',
    timing: 'runtime',
  },
];

/* ── 列表页「触发方式」一列的显示文案 ── */

/**
 * 界面只有四类：自动触发 / 手动运行 / 定时触发 / 接口调用。
 *
 * 它和参数取值（pipeline.trigger.type 的七个值）是两个口径，不要混用：
 * 参数取值是编排里能判断的闭集，界面文案是列表与运行记录给用户看的标签，
 * 后者把 event / api / mcp / cli 收敛进「自动 / 接口」。
 * 运行记录、列表列头都从这里取，保证同一处显示口径只有一份定义。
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
        /* 渠道接口按调用人返回可见范围：引用操作人参数，发请求时解析为配置人本人 */
        { key: 'X-User', value: '${OPERATOR_USERNAME}' },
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
     *
     * 默认值取 sitRepo 这条空间级旧格式标识：正好演示「旧标识照旧可用」，
     * 也演示「默认值是公共凭证、运行时由执行人换成自己的个人凭证」。
     */
    id: 'var-5',
    name: 'DEPLOY_KEY',
    type: 'credential',
    required: true,
    /* 凭证参数恒为可覆盖，这个标记只是与其他类型保持同一形状 */
    runtimeParam: true,
    defaultValue: 'sitRepo',
    description: '部署用密钥，取自凭证中心；运行时可按人换成执行人自己的凭证',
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
