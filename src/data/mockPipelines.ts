import {
  DEFAULT_PIPELINE_GLOBAL_VARIABLES,
  type PipelineGlobalVariable,
} from './mockPipelineGlobalVariables';
import type { SecurityLevel } from '../utils/securityClassification';

/** 流水线配置方式 */
export type PipelineConfigMode = 'visual' | 'yaml';

/** 流水线最近运行状态 */
export type PipelineRunStatus = 'success' | 'failed' | 'running' | 'idle' | 'cancelled';

/** 运行阶段节点状态（列表运行阶段列） */
export type StageRunStatus = 'success' | 'failed' | 'cancelled' | 'skipped' | 'pending';

/** 阶段摘要（列表展示用） */
export interface PipelineStageSummary {
  id: string;
  name: string;
  jobs: { id: string; name: string; plugin?: string; dependsOn?: string[] }[];
}

/** 后置调用的触发时机：流水线跑完后按最终结果决定调不调 */
export type PostCallCondition = 'success' | 'failed' | 'cancelled';

/** 后置调用的请求方法 */
export type PostCallMethod = 'POST' | 'GET' | 'PUT';

/** 后置调用中的一个请求参数 */
export interface PostCallParam {
  key: string;
  value: string;
}

/**
 * 后置调用：流水线整条跑完后，向外部接口发起一次回调。
 *
 * 与「通知配置」的区别：通知是发给人的消息，后置调用是把结果交给外部系统
 * （如测试平台的用例回写、发布系统的发布单归档），因此配置的是接口与参数。
 */
export interface PipelinePostCall {
  id: string;
  /** 是否启用 */
  enabled: boolean;
  /** 展示名，如「回写测试平台」 */
  name: string;
  /** 接口地址 */
  url: string;
  method: PostCallMethod;
  /** 请求参数（键值对，值支持 ${} 运行变量） */
  params: PostCallParam[];
  /** 在哪些运行结果后调用；可多选 */
  conditions: PostCallCondition[];
}

/** 通知方式：站内信 / 邮件 / 飞书 / 企微 / webhook。可多选，一条通知可同时走几个渠道 */
export type NotifyMethod = 'inApp' | 'email' | 'feishu' | 'wecom' | 'webhook';

/**
 * 能「通知到群」的通知方式 —— 只有这三类按群机器人投递。
 *
 * 站内信、邮件是**按人**投递的渠道，群里没有收件人，因此不提供「通知到群」这一路；
 * 选了「通知到群」时，通知方式只在这三个里单选，并按选中的方式换一套机器人配置表单
 * （见 PipelineNotifyRule.groupRobotKind）。
 */
export const GROUP_CAPABLE_METHODS: NotifyMethod[] = ['feishu', 'wecom', 'webhook'];

/**
 * 通知对象类型：操作人 / 指定用户与用户组 / 通知到群。
 *
 * 「通知到群」是另一类投递：群里没有「人」这个对象，靠**群机器人 Webhook** 发消息，
 * 因此它要求配一个机器人地址（见 PipelineNotifyRule.groupWebhook）。
 */
export type NotifyTargetType = 'triggerUser' | 'specified' | 'groupChat';

/**
 * 通知配置的来源。
 *
 * - `global`：**继承自 one 全局通知设置**（平台管理员统一维护）。继承项不可修改、不可删除，
 *   但允许在流水线上**单独开启 / 关闭**（按场景分别开关）。
 * - `custom`：**本流水线额外自定义**，可自由增删改。
 */
export type NotifyRuleSource = 'global' | 'custom';

/**
 * 通知到群时用哪一套群机器人配置表单。
 * 与「通知方式」里的三类群能力一一对应：feishu ↔ 飞书、wecom ↔ 企微、generic ↔ webhook。
 */
export type GroupRobotKind = 'feishu' | 'wecom' | 'generic';

/** 通用 webhook 的自定义请求头（键值对） */
export interface NotifyWebhookHeader {
  key: string;
  value: string;
}

/**
 * 一条通知配置。
 * 一条流水线可有多条，彼此独立：各自一套开关、场景、方式、对象与内容，命中即各自发送。
 */
export interface PipelineNotifyRule {
  id: string;
  /** 通知名称，仅用于本页区分多条通知 */
  name: string;
  /** 启用开关：关闭后该条通知不再发送，配置保留。继承项也靠这个开关单独启停 */
  enabled: boolean;
  /** 来源：继承自 one 全局 / 本流水线额外自定义 */
  source: NotifyRuleSource;
  /** 通知场景：可多选。运行态（成功 / 失败 / 取消 / 跳过）+ 变更态（编辑 / 删除 / 新建） */
  scenes: string[];
  /**
   * 通知方式：可多选（站内信 / 邮件 / 飞书 / 企微 / webhook）。
   * 通知到群时**只取其中一类**（飞书 / 企微 / webhook），站内信与邮件在这条路径上不出现。
   */
  methods: NotifyMethod[];
  /** 通知对象类型 */
  targetType: NotifyTargetType;
  /** 指定用户 / 用户组标识，如 member:zhangsan、group:qa；targetType 为操作人时为空 */
  targetIds: string[];
  /** 通知到群时用哪套机器人表单；与 methods 里那个群能力方式对应 */
  groupRobotKind?: GroupRobotKind;
  /** 群机器人 Webhook 地址（三类机器人共用这一个字段，语义与校验随类型不同） */
  groupWebhook?: string;
  /** 飞书群机器人的签名校验密钥（选填，开了「签名校验」的机器人才需要填） */
  groupWebhookSecret?: string;
  /** 通用 webhook 的请求头 */
  groupWebhookHeaders?: NotifyWebhookHeader[];
  /** 通用 webhook 的请求体模板，支持 ${} 参数 */
  groupWebhookBody?: string;
  /**
   * 用户增补的通知内容。
   *
   * 内置模板是**固定**的（按场景给，不可选、不可改，见 `BUILT_IN_NOTIFY_TEMPLATE`），
   * 用户只能在它之上**增补**，增补时可插入流水线参数；不提供内容预览。
   */
  content: string;
}

/** 流水线高级配置（「触发与运行」「通知及高级配置」页签维护，与 YAML 无关的平台侧设置） */
export interface PipelineAdvancedConfig {
  /** 模板变更时自动同步 */
  templateAutoSync: boolean;
  /** 引用的模板 ID，为空表示未引用任何模板（模板同步配置里展示模板名称） */
  templateId?: string;
  /** 定时策略 Cron 表达式，空表示不定时触发 */
  cron: string;
  /** 接口调用地址（只读，由平台生成；外部系统 POST 该地址或用访问令牌调接口即触发） */
  webhookUrl: string;
  /** 通知配置：可多条 */
  notifyRules: PipelineNotifyRule[];
  /** 并发数：同时运行的实例上限 */
  concurrency: number;
  /** 超时时间（分钟） */
  timeoutMinutes: number;
}

export interface PipelineItem {
  id: string;
  name: string;
  groupId: string;
  groupName: string;
  /**
   * 标签 ID 列表（对应 `mockPipelineTags` 里的标签库）。
   * 存 ID 不存名称：标签重命名后引用不会断，展示时再查名称。
   */
  tags: string[];
  configMode: PipelineConfigMode;
  creator: string;
  triggerUser: string;
  sourceRepo: string;
  sourceBranch: string;
  /** 代码源类型；gerrit 时运行弹窗提供「按补丁集执行」（本期新增） */
  sourceKind?: 'gerrit';
  sourceInfo: string;
  stages: PipelineStageSummary[];
  stageRunStatuses: StageRunStatus[];
  triggerInfo: string;
  lastRunStatus: PipelineRunStatus;
  lastRunNumber?: number;
  lastRunDuration?: string;
  lastRunTime: string;
  endInfo: string;
  isCopy?: boolean;
  isFavorite?: boolean;
  isCreatedByMe?: boolean;
  updatedAt: string;
  yamlContent?: string;
  /** 图形可视化模式下的全局参数 */
  globalVariables?: PipelineGlobalVariable[];
  /** 流水线版本号，如 1.0.0 */
  version?: string;
  /** 0904迭代：流水线密级 */
  securityClassification?: SecurityLevel;
  /** 保密期限（年），为空表示长期 */
  confidentialityPeriod?: number;
  /** 高级配置：模板同步 / 触发 / 通知 / 运行控制 */
  advancedConfig?: PipelineAdvancedConfig;
  /** 后置调用：流水线跑完后回调外部接口 */
  postCalls?: PipelinePostCall[];
}

export const PIPELINE_CONFIG_MODE_LABELS: Record<PipelineConfigMode, string> = {
  visual: '图形可视化',
  yaml: 'YAML',
};

export const PIPELINE_RUN_STATUS_LABELS: Record<PipelineRunStatus, string> = {
  success: '成功',
  failed: '失败',
  running: '运行中',
  idle: '未运行',
  cancelled: '已取消',
};

/** 新建空白 YAML 流水线默认模板 */
export const DEFAULT_YAML_PIPELINE_TEMPLATE = `pipelineName: 流水线名称

sources:
  demo-source:
    aliasName: demo-source
    repo: osc-npm/npm
    branch: master
    certificate:
      certificate: 凭证唯一标识
      label: 凭证名称
    trigger:
      change:
        matchRules:
          - matchType: PRECISE
            matchValue: master

stages:
  demo_stage:
    jobs:
      demo_job:
        plugin: JAVA_MAVEN_BUILD@v1.0.0
        name: Maven 构建
        with:
          jdkVersion: "8"
          goals: "clean package"
`;

/** YAML 编排支持的插件 */
export interface YamlPipelinePlugin {
  identifier: string;
  name: string;
  category: string;
  description: string;
  yamlExample: string;
}

export const YAML_PIPELINE_PLUGINS: YamlPipelinePlugin[] = [
  {
    identifier: 'HOST_SCRIPT',
    name: '主机命令执行',
    category: '工具',
    description: '支持使用主机执行 shell、bat、powershell、python 脚本',
    yamlExample: `HOST_SCRIPT_1:
  plugin: HOST_SCRIPT
  name: 主机命令执行
  resourceId:
    - c3f7c9e6-fe14-4961-868f-c3824dce4d80 # build-server-01
  language: shell
  os: Linux
  command: |
    echo "hello"
  artifacts:
    - name: yaml_script1
      path: output.yaml`,
  },
  {
    identifier: 'DYNAMIC_JOB',
    name: '动态子任务生成',
    category: '工具',
    description: '可根据 yaml 流水线配置文件，动态生成子任务',
    yamlExample: `DYNAMIC_JOB_1:
  type: DYNAMIC_JOB
  name: 动态子任务
  parallelCount: 5
  dynamicJob:
    - artifact: \${param1}`,
  },
  {
    identifier: 'maven_build',
    name: 'Maven 构建',
    category: '编译构建',
    description: '基于 Maven 的标准 Java 项目编译打包',
    yamlExample: `maven_build_1:
  plugin: maven_build@v1.0
  name: Maven 构建
  with:
    jdkVersion: "17"
    goals: "clean package"`,
  },
  {
    identifier: 'docker_image_build',
    name: 'Docker 镜像构建',
    category: '编译构建',
    description: '从 Dockerfile 构建并推送镜像至制品库',
    yamlExample: `docker_image_build_1:
  plugin: docker_image_build@v1.0
  name: Docker 镜像构建
  with:
    dockerfile: "./Dockerfile"
    imageName: "demo/app:latest"`,
  },
  {
    identifier: 'shell_script',
    name: 'Shell 脚本执行',
    category: '工具',
    description: '在指定主机或容器内执行 Shell 脚本',
    yamlExample: `shell_script_1:
  plugin: shell_script@v1.0
  name: Shell 脚本执行
  with:
    script: |
      echo "run script"`,
  },
];

const YAML_PIPELINE_1 = `pipelineName: 前端构建部署流水线

variables:
  NODE_VERSION: "18"
  DEPLOY_ENV: "test"

sources:
  code:
    repo: https://gitee.com/demo/frontend-app
    branch: develop

stages:
  build:
    jobs:
      install:
        plugin: shell_script@v1.0
        name: 安装依赖
        with:
          script: |
            npm ci
      compile:
        plugin: shell_script@v1.0
        name: 编译构建
        dependsOn:
          - install
        with:
          script: |
            npm run build
  deploy:
    jobs:
      docker_build:
        plugin: docker_image_build@v1.0
        name: 镜像构建
        dependsOn:
          - compile
        with:
          dockerfile: "./Dockerfile"
          imageName: "demo/frontend:latest"
      k8s_deploy:
        plugin: k8s_rollout@v1.0
        name: K8s 部署
        dependsOn:
          - docker_build
        with:
          namespace: "test"
          deployment: "frontend-app"`;

const YAML_PIPELINE_2 = `pipelineName: 主机脚本自动化

variables:
  ISSKIP: false

sources:
  code:
    repo: https://gitee.com/demo/ops-scripts
    branch: master

stages:
  stage1:
    jobs:
      host_script_1:
        plugin: HOST_SCRIPT
        name: 主机命令执行
        resourceId:
          - c3f7c9e6-fe14-4961-868f-c3824dce4d80 # build-server-01
        language: shell
        os: Linux
        command: |
          echo "deploy start"
          ./deploy.sh`;

/**
 * Gerrit 源示例：sources 段里带 endpoint 与 vote，
 * 与画布源卡、源配置抽屉的「投票回写」面板同源（三处任一改动都会写回这段）。
 */
const YAML_GERRIT_PIPELINE = `pipelineName: 安全扫描流水线

sources:
  core-service:
    type: gerrit
    aliasName: core-service
    repo: platform/core-service
    endpoint: https://review.example.com
    branch: release
    trigger:
      enabled: true
      events:
        - patchsetUpload
        - changeMerged
      rules:
        branchMatchRules:
          - mode: include
            pattern: release
    vote:
      account: pipe-ci-bot
      label: Verified
      withComment: true
      voteNegativeOnFail: true

stages:
  scan:
    name: 扫描
    executionMode: parallel
    jobs:
      vuln:
        plugin: BUILTIN_SCRIPT
        name: 漏洞扫描
      sonar:
        plugin: BUILTIN_SCRIPT
        name: 代码质量扫描`;

/**
 * 双源码流水线：两个源都开了自动触发，但监听的事件不同。
 * 用来演示「一条流水线挂多个源」——每个源各自监听自己的事件，
 * 这些都属于「自动触发」，不该被拆成几个并列的触发方式。
 */
const YAML_DUAL_SOURCE_PIPELINE = `pipelineName: 双源码流水线

sources:
  dual_source_repo:
    type: code
    aliasName: dual_source_repo
    repo: dual_source_repo
    branch: main
    workspace:
      dir: ./
    trigger:
      enabled: true
      events:
        - codeCommit
      rules:
        branchMatchRules:
          - mode: include
            pattern: main
  dual_source_repo_ui:
    type: code
    aliasName: dual_source_repo_ui
    repo: dual_source_repo_ui
    branch: main
    workspace:
      dir: ./ui
    trigger:
      enabled: true
      events:
        - codeCommit
        - createUpdatePR
      rules:
        branchMatchRules:
          - mode: include
            pattern: main
        prTargetBranchRules:
          - mode: include
            pattern: main

stages:
  clone:
    name: 拉取
    executionMode: parallel
    jobs:
      clone_a:
        plugin: BUILTIN_SCRIPT
        name: 源码A
      clone_b:
        plugin: BUILTIN_SCRIPT
        name: 源码B
  build:
    name: 构建
    jobs:
      build:
        plugin: BUILTIN_SCRIPT
        name: 编译
        dependsOn:
          - clone_a
          - clone_b`;

export const PIPELINES: PipelineItem[] = [
  {
    id: 'pl-pipe-001',
    name: 'Pipe_Java_编译构建-日常',
    groupId: 'grp-pipe',
    groupName: 'Pipe项目',
    tags: ['tag-ent-java', 'tag-sp-build'],
    configMode: 'yaml',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    sourceRepo: 'pipe_java_maven',
    sourceBranch: 'dev',
    sourceInfo: 'pipe_java_maven · dev',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'maven', name: 'Maven 编译构建' }] },
      { id: 'test', name: '测试', jobs: [{ id: 'unit', name: '单元测试' }] },
    ],
    stageRunStatuses: ['failed', 'pending'],
    triggerInfo: '手动运行',
    lastRunStatus: 'failed',
    lastRunNumber: 71,
    lastRunDuration: '1m 05s',
    lastRunTime: '2026-07-01 09:12:08',
    endInfo: 'osc-admin 在 2026-07-01 09:12:08 运行失败',
    isCreatedByMe: true,
    isFavorite: true,
    updatedAt: '2026-07-01 09:12:08',
    securityClassification: 'jimi',
    // 演示：引用了 Java Maven 标准构建模板，模板变更时自动同步（通知与模板同步都在同一页签）
    advancedConfig: {
      templateAutoSync: true,
      templateId: 'tpl-java-maven',
      cron: '',
      webhookUrl: '',
      concurrency: 2,
      timeoutMinutes: 60,
      notifyRules: [
        {
          /* 继承自 one 全局通知设置：不可改不可删，只能在本流水线上单独关掉 */
          id: 'notify-global-failed',
          name: '流水线失败通知',
          enabled: true,
          source: 'global',
          scenes: ['failed'],
          methods: ['inApp', 'email'],
          targetType: 'triggerUser',
          targetIds: [],
          content: '',
        },
        {
          id: 'notify-global-created',
          name: '流水线新建通知',
          enabled: false,
          source: 'global',
          scenes: ['created'],
          methods: ['inApp'],
          targetType: 'specified',
          targetIds: ['group:pipe-dev'],
          content: '',
        },
        {
          id: 'notify-demo-failed',
          name: '流水线失败通知',
          enabled: true,
          source: 'custom',
          scenes: ['failed'],
          /* 失败要能立刻被看到：站内信 + 飞书双渠道，同时发给 Pipe 研发组 */
          methods: ['inApp', 'feishu'],
          targetType: 'specified',
          targetIds: ['group:pipe-dev'],
          content:
            '【Gitee Pipe】${pipelineName} #${runNumber} ${status}，操作人 ${operator}，耗时 ${duration}。',
        },
        {
          id: 'notify-demo-success',
          name: 'Release 成功通知',
          enabled: false,
          source: 'custom',
          scenes: ['success', 'cancelled'],
          methods: ['inApp'],
          targetType: 'triggerUser',
          targetIds: [],
          content:
            '【Gitee Pipe】${pipelineName} #${runNumber} ${status}，操作人 ${operator}，耗时 ${duration}。',
        },
      ],
    },
  },
  {
    id: 'pl-pipe-002',
    name: 'Pipe_Maven_编译构建-Release',
    groupId: 'grp-pipe',
    groupName: 'Pipe项目',
    tags: ['tag-ent-java', 'tag-sp-build'],
    configMode: 'visual',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    sourceRepo: 'pipe_java_maven',
    sourceBranch: 'release',
    sourceInfo: 'pipe_java_maven · release',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'maven', name: 'Maven 编译打包' }] },
      { id: 'artifact', name: '制品', jobs: [{ id: 'upload', name: '上传制品库' }] },
    ],
    stageRunStatuses: ['success', 'success'],
    triggerInfo: '手动运行',
    lastRunStatus: 'success',
    lastRunNumber: 24,
    lastRunDuration: '2m 18s',
    lastRunTime: '2026-06-28 16:40:22',
    endInfo: 'osc-admin 在 2026-06-28 16:40:22 运行成功',
    isCreatedByMe: true,
    updatedAt: '2026-06-28 16:40:22',
    securityClassification: 'jimi',
    // 演示：Release 构建结束后回写发布单，成功与失败都要通知发布系统
    postCalls: [
      {
        id: 'post-call-demo-1',
        enabled: true,
        name: '回写发布单',
        url: 'https://release.example.com/api/build/result',
        method: 'POST',
        params: [
          { key: 'pipeline', value: '${pipelineName}' },
          { key: 'runNo', value: '${runNumber}' },
          { key: 'result', value: '${status}' },
        ],
        conditions: ['success', 'failed'],
      },
    ],
    // 演示：版本记录要能查到「某版本的通知配置」，所以这条主演示流水线必须有通知
    advancedConfig: {
      templateAutoSync: false,
      cron: '',
      webhookUrl: '',
      concurrency: 2,
      timeoutMinutes: 60,
      notifyRules: [
        {
          /* 继承自 one 全局通知设置：不可改不可删，只能在本流水线上单独关掉 */
          id: 'notify-release-global-failed',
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
          id: 'notify-release-global-deleted',
          name: '全局：流水线删除通知',
          enabled: false,
          source: 'global',
          scenes: ['deleted'],
          methods: ['inApp', 'email'],
          targetType: 'specified',
          targetIds: ['group:sre-oncall'],
          content: '',
        },
        {
          id: 'notify-release-failed',
          name: '流水线失败通知',
          enabled: true,
          source: 'custom',
          scenes: ['failed', 'skipped'],
          methods: ['inApp', 'feishu'],
          targetType: 'specified',
          targetIds: ['group:pipe-dev'],
          content:
            '【Gitee Pipe】${pipelineName} #${runNumber} ${status}，操作人 ${operator}，耗时 ${duration}。',
        },
        {
          id: 'notify-release-success',
          name: 'Release 成功通知',
          enabled: true,
          source: 'custom',
          scenes: ['success'],
          /* 发版成功要让整个群知道：走飞书群机器人，不再逐个 @ 人 */
          methods: ['feishu'],
          targetType: 'groupChat',
          targetIds: [],
          groupRobotKind: 'feishu',
          groupWebhook: 'https://open.feishu.cn/open-apis/bot/v2/hook/9f3c1a72-5d84-4e6b-a0c7-1e2b8d4f6a90',
          groupWebhookSecret: 'aBcDeFgHiJkLmNoP',
          content:
            '【Gitee Pipe】${pipelineName} #${runNumber} ${status}，操作人 ${operator}，耗时 ${duration}。',
        },
      ],
    },
  },
  {
    id: 'pl-pipe-003',
    name: 'Pipe_前端_编译构建',
    groupId: 'grp-pipe',
    groupName: 'Pipe项目',
    tags: ['tag-ent-frontend', 'tag-sp-build'],
    configMode: 'yaml',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    sourceRepo: 'pipe-frontend',
    sourceBranch: 'develop',
    sourceInfo: 'pipe-frontend · develop',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'install', name: '安装依赖' }, { id: 'compile', name: '编译构建' }] },
    ],
    stageRunStatuses: ['success'],
    triggerInfo: '自动触发 · 代码提交',
    lastRunStatus: 'success',
    lastRunNumber: 56,
    lastRunDuration: '3m 02s',
    lastRunTime: '2026-06-30 11:05:44',
    endInfo: 'osc-admin 在 2026-06-30 11:05:44 运行成功',
    isCreatedByMe: true,
    updatedAt: '2026-06-30 11:05:44',
    yamlContent: YAML_PIPELINE_1,
    securityClassification: 'mimi',
  },
  {
    id: 'pl-001',
    name: 'pipe_java_maven',
    groupId: 'grp-walkthrough',
    groupName: 'pipe产品走查_备用空间',
    tags: ['tag-ent-java'],
    configMode: 'visual',
    creator: 'osc-admin',
    triggerUser: '系统（流水线）',
    sourceRepo: 'pipe_java_maven',
    sourceBranch: 'dev',
    sourceInfo: 'pipe_java_maven · dev',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'maven', name: 'Maven 构建' }] },
      { id: 'scan', name: '扫描', jobs: [{ id: 'sonar', name: 'SonarQube' }] },
      { id: 'deploy', name: '部署', jobs: [{ id: 'deploy', name: 'K8s 部署' }] },
    ],
    stageRunStatuses: ['success', 'failed', 'pending'],
    triggerInfo: '自动触发 · 代码提交',
    lastRunStatus: 'failed',
    lastRunNumber: 69,
    lastRunDuration: '12s',
    lastRunTime: '2025-05-26 11:24:27',
    endInfo: '系统（流水线）在 2025-05-26 11:24:27 运行失败',
    isCreatedByMe: true,
    updatedAt: '2026-06-20 10:15:00',
    globalVariables: DEFAULT_PIPELINE_GLOBAL_VARIABLES.map((v) => ({ ...v })),
    securityClassification: 'jimi',
  },
  {
    id: 'pl-002',
    name: '拷贝_from_xx_maven',
    groupId: 'grp-walkthrough',
    groupName: 'pipe产品走查_备用空间',
    tags: ['tag-ent-java'],
    configMode: 'visual',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    sourceRepo: 'pipe_java_maven',
    sourceBranch: 'dev',
    sourceInfo: 'pipe_java_maven · dev',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'maven', name: 'Maven 构建' }] },
      { id: 'scan', name: '扫描', jobs: [{ id: 'sonar', name: 'SonarQube' }] },
      { id: 'deploy', name: '部署', jobs: [{ id: 'deploy', name: 'K8s 部署' }] },
    ],
    stageRunStatuses: ['success', 'success', 'success'],
    triggerInfo: '手动运行',
    lastRunStatus: 'success',
    lastRunNumber: 68,
    lastRunDuration: '11s',
    lastRunTime: '2025-05-26 11:20:15',
    endInfo: 'osc-admin 在 2025-05-26 11:20:15 运行成功',
    isCopy: true,
    isCreatedByMe: true,
    updatedAt: '2026-06-18 16:40:00',
    securityClassification: 'jimi',
  },
  {
    id: 'pl-003',
    name: 'yaml_line_pipeline',
    groupId: 'grp-walkthrough',
    groupName: 'pipe产品走查_备用空间',
    tags: ['tag-sp-yaml'],
    configMode: 'yaml',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    sourceRepo: 'pipe_yaml_demo',
    sourceBranch: 'master',
    sourceInfo: 'pipe_yaml_demo · master',
    stages: [
      { id: 'stage1', name: 'stage1', jobs: [{ id: 'job1', name: '脚本执行' }] },
      { id: 'stage2', name: 'stage2', jobs: [{ id: 'job2', name: '部署' }] },
    ],
    stageRunStatuses: ['success', 'cancelled'],
    triggerInfo: '手动运行',
    lastRunStatus: 'cancelled',
    lastRunNumber: 12,
    lastRunDuration: '5s',
    lastRunTime: '2025-05-25 16:30:00',
    endInfo: 'osc-admin 在 2025-05-25 16:30:00 取消运行',
    isCreatedByMe: true,
    updatedAt: '2026-06-15 11:20:00',
    yamlContent: YAML_PIPELINE_1,
    securityClassification: 'mimi',
  },
  {
    id: 'pl-004',
    name: '双源码流水线',
    groupId: 'grp-walkthrough',
    groupName: 'pipe产品走查_备用空间',
    tags: [],
    configMode: 'visual',
    creator: 'osc-admin',
    triggerUser: '系统（流水线）',
    sourceRepo: 'dual_source_repo',
    sourceBranch: 'main',
    sourceInfo: 'dual_source_repo · main',
    stages: [
      { id: 'clone', name: '拉取', jobs: [{ id: 'clone_a', name: '源码A' }, { id: 'clone_b', name: '源码B' }] },
      { id: 'build', name: '构建', jobs: [{ id: 'build', name: '编译' }] },
    ],
    stageRunStatuses: ['success', 'failed'],
    triggerInfo: '自动触发 · 代码提交',
    lastRunStatus: 'failed',
    lastRunNumber: 45,
    lastRunDuration: '8s',
    lastRunTime: '2025-05-24 09:15:22',
    endInfo: '系统（流水线）在 2025-05-24 09:15:22 运行失败',
    isCreatedByMe: true,
    updatedAt: '2026-06-10 09:00:00',
    yamlContent: YAML_DUAL_SOURCE_PIPELINE,
    securityClassification: 'jimi',
  },
  {
    id: 'pl-005',
    name: '前端构建部署流水线-日常环境',
    groupId: 'grp-walkthrough',
    groupName: 'pipe产品走查_备用空间',
    tags: [],
    configMode: 'visual',
    creator: 'test-user',
    triggerUser: 'osc-admin',
    sourceRepo: 'sub_pipeline_trigger',
    sourceBranch: 'dev',
    sourceInfo: 'sub_pipeline_trigger · dev',
    stages: [
      { id: 'source', name: '源', jobs: [{ id: 'maven_unittest', name: 'maven_unittest', plugin: 'MAVEN_UNIT_TEST@v1.0.0' }] },
      { id: 'unnamed', name: '未命名', jobs: [{ id: 'shell_exec', name: 'Shell 脚本执行', plugin: 'HOST_SCRIPT@v1.0.0' }] },
    ],
    stageRunStatuses: ['success', 'failed'],
    triggerInfo: '手动运行',
    lastRunStatus: 'failed',
    lastRunNumber: 17,
    lastRunDuration: '8s',
    lastRunTime: '2022-01-25 14:56:52',
    endInfo: 'osc-admin 在 2022-01-25 14:56:52 运行失败',
    isCreatedByMe: false,
    updatedAt: '2026-05-28 14:00:00',
    securityClassification: 'mimi',
  },
  {
    id: 'pl-006',
    name: '前端构建部署流水线',
    groupId: 'grp-dev',
    groupName: '研发一组',
    tags: ['tag-ent-frontend', 'tag-ent-cicd'],
    configMode: 'yaml',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    sourceRepo: 'frontend-app',
    sourceBranch: 'develop',
    sourceInfo: 'frontend-app · develop',
    stages: [
      { id: 'build', name: 'build', jobs: [{ id: 'install', name: '安装依赖' }, { id: 'compile', name: '编译构建' }] },
      { id: 'deploy', name: 'deploy', jobs: [{ id: 'docker_build', name: '镜像构建' }, { id: 'k8s_deploy', name: 'K8s 部署' }] },
    ],
    stageRunStatuses: ['success', 'success', 'success', 'success'],
    triggerInfo: '自动触发 · 代码提交',
    lastRunStatus: 'success',
    lastRunNumber: 102,
    lastRunDuration: '3m 25s',
    lastRunTime: '2026-06-22 14:32:18',
    endInfo: 'osc-admin 在 2026-06-22 14:32:18 运行成功',
    isCreatedByMe: true,
    isFavorite: true,
    updatedAt: '2026-06-20 10:15:00',
    yamlContent: YAML_PIPELINE_1,
    securityClassification: 'neibu',
  },
  {
    id: 'pl-007',
    name: '主机脚本自动化',
    groupId: 'grp-ops',
    groupName: '运维组',
    tags: ['tag-ent-ops'],
    configMode: 'yaml',
    creator: 'ops-user',
    triggerUser: 'ops-user',
    sourceRepo: 'ops-scripts',
    sourceBranch: 'master',
    sourceInfo: 'ops-scripts · master',
    stages: [{ id: 'stage1', name: 'stage1', jobs: [{ id: 'host_script_1', name: '主机命令执行' }] }],
    stageRunStatuses: ['success'],
    triggerInfo: '手动运行',
    lastRunStatus: 'running',
    lastRunNumber: 15,
    lastRunDuration: '2m 10s',
    lastRunTime: '2026-06-23 09:10:05',
    endInfo: 'ops-user 在 2026-06-23 09:10:05 运行中',
    isCreatedByMe: false,
    updatedAt: '2026-06-18 16:40:00',
    yamlContent: YAML_PIPELINE_2,
    securityClassification: 'feimi',
  },
  {
    id: 'pl-008',
    name: '安全扫描流水线',
    groupId: 'grp-osc',
    groupName: 'osc全局_共享',
    tags: ['tag-ent-security'],
    configMode: 'visual',
    creator: 'osc-admin',
    triggerUser: '系统（流水线）',
    sourceRepo: 'core-service',
    sourceBranch: 'release',
    sourceKind: 'gerrit',
    sourceInfo: 'core-service · release',
    stages: [{ id: 'scan', name: '扫描', jobs: [{ id: 'vuln', name: '漏洞扫描' }, { id: 'sonar', name: '代码质量扫描' }] }],
    stageRunStatuses: ['success', 'failed'],
    triggerInfo: '自动触发 · 代码提交',
    lastRunStatus: 'failed',
    lastRunNumber: 88,
    lastRunDuration: '45s',
    lastRunTime: '2026-06-21 18:45:33',
    endInfo: '系统（流水线）在 2026-06-21 18:45:33 运行失败',
    isCreatedByMe: true,
    updatedAt: '2026-06-10 09:00:00',
    yamlContent: YAML_GERRIT_PIPELINE,
    securityClassification: 'jimi',
  },
];
