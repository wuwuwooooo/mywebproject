/**
 * 0904 迭代：流水线源类型与默认工作区标识
 *
 * - code          代码源（code 平台）
 * - gitlab        GitLab 代码源
 * - svn           SVN 代码源
 * - repo          制品源（自建 repo 仓库）
 * - jfrog         JFrog 制品源
 * - pipeline      流水线源（嵌套流水线 / 子流水线）
 * - delivery      集成交付源（产品 / 服务）
 *
 * 工作区标识（`workspaceId`）的默认值规则：
 * 1. 代码源（code / gitlab / svn）默认为代码库的英文名称。
 * 2. 制品源（repo / jfrog）默认为制品库标识。
 * 3. 流水线源默认为当前流水线的 configId。
 * 4. 集成交付源默认为产品 / 服务的 id。
 * 5. 多源场景下，如果默认标识在已存在的工作区中重名，自动在末尾追加 4 位随机字符。
 *
 * 详见：spec/工作区配置-0904迭代.md
 */

/** 源大类 */
export type SourceCategory =
  | 'code' // 代码源（code / gitlab / svn）
  | 'artifact' // 制品源（repo / jfrog）
  | 'pipeline' // 流水线源
  | 'delivery'; // 集成交付源

/** 源具体类型（用于 UI 展示） */
export type PipelineSourceKind =
  | 'code'
  | 'gitlab'
  | 'svn'
  | 'gerrit'
  | 'repo'
  | 'jfrog'
  | 'pipeline'
  | 'delivery';

export interface PipelineSourceKindMeta {
  kind: PipelineSourceKind;
  /** 分类（用于生成默认 workspaceId） */
  category: SourceCategory;
  /** UI 展示名 */
  label: string;
  /** 图标字符（生产 UI 用品牌图标，原型用首字母 + 颜色） */
  shortName: string;
  /** 标签背景色 */
  color: string;
  /** 该类型源的「具体对象」叫法，如「代码库」「GitLab 项目」 */
  refLabel: string;
  /** 是否全家桶（Gitee 自有产品）：是则自动触发开箱可用，无需在外部系统配 Webhook */
  native: boolean;
  /** 是否有分支概念（决定「默认分支」「工作目录」是否出现） */
  hasBranch: boolean;
}

export const PIPELINE_SOURCE_KIND_META: Record<PipelineSourceKind, PipelineSourceKindMeta> = {
  code: {
    kind: 'code',
    category: 'code',
    label: '代码库',
    shortName: 'Co',
    color: '#1677ff',
    refLabel: '代码库',
    native: true,
    hasBranch: true,
  },
  gitlab: {
    kind: 'gitlab',
    category: 'code',
    label: 'GitLab',
    shortName: 'Gl',
    color: '#fa8c16',
    refLabel: 'GitLab 项目',
    native: false,
    hasBranch: true,
  },
  svn: {
    kind: 'svn',
    category: 'code',
    label: 'SVN',
    shortName: 'Sn',
    color: '#13c2c2',
    refLabel: 'SVN 仓库',
    native: false,
    hasBranch: true,
  },
  gerrit: {
    kind: 'gerrit',
    category: 'code',
    label: 'Gerrit',
    shortName: 'Ge',
    color: '#0f9d87',
    refLabel: 'Gerrit 项目',
    native: false,
    hasBranch: true,
  },
  repo: {
    kind: 'repo',
    category: 'artifact',
    label: 'Repo 制品库',
    shortName: 'Rp',
    color: '#722ed1',
    refLabel: '制品库',
    native: true,
    hasBranch: false,
  },
  jfrog: {
    kind: 'jfrog',
    category: 'artifact',
    label: 'JFrog',
    shortName: 'Jf',
    color: '#52c41a',
    refLabel: 'JFrog 仓库',
    native: false,
    hasBranch: false,
  },
  pipeline: {
    kind: 'pipeline',
    category: 'pipeline',
    label: '流水线源',
    shortName: 'Pl',
    color: '#2f54eb',
    refLabel: '子流水线',
    native: true,
    hasBranch: false,
  },
  delivery: {
    kind: 'delivery',
    category: 'delivery',
    label: '集成交付',
    shortName: 'Dl',
    color: '#eb2f96',
    refLabel: '产品 / 服务',
    native: true,
    hasBranch: false,
  },
};

/** 是否代码类源（决定是否需要默认分支 / 工作目录） */
export function isCodeKind(kind: PipelineSourceKind): boolean {
  return PIPELINE_SOURCE_KIND_META[kind].hasBranch;
}

/** 是否第三方系统源（自动触发需在对方系统配 Webhook 才能生效） */
export function isNativeKind(kind: PipelineSourceKind): boolean {
  return PIPELINE_SOURCE_KIND_META[kind].native;
}

/**
 * 可选的具体对象（原型用静态清单，真实实现走各源类型的仓库查询接口）。
 *
 * 不含集成交付源：它的对象是「产品 / 服务」，两侧清单完全不同，
 * 各自放在 DELIVERY_REF_OPTIONS 里，按 deliveryKind 取（见 refOptionsOf）。
 */
export const SOURCE_REF_OPTIONS: Record<Exclude<PipelineSourceKind, 'delivery'>, string[]> = {
  code: ['harmony-linter-demo', 'java-maven-pipe-repo', 'spring-boot-demo'],
  gitlab: ['pay-gateway', 'order-service', 'risk-engine'],
  svn: ['legacy-erp', 'legacy-report'],
  gerrit: ['platform/core-service', 'platform/gateway'],
  repo: ['release-build', 'snapshot-local'],
  jfrog: ['libs-release-local'],
  pipeline: ['Pipe_Maven_编译构建-Release'],
};

/** 分支候选（真实实现读代码库分支列表） */
export const SOURCE_BRANCH_OPTIONS = ['master', 'main', 'develop', 'release/1.0'];

/** Gerrit 服务地址候选（真实实现读已接入的评审站点） */
export const GERRIT_ENDPOINT_OPTIONS = [
  'https://review.example.com',
  'https://gerrit.example.com:8443',
];

/** 匹配规则的一条记录：带 mode 的规则（正则匹配/排除、精确/正则）多一个下拉 */
export interface TriggerRuleValue {
  /** 匹配方式；无 modeOptions 的规则留空 */
  mode?: string;
  pattern: string;
}

/** 一条可配置的匹配规则 */
export interface TriggerRuleDef {
  /** 存储 key（同一事件内唯一） */
  key: string;
  label: string;
  tip?: string;
  placeholder?: string;
  /** 匹配方式选项；不传表示该规则只有一个输入框 */
  modeOptions?: { value: string; label: string }[];
}

export type TriggerEventKey =
  | 'codeCommit'
  | 'createUpdatePR'
  | 'createTag'
  | 'patchsetCreated'
  | 'changeMerged'
  | 'branchPush'
  | 'artifactPush'
  | 'pipelineSucceeded'
  | 'deliveryChanged';

/** 一个触发事件及其匹配规则 */
export interface TriggerEventDef {
  key: TriggerEventKey;
  label: string;
  /**
   * 写进构建上下文 `pipeline.trigger.event` 的取值。
   * 与 label 分开是因为界面文案要读得通（「创建/更新合并请求」），
   * 而取值要让脚本里写 case 时更短（`创建/更新PR`）。改取值等于改对外契约，
   * 因此必须显式写在这里，不能靠 label 拼接。
   */
  triggerValue: string;
  tip?: string;
  rules: TriggerRuleDef[];
}

const REGEX_EXCLUDE_OPTIONS = [
  { value: 'include', label: '正则匹配' },
  { value: 'exclude', label: '正则排除' },
];

const EXACT_REGEX_OPTIONS = [
  { value: 'exact', label: '精确匹配' },
  { value: 'regex', label: '正则匹配' },
];

/**
 * 触发事件按「源类型」区分。
 * 代码源才有分支 / 合并请求 / 标签；制品源、流水线源、集成交付源各有自己的变更事件，
 * 不能给所有源都摆一套代码事件——那会让制品源出现「分支匹配规则」这种无意义配置。
 *
 * Gerrit 单独一套：它的评审单位是「变更 + 补丁集」，没有合并请求；
 * 复用 PR 事件会让用户以为能按「合并请求」触发，而 Gerrit 里根本没有这个对象。
 */
const TRIGGER_EVENTS_BY_CATEGORY: Record<SourceCategory, TriggerEventDef[]> = {
  code: [
    {
      key: 'codeCommit',
      label: '代码提交',
      triggerValue: 'CODE_COMMIT',
      tip: '命中分支匹配规则、提交文件/目录匹配规则或提交信息匹配规则时触发',
      rules: [
        {
          key: 'branchMatchRules',
          label: '分支匹配规则',
          tip: '触发自动构建的分支匹配规则，例如 master、release/*',
          placeholder: '请输入分支名或通配规则',
        },
        {
          key: 'fileDirMatchRules',
          label: '提交文件/目录匹配规则',
          tip: '按本次提交变更的文件或目录路径过滤，留空表示任意变更都触发',
          placeholder: '请输入文件或目录路径',
        },
        {
          key: 'commitMsgMatchRules',
          label: '提交信息匹配规则',
          tip: '按提交信息（commit message）正则匹配或排除',
          placeholder: '请输入正则表达式',
          modeOptions: REGEX_EXCLUDE_OPTIONS,
        },
      ],
    },
    {
      key: 'createUpdatePR',
      label: '创建/更新合并请求',
      triggerValue: 'CREATE_UPDATE_PR',
      tip: '往命中的目标分支创建或更新合并请求时触发',
      rules: [
        {
          key: 'prTargetBranchRules',
          label: '目标分支匹配规则',
          tip: '合并请求的目标分支命中规则时才触发，例如 master、release/*',
          placeholder: '请输入目标分支',
        },
        {
          key: 'prFileDirMatchRules',
          label: '提交文件/目录匹配规则',
          tip: '仅当合并请求中包含匹配的文件或目录时才触发；支持精确匹配与正则匹配',
          placeholder: '请输入文件或目录路径',
          modeOptions: EXACT_REGEX_OPTIONS,
        },
      ],
    },
    {
      key: 'createTag',
      label: '创建标签',
      triggerValue: 'CREATE_TAG',
      tip: '创建命中标签匹配规则的标签时触发',
      rules: [
        {
          key: 'tagMatchRules',
          label: '标签匹配规则',
          tip: '按标签名匹配触发，例如 v*、release-*',
          placeholder: '请输入标签匹配规则',
        },
      ],
    },
  ],
  artifact: [
    {
      key: 'artifactPush',
      label: '制品更新',
      triggerValue: 'ARTIFACT_UPDATE',
      tip: '命中路径的制品有新版本上传、移动、复制、删除或属性变更时触发',
      rules: [
        {
          key: 'artifactPathMatchRules',
          label: '制品路径匹配规则',
          tip: '命中路径的制品更新才触发，例如 release/、snapshot-local/',
          placeholder: '请输入制品路径',
          modeOptions: EXACT_REGEX_OPTIONS,
        },
      ],
    },
  ],
  pipeline: [
    {
      key: 'pipelineSucceeded',
      label: '上游流水线完成',
      triggerValue: 'UPSTREAM_PIPELINE_DONE',
      tip: '被引用的上游流水线跑完（含失败）时触发当前流水线',
      rules: [
        {
          key: 'childBranchMatchRules',
          label: '分支匹配规则',
          tip: '上游流水线在命中分支上运行完成才触发，留空表示任意分支',
          placeholder: '请输入分支名或通配规则',
        },
      ],
    },
  ],
  delivery: [
    {
      key: 'deliveryChanged',
      label: '交付单变更',
      triggerValue: 'DELIVERY_ORDER_CHANGED',
      tip: '集成交付单状态变化且命中环境匹配规则时触发',
      rules: [
        {
          key: 'deliveryEnvMatchRules',
          label: '环境匹配规则',
          tip: '仅当交付单涉及的环境命中规则时触发，例如 prod、gray',
          placeholder: '请输入环境标识',
        },
      ],
    },
  ],
};

/** Gerrit 事件：以「变更 + 补丁集」为评审单位，没有合并请求对象 */
const GERRIT_TRIGGER_EVENTS: TriggerEventDef[] = [
  {
    key: 'patchsetCreated',
    label: '补丁集创建/更新',
    triggerValue: 'PATCHSET_CREATED',
    tip: '创建新的变更或向已有变更追加补丁集时触发，用于合入前门禁验证',
    rules: [
      {
        key: 'gTargetBranchRules',
        label: '目标分支匹配规则',
        tip: '变更的目标分支命中规则时才触发，例如 master、release/*',
        placeholder: '请输入目标分支',
      },
      {
        key: 'gProjectRules',
        label: '项目匹配规则',
        tip: '仅当变更所属项目命中规则时触发，例如 platform/core-service',
        placeholder: '请输入项目名',
      },
      {
        key: 'gTopicRules',
        label: '变更主题匹配规则',
        tip: '按变更的 topic 过滤，同一主题的多个变更可一起验证；留空表示不限',
        placeholder: '请输入 topic',
      },
      {
        key: 'gFileDirMatchRules',
        label: '变更文件/目录匹配规则',
        tip: '仅当补丁集改动了匹配的文件或目录时才触发；支持精确匹配与正则匹配',
        placeholder: '请输入文件或目录路径',
        modeOptions: EXACT_REGEX_OPTIONS,
      },
    ],
  },
  {
    key: 'changeMerged',
    label: '变更合入',
    triggerValue: 'CHANGE_MERGED',
    tip: '变更合入目标分支后触发，用于合入后的正式构建',
    rules: [
      {
        key: 'gMergedBranchRules',
        label: '目标分支匹配规则',
        tip: '仅当变更合入到命中分支时触发，例如 master',
        placeholder: '请输入目标分支',
      },
    ],
  },
  {
    key: 'branchPush',
    label: '分支直推',
    triggerValue: 'BRANCH_PUSH',
    tip: '未经评审直接推送分支时触发，与「变更合入」分开配置',
    rules: [
      {
        key: 'gPushBranchRules',
        label: '分支匹配规则',
        tip: '仅当直接推送的分支命中规则时触发',
        placeholder: '请输入分支名或通配规则',
      },
    ],
  },
  {
    key: 'createTag',
    label: '创建标签',
    triggerValue: 'CREATE_TAG',
    rules: [
      {
        key: 'tagMatchRules',
        label: '标签匹配规则',
        tip: '按标签名匹配触发，例如 v*、release-*',
        placeholder: '请输入标签匹配规则',
      },
    ],
  },
];

/** 按源类型取事件表：Gerrit 用自己那套，其余沿用所属源大类的定义 */
export const TRIGGER_EVENTS_BY_KIND: Record<PipelineSourceKind, TriggerEventDef[]> = {
  code: TRIGGER_EVENTS_BY_CATEGORY.code,
  gitlab: TRIGGER_EVENTS_BY_CATEGORY.code,
  svn: TRIGGER_EVENTS_BY_CATEGORY.code,
  gerrit: GERRIT_TRIGGER_EVENTS,
  repo: TRIGGER_EVENTS_BY_CATEGORY.artifact,
  jfrog: TRIGGER_EVENTS_BY_CATEGORY.artifact,
  pipeline: TRIGGER_EVENTS_BY_CATEGORY.pipeline,
  delivery: TRIGGER_EVENTS_BY_CATEGORY.delivery,
};

/** 取某类型源可用的触发事件 */
export function getTriggerEvents(kind: PipelineSourceKind): TriggerEventDef[] {
  return TRIGGER_EVENTS_BY_KIND[kind] ?? [];
}

/**
 * 某事件「出自哪几类源」—— 用一句话写清楚，给参数文档的「出自哪类源」列用。
 *
 * 从 TRIGGER_EVENTS_BY_KIND 反查而不是手写，是因为同一个事件可能被多类源共享
 * （代码提交同时出现在代码库 / GitLab / SVN），手写一份清单迟早和源卡对不上。
 * 名字取自 PIPELINE_SOURCE_KIND_META 的 label，与源卡上的叫法天然一致。
 */
export function describeEventSourceKinds(triggerValue: string): string {
  const kinds = (Object.keys(TRIGGER_EVENTS_BY_KIND) as PipelineSourceKind[]).filter(
    (kind) =>
      !PARAM_DOC_HIDDEN_KINDS.includes(kind) &&
      TRIGGER_EVENTS_BY_KIND[kind].some((event) => event.triggerValue === triggerValue),
  );
  return kinds.map((kind) => PIPELINE_SOURCE_KIND_META[kind].label).join(' / ');
}

/**
 * 参数文档里不展示的事件所出自的源。
 *
 * Gerrit 目前不在参数文档的取值表里露出：它的「补丁集创建/更新 / 变更合入 / 分支直推」
 * 是评审流程内部的概念，列进枚举会让只用代码库的用户去判断一堆用不上的分支。
 * 注意这**只是文档展示口径**，`TRIGGER_EVENTS_BY_KIND` 里 Gerrit 的事件照旧存在 ——
 * Gerrit 源卡片上仍然要能勾选，删掉会直接让这类源配不了自动触发。
 */
const PARAM_DOC_HIDDEN_KINDS: PipelineSourceKind[] = ['gerrit'];

/**
 * 触发事件取值清单（`pipeline.trigger.event` 的枚举）。
 *
 * 直接从源的事件定义派生：清单就是各类源上能勾选的事件，
 * 两边各写一份必然漂移（改了一处忘了另一处，参数文档就会教用户勾一个不存在的选项）。
 * 用 triggerValue 去重 —— Gerrit 和代码库都有「创建标签」，对外是同一个取值。
 */
export interface PipelineTriggerEventValueDef {
  value: string;
  label: string;
  sourceLabel: string;
  description: string;
}

export const PIPELINE_TRIGGER_EVENT_VALUES: PipelineTriggerEventValueDef[] = (() => {
  const seen = new Set<string>();
  const out: PipelineTriggerEventValueDef[] = [];
  for (const kind of Object.keys(TRIGGER_EVENTS_BY_KIND) as PipelineSourceKind[]) {
    if (PARAM_DOC_HIDDEN_KINDS.includes(kind)) continue;
    for (const event of TRIGGER_EVENTS_BY_KIND[kind]) {
      if (seen.has(event.triggerValue)) continue;
      seen.add(event.triggerValue);
      out.push({
        value: event.triggerValue,
        label: event.label,
        sourceLabel: describeEventSourceKinds(event.triggerValue),
        description: event.tip ?? '',
      });
    }
  }
  return out;
})();

/**
 * 按 key 取事件取值（`pipeline.trigger.event` 的对外字符串）。
 *
 * 运行记录里要写「这次是代码提交还是 PR 触发的」，写字符串很容易和源上的 label 漂移；
 * 这里给一份 key → triggerValue 的索引，运行侧取的都是同一份定义。
 */
export function getTriggerValue(key: TriggerEventKey): string {
  for (const kind of Object.keys(TRIGGER_EVENTS_BY_KIND) as PipelineSourceKind[]) {
    const hit = TRIGGER_EVENTS_BY_KIND[kind].find((event) => event.key === key);
    if (hit) return hit.triggerValue;
  }
  return '';
}

/**
 * 按**取值**取事件展示名。
 *
 * `pipeline.trigger.event` 的取值是英文常量（`CODE_COMMIT` 这类），
 * 界面上不能直接甩给用户看，展示前要用这个翻回中文。
 * 查的是 `TRIGGER_EVENTS_BY_KIND` 全量定义而不是参数文档清单 ——
 * 后者为 Gerrit 做了过滤，用它会导致 Gerrit 运行记录的触发事件显示成英文常量。
 */
export function getTriggerEventLabelByValue(triggerValue: string): string {
  for (const kind of Object.keys(TRIGGER_EVENTS_BY_KIND) as PipelineSourceKind[]) {
    const hit = TRIGGER_EVENTS_BY_KIND[kind].find((event) => event.triggerValue === triggerValue);
    if (hit) return hit.label;
  }
  return triggerValue;
}

/** 按 key 取事件展示名（「创建/更新合并请求」这类读得通的写法） */
export function getTriggerEventLabel(key: TriggerEventKey): string {
  for (const kind of Object.keys(TRIGGER_EVENTS_BY_KIND) as PipelineSourceKind[]) {
    const hit = TRIGGER_EVENTS_BY_KIND[kind].find((event) => event.key === key);
    if (hit) return hit.label;
  }
  return '';
}

/** 是否 Gerrit 源（决定是否展示投票回写配置） */
export function isGerritKind(kind: PipelineSourceKind): boolean {
  return kind === 'gerrit';
}

/** 自动触发配置 */
export interface SourceTriggerConfig {
  /** 是否启用自动触发 */
  enabled: boolean;
  /** 勾选的触发事件 */
  events: Partial<Record<TriggerEventKey, boolean>>;
  /** 匹配规则：key 为 TriggerRuleDef.key */
  rules: Record<string, TriggerRuleValue[]>;
  /**
   * 跟随代码库权限触发（仅代码库源、且自动触发开启时可见）。
   *
   * 默认情况下自动触发要先过流水线的触发权限：没权限的人提交代码，事件到了也不会跑。
   * 开启后忽略流水线的触发权限，改成「谁能在代码库上提交 / 推分支，谁就能触发」——
   * 代码库的成员关系本来就是这个团队的事实权威，不必再到流水线里维护一份同样的名单。
   */
  followRepoPermission?: boolean;
}

export function createDefaultTriggerConfig(enabled = false): SourceTriggerConfig {
  return { enabled, events: {}, rules: {}, followRepoPermission: false };
}

/**
 * 是否展示「跟随代码库权限触发」。
 * 只有代码库源才有「代码库权限」这一说（GitLab / SVN / Gerrit 的成员体系不归本平台管），
 * 且未开自动触发时这个开关没有意义，因此一并收在自动触发里。
 */
export function canFollowRepoPermission(
  kind: PipelineSourceKind,
  trigger: SourceTriggerConfig,
): boolean {
  return kind === 'code' && trigger.enabled;
}

/**
 * Gerrit 投票回写配置（场景二）。
 *
 * 流水线跑完要把结论投回评审单，这个「票」与人工 Code-Review 共同决定能否合入，
 * 所以投票账号、标签名、失败是否投负分都必须可配：
 * - 标签名默认 Verified，但站点可能改成 CI-Verified 或自建标签，写死会导致投不上；
 * - 失败是否投负分要可关：有些团队只想让流水线「不通过就不投票」，由人判断。
 */
export interface GerritVoteConfig {
  /** 是否启用结论回写 */
  enabled: boolean;
  /** 投票账号（服务账号） */
  account: string;
  /** 评审标签名，默认 Verified */
  label: string;
  /** 投票时是否附带评论（含运行链接） */
  withComment: boolean;
  /** 失败时是否投负分 */
  voteNegativeOnFail: boolean;
}

export function createDefaultVoteConfig(enabled = false): GerritVoteConfig {
  return {
    enabled,
    account: '',
    label: 'Verified',
    withComment: true,
    voteNegativeOnFail: true,
  };
}

/** 可选的投票标签（站点自定义标签需在此登记，真实实现从评审系统读取） */
export const GERRIT_LABEL_OPTIONS = ['Verified', 'CI-Verified', 'Build-Verified'];

/** 可选的投票账号（真实实现从凭证中心读取服务账号） */
export const GERRIT_ACCOUNT_OPTIONS = [
  'pipe-ci-bot',
  'pipe-gatekeeper',
  'review-service',
];

/** 某事件当前已配置的规则列表（缺失时给空数组，保证渲染不出错） */
export function getRules(
  trigger: SourceTriggerConfig,
  rule: TriggerRuleDef,
): TriggerRuleValue[] {
  return trigger.rules[rule.key] ?? [];
}

/** 画布源卡上的自动触发摘要：事件名列表 */
export function triggerEventLabels(
  trigger: SourceTriggerConfig,
  kind: PipelineSourceKind,
): string[] {
  if (!trigger.enabled) return [];
  return getTriggerEvents(kind)
    .filter((e) => trigger.events[e.key])
    .map((e) => e.label);
}

/** 集成交付源的对象种类：产品源只交付产品版本，服务源只交付服务版本 */
export type DeliverySourceKind = 'product' | 'service';

/** 流水线源（编辑页右侧「源配置」面板使用） */
export interface PipelineSource {
  id: string;
  /** 源在面板中的顺序 */
  order: number;
  kind: PipelineSourceKind;
  /** 源展示名（用于头部卡片） */
  displayName: string;
  /** 所属空间（仅代码 / 制品源使用） */
  space?: string;
  /** 代码库 / 制品库标识，用于生成默认 workspaceId */
  refKey: string;
  /**
   * 交付源的对象种类（仅 delivery 源使用）。
   *
   * 产品版本和服务版本是交付侧两个不同的对象，不能互换：
   * 产品源拿不到服务版本，服务源也不该看到产品版本。
   * 运行弹窗据此决定只给「产品版本」还是只给「服务版本」。
   */
  deliveryKind?: DeliverySourceKind;
  /** 默认分支 / 标签（仅代码源使用） */
  defaultBranch?: string;
  /** 自动触发配置 */
  trigger: SourceTriggerConfig;
  /** 工作区标识：用户可编辑，初始按规则生成 */
  workspaceId: string;
  /** 工作目录：代码克隆的相对路径，默认等于代码库名称（refKey） */
  workspaceDir?: string;
  /** Gerrit 服务地址（仅 Gerrit 源） */
  gerritEndpoint?: string;
  /** Gerrit 投票回写配置（仅 Gerrit 源） */
  vote?: GerritVoteConfig;
}

/** 生成 4 位随机字符（用于多源重名兜底） */
function randomTail(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 4; i++) {
    s += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return s;
}

/**
 * 根据源类型与基础 key 生成默认工作区标识。
 * - code / gitlab / svn：原样返回 refKey（已要求英文）
 * - repo / jfrog：原样返回 refKey
 * - pipeline：refKey 视为流水线的 configId，原样返回
 * - delivery：refKey 视为产品 / 服务 id，原样返回
 */
export function suggestDefaultWorkspaceId(
  _kind: PipelineSourceKind,
  refKey: string,
): string {
  return refKey.trim();
}

/**
 * 处理多源重名：在已存在工作区集合中兜底追加 4 位随机字符。
 * - 第一个源直接使用默认标识
 * - 后续源若与已存在的工作区标识重名，追加 4 位随机字符
 */
export function resolveWorkspaceIds(sources: Array<{ kind: PipelineSourceKind; refKey: string }>): string[] {
  const used = new Set<string>();
  return sources.map((source) => {
    const base = suggestDefaultWorkspaceId(source.kind, source.refKey);
    if (!used.has(base)) {
      used.add(base);
      return base;
    }
    // 重名兜底：base + 4 位随机字符
    let candidate = `${base}_${randomTail()}`;
    while (used.has(candidate)) {
      candidate = `${base}_${randomTail()}`;
    }
    used.add(candidate);
    return candidate;
  });
}

/** 示例源数据（演示用） */
export const DEMO_PIPELINE_SOURCES: PipelineSource[] = [
  {
    id: 'src-1',
    order: 1,
    kind: 'code',
    displayName: 'harmony-linter-demo',
    space: 'osc/osc-admin',
    refKey: 'harmony-linter-demo',
    defaultBranch: 'master',
    trigger: {
      enabled: true,
      events: { codeCommit: true, createUpdatePR: true },
      rules: {
        branchMatchRules: [{ pattern: 'master' }, { pattern: 'release/*' }],
        commitMsgMatchRules: [{ mode: 'exclude', pattern: '^docs:' }],
      },
    },
    workspaceId: 'harmony-linter-demo',
    workspaceDir: './',
  },
  {
    id: 'src-2',
    order: 2,
    kind: 'gitlab',
    displayName: 'pay-gateway',
    space: '支付中台',
    refKey: 'pay-gateway',
    defaultBranch: 'main',
    trigger: createDefaultTriggerConfig(false),
    workspaceId: 'pay-gateway',
    workspaceDir: 'services/pay',
  },
  {
    id: 'src-3',
    order: 3,
    kind: 'repo',
    displayName: 'release-build',
    refKey: 'release-build',
    trigger: createDefaultTriggerConfig(false),
    workspaceId: 'release-build',
  },
];

/** 可选的交付对象（原型用静态清单，真实实现走交付侧的版本查询接口） */
export const DELIVERY_REF_OPTIONS: Record<DeliverySourceKind, string[]> = {
  product: ['支付中台 3.2', '订单中心 2.1', '风控平台 1.6'],
  service: ['支付网关', '订单服务', '风控引擎'],
};

/** 交付源种类对应的展示名 */
export const DELIVERY_SOURCE_KIND_LABEL: Record<DeliverySourceKind, string> = {
  product: '产品源',
  service: '服务源',
};

export const SOURCE_WEBHOOK_DOC_URL = 'https://help.gitee.com/pipe/source-webhook';

/** 工作区标识校验：英文 / 数字 / 下划线 / 中划线 */
export const WORKSPACE_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

export function isValidWorkspaceId(value: string): boolean {
  return WORKSPACE_ID_PATTERN.test(value);
}
