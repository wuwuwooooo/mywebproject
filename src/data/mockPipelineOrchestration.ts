/**
 * 0904 迭代：图形可视化模式的流水线编排模型
 *
 * 结构：阶段（stage）→ 任务（job）。编排关系分两层：
 * - 阶段之间：由 `linkMode` 表达与前一个阶段的关系（串行等待 / 并行同时开始）；
 * - 阶段内部：由 `mode` 表达任务之间的编排方式（串行依次执行 / 并行同时触发）。
 *
 * 该模型是画布的唯一数据源，保存时转换为 PipelineStageSummary 回写到流水线。
 */

import type { PluginFormValues } from './mockPluginDevConfig';
import type { GroupRobotKind, NotifyMethod } from './mockPipelines';

/** 阶段内任务 / 阶段间关系的编排方式 */
export type StageExecutionMode = 'serial' | 'parallel';

/** 任务图标标识（数据层只存 key，图标组件在 UI 层映射） */
export type TaskIconKey =
  | 'build'
  | 'image'
  | 'test'
  | 'scan'
  | 'archive'
  | 'deploy'
  | 'notify';

/** 编排画布上的一个任务 */
export interface OrchestrationTask {
  id: string;
  /** 任务展示名 */
  name: string;
  /** 插件标识，用于生成 YAML */
  plugin: string;
  /** 插件版本（任务卡第二行展示「分类 · PLUGIN@VERSION」） */
  pluginVersion?: string;
  /** 任务分类，如「编译构建」「测试」「部署」 */
  category: string;
  iconKey: TaskIconKey;
  /** 预计耗时（分钟） */
  estimateMinutes?: number;
  /** 失败重试次数 */
  retryLimit?: number;
  /** 是否为质量门禁任务（副标题展示「门禁」标签） */
  qualityGate?: boolean;

  /* ── 插件来源 ── */
  /**
   * 来自插件开放平台的插件标识（静态内置插件没有 pluginId）。
   * 有值表示这个任务是由该插件初始化出来的，任务配置由插件的表单定义驱动。
   */
  pluginId?: string;
  /** 插件版本 ID（对应插件开放平台的版本记录） */
  pluginVersionId?: string;
  /**
   * 插件表单的填写值。
   * key 是插件开发者定义的字段 name，value 是使用者填的内容；
   * 生成 YAML 时落到该 job 的 with 段。
   * 值的形态由组件类型决定：输入类为字符串、多选为字符串数组、开关为布尔、
   * 参数键值对（iPipe-16645 触发参数）为 `{key,value}` 数组。
   */
  pluginFormValues?: PluginFormValues;

  /* ── 右侧任务配置面板字段 ── */
  /** 任务类型 */
  taskType?: string;
  /** 执行镜像 */
  image?: string;
  /** 执行命令 */
  command?: string;
  /** 超时（分钟） */
  timeoutMinutes?: number;
  /** 失败重试次数 */
  maxRetries?: number;
  /** 质量门禁开关 */
  gateEnabled?: boolean;

  /* ── 通知与高级配置 ── */
  /** 任务级通知：纯自定义，不继承流水线级配置；未配置时本任务不发单独通知 */
  notify?: TaskNotifyConfig;
  /** 任务级高级配置 */
  advanced?: TaskAdvancedConfig;
}

/**
 * 任务级通知配置（**纯自定义，不继承流水线级配置**）。
 *
 * 口径：任务只跑运行态四个场景（成功 / 失败 / 跳过 / 取消），
 * 没有「新建 / 编辑 / 删除」这类变更态场景——任务不会因为这些动作单独出通知。
 * 通知方式与对象沿用与流水线级同一套取值。
 */
export interface TaskNotifyConfig {
  /** 是否启用本任务的通知 */
  enabled: boolean;
  /** 通知时机：任务运行态四项 */
  onEvents?: ('success' | 'failure' | 'skipped' | 'cancelled')[];
  /** 通知方式：站内信 / 邮件 / 飞书 / 企微 / webhook；通知到群时只取群能力那一类 */
  methods?: NotifyMethod[];
  /** 通知对象：操作人 / 指定成员 / 通知到群 */
  target?: 'triggerUser' | 'specified' | 'groupChat';
  /** 指定成员（target = specified 时有值） */
  members?: string[];
  /** 通知到群时的机器人类型，决定用哪套群机器人表单 */
  groupRobotKind?: GroupRobotKind;
  /** 通知到群时的群机器人 Webhook 地址 */
  groupWebhook?: string;
  /** 用户增补的通知内容（内置模板固定，只能在其上增补） */
  content?: string;
}

/** 任务级高级配置 */
export interface TaskAdvancedConfig {
  /** 失败策略：中止流水线 / 忽略失败继续 */
  failureStrategy?: 'abort' | 'ignore';
  /** 执行条件表达式，为空表示总是执行 */
  runCondition?: string;
  /** 该任务使用的执行凭证/主机等资源引用 */
  resourceRef?: string;
  /**
   * 「跳过本任务」开关。
   * 与失败策略不同：跳过是「本次运行压根不执行」，失败策略是「执行失败之后怎么办」。
   * 常用于临时停掉某个任务而不删掉它的编排位置。
   */
  skipped?: boolean;
  /** 超时失败开关：关闭时任务不限时长 */
  timeoutEnabled?: boolean;
  /** 失败重试次数（不含首次执行） */
  retryTimes?: number;
  /** 重试间隔（秒）。固定间隔重试，避免失败瞬间反复冲击下游 */
  retryInterval?: number;
  /** 运行配置：执行节点架构 */
  arch?: TaskArch;
  /** 运行配置：资源规格 */
  resourceSpec?: TaskResourceSpec;
  /** 缓存配置 */
  cache?: TaskCacheConfig;
}

/** 执行节点架构 */
export type TaskArch = 'x86_64' | 'arm64';

/** 资源规格（CPU/内存配比，按构建负载分档） */
export type TaskResourceSpec = 'small' | 'medium' | 'large' | 'xlarge';

/** 任务级缓存配置 */
export interface TaskCacheConfig {
  /** 是否启用构建缓存 */
  enabled: boolean;
  /**
   * 缓存策略。
   * - pipeline：仅本次流水线内复用（默认，安全）
   * - branch：同分支内跨次复用
   * - global：整个空间共享（命中率最高，但存在跨分支污染风险）
   */
  scope?: 'pipeline' | 'branch' | 'global';
  /** 参与缓存的目录（如 ~/.m2/repository），命中后可直接复用依赖 */
  paths?: string[];
}

/** 节点架构选项 */
export const TASK_ARCH_OPTIONS: { value: TaskArch; label: string; desc: string }[] = [
  { value: 'x86_64', label: 'x86_64', desc: '通用 x86 架构，兼容绝大多数构建镜像' },
  { value: 'arm64', label: 'ARM64', desc: 'ARM 架构，适用于国产化环境与 ARM 镜像构建' },
];

/** 资源规格选项（CPU / 内存由平台侧映射到实际配额） */
export const TASK_RESOURCE_SPEC_OPTIONS: {
  value: TaskResourceSpec;
  label: string;
  desc: string;
}[] = [
  { value: 'small', label: '2 核 4 GiB', desc: '轻量任务：脚本执行、通知、制品归档' },
  { value: 'medium', label: '4 核 8 GiB', desc: '常规构建：单元测试、代码扫描' },
  { value: 'large', label: '8 核 16 GiB', desc: '较重构建：多模块编译、镜像构建' },
  { value: 'xlarge', label: '16 核 32 GiB', desc: '重型任务：全量编译、大型集成测试' },
];

/** 缓存范围选项 */
export const TASK_CACHE_SCOPE_OPTIONS: {
  value: 'pipeline' | 'branch' | 'global';
  label: string;
  desc: string;
}[] = [
  { value: 'pipeline', label: '仅本次运行', desc: '缓存只在同一次流水线内复用，隔离性最好' },
  { value: 'branch', label: '同分支复用', desc: '同一分支的多次运行共享缓存，命中率与隔离性平衡' },
  { value: 'global', label: '全空间共享', desc: '所有分支共享缓存，命中率最高；需注意依赖污染' },
];

/**
 * 阶段参数：在本阶段内生效的变量。
 *
 * 与「参数设计」页签里的流水线级参数（globalVariables）是两回事：
 * 流水线级参数对每个阶段都可见，阶段参数只作用于本阶段内的任务。
 *
 * 是否需要「覆盖流水线变量」不是一个独立开关，而是由**参数名**决定的：
 * 参数名与某个流水线级参数同名即覆盖它，不同名则是本阶段新增的局部参数。
 * 这样模型里不必再存一个可能和事实矛盾的 override 标记 —— 同名就是覆盖，
 * 改个名字就不再覆盖，不会出现「标了覆盖却没有同名变量」这种配不上的状态。
 */
export interface StageParam {
  id: string;
  /** 参数名（与流水线级参数同名时覆盖它） */
  key: string;
  /** 参数值 */
  value: string;
}

/**
 * 阶段触发策略（**阶段级**，别和流水线的触发方式混为一谈）。
 *
 * 流水线的触发方式回答「谁把整条流水线叫起来」（自动 / 手动 / 定时 / 接口调用）；
 * 这里回答「流水线已经在跑了，这个阶段什么时候开始」。两者作用层级不同：
 * 一条被定时触发的流水线，它的阶段照样可以是「随上游自动执行」。
 *
 * 两个开关不是二选一的互斥项，而是各管一件事：
 * - auto：上游阶段完成后自动开始（关掉就只能等人点）
 * - manual：允许在运行页单独触发本阶段（不改变自动开始的行为）
 *
 * 组合后的实际行为见 STAGE_TRIGGER_STATE_* 常量对应的判定函数。
 */
export interface StageTriggerPolicy {
  /** 自动触发：上游阶段完成后自动开始 */
  auto: boolean;
  /** 允许手动触发：可在运行页单独触发本阶段 */
  manual: boolean;
}

/** 阶段运行（跳过）策略 */
export interface StageRunPolicy {
  /**
   * 跳过本阶段：本次运行不执行，结果标记为「已跳过」，不影响流水线整体成败。
   * 与任务级 skip 同义，只是作用范围是整个阶段。
   */
  skipped?: boolean;
  /** 执行条件表达式，如 $CI_COMMIT_BRANCH == 'main'；留空表示总是执行 */
  runCondition?: string;
}

/** 触发策略默认值：自动触发开、手动触发关（即「随上游自动执行」这一常见形态） */
export const DEFAULT_STAGE_TRIGGER: StageTriggerPolicy = { auto: true, manual: false };

/** 触发策略的四种组合，用于在画布与抽屉里给出「实际会怎么跑」的一句话结论 */
export type StageTriggerState = 'autoOnly' | 'autoAndManual' | 'manualOnly' | 'never';

/** 由两个开关推导实际行为（画布徽标与抽屉提示共用同一份判定，避免两处口径不一致） */
export function resolveStageTriggerState(trigger?: StageTriggerPolicy): StageTriggerState {
  const auto = trigger?.auto ?? DEFAULT_STAGE_TRIGGER.auto;
  const manual = trigger?.manual ?? DEFAULT_STAGE_TRIGGER.manual;
  if (auto && manual) return 'autoAndManual';
  if (auto) return 'autoOnly';
  if (manual) return 'manualOnly';
  return 'never';
}

/** 触发策略实际行为的文案 */
export const STAGE_TRIGGER_STATE_LABELS: Record<StageTriggerState, string> = {
  autoOnly: '随上游自动开始',
  autoAndManual: '随上游自动开始 · 可单独运行',
  manualOnly: '仅能单独运行',
  never: '无法启动',
};

/** 触发策略实际行为的说明（抽屉内提示，讲清「这次会怎么跑」） */
export const STAGE_TRIGGER_STATE_HINTS: Record<StageTriggerState, string> = {
  autoOnly: '上游阶段全部完成后自动开始，不需要人工介入。',
  autoAndManual: '上游阶段全部完成后自动开始；也可以在运行页单独运行本阶段。',
  manualOnly: '不会随上游自动开始，必须在运行页单独运行本阶段后才执行。',
  never: '既不会自动开始，也没有单独运行的入口 —— 本阶段永远不会执行，请至少打开一个开关。',
};

/** 编排画布上的一个阶段 */
export interface OrchestrationStage {
  id: string;
  name: string;
  /** 阶段内任务的编排方式 */
  mode: StageExecutionMode;
  /**
   * 本阶段与前一个阶段的关系（首个阶段不生效）。
   * - serial：前一个阶段全部完成后才开始（默认）
   * - parallel：与前一个阶段同时开始，即两个阶段并行推进
   */
  linkMode?: StageExecutionMode;
  /** 该阶段是否需要审批才能通过（阶段头展示「需审批」标签） */
  needsApproval?: boolean;
  /** 阶段参数：本阶段内新增 / 覆盖的变量 */
  params?: StageParam[];
  /** 触发策略：自动触发 / 允许手动触发 */
  trigger?: StageTriggerPolicy;
  /** 运行策略：跳过本阶段、执行条件 */
  run?: StageRunPolicy;
  tasks: OrchestrationTask[];
}

/** 阶段编排方式的中文文案 */
export const STAGE_EXECUTION_MODE_LABELS: Record<StageExecutionMode, string> = {
  serial: '串行',
  parallel: '并行',
};

/** 阶段编排方式说明（右侧面板 / Tooltip 用） */
export const STAGE_EXECUTION_MODE_HINTS: Record<StageExecutionMode, string> = {
  serial: '阶段内任务按上下顺序依次执行，前一个任务结束后才触发下一个',
  parallel: '阶段内任务同时触发，互不等待',
};

/** 阶段间关系说明（连接线上的 Tooltip） */
export const STAGE_LINK_MODE_HINTS: Record<StageExecutionMode, string> = {
  serial: '串行：上一阶段全部完成后，本阶段才开始',
  parallel: '并行：本阶段与上一阶段同时开始，互不等待',
};

/** 任务类型下拉选项 */
export const TASK_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: 'build', label: '编译构建' },
  { value: 'test', label: '测试' },
  { value: 'scan', label: '代码扫描' },
  { value: 'archive', label: '制品归档' },
  { value: 'deploy', label: '部署' },
  { value: 'notify', label: '通知' },
  { value: 'custom', label: '自定义' },
];

/** 可插入执行命令的内置变量 */
export const INSERTABLE_BUILTIN_VARIABLES: { name: string; desc: string }[] = [
  { name: '$CI_COMMIT_SHORT_SHA', desc: '提交短哈希' },
  { name: '$CI_COMMIT_BRANCH', desc: '分支名' },
  { name: '$CI_BUILD_NO', desc: '构建号' },
  { name: '$CI_PIPELINE_NAME', desc: '流水线名称' },
];

/**
 * 演示数据：与设计稿一致的「源 → 阶段 → 任务」编排结构。
 * - 阶段头为尖角标签（未命名 / N 个任务 + 拖拽手柄 + 操作图标）
 * - 阶段内任务支持串行与并行两种编排：
 *   · 串行：任务上下排列，蓝色实线串联（表示有先后依赖）
 *   · 并行：任务上下排列，同时触发，任务之间不画连线（语义由阶段副标题标注）
 */
export const DEMO_ORCHESTRATION_STAGES: OrchestrationStage[] = [
  {
    id: 'stage-1',
    name: '未命名',
    mode: 'parallel',
    // 演示阶段参数：本阶段内覆盖流水线级的构建 JDK 版本
    params: [{ id: 'param-stage-1-jdk', key: 'JDK_VERSION', value: '17' }],
    tasks: [
      {
        id: 'job-build',
        name: 'Maven 编译构建',
        plugin: 'JAVA_MAVEN_BUILD',
        pluginVersion: 'v1.0.0',
        category: '编译',
        iconKey: 'build',
        estimateMinutes: 10,
        taskType: 'build',
        image: 'maven:3.9-eclipse-temurin-17',
        command: 'mvn -B clean package -DskipTests',
        timeoutMinutes: 20,
        maxRetries: 0,
        /* 演示任务级通知：纯自定义，只认运行态四个场景（这里勾了失败 / 跳过 / 取消） */
        notify: {
          enabled: true,
          onEvents: ['failure', 'skipped', 'cancelled'],
          methods: ['inApp', 'email'],
          target: 'specified',
          members: ['group:pipe-dev'],
        },
      },
      {
        id: 'job-scan',
        name: 'Java 代码扫描',
        plugin: 'JAVA_SCAN',
        pluginVersion: 'v1.0.0',
        category: '代码扫描',
        iconKey: 'scan',
        estimateMinutes: 5,
        taskType: 'scan',
        image: 'gitee-scan:1.0',
        command: 'scan --project $CI_PIPELINE_NAME',
        timeoutMinutes: 10,
        maxRetries: 0,
      },
    ],
  },
  {
    id: 'stage-2',
    name: '发布',
    mode: 'serial',
    // 演示触发策略：发布阶段不随上游自动开始，必须人工触发（生产发布的常见约束）
    trigger: { auto: false, manual: true },
    params: [{ id: 'param-stage-2-env', key: 'DEPLOY_ENV', value: 'prod' }],
    tasks: [
      {
        id: 'job-deploy',
        name: '滚动部署',
        plugin: 'k8s_deploy',
        pluginVersion: 'v1.0',
        category: '部署',
        iconKey: 'deploy',
        estimateMinutes: 15,
        retryLimit: 2,
        taskType: 'deploy',
        image: 'kubectl:v1.29',
        command: 'kubectl rollout status deployment/$CI_PIPELINE_NAME',
        timeoutMinutes: 15,
        maxRetries: 2,
      },
    ],
  },
];

/**
 * 新建一条阶段参数。
 * 参数名与参数值默认留空，由使用者在阶段配置抽屉里填 —— 预填一个假名字
 * 会被当成真实配置存进 YAML，留空才能让「还没填」这件事在保存校验里显露出来。
 */
export function createStageParam(): StageParam {
  return { id: `stage-param-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, key: '', value: '' };
}

