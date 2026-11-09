/**
 * 0904 迭代：图形可视化模式的流水线编排模型
 *
 * 结构：阶段（stage）→ 任务（job）。编排关系分两层：
 * - 阶段之间：由 `linkMode` 表达与前一个阶段的关系（串行等待 / 并行同时开始）；
 * - 阶段内部：由 `mode` 表达任务之间的编排方式（串行依次执行 / 并行同时触发）。
 *
 * 该模型是画布的唯一数据源，保存时转换为 PipelineStageSummary 回写到流水线。
 */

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
   */
  pluginFormValues?: Record<string, string | string[] | boolean>;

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
  /** 任务级通知：任务成败后是否通知（继承流水线通知配置时留空） */
  notify?: TaskNotifyConfig;
  /** 任务级高级配置 */
  advanced?: TaskAdvancedConfig;
}

/** 任务级通知配置 */
export interface TaskNotifyConfig {
  /** 不通知 / 按事件通知 */
  enabled: boolean;
  /** 通知时机 */
  onEvents?: ('success' | 'failure')[];
  /** 通知对象：触发人 / 指定成员 */
  target?: 'triggerUser' | 'specified';
  /** 指定成员（target = specified 时有值） */
  members?: string[];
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
