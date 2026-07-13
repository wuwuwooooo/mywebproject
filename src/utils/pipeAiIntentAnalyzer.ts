import {
  analyzePipelineRunIntent,
  type PipelineRunIntent,
} from './aiPipelineRunIntentAnalyzer';

export type PipeAiIntentAction =
  | 'create_pipeline'
  | 'create_plugin'
  | 'run'
  | 'diagnose'
  | 'unknown';

export interface PipeAiIntent {
  action: PipeAiIntentAction;
  summary: string;
  runIntent?: PipelineRunIntent;
}

const CREATE_KEYWORDS = /创建|新建|生成|搭建|做一条|帮我做|帮我创建|帮我新建|配置一条/i;
const PIPELINE_KEYWORDS = /流水线|pipeline|ci\/?cd|持续集成|持续交付|yaml\s*编排/i;
const PLUGIN_KEYWORDS = /插件|plugin/i;
const RUN_KEYWORDS = /运行|执行|触发|跑一下|启动|跑一次|帮我跑|帮我运行|帮我执行/;
const DIAGNOSE_KEYWORDS = /排错|失败原因|诊断|分析.*失败|为什么.*失败|报错原因|智能排错/i;

export function analyzePipeAiIntent(prompt: string): PipeAiIntent {
  const trimmed = prompt.trim();
  const hasCreate = CREATE_KEYWORDS.test(trimmed);
  const hasPipeline = PIPELINE_KEYWORDS.test(trimmed);
  const hasPlugin = PLUGIN_KEYWORDS.test(trimmed);
  const hasRun = RUN_KEYWORDS.test(trimmed);
  const hasDiagnose = DIAGNOSE_KEYWORDS.test(trimmed);

  if (hasCreate && hasPlugin) {
    return {
      action: 'create_plugin',
      summary: '将根据描述生成插件开发配置',
    };
  }

  if (hasCreate && hasPipeline) {
    return {
      action: 'create_pipeline',
      summary: '将根据描述生成流水线 YAML 配置',
    };
  }

  if (hasDiagnose && !hasRun) {
    return {
      action: 'diagnose',
      summary: '将引导你查看运行失败诊断',
    };
  }

  if (hasRun) {
    const runIntent = analyzePipelineRunIntent(trimmed);
    return {
      action: 'run',
      summary: runIntent.summary,
      runIntent,
    };
  }

  if (hasPipeline && /maven|java|构建|部署|扫描|npm|docker/i.test(trimmed)) {
    return {
      action: 'create_pipeline',
      summary: '将根据描述生成流水线 YAML 配置',
    };
  }

  if (hasPlugin && /maven|shell|api|sonar|构建|扫描|部署/i.test(trimmed)) {
    return {
      action: 'create_plugin',
      summary: '将根据描述生成插件开发配置',
    };
  }

  return {
    action: 'unknown',
    summary: '请说明要创建流水线、创建插件，或触发运行',
  };
}

export function getPipeAiMinPromptLength(intent: PipeAiIntent): number {
  if (intent.action === 'create_pipeline' || intent.action === 'create_plugin') {
    return 8;
  }
  return 6;
}
