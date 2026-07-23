import {
  analyzePipelineRunIntent,
  type PipelineRunIntent,
} from './aiPipelineRunIntentAnalyzer';

/** 对齐 gitee-pipe-system-prompt.md §3.1 */
export type PipeAiPrimaryIntent =
  | 'pipeline.create'
  | 'pipeline.modify'
  | 'pipeline.delete'
  | 'pipeline.run'
  | 'plugin.create'
  | 'plugin.modify'
  | 'plugin.search'
  | 'troubleshoot.build'
  | 'troubleshoot.deploy'
  | 'troubleshoot.slow'
  | 'query.status'
  | 'query.history'
  | 'knowledge'
  | 'unknown';

export type PipelineCreateSubtype = 'build' | 'deploy' | 'quality' | 'release';

/** 兼容旧页面分支的粗粒度动作 */
export type PipeAiIntentAction =
  | 'create_pipeline'
  | 'create_plugin'
  | 'run'
  | 'diagnose'
  | 'modify_pipeline'
  | 'delete_pipeline'
  | 'modify_plugin'
  | 'search_plugin'
  | 'query'
  | 'knowledge'
  | 'unknown';

export interface PipeAiIntent {
  action: PipeAiIntentAction;
  primary: PipeAiPrimaryIntent;
  subtype?: PipelineCreateSubtype;
  confidence: number;
  summary: string;
  runIntent?: PipelineRunIntent;
  /** 多意图时的后续动作说明 */
  deferredHint?: string;
}

const CREATE_KEYWORDS = /创建|新建|生成|搭建|做一条|帮我做|帮我创建|帮我新建|配置一条|搭一条/i;
const MODIFY_KEYWORDS = /改一下|修改|调整|加个步骤|加一个步骤|改改|更新配置|改配置/i;
const DELETE_KEYWORDS = /删除流水线|移除流水线|删掉流水线|删除这条流水线/i;
const PIPELINE_KEYWORDS = /流水线|pipeline|ci\/?cd|持续集成|持续交付|yaml\s*编排/i;
const PLUGIN_KEYWORDS = /插件|plugin/i;
const RUN_KEYWORDS = /运行|执行|触发|跑一下|启动|跑一次|帮我跑|帮我运行|帮我执行/;
const SEARCH_PLUGIN = /有没有.*插件|找个插件|查找插件|搜索插件|插件库/i;
const BUILD_FAIL = /构建失败|编译报错|build\s*error|编译失败|打包失败/i;
const DEPLOY_FAIL = /部署失败|上线报错|发布失败|deploy.*fail/i;
const SLOW = /太慢了|耗时长|卡在哪|运行很慢|流水线很慢|性能瓶颈/i;
const STATUS = /看看流水线|状态怎么样|运行状态|构建状态|流水线怎么样/i;
const HISTORY = /构建历史|最近跑了什么|历史记录|跑过什么/i;
const KNOWLEDGE = /怎么用|是什么|帮助|如何|教程|说明一下/i;

const BUILD_SUB = /构建|编译|打包|build/i;
const DEPLOY_SUB = /部署|发布|上线|deploy/i;
const QUALITY_SUB = /扫描|测试|质量门禁|质量|sonar|覆盖率/i;
const RELEASE_SUB = /完整流水线|从零到上线|端到端|release|全流程|持续交付流水线/i;

function resolvePipelineCreateSubtype(prompt: string): PipelineCreateSubtype {
  if (RELEASE_SUB.test(prompt)) return 'release';
  if (QUALITY_SUB.test(prompt) && !BUILD_SUB.test(prompt)) return 'quality';
  if (DEPLOY_SUB.test(prompt) && !BUILD_SUB.test(prompt)) return 'deploy';
  if (BUILD_SUB.test(prompt)) return 'build';
  return 'build';
}

function toAction(primary: PipeAiPrimaryIntent): PipeAiIntentAction {
  switch (primary) {
    case 'pipeline.create':
      return 'create_pipeline';
    case 'pipeline.modify':
      return 'modify_pipeline';
    case 'pipeline.delete':
      return 'delete_pipeline';
    case 'pipeline.run':
      return 'run';
    case 'plugin.create':
      return 'create_plugin';
    case 'plugin.modify':
      return 'modify_plugin';
    case 'plugin.search':
      return 'search_plugin';
    case 'troubleshoot.build':
    case 'troubleshoot.deploy':
    case 'troubleshoot.slow':
      return 'diagnose';
    case 'query.status':
    case 'query.history':
      return 'query';
    case 'knowledge':
      return 'knowledge';
    default:
      return 'unknown';
  }
}

function makeIntent(
  primary: PipeAiPrimaryIntent,
  confidence: number,
  summary: string,
  extra?: Partial<PipeAiIntent>,
): PipeAiIntent {
  return {
    action: toAction(primary),
    primary,
    confidence,
    summary,
    ...extra,
  };
}

/**
 * 意图识别与路由（对齐 gitee-pipe-system-prompt.md §3）
 * 优先级：troubleshoot > pipeline > plugin > query
 */
export function analyzePipeAiIntent(prompt: string): PipeAiIntent {
  const trimmed = prompt.trim();
  const hasCreate = CREATE_KEYWORDS.test(trimmed);
  const hasModify = MODIFY_KEYWORDS.test(trimmed);
  const hasDelete = DELETE_KEYWORDS.test(trimmed);
  const hasPipeline = PIPELINE_KEYWORDS.test(trimmed);
  const hasPlugin = PLUGIN_KEYWORDS.test(trimmed);
  const hasRun = RUN_KEYWORDS.test(trimmed);

  const hasTroubleshoot =
    BUILD_FAIL.test(trimmed) ||
    DEPLOY_FAIL.test(trimmed) ||
    SLOW.test(trimmed) ||
    /排错|失败原因|诊断|分析.*失败|为什么.*失败|报错原因|智能排错/i.test(trimmed);

  // §3.4 多意图：排错优先，并提示后续衔接
  if (hasTroubleshoot && (hasCreate || hasRun || hasPlugin)) {
    const primary = BUILD_FAIL.test(trimmed)
      ? 'troubleshoot.build'
      : DEPLOY_FAIL.test(trimmed)
        ? 'troubleshoot.deploy'
        : SLOW.test(trimmed)
          ? 'troubleshoot.slow'
          : 'troubleshoot.build';
    const deferred = hasCreate
      ? '我先帮你看失败问题，处理完再创建'
      : hasRun
        ? '我先帮你排查问题，处理完再触发运行'
        : '我先帮你排查问题，处理完再看插件需求';
    return makeIntent(primary, 0.85, deferred, { deferredHint: deferred });
  }

  if (BUILD_FAIL.test(trimmed)) {
    return makeIntent('troubleshoot.build', 0.9, '将分析构建失败原因');
  }
  if (DEPLOY_FAIL.test(trimmed)) {
    return makeIntent('troubleshoot.deploy', 0.9, '将分析部署失败原因');
  }
  if (SLOW.test(trimmed)) {
    return makeIntent('troubleshoot.slow', 0.85, '将分析流水线性能瓶颈');
  }
  if (hasTroubleshoot) {
    return makeIntent('troubleshoot.build', 0.7, '将引导排错诊断');
  }

  if (hasDelete && hasPipeline) {
    return makeIntent('pipeline.delete', 0.85, '删除流水线需二次确认');
  }

  if (hasModify && hasPlugin) {
    return makeIntent('plugin.modify', 0.8, '将引导修改插件配置');
  }
  if (hasModify && (hasPipeline || /步骤|阶段|yaml/i.test(trimmed))) {
    return makeIntent('pipeline.modify', 0.8, '将引导调整流水线配置');
  }

  if (SEARCH_PLUGIN.test(trimmed) || (hasPlugin && /找|有没有|搜索|查找/.test(trimmed) && !hasCreate)) {
    return makeIntent('plugin.search', 0.85, '将查找可用插件');
  }

  if (hasCreate && hasPlugin) {
    return makeIntent('plugin.create', 0.9, '将根据描述生成插件开发配置');
  }

  if (hasCreate && hasPipeline) {
    const subtype = resolvePipelineCreateSubtype(trimmed);
    return makeIntent('pipeline.create', 0.92, `将创建${subtypeLabel(subtype)}流水线`, { subtype });
  }

  if (hasRun) {
    const runIntent = analyzePipelineRunIntent(trimmed);
    return makeIntent('pipeline.run', 0.88, runIntent.summary, { runIntent });
  }

  if (HISTORY.test(trimmed)) {
    return makeIntent('query.history', 0.8, '将查询构建历史');
  }
  if (STATUS.test(trimmed)) {
    return makeIntent('query.status', 0.8, '将查询流水线状态');
  }

  if (KNOWLEDGE.test(trimmed) && !hasCreate && !hasRun) {
    return makeIntent('knowledge', 0.75, '将提供使用说明');
  }

  if (hasPipeline && /maven|java|构建|部署|扫描|npm|docker/i.test(trimmed)) {
    const subtype = resolvePipelineCreateSubtype(trimmed);
    return makeIntent('pipeline.create', 0.75, `将创建${subtypeLabel(subtype)}流水线`, { subtype });
  }

  if (hasPlugin && /maven|shell|api|sonar|构建|扫描|部署/i.test(trimmed)) {
    return makeIntent('plugin.create', 0.75, '将根据描述生成插件开发配置');
  }

  if (hasCreate && !hasPlugin) {
    const subtype = resolvePipelineCreateSubtype(trimmed);
    return makeIntent('pipeline.create', 0.7, `将创建${subtypeLabel(subtype)}流水线`, { subtype });
  }

  if (hasPlugin) {
    return makeIntent('plugin.create', 0.65, '将根据描述生成插件开发配置');
  }

  // 置信度 < 0.6 → unknown，走澄清
  return makeIntent('unknown', 0.4, '需要澄清意图');
}

function subtypeLabel(subtype: PipelineCreateSubtype): string {
  switch (subtype) {
    case 'deploy':
      return '部署';
    case 'quality':
      return '质量';
    case 'release':
      return '发布';
    default:
      return '构建';
  }
}

export function getPipeAiMinPromptLength(intent: PipeAiIntent): number {
  if (intent.action === 'create_pipeline' || intent.action === 'create_plugin') {
    return 4;
  }
  if (intent.action === 'unknown') return 2;
  return 4;
}

export function needsIntentClarify(intent: PipeAiIntent): boolean {
  return intent.primary === 'unknown' || intent.confidence < 0.6;
}
