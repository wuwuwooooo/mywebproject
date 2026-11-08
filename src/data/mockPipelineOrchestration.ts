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
}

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
