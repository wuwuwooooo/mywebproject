import type { PipelineItem } from '../data/mockPipelines';
import type { PipelineRunResult } from './aiPipelineRunSimulator';
import type { AiTroubleshootAnalysis } from './aiPipelineRunTroubleshooter';
import type { TroubleshootScenario } from '../data/mockTroubleshootKnowledge';

/** 修复项的分类：配置类可由 AI 直接修改；凭证类需人工去凭证页处理 */
export type AiFixChangeCategory = 'config' | 'credential';

/** 单条配置调整项（修复建议的具体落地点） */
export interface AiFixChange {
  /** 受影响的配置字段/任务 */
  field: string;
  /** 修复前取值 */
  before: string;
  /** 修复后取值 */
  after: string;
  /** 调整原因（来自知识库根因） */
  reason: string;
  /** 分类：配置类 / 凭证类（可选，由 decorateFixPlan 标注） */
  category?: AiFixChangeCategory;
}

/** 凭证/密钥类字段关键词（命中则不走一键应用，需人工处理） */
const CREDENTIAL_FIELD_PATTERN = /凭证|Token|SSH|访问令牌|密钥|凭据|秘钥/i;

export function isCredentialField(field: string): boolean {
  return CREDENTIAL_FIELD_PATTERN.test(field);
}

/**
 * 可经「流水线编排 / 参数修改」直接修复的场景：显示「帮我修复」入口。
 * - maven-compile / npm-install：纯配置与参数调整
 * - git-clone / artifact-upload：含配置项（分支、server id）可调，凭证部分单列人工处理
 * 下列场景不提供入口（无法靠改编排/参数解决）：
 * - agent-offline（环境/资源问题）
 * - maven-test（代码/测试问题）
 * - generic（兜底，根因不确定）
 */
export const CONFIG_FIXABLE_SCENARIOS: TroubleshootScenario[] = [
  'maven-compile',
  'npm-install',
  'git-clone',
  'artifact-upload',
];

/** 是否提供「帮我修复」入口：仅当失败属于「配置/参数类」可修场景 */
export function shouldShowFixEntry(analysis: AiTroubleshootAnalysis): boolean {
  return CONFIG_FIXABLE_SCENARIOS.includes(analysis.scenario);
}

/** 为修复方案中的每一项标注 category，便于区分「可一键应用」与「需人工处理」 */
export function decorateFixPlan(plan: AiFixPlan): AiFixPlan {
  return {
    ...plan,
    changes: plan.changes.map((change) => ({
      ...change,
      category: isCredentialField(change.field) ? 'credential' : 'config',
    })),
  };
}

/** 知识库生成的修复方案 */
export interface AiFixPlan {
  title: string;
  summary: string;
  changes: AiFixChange[];
}

/** 跨页面传递的修复请求（运行页弹窗 → Pipe AI 修复页） */
export interface AiFixRequest {
  pipeline: PipelineItem;
  runResult: PipelineRunResult;
  analysis: AiTroubleshootAnalysis;
  fixPlan: AiFixPlan;
}

let pendingFixRequest: AiFixRequest | null = null;

export function setPendingFixRequest(request: AiFixRequest): void {
  pendingFixRequest = request;
}

/** 取出并清空待处理的修复请求（消费一次） */
export function consumePendingFixRequest(): AiFixRequest | null {
  const request = pendingFixRequest;
  pendingFixRequest = null;
  return request;
}

export function peekPendingFixRequest(): AiFixRequest | null {
  return pendingFixRequest;
}

/**
 * 根据 AI 排错分析的场景，生成结构化的「知识库修复建议」方案。
 * 用于弹窗展示与 Pipe AI 页面按建议调整配置。
 */
export function buildFixPlan(analysis: AiTroubleshootAnalysis): AiFixPlan {
  const scenario = analysis.scenario;

  if (scenario === 'maven-compile') {
    return {
      title: 'Maven 编译失败 · 知识库修复建议',
      summary:
        '依据已发布知识《Maven 编译》根因，建议调整构建配置并补齐依赖/版本，使编译阶段可在流水线内通过。',
      changes: [
        {
          field: '构建命令',
          before: 'mvn package',
          after: 'mvn clean compile -DskipTests',
          reason: '先隔离测试失败，确认编译本身可通过，缩小排错范围。',
        },
        {
          field: 'JDK 版本 (JDK_VERSION)',
          before: '1.8',
          after: '17',
          reason: '与 pom.xml 中 java.version 对齐，消除 cannot find symbol 类/方法签名不匹配。',
        },
        {
          field: '依赖锁定 (dependencyManagement)',
          before: '未锁定 guava 版本',
          after: '锁定 guava 31.1-jre',
          reason: '避免 Maven 仲裁到低版本，导致高版本 API 缺失（NoSuchMethodError）。',
        },
      ],
    };
  }

  if (scenario === 'npm-install') {
    return {
      title: 'NPM 依赖安装失败 · 知识库修复建议',
      summary: '依据已发布知识《NPM 依赖安装》根因，建议修正镜像源与 lockfile 策略。',
      changes: [
        {
          field: 'npm 镜像源',
          before: 'registry.npmjs.org',
          after: '私有 npm 镜像',
          reason: '修复网络不可达导致的依赖拉取失败。',
        },
        {
          field: 'lockfile 策略',
          before: 'npm install',
          after: 'npm ci',
          reason: '基于 lock 文件精确安装，避免版本漂移引入不兼容依赖。',
        },
      ],
    };
  }

  if (scenario === 'git-clone') {
    return {
      title: '源码拉取失败 · 知识库修复建议',
      summary: '依据已发布知识《源码拉取》根因，建议核对凭证与分支保护规则。',
      changes: [
        {
          field: '代码库凭证',
          before: '过期/无效凭证',
          after: '更新 SSH / 访问令牌',
          reason: '修复 publickey denied 导致的 clone 失败。',
        },
        {
          field: '默认分支',
          before: 'master',
          after: 'main',
          reason: '仓库已迁移默认分支，避免找不到 ref。',
        },
      ],
    };
  }

  if (scenario === 'agent-offline') {
    return {
      title: '主机 Agent 离线 · 知识库修复建议',
      summary: '依据已发布知识《主机 Agent》根因，建议确认 Agent 在线并扩容资源。',
      changes: [
        {
          field: 'Agent 服务状态',
          before: '离线/心跳超时',
          after: '重启 pipe-agent 并确认在线',
          reason: '恢复任务调度能力。',
        },
        {
          field: '执行资源池',
          before: '资源满载节点',
          after: '迁移至空闲节点',
          reason: '避免任务长时间排队无法分配。',
        },
      ],
    };
  }

  if (scenario === 'artifact-upload') {
    return {
      title: '制品发布失败 · 知识库修复建议',
      summary: '依据已发布知识《制品发布》根因，建议刷新凭证并核对仓库配置。',
      changes: [
        {
          field: '制品库凭证',
          before: 'Token 过期 (401)',
          after: '更新并重新绑定凭证',
          reason: '修复制品库鉴权失败。',
        },
        {
          field: 'server id 一致性',
          before: 'settings 与 distributionManagement 不一致',
          after: '对齐 server id',
          reason: '确保推送目标可被正确解析。',
        },
      ],
    };
  }

  if (scenario === 'maven-test') {
    return {
      title: '单元测试失败 · 知识库修复建议',
      summary: '依据已发布知识《Maven 单元测试》根因，建议同步接口契约与测试数据。',
      changes: [
        {
          field: '测试断言',
          before: '旧契约断言',
          after: '按最新接口文档更新断言',
          reason: '消除断言与实际响应不一致。',
        },
        {
          field: '测试数据初始化',
          before: '依赖环境存量数据',
          after: '补齐初始化脚本',
          reason: '保证用例可重复执行。',
        },
      ],
    };
  }

  return {
    title: '通用排错 · 知识库修复建议',
    summary: `依据通用排错知识，建议针对「${analysis.failedLocation}」做配置与依赖核查。`,
    changes: [
      {
        field: '失败任务配置',
        before: '当前配置',
        after: '对照日志首条 ERROR 修订',
        reason: analysis.oneLineDiagnosis,
      },
      {
        field: '近期变更',
        before: '未核查',
        after: '回滚/修正最近一次 YAML 或凭证变更',
        reason: '多数失败由近期变更引入，优先回滚验证。',
      },
    ],
  };
}
