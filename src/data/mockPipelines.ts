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

export interface PipelineItem {
  id: string;
  name: string;
  groupId: string;
  groupName: string;
  tags: string[];
  configMode: PipelineConfigMode;
  creator: string;
  triggerUser: string;
  sourceRepo: string;
  sourceBranch: string;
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

export const PIPELINES: PipelineItem[] = [
  {
    id: 'pl-pipe-001',
    name: 'Pipe_Java_编译构建-日常',
    groupId: 'grp-pipe',
    groupName: 'Pipe项目',
    tags: ['Java', '编译构建'],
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
    triggerInfo: '手动触发',
    lastRunStatus: 'failed',
    lastRunNumber: 71,
    lastRunDuration: '1m 05s',
    lastRunTime: '2026-07-01 09:12:08',
    endInfo: 'osc-admin 在 2026-07-01 09:12:08 运行失败',
    isCreatedByMe: true,
    isFavorite: true,
    updatedAt: '2026-07-01 09:12:08',
    securityClassification: 'jimi',
  },
  {
    id: 'pl-pipe-002',
    name: 'Pipe_Maven_编译构建-Release',
    groupId: 'grp-pipe',
    groupName: 'Pipe项目',
    tags: ['Java', '编译构建'],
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
    triggerInfo: '手动触发',
    lastRunStatus: 'success',
    lastRunNumber: 24,
    lastRunDuration: '2m 18s',
    lastRunTime: '2026-06-28 16:40:22',
    endInfo: 'osc-admin 在 2026-06-28 16:40:22 运行成功',
    isCreatedByMe: true,
    updatedAt: '2026-06-28 16:40:22',
    securityClassification: 'jimi',
  },
  {
    id: 'pl-pipe-003',
    name: 'Pipe_前端_编译构建',
    groupId: 'grp-pipe',
    groupName: 'Pipe项目',
    tags: ['前端', '编译构建'],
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
    triggerInfo: '代码提交',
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
    tags: ['Java'],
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
    triggerInfo: '代码提交',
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
    tags: ['Java'],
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
    triggerInfo: '手动触发',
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
    tags: ['YAML'],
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
    triggerInfo: '手动触发',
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
    triggerInfo: '代码提交',
    lastRunStatus: 'failed',
    lastRunNumber: 45,
    lastRunDuration: '8s',
    lastRunTime: '2025-05-24 09:15:22',
    endInfo: '系统（流水线）在 2025-05-24 09:15:22 运行失败',
    isCreatedByMe: true,
    updatedAt: '2026-06-10 09:00:00',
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
    triggerInfo: '手动触发',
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
    tags: ['前端', 'CI/CD'],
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
    triggerInfo: '代码提交 · Webhook',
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
    tags: ['运维'],
    configMode: 'yaml',
    creator: 'ops-user',
    triggerUser: 'ops-user',
    sourceRepo: 'ops-scripts',
    sourceBranch: 'master',
    sourceInfo: 'ops-scripts · master',
    stages: [{ id: 'stage1', name: 'stage1', jobs: [{ id: 'host_script_1', name: '主机命令执行' }] }],
    stageRunStatuses: ['success'],
    triggerInfo: '手动触发',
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
    tags: ['安全'],
    configMode: 'visual',
    creator: 'osc-admin',
    triggerUser: '系统（流水线）',
    sourceRepo: 'core-service',
    sourceBranch: 'release',
    sourceInfo: 'core-service · release',
    stages: [{ id: 'scan', name: '扫描', jobs: [{ id: 'vuln', name: '漏洞扫描' }, { id: 'sonar', name: '代码质量扫描' }] }],
    stageRunStatuses: ['success', 'failed'],
    triggerInfo: '代码提交',
    lastRunStatus: 'failed',
    lastRunNumber: 88,
    lastRunDuration: '45s',
    lastRunTime: '2026-06-21 18:45:33',
    endInfo: '系统（流水线）在 2026-06-21 18:45:33 运行失败',
    isCreatedByMe: true,
    updatedAt: '2026-06-10 09:00:00',
    securityClassification: 'jimi',
  },
];
