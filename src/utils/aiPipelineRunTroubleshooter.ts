import type { PipelineItem } from '../data/mockPipelines';
import type { PipelineRunResult } from './aiPipelineRunSimulator';
import { invokePipeAiModel, PIPE_AI_SYSTEM_PROMPT } from './aiModelClient';
import { ensureEmbeddingModelConfigured } from './aiModelStore';
import type { TroubleshootScenario } from '../data/mockTroubleshootKnowledge';
import {
  addAutoDiscoveredKnowledge,
  listPublishedKnowledgeRecords,
} from '../data/pipelineKnowledgeStore';
import {
  inferPluginFromPipelineFailure,
  mapPluginToTroubleshootScenario,
  toTroubleshootKnowledgeItem,
} from './troubleshootKnowledgeUtils';
import type { TroubleshootKnowledgeItem } from '../data/mockTroubleshootKnowledge';

export interface AiTroubleshootEvidence {
  label: string;
  content: string;
}

export interface AiTroubleshootAnalysis {
  solutionId: string;
  confidenceScore: number;
  verifiedBySme: boolean;
  scenario: TroubleshootScenario;
  scenarioLabel: string;
  failedLocation: string;
  runNumber: number;
  pipelineName: string;
  intro: string;
  oneLineDiagnosis: string;
  goodNews?: string;
  rootCause: string;
  fixGuide: string;
  evidenceLogs: AiTroubleshootEvidence[];
  quickVerify?: string;
  errorQuickRef?: { keyword: string; diagnosis: string; checkItems: string }[];
}

function extractEvidenceLines(logExcerpt: string, max = 5): AiTroubleshootEvidence[] {
  const lines = logExcerpt.split('\n').filter((line) => line.trim());
  const errorLines = lines.filter((line) => /\[ERROR\]|error:|failed|failure|cannot|denied/i.test(line));
  const picked = (errorLines.length > 0 ? errorLines : lines).slice(0, max);
  return picked.map((content, index) => ({
    label: `关键日志 ${index + 1}`,
    content: content.trim(),
  }));
}

function getPublishedKnowledgeItems(): TroubleshootKnowledgeItem[] {
  return listPublishedKnowledgeRecords().map(toTroubleshootKnowledgeItem);
}

function inferScenario(
  logExcerpt: string,
  pipeline: PipelineItem,
  runResult: PipelineRunResult,
): TroubleshootScenario {
  const plugin = inferPluginFromPipelineFailure(pipeline, runResult.failedJob);
  if (plugin) return mapPluginToTroubleshootScenario(plugin);

  const text = `${logExcerpt} ${pipeline.name} ${runResult.failedJob ?? ''} ${runResult.failedStage ?? ''}`;
  for (const item of getPublishedKnowledgeItems()) {
    if (item.logPatterns.some((pattern) => pattern.test(text))) {
      return item.scenario;
    }
  }
  if (/cannot find symbol|compilation failure|maven-compiler/i.test(text)) return 'maven-compile';
  if (/test|surefire|junit|assertion/i.test(text)) return 'maven-test';
  if (/git clone|publickey|ssh/i.test(text)) return 'git-clone';
  if (/npm ERR|npm ci|node_modules/i.test(text)) return 'npm-install';
  if (/artifact|upload|401|403|认证/i.test(text)) return 'artifact-upload';
  if (/Agent离线|Agent offline|sa register error|code":912/i.test(text)) return 'agent-offline';
  return 'generic';
}

/**
 * 优先按插件类型过滤知识，再按日志规则匹配；
 * 无插件信息时回退到场景匹配。
 */
function matchKnowledge(
  scenario: TroubleshootScenario,
  logExcerpt: string,
  pluginId?: string,
  pluginIdentifier?: string,
): TroubleshootKnowledgeItem | undefined {
  const published = getPublishedKnowledgeItems();
  const byPlugin =
    pluginId || pluginIdentifier
      ? published.filter(
          (item) =>
            (pluginId && item.pluginId === pluginId) ||
            (pluginIdentifier && item.pluginIdentifier === pluginIdentifier),
        )
      : [];

  const candidates = byPlugin.length > 0 ? byPlugin : published.filter((item) => item.scenario === scenario);
  const byLog = candidates.find((item) => item.logPatterns.some((p) => p.test(logExcerpt)));
  return byLog ?? candidates[0];
}

function buildGenericAnalysis(
  pipeline: PipelineItem,
  runResult: PipelineRunResult,
  logExcerpt: string,
  failedLocation: string,
): AiTroubleshootAnalysis {
  return {
    solutionId: 'sol-generic',
    confidenceScore: 62,
    verifiedBySme: false,
    scenario: 'generic',
    scenarioLabel: '通用排错',
    failedLocation,
    runNumber: runResult.runNumber,
    pipelineName: pipeline.name,
    intro: `你好，AI 分析了流水线「${pipeline.name}」第 #${runResult.runNumber} 次运行的失败日志。`,
    oneLineDiagnosis: '流水线任务执行异常，需结合失败阶段日志进一步定位根因。',
    rootCause: '任务执行过程中出现错误。建议从日志中第一条 ERROR 行开始，向上追溯触发条件与上下文。',
    fixGuide: `**步骤1：查看完整日志**
1. 打开运行详情，展开失败任务的完整 stdout/stderr。
2. 定位首个 ERROR 或 FAILED 关键字。

**步骤2：检查近期变更**
1. 确认是否修改过流水线 YAML、凭证或主机资源。
2. 本地复现后再重新触发运行。`,
    evidenceLogs: extractEvidenceLines(logExcerpt),
  };
}

export function analyzePipelineRunFailure(
  pipeline: PipelineItem,
  runResult: PipelineRunResult,
): AiTroubleshootAnalysis {
  const logExcerpt = runResult.logExcerpt ?? '未获取到详细日志，请前往运行详情查看完整输出。';
  const failedLocation = `${runResult.failedStage ?? '未知阶段'} / ${runResult.failedJob ?? '未知任务'}`;
  const plugin = inferPluginFromPipelineFailure(pipeline, runResult.failedJob);
  const scenario = inferScenario(logExcerpt, pipeline, runResult);
  const knowledge = matchKnowledge(scenario, logExcerpt, plugin?.id, plugin?.identifier);

  const typedPool =
    plugin
      ? getPublishedKnowledgeItems().filter(
          (item) => item.pluginId === plugin.id || item.pluginIdentifier === plugin.identifier,
        )
      : getPublishedKnowledgeItems().filter((item) => item.scenario === scenario);

  const logMatched = typedPool.some((item) => item.logPatterns.some((pattern) => pattern.test(logExcerpt)));

  if (!logMatched) {
    addAutoDiscoveredKnowledge({
      scenario,
      pipelineRef: {
        pipelineName: pipeline.name,
        taskName: runResult.failedJob ?? runResult.failedStage ?? '未知任务',
        runNumber: runResult.runNumber,
      },
      logExcerpt,
      pluginId: plugin?.id,
    });
  }

  if (!knowledge) {
    return buildGenericAnalysis(pipeline, runResult, logExcerpt, failedLocation);
  }

  return {
    solutionId: knowledge.id,
    confidenceScore: knowledge.confidenceScore,
    verifiedBySme: knowledge.verifiedBySme,
    scenario: knowledge.scenario,
    scenarioLabel: knowledge.scenarioLabel,
    failedLocation,
    runNumber: runResult.runNumber,
    pipelineName: pipeline.name,
    intro: knowledge.intro,
    oneLineDiagnosis: knowledge.oneLineDiagnosis,
    goodNews: knowledge.goodNews,
    rootCause: knowledge.rootCause,
    fixGuide: knowledge.fixGuide,
    evidenceLogs: extractEvidenceLines(logExcerpt),
    quickVerify: knowledge.quickVerify,
    errorQuickRef: knowledge.errorQuickRef,
  };
}

export async function analyzePipelineRunFailureAsync(
  pipeline: PipelineItem,
  runResult: PipelineRunResult,
): Promise<AiTroubleshootAnalysis> {
  const base = analyzePipelineRunFailure(pipeline, runResult);

  try {
    ensureEmbeddingModelConfigured();
    const aiAdvice = await invokePipeAiModel(
      [
        `流水线：${pipeline.name}`,
        `失败阶段：${runResult.failedStage ?? '未知'}`,
        `失败任务：${runResult.failedJob ?? '未知'}`,
        '日志摘要：',
        (runResult.logExcerpt ?? '').slice(0, 2000),
      ].join('\n'),
      `${PIPE_AI_SYSTEM_PROMPT}\n请基于日志给出简短根因判断与修复建议，使用 Markdown，不超过 200 字。`,
      { maxTokens: 260 },
    );

    return {
      ...base,
      intro: `${base.intro}\n\n以下结论由配置的 AI 模型补充分析。`,
      oneLineDiagnosis: aiAdvice.split('\n').find((line) => line.trim()) ?? base.oneLineDiagnosis,
      fixGuide: `${aiAdvice}\n\n---\n\n${base.fixGuide}`,
    };
  } catch {
    // 模型未配置或调用失败：降级为本地知识库分析，保证原型环境可展示排错内容
    return {
      ...base,
      intro: `${base.intro}\n\n（当前为本地知识库分析，未接入在线 AI 模型）`,
    };
  }
}

/** @deprecated 兼容旧类型引用 */
export type PipelineTroubleshootReport = AiTroubleshootAnalysis;
