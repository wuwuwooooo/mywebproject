import {
  DEFAULT_PIPELINE_GLOBAL_VARIABLES,
  type PipelineGlobalVariable,
} from './mockPipelineGlobalVariables';
import type { SecurityLevel } from '../utils/securityClassification';

/** 流水线配置方式 */
export type PipelineConfigMode = 'visual' | 'yaml';

/**
 * 流水线最近运行状态。
 *
 * `waiting_approval`（iPipe-16744 新增）：运行跑到含「人工卡位」的任务、正等审批人处理。
 * 它**不是** `running` 的细分——卡位期间流水线没有在执行任何东西，
 * 与真正在跑必须能一眼分开，否则外部系统只能看到一个笼统的「运行中」。
 */
export type PipelineRunStatus =
  | 'success'
  | 'failed'
  | 'running'
  | 'idle'
  | 'cancelled'
  | 'waiting_approval';

/** 运行阶段节点状态（列表运行阶段列） */
export type StageRunStatus = 'success' | 'failed' | 'cancelled' | 'skipped' | 'pending';

/** 阶段摘要（列表展示用） */
export interface PipelineStageSummary {
  id: string;
  name: string;
  jobs: {
    id: string;
    name: string;
    plugin?: string;
    dependsOn?: string[];
    /**
     * iPipe-16744：该任务所用插件里配置了「人工审批」业务组件，
     * 也就是流水线侧说的「人工卡位」，执行到该任务会挂起等待审批。
     *
     * ⚠️ 判定依据是**插件的组件配置**，不是任务名、也不是「是不是人工审批插件」——
     * 「镜像发布审批」「制品晋级」这类插件只要挂了该组件，同样是人工卡位任务。
     */
    hasManualGate?: boolean;
  }[];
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
  waiting_approval: '等待审批',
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
        - patchsetCreated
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

/**
 * 全源流水线：一条流水线把四类源（代码 / 制品 / 流水线 / 集成交付）全挂上，
 * 用来走查手动触发时「每个源各选一份物料 + 单独决定是否集成」这条路径。
 *
 * sources 的 key 与 `mockPipelineRunSources.ts` 里的演示源清单逐一对齐 ——
 * 画布、YAML、运行弹窗三处看的是同一批源，改一处就要三处一起改。
 */
const YAML_ALL_SOURCE_PIPELINE = `pipelineName: 全源全插件运行测试流水线

sources:
  gerrit-run-test:
    type: gerrit
    aliasName: gerrit-run-test
    repo: platform/core-service
    endpoint: https://review.example.com
    branch: bkw_branch1
  gitee-one-run-test:
    type: code
    aliasName: gitee-one-run-test
    repo: gitee-one-run-test
    branch: master
  gitlab-run-test:
    type: gitlab
    aliasName: gitlab-run-test
    repo: gitlab-run-test
    branch: test
  svn-run-test:
    type: svn
    aliasName: svn-run-test
    repo: svn-run-test
    branch: trunk
  product-run-test:
    type: delivery
    aliasName: product-run-test
    repo: demo
  service-run-test:
    type: delivery
    aliasName: service-run-test
    repo: demo
  jfrog-image-run-test:
    type: jfrog
    aliasName: jfrog-image-run-test
    repo: demo/app
  jfrog-generic-run-test:
    type: jfrog
    aliasName: jfrog-generic-run-test
    repo: release/notes
  pipeline-source-run-test:
    type: pipeline
    aliasName: pipeline-source-run-test
    repo: Pipe_Maven_编译构建-Release
  gitee-repo-docker-run-test:
    type: repo
    aliasName: gitee-repo-docker-run-test
    repo: plugin/base
  gitee-repo-generic-run-test:
    type: repo
    aliasName: gitee-repo-generic-run-test
    repo: docs

stages:
  scan:
    name: 门禁扫描
    executionMode: parallel
    jobs:
      gerrit_gate_scan:
        plugin: BUG_BYE_JAVA
        name: Gerrit 门禁扫描
  build:
    name: 构建
    executionMode: parallel
    jobs:
      maven_build:
        plugin: JAVA_MAVEN
        name: Maven 编译构建
      unit_test:
        plugin: MAVEN_UNIT_TEST
        name: 单元测试
      npm_install:
        plugin: NPM_BUILD
        name: 前端依赖安装
      npm_build:
        plugin: NPM_BUILD
        name: 前端编译
      legacy_build:
        plugin: HOST_COMPILATION
        name: 遗留模块编译
  artifact:
    name: 制品
    executionMode: serial
    jobs:
      sign_check:
        plugin: HOST_SCRIPT
        name: 制品签名校验
        language: shell
        os: Linux
        command: |
          ./verify-sign.sh
        resourceId:
          - build-server-01
      archive:
        plugin: HOST_SCRIPT
        name: 制品归档
        language: shell
        os: Linux
        command: |
          ./archive.sh
        resourceId:
          - build-server-01
  image:
    name: 镜像
    executionMode: parallel
    jobs:
      base_image_build:
        plugin: IMAGE_BUILD
        name: 基础镜像构建
      image_push:
        plugin: IMAGE_BUILD
        name: 镜像推送
  deploy:
    name: 部署
    executionMode: serial
    jobs:
      upstream_deploy:
        plugin: K8S_DEPLOY
        name: 上游产物下游部署
      gray_deploy:
        plugin: K8S_DEPLOY
        name: 服务灰度部署
      product_package:
        plugin: HOST_SCRIPT
        name: 产品集成打包
        language: shell
        os: Linux
        command: |
          ./package.sh
        resourceId:
          - build-server-01`;

/**
 * 1218迭代：Rancher 部署演示流水线的 YAML。
 *
 * 两个部署任务的 `with` 段就是插件表单填出来的值 —— 集群写的是 Rancher 集群标识
 * （不是集群名），命名空间手填，Chart 路径相对代码源根目录。
 * 把这份 YAML 留在数据里，是为了让「任务详情」Tab 能从版本快照里还原出配置，
 * 也方便对着脚本核对这些字段到底落在哪。
 */
const YAML_RANCHER_DEPLOY_PIPELINE = `pipelineName: 订单服务 Rancher 发布

sources:
  order-service:
    type: code
    aliasName: order-service
    repo: order-service
    branch: master
    trigger:
      enabled: true
      events:
        - codeCommit
      rules:
        branchMatchRules:
          - mode: include
            pattern: master

stages:
  build:
    name: 构建
    executionMode: parallel
    jobs:
      maven_build:
        plugin: JAVA_MAVEN_BUILD
        name: Maven 编译构建
  image:
    name: 镜像
    executionMode: parallel
    jobs:
      image_build:
        plugin: DOCKER_BUILD
        name: 镜像构建
  deploy:
    name: 部署
    executionMode: serial
    jobs:
      helm_release:
        plugin: RANCHER_HELM_DEPLOY@v1.0.0
        name: Helm 部署 order-service
        with:
          cluster: c-9x2f7
          namespace: order-service
          chartPath: deploy/charts/order-service
          releaseName: order-service
          valuesFiles: deploy/charts/order-service/values-prod.yaml
      k8s_rollout:
        plugin: RANCHER_K8S_DEPLOY@v1.0.0
        name: K8s 部署 payment-api
        dependsOn:
          - helm_release
        with:
          cluster: c-9x2f7
          namespace: payment-service
          workloadKind: Deployment
          workloadName: payment-api
          image: registry.osc.internal/payment-api:3.4.0
          replicas: "2"`;

/**
 * 版本记录演示：并行阶段里的「链」长什么样。
 *
 * 「构建」阶段声明 parallel（三条线同时起步、互不等待），但三件事各自内部不是一步：
 * - `compile → unit_test → package` 依次串起来，是一条链上的三个先后步骤；
 * - `lint` 自己一步做完，是另一条只有单个任务的链。
 *
 * 这正是版本记录编排区要分开画的那种结构：串起来的那三个要框成一组，
 * 单独的 lint 不框 —— 它没有「组内先后」，框起来只是一行字加块底色。
 * 别的演示流水线里并行阶段的任务都是彼此独立、各成单任务链，
 * 所以这条是唯一能看到分组框的载体，改动它之前先想清楚这一点。
 */
const YAML_VERSION_CHAIN_PIPELINE = `pipelineName: 并行链路分组演示

variables:
  DEPLOY_REGION: "cn-north"
  GRAY_PERCENT: "10"

sources:
  demo-app:
    type: code
    aliasName: demo-app
    repo: demo-app
    branch: master
    trigger:
      enabled: true
      events:
        - codeCommit

stages:
  build:
    name: 构建
    executionMode: parallel
    jobs:
      compile:
        plugin: JAVA_MAVEN
        name: 编译构建
      unit_test:
        plugin: MAVEN_UNIT_TEST
        name: 单元测试
        dependsOn:
          - compile
      package:
        plugin: HOST_COMPILATION
        name: 产物打包
        dependsOn:
          - unit_test
      lint:
        plugin: HOST_SCRIPT
        name: 代码规范检查
        language: shell
        os: Linux
        command: |
          ./lint.sh
  deploy:
    name: 部署
    executionMode: serial
    jobs:
      gray_release:
        plugin: K8S_DEPLOY
        name: 灰度发布
      full_release:
        plugin: K8S_DEPLOY
        name: 全量发布
        dependsOn:
           - gray_release`;

export const PIPELINES: PipelineItem[] = [
  /**
   * 版本记录演示：并行阶段里的链路分组。
   *
   * 排在最前面是有意的：版本记录的编排区平时只能看到「一条链上的任务挨在一起」，
   * 而分框这件事需要一条真正串了多个任务的并行线才显得出来。
   * 别的流水线都没这个结构，所以走查时要截图就得第一页点得到。
   */
  {
    id: 'pl-version-chain',
    name: '并行链路分组演示',
    groupId: 'grp-walkthrough',
    groupName: 'pipe产品走查_备用空间',
    tags: ['tag-ent-cicd'],
    configMode: 'yaml',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    sourceRepo: 'demo-app',
    sourceBranch: 'master',
    sourceInfo: 'demo-app · master',
    stages: [
      {
        id: 'build',
        name: '构建',
        jobs: [
          { id: 'compile', name: '编译构建' },
          { id: 'unit_test', name: '单元测试', dependsOn: ['compile'] },
          { id: 'package', name: '产物打包', dependsOn: ['unit_test'] },
          { id: 'lint', name: '代码规范检查' },
        ],
      },
      {
        id: 'deploy',
        name: '部署',
        jobs: [
          { id: 'gray_release', name: '灰度发布' },
          { id: 'full_release', name: '全量发布', dependsOn: ['gray_release'] },
        ],
      },
    ],
    stageRunStatuses: ['success', 'success'],
    triggerInfo: '自动触发 · 代码提交',
    lastRunStatus: 'success',
    lastRunNumber: 3,
    lastRunDuration: '4m 06s',
    lastRunTime: '2026-12-15 16:20:08',
    endInfo: 'osc-admin 在 2026-12-15 16:20:08 运行成功',
    isCreatedByMe: true,
    updatedAt: '2026-12-15 16:20:08',
    yamlContent: YAML_VERSION_CHAIN_PIPELINE,
    securityClassification: 'neibu',
    globalVariables: [
      {
        id: 'var-chain-region',
        name: 'DEPLOY_REGION',
        type: 'text',
        required: true,
        runtimeParam: true,
        defaultValue: 'cn-north',
        description: '部署目标区域',
      },
      {
        id: 'var-chain-percent',
        name: 'GRAY_PERCENT',
        type: 'text',
        required: false,
        /* 灰度比例由发布负责人在运行弹窗里临时定，默认值只是兜底 */
        runtimeParam: true,
        defaultValue: '10',
        description: '灰度放量的比例（百分比）',
      },
    ],
  },
  /**
   * 1218迭代：Rancher 部署演示流水线。
   *
   * 放在数组首位，是因为「Pod 详情」这类界面藏在运行详情抽屉里，
   * 需求文档要截图就得先在列表里点得着；排在数组末尾会被分页翻过去。
   *
   * 这条流水线刻意同时挂 helm 与 k8s 两个部署任务：两者的表单字段不同，
   * 但集群候选、执行身份、成功判定、Pod 详情是同一套口径，
   * 放在一条流水线里才看得出「同一套机制、不同的交付物」。
   */
  {
    id: 'pl-rancher-deploy',
    name: '订单服务 Rancher 发布',
    groupId: 'grp-osc',
    groupName: 'osc全局_共享',
    tags: ['tag-ent-cicd'],
    configMode: 'visual',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    sourceRepo: 'order-service',
    sourceBranch: 'master',
    sourceInfo: 'order-service · master',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'maven_build', name: 'Maven 编译构建' }] },
      { id: 'image', name: '镜像', jobs: [{ id: 'image_build', name: '镜像构建' }] },
      /**
       * 部署阶段串行，顺序是「先订单服务、后支付服务」。
       * 串行在这里不只是演示——两个任务改的是相邻命名空间里同一套微服务，
       * 并行发出等于让两边的 Pod 互相挤掉。
       */
      {
        id: 'deploy',
        name: '部署',
        jobs: [
          { id: 'helm_release', name: 'Helm 部署 order-service', plugin: 'RANCHER_HELM_DEPLOY@v1.0.0' },
          {
            id: 'k8s_rollout',
            name: 'K8s 部署 payment-api',
            plugin: 'RANCHER_K8S_DEPLOY@v1.0.0',
            dependsOn: ['helm_release'],
          },
        ],
      },
    ],
    /**
     * Helm 那步成功、K8s 那步失败（Pod 起不来）。
     * 这正好覆盖主路径：部署失败 → 抽屉里看 Pod 详情 → 日志末尾自动带出 Pod 事件。
     */
    stageRunStatuses: ['success', 'success', 'failed'],
    triggerInfo: '手动运行',
    lastRunStatus: 'failed',
    lastRunNumber: 7,
    lastRunDuration: '3m 12s',
    lastRunTime: '2026-12-04 10:43:52',
    endInfo: 'osc-admin 在 2026-12-04 10:43:52 运行失败',
    isCreatedByMe: true,
    updatedAt: '2026-12-04 10:20:00',
    yamlContent: YAML_RANCHER_DEPLOY_PIPELINE,
    securityClassification: 'jimi',
  },
  /**
   * iPipe-16744 演示：一次卡在人工卡位的运行。
   * 它的 `lastRunStatus` 是 waiting_approval，卡位任务本身也是 waiting_approval——
   * 运行级与任务级必须一致，否则详情页会出现「运行在等人、任务在运行中」的自相矛盾。
   */
  {
    id: 'pl-approval-gate',
    name: '生产发布流水线（含人工卡位）',
    groupId: 'grp-walkthrough',
    groupName: 'pipe产品走查_备用空间',
    tags: ['tag-ent-java'],
    configMode: 'visual',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    sourceRepo: 'pipe_java_maven',
    sourceBranch: 'release',
    sourceInfo: 'pipe_java_maven · release',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'maven', name: 'Maven 编译构建' }] },
      { id: 'image', name: '镜像', jobs: [{ id: 'image_build', name: '镜像构建' }] },
      {
        id: 'approval',
        name: '发布审批',
        // 演示：该任务用的不是「人工审批」插件，而是「镜像发布审批」——
        // 它的插件里配了「人工审批」组件，所以同样是人工卡位任务
        jobs: [
          {
            id: 'manual_approval',
            name: '人工卡位（发布审批）',
            plugin: 'image_release_approval',
            hasManualGate: true,
          },
        ],
      },
      { id: 'deploy', name: '部署', jobs: [{ id: 'k8s_deploy', name: 'K8s 部署' }] },
    ],
    stageRunStatuses: ['success', 'success', 'pending', 'pending'],
    triggerInfo: '手动运行',
    lastRunStatus: 'waiting_approval',
    lastRunNumber: 128,
    lastRunDuration: '1m 42s',
    lastRunTime: '2026-12-03 10:02:16',
    endInfo: 'osc-admin 在 2026-12-03 10:02:16 发起运行，当前卡在「人工卡位（发布审批）」等待审批',
    isCreatedByMe: true,
    isFavorite: false,
    updatedAt: '2026-12-03 10:02:16',
    securityClassification: 'jimi',
  },
  {
    /**
     * 全源流水线：手动触发的多源物料选择与「是否集成」都以它作演示载体。
     *
     * 放在数组首位是有意为之：列表默认每页 10 条、按数组顺序展示，
     * 排在第 12 位会被分页翻到第二页，走查时第一眼找不到。
     */
    id: 'pl-run-all-sources',
    name: '全源全插件运行测试流水线',
    groupId: 'grp-walkthrough',
    groupName: 'pipe产品走查_备用空间',
    tags: ['tag-ent-cicd'],
    configMode: 'yaml',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    /** 多源流水线没有「主代码库」这一说，这里取第一个代码源做列表展示 */
    sourceRepo: 'gitee-one-run-test',
    sourceBranch: 'master',
    sourceInfo: 'gitee-one-run-test · master 等 11 个源',
    stages: [
      { id: 'scan', name: '门禁扫描', jobs: [{ id: 'gerrit_gate_scan', name: 'Gerrit 门禁扫描' }] },
      {
        id: 'build',
        name: '构建',
        jobs: [
          { id: 'maven_build', name: 'Maven 编译构建' },
          { id: 'unit_test', name: '单元测试' },
          { id: 'npm_install', name: '前端依赖安装' },
          { id: 'npm_build', name: '前端编译' },
          { id: 'legacy_build', name: '遗留模块编译' },
        ],
      },
      {
        id: 'artifact',
        name: '制品',
        jobs: [
          { id: 'sign_check', name: '制品签名校验' },
          { id: 'archive', name: '制品归档' },
        ],
      },
      {
        id: 'image',
        name: '镜像',
        jobs: [
          { id: 'base_image_build', name: '基础镜像构建' },
          { id: 'image_push', name: '镜像推送' },
        ],
      },
      {
        id: 'deploy',
        name: '部署',
        jobs: [
          { id: 'upstream_deploy', name: '上游产物下游部署' },
          { id: 'gray_deploy', name: '服务灰度部署' },
          { id: 'product_package', name: '产品集成打包' },
        ],
      },
    ],
    stageRunStatuses: ['success', 'success', 'success', 'success', 'success'],
    triggerInfo: '手动运行',
    lastRunStatus: 'success',
    lastRunNumber: 12,
    lastRunDuration: '6m 40s',
    lastRunTime: '2026-11-30 20:12:35',
    endInfo: 'osc-admin 在 2026-11-30 20:12:35 运行成功',
    isCreatedByMe: true,
    updatedAt: '2026-11-30 20:12:35',
    yamlContent: YAML_ALL_SOURCE_PIPELINE,
    securityClassification: 'jimi',
    /*
     * 触发参数：三档覆盖「普通参数 / 加密参数 / 单选参数」，
     * 用来演示运行弹窗里这三类参数各自的控件形态。
     */
    globalVariables: [
      {
        id: 'var-all-1',
        name: 'TARGET_ENV',
        type: 'select',
        required: true,
        runtimeParam: true,
        defaultValue: 'test',
        description: '部署目标环境',
        optionSource: 'manual',
        options: [
          { label: '测试环境', value: 'test' },
          { label: '预发环境', value: 'staging' },
          { label: '生产环境', value: 'prod' },
        ],
      },
      {
        id: 'var-all-2',
        name: 'IMAGE_TAG',
        type: 'text',
        required: false,
        runtimeParam: true,
        defaultValue: 'plugin-20222',
        description: '本次构建产物的镜像 tag，留空则按构建号生成',
      },
      {
        id: 'var-all-3',
        name: 'DEPLOY_TOKEN',
        type: 'text',
        required: true,
        runtimeParam: true,
        defaultValue: 'sk-live-demo-token',
        description: '部署访问令牌',
        encrypted: true,
      },
      {
        id: 'var-all-4',
        name: 'MAVEN_GOALS',
        type: 'text',
        required: false,
        runtimeParam: true,
        defaultValue: 'clean package -DskipTests',
        description: 'Maven 构建目标',
      },
      {
        id: 'var-all-5',
        name: 'SMOKE_CASES',
        type: 'multiSelect',
        required: false,
        runtimeParam: true,
        defaultValue: 'checkout,payment',
        description: '本次要跑的冒烟用例集',
        optionSource: 'manual',
        options: [
          { label: '下单主流程', value: 'checkout' },
          { label: '支付回调', value: 'payment' },
          { label: '订单查询', value: 'query' },
          { label: '取消订单', value: 'cancel' },
        ],
      },
      {
        id: 'var-all-6',
        name: 'NOTIFY_ON_FAIL',
        type: 'text',
        required: false,
        runtimeParam: false,
        defaultValue: 'true',
        description: '失败时是否通知到群，由平台统一维护',
      },
    ],
  },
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
