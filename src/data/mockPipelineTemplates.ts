/**
 * 流水线模板（演示数据）
 *
 * 口径说明：
 * - 模板由分组维护，流水线「引用」模板后，模板下发的公共配置（触发、运行控制、通知）
 *   才会作用到这条流水线；「变更时自动同步」决定模板更新时是否覆盖本流水线的手动修改。
 * - 因此模板同步配置里必须先说清「引用的是哪个模板」，否则用户只看到一个开关，
 *   无从判断变更会从哪来、覆盖什么。
 * - 模板同时携带一份**预置编排**（阶段 + 任务）：从模板创建时直接落到画布上，
 *   用户在此基础上改，而不是拿到一个空壳再去拼。
 */
import type { OrchestrationStage } from './mockPipelineOrchestration';

export interface PipelineTemplateRef {
  id: string;
  /** 模板名称，模板同步配置里直接展示 */
  name: string;
  /** 模板版本号，如 2.4.0 */
  version: string;
  /** 模板所属分组 */
  groupName: string;
  /** 模板最近一次下发时间 */
  releasedAt: string;
}

/** 模板来源：产品内置（随平台升级） / 企业自建（分组维护） */
export type PipelineTemplateScope = 'builtin' | 'enterprise';

export interface PipelineTemplate extends PipelineTemplateRef {
  /** 一句话说明这个模板解决什么场景，模板选择框里用来帮用户做判断 */
  description: string;
  scope: PipelineTemplateScope;
  /** 适用技术栈 / 场景标签，卡片上用文字标签平铺，不做彩色 */
  tags: string[];
  /** 预置编排：选择后直接落到画布 */
  orchestration: OrchestrationStage[];
  /** 近 30 天被引用次数（辅助判断成熟度） */
  usageCount: number;
}

export const PIPELINE_TEMPLATES: PipelineTemplate[] = [
  {
    id: 'tpl-java-maven',
    name: 'Java Maven 标准构建',
    version: '2.4.0',
    groupName: 'Pipe项目',
    releasedAt: '2026-10-28 15:20:11',
    description: '编译构建 + 单元测试 + 代码扫描 + 制品归档，适合后台服务类 Java 工程的日常构建。',
    scope: 'builtin',
    tags: ['Java', 'Maven', '后台服务'],
    usageCount: 128,
    orchestration: [
      {
        id: 'stage-build',
        name: '编译构建',
        mode: 'serial',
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
          },
        ],
      },
      {
        id: 'stage-quality',
        name: '质量检查',
        mode: 'parallel',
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
          },
        ],
      },
      {
        id: 'stage-archive',
        name: '制品归档',
        mode: 'serial',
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
          },
        ],
      },
    ],
  },
  {
    id: 'tpl-pr-gate',
    name: 'PR 门禁校验',
    version: '1.6.0',
    groupName: 'Pipe项目',
    releasedAt: '2026-11-03 11:08:42',
    description: '合并请求触发，先扫描与测试，再以质量门禁任务给出合入结论，拦截不合格的补丁。',
    scope: 'builtin',
    tags: ['门禁', '合并请求', '质量'],
    usageCount: 86,
    orchestration: [
      {
        id: 'stage-check',
        name: '变更检查',
        mode: 'parallel',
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
          },
        ],
      },
      {
        id: 'stage-verify',
        name: '编译与测试',
        mode: 'serial',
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
          },
        ],
      },
      {
        id: 'stage-gate',
        name: '合入门禁',
        mode: 'serial',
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
  },
  {
    id: 'tpl-frontend-node',
    name: '前端 Node 构建与静态检查',
    version: '1.8.2',
    groupName: 'Pipe项目',
    releasedAt: '2026-10-21 10:02:36',
    description: '依赖安装、构建、Lint 与单测并行执行，最后归档静态资源，适合中后台前端工程。',
    scope: 'builtin',
    tags: ['Node', '前端', '静态检查'],
    usageCount: 64,
    orchestration: [
      {
        id: 'stage-install',
        name: '依赖安装',
        mode: 'serial',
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
          },
        ],
      },
      {
        id: 'stage-build',
        name: '构建与检查',
        mode: 'parallel',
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
          },
        ],
      },
      {
        id: 'stage-archive',
        name: '产物归档',
        mode: 'serial',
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
          },
        ],
      },
    ],
  },
  {
    id: 'tpl-docker-image',
    name: '容器镜像构建与推送',
    version: '1.4.1',
    groupName: '运维组',
    releasedAt: '2026-10-16 14:37:05',
    description: '编译产出后构建镜像并推送到私有仓库，适合以容器方式交付的服务。',
    scope: 'enterprise',
    tags: ['Docker', '镜像', '私有仓库'],
    usageCount: 41,
    orchestration: [
      {
        id: 'stage-build',
        name: '编译构建',
        mode: 'serial',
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
          },
        ],
      },
      {
        id: 'stage-image',
        name: '镜像构建',
        mode: 'serial',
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
            command: 'docker build -t $CI_REGISTRY/$CI_PIPELINE_NAME:$CI_BUILD_NO . && docker push',
            timeoutMinutes: 30,
            maxRetries: 0,
          },
        ],
      },
      {
        id: 'stage-deploy',
        name: '部署',
        mode: 'serial',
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
          },
        ],
      },
    ],
  },
  {
    id: 'tpl-release-archive',
    name: '发布归档与回写',
    version: '1.2.0',
    groupName: '运维组',
    releasedAt: '2026-09-30 09:41:58',
    description: '部署完成后归档发布单并回写外部系统，用于需要留存交付记录的发布场景。',
    scope: 'enterprise',
    tags: ['发布', '归档', '回写'],
    usageCount: 23,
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
          },
        ],
      },
      {
        id: 'stage-archive',
        name: '归档与回写',
        mode: 'serial',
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
          },
        ],
      },
    ],
  },
];

/** 按模板 ID 取模板信息；未引用模板时返回 undefined */
export function findPipelineTemplate(templateId?: string): PipelineTemplate | undefined {
  if (!templateId) return undefined;
  return PIPELINE_TEMPLATES.find((t) => t.id === templateId);
}

/** 模板下的任务总数（模板卡片上展示规模，避免只写「几个阶段」看不出工作量） */
export function countTemplateTasks(template: PipelineTemplate): number {
  return template.orchestration.reduce((sum, stage) => sum + stage.tasks.length, 0);
}
