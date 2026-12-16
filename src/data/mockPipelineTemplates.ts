/**
 * 流水线模板（演示数据）
 *
 * 口径说明（与真实实现的关系）：
 * - 数据来源：本文件是原型的**唯一模板数据源**，产品设置 → 资源管理 → 模板管理
 *   与流水线「从模板创建」「模板同步」都读这里；真实实现里对应后端模板服务，
 *   导出/导入只是同一份模板结构体的序列化与反序列化。
 * - 模板分两类：`builtin`（产品内置，随平台版本提供，不可导出、不可被导入覆盖）
 *   与 `enterprise`（企业自建，可导出、可被同名导入覆盖）。
 * - 模板承载四部分：① 模板信息 ② 预置编排（阶段 + 任务）③ 模板下发的公共配置
 *   （定时 / webhook / 构建设置）④ 全局参数定义。导出文档就是这四部分的快照。
 * - **模板权限**（`permission`）与**来源**（`scope`）是两件事：来源分产品内置 / 企业自建，
 *   权限分企业 / 空间。权限不由模板自身决定，而是**由创建/导入入口决定**：
 *   产品设置（企业设置）下导入的模板一律为 `enterprise`，产品内置模板也统一 `enterprise`。
 *   导出文件**不带权限**（跨环境后由目标入口重新决定）。
 * - **启用状态**（`enabled`）：停用的模板不能被同步到关联流水线，
 *   但查看、编辑、复制、删除都不受影响（停用不是删除）。
 * - **模板没有「分组」概念**（已和 PM 确认）：存量字段 `groupName` 待产品确认废弃，
 *   模板管理页面与导出内容都不展示、不使用它；它只为兼容流水线「模板同步」区块的
 *   存量展示而保留，导入进来的模板该字段统一为「未分组」。
 * - 模板只保存**凭证引用名**（如 `credentialRef`），不保存密码/密钥/token 内容；
 *   导出时同样只带引用名，凭证本体不落文件。
 * - 任务引用的插件可能不在目标环境：插件缺失**不阻塞导入**，查看/应用模板、
 *   打开任务时才提示（判定见文件底部 `isTemplatePluginAvailable`）。
 */
import dayjs from 'dayjs';
import type { OrchestrationStage } from './mockPipelineOrchestration';
import { listOrchestrationPlugins } from './mockPipelinePluginCatalog';

export interface PipelineTemplateRef {
  id: string;
  /** 模板名称，模板同步配置里直接展示 */
  name: string;
  /**
   * 存量字段（待产品确认废弃）：模板管理口径里模板**没有分组**。
   * 仅为兼容流水线「模板同步」区块的既有展示而保留，模板管理页面与导出内容都不使用它。
   */
  groupName: string;
  /** 模板最近一次下发时间 */
  releasedAt: string;
}

/** 模板来源：产品内置（随平台升级，不可导出/不可覆盖） / 企业自建（可导出、可覆盖） */
export type PipelineTemplateScope = 'builtin' | 'enterprise';

/** 模板权限：企业 / 空间。由创建或导入入口决定，导出文件不携带该字段 */
export type PipelineTemplatePermission = 'enterprise' | 'space';

export const TEMPLATE_PERMISSION_LABELS: Record<PipelineTemplatePermission, string> = {
  enterprise: '企业',
  space: '空间',
};

/* ────────────────────────── ③ 公共配置（模板下发） ────────────────────────── */

/**
 * 公共配置按需求文档分三块：**定时 / webhook / 构建设置**。
 * 三块都是「模板统一下发给引用它的流水线」的配置，不是流水线自身的编排。
 */

/** 定时 */
export interface TemplateScheduleConfig {
  enabled: boolean;
  /** 定时表达式，如 `0 2 * * *` */
  cron: string;
  /** 时区，如 Asia/Shanghai */
  timezone: string;
}

/** webhook */
export interface TemplateWebhookConfig {
  enabled: boolean;
  url: string;
  /** 密钥**引用名**（不含密钥内容） */
  secretRef?: string;
}

/** 并发策略：允许并发 / 同一流水线串行（后一次等待前一次结束） */
export type TemplateConcurrency = 'allow' | 'serialize';

export const TEMPLATE_CONCURRENCY_LABELS: Record<TemplateConcurrency, string> = {
  allow: '允许并发运行',
  serialize: '同一流水线串行运行',
};

/** 构建设置 */
export interface TemplateBuildSettings {
  concurrency: TemplateConcurrency;
  /** 单次运行超时（分钟），0 表示不限制 */
  timeoutMinutes: number;
  /** 运行失败自动重试次数 */
  maxRetries: number;
  /** 执行凭证**引用名**（不含凭证内容），如「企业构建凭证」 */
  credentialRef?: string;
}

/** 模板下发的公共配置（定时 / webhook / 构建设置） */
export interface TemplateCommonConfig {
  schedule: TemplateScheduleConfig;
  webhook: TemplateWebhookConfig;
  buildSettings: TemplateBuildSettings;
}

/* ────────────────────────── ④ 全局参数定义 ────────────────────────── */

export type TemplateParameterType = 'string' | 'number' | 'boolean' | 'select';

export const TEMPLATE_PARAMETER_TYPE_LABELS: Record<TemplateParameterType, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔',
  select: '枚举',
};

export interface TemplateGlobalParameter {
  /** 参数名，编排里以 $NAME 引用 */
  name: string;
  type: TemplateParameterType;
  /** 默认值（布尔用 'true' / 'false'） */
  defaultValue: string;
  required: boolean;
  /** 可选项：枚举类型才有 */
  options?: string[];
  /** 参数说明，给人看的口径 */
  description?: string;
}

/* ────────────────────────── 模板本体 ────────────────────────── */

export interface PipelineTemplate extends PipelineTemplateRef {
  /** 一句话说明这个模板解决什么场景，模板选择框里用来帮用户做判断 */
  description: string;
  /** 是否允许基于模板创建的流水线节点变更 */
  allowNodeChangeOnCreate: boolean;
  scope: PipelineTemplateScope;
  /**
   * 模板权限：企业 / 空间。由创建或导入入口决定（产品设置为企业，产品内置统一企业），
   * 导出文件不含该字段，导入后按入口重新判定。
   */
  permission: PipelineTemplatePermission;
  /**
   * 启用状态。停用后**不能「同步到流水线」**（行内菜单置灰），
   * 但查看、编辑、复制、删除仍可用。
   */
  enabled: boolean;
  /** 预置编排：选择后直接落到画布 */
  orchestration: OrchestrationStage[];
  /** 最近更新时间（模板管理列表「最近更新时间」列） */
  updatedAt: string;
  /** 模板下发的公共配置 */
  commonConfig: TemplateCommonConfig;
  /** 全局参数定义 */
  globalParameters: TemplateGlobalParameter[];
}

/**
 * 演示数据构成（6 条）：2 个产品内置（权限均为企业）+ 4 个企业自建
 * （其中 2 个权限为企业、2 个权限为空间），并让其中 1 个自建模板为**停用**状态。
 */
export const PIPELINE_TEMPLATES: PipelineTemplate[] = [
  /* ───────────────────────── 产品内置（不可导出） ───────────────────────── */
  {
    id: 'tpl-java-maven',
    name: 'Java Maven 标准构建',
    groupName: 'Pipe项目',
    releasedAt: '2026-11-12 15:20:11',
    updatedAt: '2026-11-12 15:20:11',
    description: '编译构建 + 单元测试 + 代码扫描 + 制品归档，适合后台服务类 Java 工程的日常构建。',
    scope: 'builtin',
    allowNodeChangeOnCreate: true,
    permission: 'enterprise',
    enabled: true,
    orchestration: [
      {
        id: 'stage-build',
        name: '编译构建',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-maven-build',
            name: 'Maven 编译构建',
            plugin: 'JAVA_MAVEN_BUILD',
            pluginVersion: 'v1.0.0',
            category: '编译构建',
            iconKey: 'build',
            estimateMinutes: 8,
            taskType: 'build',
            image: 'maven:3.9-eclipse-temurin-17',
            command: 'mvn -B clean package -DskipTests',
            timeoutMinutes: 20,
            maxRetries: 0,
            gateEnabled: false,
          },
        ],
      },
      {
        id: 'stage-quality',
        name: '质量检查',
        mode: 'parallel',
        needsApproval: false,
        tasks: [
          {
            id: 'job-unit-test',
            name: '单元测试',
            plugin: 'JAVA_UNIT_TEST',
            pluginVersion: 'v1.0.0',
            category: '测试',
            iconKey: 'test',
            estimateMinutes: 6,
            taskType: 'test',
            image: 'maven:3.9-eclipse-temurin-17',
            command: 'mvn -B test',
            timeoutMinutes: 15,
            maxRetries: 1,
            gateEnabled: false,
          },
          {
            id: 'job-java-scan',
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
            gateEnabled: true,
          },
        ],
      },
      {
        id: 'stage-archive',
        name: '制品归档',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-archive',
            name: '归档构建产物',
            plugin: 'ARTIFACT_ARCHIVE',
            pluginVersion: 'v1.2.0',
            category: '制品归档',
            iconKey: 'archive',
            estimateMinutes: 2,
            taskType: 'archive',
            command: 'archive target/*.jar',
            timeoutMinutes: 10,
            maxRetries: 0,
            gateEnabled: false,
          },
        ],
      },
    ],
    commonConfig: {
      schedule: { enabled: false, cron: '', timezone: 'Asia/Shanghai' },
      webhook: { enabled: false, url: '', secretRef: '企业构建回调密钥' },
      buildSettings: { concurrency: 'allow', timeoutMinutes: 120, maxRetries: 0, credentialRef: '企业构建凭证' },
    },
    globalParameters: [
      {
        name: 'JDK_VERSION',
        type: 'select',
        defaultValue: '17',
        required: true,
        options: ['8', '11', '17', '21'],
        description: '编译使用的 JDK 版本，与构建镜像保持一致',
      },
      {
        name: 'MAVEN_PROFILE',
        type: 'string',
        defaultValue: 'prod',
        required: false,
        description: 'Maven profile，私有仓库地址随 profile 切换',
      },
      {
        name: 'SKIP_TESTS',
        type: 'boolean',
        defaultValue: 'false',
        required: false,
        description: '打开后构建阶段跳过单元测试，仅用于紧急修复',
      },
    ],
  },
  {
    id: 'tpl-pr-gate',
    name: 'PR 门禁校验',
    groupName: 'Pipe项目',
    releasedAt: '2026-11-10 11:08:42',
    updatedAt: '2026-11-10 11:08:42',
    description: '合并请求触发，先扫描与测试，再以质量门禁任务给出合入结论，拦截不合格的补丁。',
    scope: 'builtin',
    allowNodeChangeOnCreate: true,
    permission: 'enterprise',
    enabled: true,
    orchestration: [
      {
        id: 'stage-check',
        name: '变更检查',
        mode: 'parallel',
        needsApproval: false,
        tasks: [
          {
            id: 'job-diff-scan',
            name: '增量代码扫描',
            plugin: 'DIFF_SCAN',
            pluginVersion: 'v2.0.0',
            category: '代码扫描',
            iconKey: 'scan',
            estimateMinutes: 3,
            taskType: 'scan',
            command: 'scan --diff $CI_TARGET_BRANCH',
            timeoutMinutes: 15,
            maxRetries: 0,
            gateEnabled: true,
          },
          {
            id: 'job-dependency-audit',
            name: '依赖漏洞扫描',
            plugin: 'DEPENDENCY_AUDIT',
            pluginVersion: 'v1.1.0',
            category: '代码扫描',
            iconKey: 'scan',
            estimateMinutes: 2,
            taskType: 'scan',
            command: 'audit --fail-on high',
            timeoutMinutes: 10,
            maxRetries: 0,
            gateEnabled: false,
          },
        ],
      },
      {
        id: 'stage-verify',
        name: '编译与测试',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-pr-build',
            name: '合并后编译',
            plugin: 'JAVA_MAVEN_BUILD',
            pluginVersion: 'v1.0.0',
            category: '编译构建',
            iconKey: 'build',
            estimateMinutes: 8,
            taskType: 'build',
            image: 'maven:3.9-eclipse-temurin-17',
            command: 'mvn -B clean verify',
            timeoutMinutes: 30,
            maxRetries: 0,
            gateEnabled: false,
          },
        ],
      },
      {
        id: 'stage-gate',
        name: '合入门禁',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-gate',
            name: '质量门禁校验',
            plugin: 'BUILTIN_QUALITY_GATE',
            pluginVersion: 'v1.0.0',
            category: '质量门禁',
            iconKey: 'deploy',
            estimateMinutes: 1,
            taskType: 'custom',
            gateEnabled: true,
            timeoutMinutes: 5,
            maxRetries: 0,
          },
        ],
      },
    ],
    commonConfig: {
      schedule: { enabled: false, cron: '', timezone: 'Asia/Shanghai' },
      webhook: { enabled: false, url: '', secretRef: '门禁回写密钥' },
      buildSettings: { concurrency: 'serialize', timeoutMinutes: 60, maxRetries: 1, credentialRef: '门禁校验凭证' },
    },
    globalParameters: [
      {
        name: 'QUALITY_GATE_LEVEL',
        type: 'select',
        defaultValue: 'high',
        required: true,
        options: ['low', 'medium', 'high'],
        description: '门禁严苛度，决定漏洞与规范问题的阻断阈值',
      },
      {
        name: 'TARGET_BRANCH',
        type: 'string',
        defaultValue: '$CI_TARGET_BRANCH',
        required: true,
        description: '合并请求的目标分支，增量扫描据此计算变更范围',
      },
    ],
  },

  /* ───────────────────────── 企业自建（可导出） ───────────────────────── */
  {
    id: 'tpl-frontend-node',
    name: '前端 Node 构建与静态检查',
    groupName: 'Pipe项目',
    releasedAt: '2026-11-09 10:02:36',
    updatedAt: '2026-11-09 10:02:36',
    description: '依赖安装、构建、Lint 与单测并行执行，最后归档静态资源，适合中后台前端工程。',
    scope: 'enterprise',
    allowNodeChangeOnCreate: true,
    permission: 'space',
    enabled: true,
    orchestration: [
      {
        id: 'stage-install',
        name: '依赖安装',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-npm-ci',
            name: '安装依赖',
            plugin: 'NODE_INSTALL',
            pluginVersion: 'v1.3.0',
            category: '依赖管理',
            iconKey: 'build',
            estimateMinutes: 3,
            taskType: 'build',
            image: 'node:20',
            command: 'npm ci',
            timeoutMinutes: 15,
            maxRetries: 1,
            gateEnabled: false,
          },
        ],
      },
      {
        id: 'stage-build',
        name: '构建与检查',
        mode: 'parallel',
        needsApproval: false,
        tasks: [
          {
            id: 'job-npm-build',
            name: '生产构建',
            plugin: 'NODE_BUILD',
            pluginVersion: 'v1.3.0',
            category: '编译构建',
            iconKey: 'build',
            estimateMinutes: 5,
            taskType: 'build',
            image: 'node:20',
            command: 'npm run build',
            timeoutMinutes: 20,
            maxRetries: 0,
            gateEnabled: false,
          },
          {
            id: 'job-eslint',
            name: 'ESLint 静态检查',
            plugin: 'NODE_LINT',
            pluginVersion: 'v1.3.0',
            category: '代码扫描',
            iconKey: 'scan',
            estimateMinutes: 2,
            taskType: 'scan',
            image: 'node:20',
            command: 'npm run lint',
            timeoutMinutes: 10,
            maxRetries: 0,
            gateEnabled: true,
          },
        ],
      },
      {
        id: 'stage-archive',
        name: '产物归档',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-dist-archive',
            name: '归档静态资源',
            plugin: 'ARTIFACT_ARCHIVE',
            pluginVersion: 'v1.2.0',
            category: '制品归档',
            iconKey: 'archive',
            estimateMinutes: 2,
            taskType: 'archive',
            command: 'archive dist/**',
            timeoutMinutes: 10,
            maxRetries: 0,
            gateEnabled: false,
          },
        ],
      },
    ],
    commonConfig: {
      schedule: { enabled: false, cron: '', timezone: 'Asia/Shanghai' },
      webhook: { enabled: false, url: '', secretRef: 'NPM 回调密钥' },
      buildSettings: { concurrency: 'allow', timeoutMinutes: 60, maxRetries: 1, credentialRef: 'NPM 私服凭证' },
    },
    globalParameters: [
      {
        name: 'NODE_VERSION',
        type: 'select',
        defaultValue: '20',
        required: true,
        options: ['18', '20', '22'],
        description: '构建使用的 Node 版本，需与构建镜像标签一致',
      },
      {
        name: 'BUILD_ENV',
        type: 'select',
        defaultValue: 'production',
        required: true,
        options: ['development', 'testing', 'production'],
        description: '前端构建环境，决定打包时的环境变量文件',
      },
      {
        name: 'NPM_REGISTRY',
        type: 'string',
        defaultValue: 'https://npm.internal.example.com/',
        required: false,
        description: '内网私服地址，留空走默认公共源',
      },
    ],
  },
  {
    id: 'tpl-docker-image',
    name: '容器镜像构建与推送',
    groupName: '运维组',
    releasedAt: '2026-11-05 14:37:05',
    updatedAt: '2026-11-05 14:37:05',
    description: '编译产出后构建镜像并推送到私有仓库，适合以容器方式交付的服务。',
    scope: 'enterprise',
    allowNodeChangeOnCreate: true,
    permission: 'enterprise',
    enabled: true,
    orchestration: [
      {
        id: 'stage-build',
        name: '编译构建',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-build',
            name: 'Maven 编译构建',
            plugin: 'JAVA_MAVEN_BUILD',
            pluginVersion: 'v1.0.0',
            category: '编译构建',
            iconKey: 'build',
            estimateMinutes: 8,
            taskType: 'build',
            image: 'maven:3.9-eclipse-temurin-17',
            command: 'mvn -B clean package -DskipTests',
            timeoutMinutes: 20,
            maxRetries: 0,
            gateEnabled: false,
          },
        ],
      },
      {
        id: 'stage-image',
        name: '镜像构建',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-docker-push',
            name: '构建并推送镜像',
            plugin: 'DOCKER_BUILD_PUSH',
            pluginVersion: 'v2.1.0',
            category: '镜像',
            iconKey: 'image',
            estimateMinutes: 6,
            taskType: 'build',
            command: 'docker build -t $REGISTRY/$CI_PIPELINE_NAME:$IMAGE_TAG . && docker push',
            timeoutMinutes: 30,
            maxRetries: 0,
            gateEnabled: false,
          },
        ],
      },
      {
        id: 'stage-deploy',
        name: '部署',
        mode: 'serial',
        needsApproval: true,
        tasks: [
          {
            id: 'job-deploy',
            name: '滚动部署',
            plugin: 'K8S_DEPLOY',
            pluginVersion: 'v1.0',
            category: '部署',
            iconKey: 'deploy',
            estimateMinutes: 12,
            taskType: 'deploy',
            image: 'kubectl:v1.29',
            command: 'kubectl rollout status deployment/$CI_PIPELINE_NAME',
            timeoutMinutes: 15,
            maxRetries: 2,
            gateEnabled: false,
          },
        ],
      },
    ],
    commonConfig: {
      schedule: { enabled: false, cron: '', timezone: 'Asia/Shanghai' },
      webhook: { enabled: false, url: '', secretRef: '镜像仓库回调密钥' },
      buildSettings: { concurrency: 'serialize', timeoutMinutes: 180, maxRetries: 0, credentialRef: '镜像仓库推送凭证' },
    },
    globalParameters: [
      {
        name: 'REGISTRY',
        type: 'string',
        defaultValue: 'harbor.internal.example.com/pipe',
        required: true,
        description: '镜像仓库地址前缀，不含镜像名',
      },
      {
        name: 'IMAGE_TAG',
        type: 'string',
        defaultValue: '$CI_BUILD_NO',
        required: true,
        description: '镜像标签，默认取构建号以便回滚定位',
      },
      {
        name: 'DEPLOY_ENV',
        type: 'select',
        defaultValue: 'prod',
        required: true,
        options: ['test', 'prod'],
        description: '部署目标环境，决定使用的集群凭证',
      },
      {
        name: 'PUSH_LATEST',
        type: 'boolean',
        defaultValue: 'false',
        required: false,
        description: '是否额外推送 latest 标签，仅预发环境建议打开',
      },
    ],
  },
  {
    id: 'tpl-release-archive',
    name: '发布归档与回写',
    groupName: '运维组',
    releasedAt: '2026-10-30 09:41:58',
    updatedAt: '2026-10-30 09:41:58',
    description: '部署完成后归档发布单并回写外部系统，用于需要留存交付记录的发布场景。',
    scope: 'enterprise',
    allowNodeChangeOnCreate: true,
    permission: 'enterprise',
    enabled: true,
    orchestration: [
      {
        id: 'stage-deploy',
        name: '发布',
        mode: 'serial',
        needsApproval: true,
        tasks: [
          {
            id: 'job-deploy',
            name: '滚动部署',
            plugin: 'K8S_DEPLOY',
            pluginVersion: 'v1.0',
            category: '部署',
            iconKey: 'deploy',
            estimateMinutes: 12,
            taskType: 'deploy',
            image: 'kubectl:v1.29',
            command: 'kubectl set image deployment/$CI_PIPELINE_NAME',
            timeoutMinutes: 15,
            maxRetries: 1,
            gateEnabled: false,
          },
        ],
      },
      {
        id: 'stage-archive',
        name: '归档与回写',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-release-archive',
            name: '归档发布单',
            plugin: 'ARTIFACT_ARCHIVE',
            pluginVersion: 'v1.2.0',
            category: '制品归档',
            iconKey: 'archive',
            estimateMinutes: 2,
            taskType: 'archive',
            command: 'archive release/*.json',
            timeoutMinutes: 10,
            maxRetries: 0,
            gateEnabled: false,
          },
          {
            id: 'job-writeback',
            name: '回写测试平台',
            plugin: 'HTTP_REQUEST',
            pluginVersion: 'v1.0.0',
            category: '通知',
            iconKey: 'notify',
            estimateMinutes: 1,
            taskType: 'notify',
            command: 'http POST $TEST_PLATFORM_URL',
            timeoutMinutes: 5,
            maxRetries: 1,
            gateEnabled: false,
          },
        ],
      },
    ],
    commonConfig: {
      schedule: { enabled: false, cron: '', timezone: 'Asia/Shanghai' },
      webhook: {
        enabled: true,
        url: 'https://release.example.com/hooks/pipe',
        secretRef: '发布回写密钥',
      },
      buildSettings: { concurrency: 'serialize', timeoutMinutes: 120, maxRetries: 1, credentialRef: '生产部署凭证' },
    },
    globalParameters: [
      {
        name: 'RELEASE_NO',
        type: 'string',
        defaultValue: '',
        required: true,
        description: '发布单号，归档与回写都以此为主键',
      },
      {
        name: 'TEST_PLATFORM_URL',
        type: 'string',
        defaultValue: 'https://test.internal.example.com/api/release',
        required: true,
        description: '回写接口地址，部署完成后回传发布结果',
      },
      {
        name: 'ARCHIVE_RETENTION_DAYS',
        type: 'number',
        defaultValue: '180',
        required: false,
        description: '发布单归档保留天数，到期由平台清理',
      },
    ],
  },
  {
    id: 'tpl-host-compile',
    name: '主机编译插件标准编排',
    groupName: '运维组',
    releasedAt: '2026-11-14 17:26:40',
    updatedAt: '2026-11-14 17:26:40',
    description: '在自建主机上准备环境、编译并跑单测，最后归档产物，适合内网无法出网的编译场景。',
    scope: 'enterprise',
    allowNodeChangeOnCreate: true,
    /* 演示「停用」：同步到流水线被置灰，其余操作照常可用 */
    permission: 'space',
    enabled: false,
    orchestration: [
      {
        id: 'stage-prepare',
        name: '环境准备',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-host-prepare',
            name: '准备编译环境',
            plugin: 'HOST_SCRIPT',
            pluginVersion: 'v1.0',
            category: '主机脚本',
            iconKey: 'build',
            estimateMinutes: 3,
            taskType: 'build',
            image: 'alpine:3.19',
            command: 'sh -c "java -version && echo $HOSTNAME"',
            timeoutMinutes: 10,
            maxRetries: 1,
            gateEnabled: false,
          },
        ],
      },
      {
        id: 'stage-compile',
        name: '编译与单测',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-host-maven-build',
            name: '主机编译构建',
            plugin: 'JAVA_MAVEN_BUILD',
            pluginVersion: 'v1.0.0',
            category: '编译构建',
            iconKey: 'build',
            estimateMinutes: 10,
            taskType: 'build',
            image: 'maven:3.9-eclipse-temurin-17',
            command: 'mvn -B clean package -DskipTests',
            timeoutMinutes: 30,
            maxRetries: 0,
            gateEnabled: false,
          },
          {
            /*
             * 演示「插件缺失」：MAVEN_UNIT_TEST 不在当前环境的插件集合里，
             * 模板仍可保存/导入，但任务卡标红，展开时提示重新选择插件。
             */
            id: 'job-host-maven-test',
            name: 'Maven 单元测试',
            plugin: 'MAVEN_UNIT_TEST',
            pluginVersion: 'v2.1.0',
            category: '测试',
            iconKey: 'test',
            estimateMinutes: 8,
            taskType: 'test',
            image: 'maven:3.9-eclipse-temurin-17',
            command: 'mvn -B test -Dmaven.test.failure.ignore=false',
            timeoutMinutes: 25,
            maxRetries: 1,
            gateEnabled: true,
          },
        ],
      },
      {
        id: 'stage-archive',
        name: '制品归档',
        mode: 'serial',
        needsApproval: false,
        tasks: [
          {
            id: 'job-host-archive',
            name: '归档构建产物',
            plugin: 'ARTIFACT_ARCHIVE',
            pluginVersion: 'v1.2.0',
            category: '制品归档',
            iconKey: 'archive',
            estimateMinutes: 2,
            taskType: 'archive',
            command: 'archive target/*.jar',
            timeoutMinutes: 10,
            maxRetries: 0,
            gateEnabled: false,
          },
        ],
      },
    ],
    commonConfig: {
      schedule: { enabled: true, cron: '0 2 * * *', timezone: 'Asia/Shanghai' },
      webhook: { enabled: false, url: '', secretRef: '主机运维回调密钥' },
      buildSettings: { concurrency: 'allow', timeoutMinutes: 240, maxRetries: 1, credentialRef: '主机运维凭证' },
    },
    globalParameters: [
      {
        name: 'HOST_GROUP',
        type: 'select',
        defaultValue: 'proxima',
        required: true,
        options: ['proxima', 'Scan海关环境主机组', 'Gitee-Repo'],
        description: '编译所用的主机组，选项来自主机管理',
      },
      {
        name: 'JDK_VERSION',
        type: 'select',
        defaultValue: '17',
        required: true,
        options: ['11', '17'],
        description: '主机上的 JDK 版本，需与主机环境预装版本一致',
      },
      {
        name: 'CLEAN_WORKSPACE',
        type: 'boolean',
        defaultValue: 'true',
        required: false,
        description: '每次构建前清理工作目录，避免残留产物污染',
      },
    ],
  },
];

/* ────────────────────────── 可变模板库（store） ────────────────────────── */

/*
 * `PIPELINE_TEMPLATES` 是**初始演示数据**，不是运行时真相。
 * 新建 / 导入 / 复制 / 删除 / 编辑 / 启停都会改变模板库，而「使用模板创建流水线」弹窗
 * 必须看到这些变化 —— 否则刚建好的模板在那一边不出现，等于把新建演成假的。
 *
 * 因此与标签库（`mockPipelineTags`）同一套写法：模块级单例 + 订阅 + emit。
 * 页面从 `listPipelineTemplates()` 读，不再直接吃常量。
 */

let templatesStore: PipelineTemplate[] = PIPELINE_TEMPLATES.map((template) => ({
  ...template,
}));

const templateListeners = new Set<() => void>();

function emitTemplates() {
  templateListeners.forEach((listener) => listener());
}

/** 订阅模板库变更（模板管理页与「使用模板创建」弹窗都要跟着刷新） */
export function subscribePipelineTemplates(listener: () => void): () => void {
  templateListeners.add(listener);
  return () => {
    templateListeners.delete(listener);
  };
}

/** 当前模板库（返回副本数组，调用方就地改不会污染 store） */
export function listPipelineTemplates(): PipelineTemplate[] {
  return templatesStore.map((template) => ({ ...template }));
}

/** 整体替换：导入一次落地一批时用，避免逐条 emit 触发多次刷新 */
export function replacePipelineTemplates(next: PipelineTemplate[]): void {
  templatesStore = next.map((template) => ({ ...template }));
  emitTemplates();
}

/**
 * 在库头插入一条新模板。
 *
 * 放头部而不是尾部：新建完回到列表第一眼就要看到它，翻到最后一页找自己刚建的
 * 东西是最容易被当成「没建成功」的体验。
 */
export function addPipelineTemplate(template: PipelineTemplate): void {
  templatesStore = [template, ...templatesStore];
  emitTemplates();
}

/** 按 ID 覆盖一条模板（编辑基本信息、启停、同步时间都用它） */
export function updatePipelineTemplate(template: PipelineTemplate): void {
  templatesStore = templatesStore.map((item) => (item.id === template.id ? template : item));
  emitTemplates();
}

/** 删除一条模板；返回是否确有删除（调用方据此提示） */
export function deletePipelineTemplate(templateId: string): boolean {
  const existed = templatesStore.some((item) => item.id === templateId);
  if (!existed) return false;
  templatesStore = templatesStore.filter((item) => item.id !== templateId);
  emitTemplates();
  return true;
}

/** 按模板 ID 取模板信息；未引用模板时返回 undefined */
export function findPipelineTemplate(templateId?: string): PipelineTemplate | undefined {
  if (!templateId) return undefined;
  const hit = templatesStore.find((t) => t.id === templateId);
  return hit ? { ...hit } : undefined;
}

/** 模板下的任务总数（模板卡片上展示规模，避免只写「几个阶段」看不出工作量） */
export function countTemplateTasks(template: PipelineTemplate): number {
  return template.orchestration.reduce((sum, stage) => sum + stage.tasks.length, 0);
}

/* ────────────────────────── 新建模板 ────────────────────────── */

/** 新建模板的入参：只收「用户能填的」，其余字段按本文件的口径补默认值 */
export interface PipelineTemplateDraft {
  name: string;
  description: string;
  permission: PipelineTemplatePermission;
  /**
   * 预置编排：从流水线另存或页内直接编排得到，可为空（先建空壳再补）。
   *
   * 这里**不收模板分类**：分类归属存在分类字典里（`mockTaxonomies`），
   * 由调用方 `setTemplateCategory` 写回。本文件不反向依赖字典，否则两者会循环引用。
   */
  orchestration?: OrchestrationStage[];
  /** 全局参数：从流水线另存时一并带过来，页内新建默认为空 */
  globalParameters?: TemplateGlobalParameter[];
  /** 是否允许基于模板创建的流水线改节点，默认允许 */
  allowNodeChangeOnCreate?: boolean;
}

/**
 * 新建模板时公共配置的默认值。
 *
 * 三块都按「不作任何预设」起步：定时关、webhook 关、允许并发、超时 120 分钟、不重试。
 * 新建的模板如果一上来就带定时或 webhook，使用者会在不知情的情况下被动触发，
 * 因此这些必须由人显式打开。
 */
export const DEFAULT_TEMPLATE_COMMON_CONFIG: TemplateCommonConfig = {
  schedule: { enabled: false, cron: '', timezone: 'Asia/Shanghai' },
  webhook: { enabled: false, url: '' },
  buildSettings: { concurrency: 'allow', timeoutMinutes: 120, maxRetries: 0 },
};

/** 把草稿落成一条完整模板（不写库，由调用方决定 add 还是先预览） */
export function createTemplateFromDraft(
  draft: PipelineTemplateDraft,
  options: { now?: string; idSeed?: number } = {},
): PipelineTemplate {
  const now = options.now ?? dayjs().format('YYYY-MM-DD HH:mm:ss');
  const seed = options.idSeed ?? Date.now();

  return {
    id: `tpl-new-${seed}`,
    name: draft.name.trim(),
    description: draft.description.trim(),
    /*
     * 匿名占位，本页不使用该字段（模板没有分组概念，存量字段待废弃）。
     * 与导入落地的写法保持一致。
     */
    groupName: '未分组',
    /* 尚未下发过任何流水线，先给创建时间作为可辨认的时间点 */
    releasedAt: now,
    updatedAt: now,
    scope: 'enterprise',
    permission: draft.permission,
    /* 新建默认启用：刚建好就是拿去用的，让用户建完再开一次没有意义 */
    enabled: true,
    allowNodeChangeOnCreate: draft.allowNodeChangeOnCreate ?? true,
    orchestration: (draft.orchestration ?? []).map((stage) => ({
      ...stage,
      tasks: stage.tasks.map((task) => ({ ...task })),
    })),
    commonConfig: cloneConfig(DEFAULT_TEMPLATE_COMMON_CONFIG),
    globalParameters: (draft.globalParameters ?? []).map((param) => ({ ...param })),
  };
}

/** 深拷贝公共配置：它有两层嵌套数组/对象，浅拷贝会让两份模板共用同一个 schedule 对象 */
function cloneConfig(config: TemplateCommonConfig): TemplateCommonConfig {
  return {
    schedule: { ...config.schedule },
    webhook: { ...config.webhook },
    buildSettings: { ...config.buildSettings },
  };
}

/* ────────────────────────── 插件是否存在 ────────────────────────── */

/**
 * 随平台版本内置的任务插件标识（不走插件开放平台，因此不在编排页的可选插件清单里）。
 * 真实实现里这份清单由后端随版本的插件包提供，这里按原型用到的内置任务插件固定列出。
 */
const PLATFORM_BUILTIN_JOB_PLUGINS: string[] = [
  'JAVA_MAVEN_BUILD',
  'JAVA_UNIT_TEST',
  'JAVA_SCAN',
  'DIFF_SCAN',
  'DEPENDENCY_AUDIT',
  'BUILTIN_QUALITY_GATE',
  'ARTIFACT_ARCHIVE',
  'NODE_INSTALL',
  'NODE_BUILD',
  'NODE_LINT',
  'DOCKER_BUILD_PUSH',
  'K8S_DEPLOY',
  'HTTP_REQUEST',
  'HOST_SCRIPT',
];

function normalizePluginIdentifier(identifier: string): string {
  return identifier.split('@')[0].trim().toLowerCase();
}

let availableIdentifierCache: Set<string> | null = null;

/**
 * 当前环境已有的插件标识集合 = 编排页可选插件（开放平台 + 静态内置） ∪ 平台内置任务插件。
 * 缓存一次：模板列表/抽屉开合频繁，重复构造集合没有意义。
 */
export function listAvailablePluginIdentifiers(): Set<string> {
  if (!availableIdentifierCache) {
    const identifiers = new Set<string>();
    listOrchestrationPlugins().forEach((plugin) =>
      identifiers.add(normalizePluginIdentifier(plugin.identifier)),
    );
    PLATFORM_BUILTIN_JOB_PLUGINS.forEach((identifier) =>
      identifiers.add(normalizePluginIdentifier(identifier)),
    );
    availableIdentifierCache = identifiers;
  }
  return availableIdentifierCache;
}

/**
 * 任务引用的插件在当前环境是否存在。
 *
 * 口径：插件缺失**不阻塞**模板保存与导入，只在查看/应用模板、打开任务时提示，
 * 让用户能先看清模板里有什么，再决定是补装插件还是改任务。
 * 演示数据里 `MAVEN_UNIT_TEST` 故意不在集合内，用来暴露这条提示链路。
 */
export function isTemplatePluginAvailable(identifier: string): boolean {
  if (!identifier.trim()) return false;
  return listAvailablePluginIdentifiers().has(normalizePluginIdentifier(identifier));
}

/** 模板里所有引用了缺失插件的任务（名称 + 插件标识），供列表/抽屉给出提醒 */
export function listMissingPluginTasks(
  template: Pick<PipelineTemplate, 'orchestration'>,
): { taskId: string; taskName: string; plugin: string }[] {
  const missing: { taskId: string; taskName: string; plugin: string }[] = [];
  template.orchestration.forEach((stage) => {
    stage.tasks.forEach((task) => {
      if (!isTemplatePluginAvailable(task.plugin)) {
        missing.push({ taskId: task.id, taskName: task.name, plugin: task.plugin });
      }
    });
  });
  return missing;
}

/* ────────────────────────── 模板收藏 ────────────────────────── */

/**
 * 收藏的模板 id 集合（演示态，存内存）。
 *
 * 收藏是**用户级**关系而不是模板自身属性：同一个人在企业模板里收藏了几个，
 * 只有他自己在「使用模板创建」弹窗里看得到，不影响别人的列表与模板本身。
 * 因此不写进 `PipelineTemplate` 对象（否则复制模板会把收藏一起带走）。
 */
let FAVORITE_TEMPLATE_IDS: string[] = [
  /* 预置两条，让弹窗里的「我收藏的」一打开就有内容可看 */
  'tpl-java-maven',
  'tpl-pr-gate',
];

const favoriteListeners = new Set<() => void>();

function emitFavoriteChange() {
  favoriteListeners.forEach((listener) => listener());
}

/** 收藏变化订阅：模板弹窗与模板管理列表都据此刷新 */
export function subscribeTemplateFavorites(listener: () => void): () => void {
  favoriteListeners.add(listener);
  return () => {
    favoriteListeners.delete(listener);
  };
}

export function isTemplateFavorite(templateId: string): boolean {
  return FAVORITE_TEMPLATE_IDS.includes(templateId);
}

/** 切换收藏，返回切换后的状态（调用方据此提示「已收藏 / 已取消收藏」） */
export function toggleTemplateFavorite(templateId: string): boolean {
  const next = FAVORITE_TEMPLATE_IDS.includes(templateId)
    ? FAVORITE_TEMPLATE_IDS.filter((id) => id !== templateId)
    : [...FAVORITE_TEMPLATE_IDS, templateId];
  FAVORITE_TEMPLATE_IDS = next;
  emitFavoriteChange();
  return next.includes(templateId);
}

/** 收藏的模板清单：顺序跟着收藏动作来，最近收藏的排前面 */
export function listFavoriteTemplates(): PipelineTemplate[] {
  /* 读 store 而不是常量：刚新建的模板也可能立刻被收藏 */
  const byId = new Map(templatesStore.map((tpl) => [tpl.id, tpl]));
  return [...FAVORITE_TEMPLATE_IDS]
    .reverse()
    .map((id) => byId.get(id))
    .filter((tpl): tpl is PipelineTemplate => Boolean(tpl));
}
