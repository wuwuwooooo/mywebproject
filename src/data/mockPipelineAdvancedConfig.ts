/**
 * 流水线「通知配置」页签的选项、默认值与演示数据
 *
 * 口径说明（2026-11-27 与 PM 对齐后重写）：
 * - **三级通知**：one 全局（平台管理员配，Pipe 只消费）→ 流水线级 → 任务级。
 *   · 流水线级 = **继承全局 + 额外自定义**：继承项不可修改、不可删除，但可按场景**单独开启/关闭**；
 *     自定义项可自由增删改。
 *   · 任务级 = **纯自定义**，不继承任何上级配置。
 * - **通知场景**：运行态四项（成功 / 失败 / 取消 / 跳过）+ 变更态三项（编辑 / 删除 / 新建）。
 *   任务级只有运行态四项。
 * - **通知方式**：站内信 / 邮件 / 飞书 / 企微 / webhook。
 *   「通知到群」只属于飞书 / 企微 / webhook 三类；站内信与邮件是按人投递，不提供群路径。
 * - **通知内容**：内置模板**固定、不可选**，用户只能在它之上**增补**，增补时可插入流水线参数；
 *   **不做内容预览**，填完直接保存。
 * - 一条流水线可配置多条通知，多条之间是「并集」关系——各自命中各自发送。
 */
import type {
  GroupRobotKind,
  NotifyMethod,
  PipelineAdvancedConfig,
  PipelineNotifyRule,
} from './mockPipelines';

/* ── 通知场景：运行态 / 变更态 ── */

/** 运行态场景：与一次运行的结局相关，流水线级与任务级都有 */
export const NOTIFY_RUNTIME_SCENE_OPTIONS = [
  { label: '成功', value: 'success' },
  { label: '失败', value: 'failed' },
  { label: '取消', value: 'cancelled' },
  { label: '跳过', value: 'skipped' },
];

/** 变更态场景：与流水线「被谁动了」相关，只有流水线级与全局级有 */
export const NOTIFY_CHANGE_SCENE_OPTIONS = [
  { label: '编辑', value: 'edited' },
  { label: '删除', value: 'deleted' },
  { label: '新建', value: 'created' },
];

/** 流水线级可用的全部场景：运行态四项 + 变更态三项 */
export const PIPELINE_NOTIFY_SCENE_OPTIONS = [
  ...NOTIFY_RUNTIME_SCENE_OPTIONS,
  ...NOTIFY_CHANGE_SCENE_OPTIONS,
];

/** 任务级可用的场景：只有运行态四项（任务不会被「新建 / 删除」出通知） */
export const TASK_NOTIFY_SCENE_OPTIONS = NOTIFY_RUNTIME_SCENE_OPTIONS;

/** 场景取值 → 展示名，行首徽标、摘要、详情共用一份口径 */
export const NOTIFY_SCENE_LABELS = new Map(
  PIPELINE_NOTIFY_SCENE_OPTIONS.map((item) => [item.value, item.label]),
);

/* ── 通知方式 ── */

/**
 * 通知方式（可多选）。前两个是按人投递，后三个既能按人投递、也能通知到群。
 * `groupCapable` 标记能否走「通知到群」这一路——站内信与邮件为 false。
 */
export const PIPELINE_NOTIFY_METHOD_OPTIONS: {
  label: string;
  value: NotifyMethod;
  tip: string;
  groupCapable: boolean;
}[] = [
  { label: '站内信', value: 'inApp', tip: '在平台通知中心收到这条通知；按人投递，不支持通知到群', groupCapable: false },
  { label: '邮件', value: 'email', tip: '发送到被通知人的绑定邮箱；按人投递，不支持通知到群', groupCapable: false },
  { label: '飞书', value: 'feishu', tip: '按人发送到飞书，或通过飞书群机器人发到群里', groupCapable: true },
  { label: '企微', value: 'wecom', tip: '按人发送到企业微信，或通过企微群机器人发到群里', groupCapable: true },
  { label: 'webhook', value: 'webhook', tip: '按人发送到自定义回调地址，或用通用 webhook 发到群里', groupCapable: true },
];

/** 选了「通知到群」时，通知方式只在这三个里单选 */
export const GROUP_ROBOT_METHOD_OPTIONS = PIPELINE_NOTIFY_METHOD_OPTIONS.filter(
  (item) => item.groupCapable,
);

const NOTIFY_METHOD_LABELS = new Map(PIPELINE_NOTIFY_METHOD_OPTIONS.map((item) => [item.value, item.label]));

/** 「站内信、飞书」这类展示文案还原成取值（版本记录重放历史变更时用） */
export function notifyMethodValuesOf(text: string): NotifyMethod[] {
  return text
    .split('、')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((label) => PIPELINE_NOTIFY_METHOD_OPTIONS.find((option) => option.label === label)?.value)
    .filter((value): value is NotifyMethod => !!value);
}

/** 通知方式取展示名（「站内信、飞书」），列表摘要与配置详情共用同一份口径 */
export function notifyMethodLabels(methods?: NotifyMethod[]): string {
  if (!methods?.length) return '未设置';
  return methods.map((method) => NOTIFY_METHOD_LABELS.get(method) ?? method).join('、');
}

/* ── 通知对象 ── */

/** 通知对象类型：操作人 / 指定用户与用户组 / 通知到群 */
export const PIPELINE_NOTIFY_TARGET_TYPE_OPTIONS = [
  { label: '操作人', value: 'triggerUser' },
  { label: '指定用户 / 用户组', value: 'specified' },
  { label: '通知到群', value: 'groupChat' },
];

/**
 * 可选的指定用户与用户组（演示数据，虚构）。
 * 真实实现从空间成员与用户组接口拉取，用户组展开为其成员。
 */
export const PIPELINE_NOTIFY_TARGET_OPTIONS = [
  {
    label: '用户',
    options: [
      { label: '张三（zhangsan）', value: 'member:zhangsan' },
      { label: '李四（lisi）', value: 'member:lisi' },
      { label: '王五（wangwu）', value: 'member:wangwu' },
      { label: '赵六（zhaoliu）', value: 'member:zhaoliu' },
    ],
  },
  {
    label: '用户组',
    options: [
      { label: 'Pipe 研发组', value: 'group:pipe-dev' },
      { label: 'SRE 值班组', value: 'group:sre-oncall' },
      { label: '测试组', value: 'group:qa' },
    ],
  },
];

/* ── 群机器人：三类各一套配置表单 ── */

/**
 * 三类群机器人的表单规格。
 *
 * 「根据通知方式不同，需要体现不同的 webhook 群机器人配置表单」——
 * 差异只体现在**字段构成**上：飞书多一个签名密钥、通用 webhook 多请求头与请求体，
 * 企微只要地址。地址字段三类共用同一个 `groupWebhook`，其余按 `groupRobotKind` 分支。
 */
export interface GroupRobotSpec {
  /** 方式展示名，用于表单小标题 */
  label: string;
  /** 地址字段标签 */
  addressLabel: string;
  addressPlaceholder: string;
  addressExtra: string;
  /** 是否需要签名校验密钥（飞书） */
  hasSecret: boolean;
  /** 是否需要自定义请求头与请求体（通用 webhook） */
  hasRequest: boolean;
  /** 该类型机器人是否支持「@所有人」 */
  supportsAtAll: boolean;
}

export const GROUP_ROBOT_SPECS: Record<GroupRobotKind, GroupRobotSpec> = {
  feishu: {
    label: '飞书群机器人',
    addressLabel: '飞书群机器人 Webhook 地址',
    addressPlaceholder: 'https://open.feishu.cn/open-apis/bot/v2/hook/xxxxxxxx',
    addressExtra: '在飞书群「设置 — 群机器人」里添加自定义机器人并复制 Webhook 地址。',
    hasSecret: true,
    hasRequest: false,
    supportsAtAll: true,
  },
  wecom: {
    label: '企微群机器人',
    addressLabel: '企微群机器人 Webhook 地址',
    addressPlaceholder: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxxxxxxx',
    addressExtra: '在企业微信群「群机器人」里添加机器人并复制 Webhook 地址。',
    hasSecret: false,
    hasRequest: false,
    supportsAtAll: true,
  },
  generic: {
    label: '通用 webhook',
    addressLabel: '回调地址',
    addressPlaceholder: 'https://your-domain.com/hooks/pipe-notify',
    addressExtra: '平台以 POST 调用该地址，请求体为下方模板渲染后的内容。',
    hasSecret: false,
    hasRequest: true,
    supportsAtAll: false,
  },
};

/** 方式取值 → 机器人类型；选了「通知到群」时用它决定渲染哪套表单 */
export const GROUP_ROBOT_KIND_OF_METHOD: Partial<Record<NotifyMethod, GroupRobotKind>> = {
  feishu: 'feishu',
  wecom: 'wecom',
  webhook: 'generic',
};

/** 通用 webhook 请求体默认模板 */
export const DEFAULT_WEBHOOK_BODY =
  '{\n  "pipeline": "${pipelineName}",\n  "runNumber": "${runNumber}",\n  "status": "${status}",\n  "operator": "${operator}"\n}';

/* ── 通知内容：内置模板固定 + 用户增补 + 参数插入 ── */

/**
 * 系统内置通知模板（**固定、不可选、不可改**）。
 * 按场景给不同文案；用户只能在它之上增补，不能替换。
 */
export const BUILT_IN_NOTIFY_TEMPLATE: Record<string, string> = {
  success: '【Gitee Pipe】流水线「${pipelineName}」第 ${runNumber} 次运行成功。',
  failed: '【Gitee Pipe】流水线「${pipelineName}」第 ${runNumber} 次运行失败，请及时处理。',
  cancelled: '【Gitee Pipe】流水线「${pipelineName}」第 ${runNumber} 次运行已取消。',
  skipped: '【Gitee Pipe】流水线「${pipelineName}」第 ${runNumber} 次运行已跳过。',
  edited: '【Gitee Pipe】流水线「${pipelineName}」已被 ${operator} 编辑。',
  deleted: '【Gitee Pipe】流水线「${pipelineName}」已被 ${operator} 删除。',
  created: '【Gitee Pipe】${operator} 新建了流水线「${pipelineName}」。',
};

/** 取内置模板：多场景时按第一个场景给（主场景），没有匹配则给一条通用说明 */
export function builtInTemplateOf(scenes?: string[]): string {
  const hit = (scenes ?? []).map((scene) => BUILT_IN_NOTIFY_TEMPLATE[scene]).find(Boolean);
  return hit ?? '【Gitee Pipe】流水线「${pipelineName}」有新的运行信息。';
}

/**
 * 增补内容时可插入的参数：分系统变量与流水线参数两组。
 * 分组是为了让用户知道「哪些是平台给的、哪些是我自己在流水线里定义的」。
 */
export const NOTIFY_CONTENT_PARAM_GROUPS = [
  {
    label: '系统变量',
    options: [
      { label: '流水线名称', value: '${pipelineName}' },
      { label: '运行编号', value: '${runNumber}' },
      { label: '运行结果', value: '${status}' },
      { label: '操作人', value: '${operator}' },
      { label: '触发方式', value: '${triggerType}' },
      { label: '触发时间', value: '${startTime}' },
      { label: '耗时', value: '${duration}' },
      { label: '空间名称', value: '${spaceName}' },
      { label: '详情链接', value: '${detailUrl}' },
    ],
  },
  {
    label: '流水线参数',
    options: [
      { label: '构建分支', value: '${{pipeline.source.CODE_A.ref}}' },
      { label: '版本号', value: '${BUILD_VERSION}' },
      { label: '制品地址', value: '${ARTIFACT_URL}' },
      { label: '镜像标签', value: '${IMAGE_TAG}' },
    ],
  },
];

/** 内置模板里已经用到的变量，参数插入面板上标一下，避免重复插 */
export const NOTIFY_CONTENT_VARIABLES = NOTIFY_CONTENT_PARAM_GROUPS[0].options
  .slice(0, 8)
  .map((item) => `${item.value} ${item.label}`)
  .join('、');

/* ── 全局继承项（one 下发，演示数据） ── */

/**
 * 平台管理员在 one 通知设置里配好的全局场景。
 * 真实实现由 one 下发；这里用演示数据把「继承项只读 + 可单独开关」这条交互立起来。
 */
export const GLOBAL_NOTIFY_RULES: PipelineNotifyRule[] = [
  {
    id: 'global-notify-failed',
    name: '全局：流水线失败通知',
    enabled: true,
    source: 'global',
    scenes: ['failed'],
    methods: ['inApp', 'email'],
    targetType: 'triggerUser',
    targetIds: [],
    content: '',
  },
  {
    id: 'global-notify-created',
    name: '全局：流水线新建通知',
    enabled: false,
    source: 'global',
    scenes: ['created'],
    methods: ['inApp'],
    targetType: 'specified',
    targetIds: ['group:pipe-dev'],
    content: '',
  },
  {
    id: 'global-notify-deleted',
    name: '全局：流水线删除通知',
    enabled: false,
    source: 'global',
    scenes: ['deleted'],
    methods: ['inApp', 'email'],
    targetType: 'specified',
    targetIds: ['group:sre-oncall'],
    content: '',
  },
];

/** 新建一条自定义通知（默认通知失败场景，通知操作人） */
export function createNotifyRule(index = 1): PipelineNotifyRule {
  return {
    id: `notify-${Date.now()}-${index}`,
    /* 默认走站内信：不需要额外授权就能收到，其余渠道由用户按需加 */
    /**
     * 名称直接按场景起：收起态这一行就是场景标题（「流水线失败通知」），
     * 起成「通知 1」反而还要点开才知道这条是干什么的。
     */
    name: '流水线失败通知',
    enabled: true,
    source: 'custom',
    scenes: ['failed'],
    methods: ['inApp'],
    targetType: 'triggerUser',
    targetIds: [],
    content: '',
  };
}

/** 高级配置默认值（新建流水线） */
export const DEFAULT_PIPELINE_ADVANCED_CONFIG: PipelineAdvancedConfig = {
  templateAutoSync: false,
  cron: '',
  webhookUrl: '',
  /** 默认给出一条「失败时通知操作人」的通知，覆盖最常用的告警诉求 */
  notifyRules: [createNotifyRule(1)],
  concurrency: 1,
  timeoutMinutes: 60,
};
