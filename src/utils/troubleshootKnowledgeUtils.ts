import type { TroubleshootKnowledgeItem, TroubleshootScenario } from '../data/mockTroubleshootKnowledge';
import type { PipelineKnowledgeRecord } from '../data/pipelineKnowledgeStore';
import { PLUGINS, type PluginItem } from '../data/mockPlugins';

export const SCENARIO_OPTIONS: { value: TroubleshootScenario; label: string }[] = [
  { value: 'maven-compile', label: 'Maven 编译' },
  { value: 'maven-test', label: 'Maven 单元测试' },
  { value: 'git-clone', label: '源码拉取' },
  { value: 'npm-install', label: 'NPM 依赖安装' },
  { value: 'artifact-upload', label: '制品发布' },
  { value: 'agent-offline', label: '主机 Agent' },
  { value: 'generic', label: '通用排错' },
];

export function getScenarioLabel(scenario: TroubleshootScenario): string {
  return SCENARIO_OPTIONS.find((opt) => opt.value === scenario)?.label ?? scenario;
}

export function formatSubmitterLabel(
  name?: string,
  username?: string,
): string | undefined {
  if (name && username) return `${name}（${username}）`;
  if (name) return name;
  if (username) return username;
  return undefined;
}

export function formatKnowledgeSubmitter(record: {
  submittedByName?: string;
  submittedByUsername?: string;
}): string {
  return formatSubmitterLabel(record.submittedByName, record.submittedByUsername) ?? '—';
}

export function formatKnowledgeReviewer(record: {
  reviewedByName?: string;
  reviewedByUsername?: string;
}): string {
  return formatSubmitterLabel(record.reviewedByName, record.reviewedByUsername) ?? '—';
}

export function getScenarioBadge(scenario: TroubleshootScenario): { text: string; tone: string } {
  switch (scenario) {
    case 'maven-compile':
      return { text: 'MVN', tone: 'maven' };
    case 'maven-test':
      return { text: 'TEST', tone: 'test' };
    case 'git-clone':
      return { text: 'GIT', tone: 'git' };
    case 'npm-install':
      return { text: 'NPM', tone: 'npm' };
    case 'artifact-upload':
      return { text: 'ART', tone: 'artifact' };
    case 'agent-offline':
      return { text: 'AGT', tone: 'agent' };
    default:
      return { text: 'GEN', tone: 'generic' };
  }
}

export function getScenarioCategoryLabel(scenario: TroubleshootScenario): string {
  switch (scenario) {
    case 'maven-compile':
      return '编译构建';
    case 'maven-test':
      return '测试验证';
    case 'git-clone':
      return '源码拉取';
    case 'npm-install':
      return '依赖安装';
    case 'artifact-upload':
      return '发布部署';
    case 'agent-offline':
      return '运行资源';
    default:
      return '通用排错';
  }
}

/** 列表「类型」：优先展示关联插件名称 */
export function getKnowledgeTypeLabel(record: {
  pluginName?: string;
  scenario: TroubleshootScenario;
}): string {
  return record.pluginName?.trim() || getScenarioCategoryLabel(record.scenario);
}

export function resolveKnowledgePlugin(pluginId?: string): PluginItem | undefined {
  if (!pluginId) return undefined;
  return PLUGINS.find((item) => item.id === pluginId);
}

export function mapPluginToTroubleshootScenario(plugin?: PluginItem): TroubleshootScenario {
  if (!plugin) return 'generic';
  switch (plugin.identifier) {
    case 'maven_build':
    case 'gradle_build':
    case 'go_build':
      return 'maven-compile';
    case 'unit_test':
      return 'maven-test';
    case 'npm_build':
      return 'npm-install';
    case 'artifact_promotion':
    case 'docker_image_build':
    case 'k8s_rollout':
      return 'artifact-upload';
    case 'shell_script':
    case 'python_script':
      return 'agent-offline';
    default:
      if (plugin.category === 'build') return 'maven-compile';
      if (plugin.category === 'test') return 'maven-test';
      if (plugin.category === 'deploy') return 'artifact-upload';
      return 'generic';
  }
}

export function inferPluginFromPipelineFailure(
  pipeline: { stages?: { jobs: { name: string; plugin?: string }[] }[] },
  failedJobName?: string,
): PluginItem | undefined {
  const jobs = pipeline.stages?.flatMap((stage) => stage.jobs) ?? [];
  const failedJob = failedJobName
    ? jobs.find((job) => job.name === failedJobName) ?? jobs.find((job) => failedJobName.includes(job.name))
    : undefined;

  if (failedJob?.plugin) {
    const byIdentifier = PLUGINS.find(
      (item) =>
        item.identifier === failedJob.plugin ||
        failedJob.plugin?.includes(item.identifier) ||
        item.identifier.includes(failedJob.plugin ?? ''),
    );
    if (byIdentifier) return byIdentifier;
  }

  const text = `${failedJobName ?? ''} ${failedJob?.name ?? ''}`.toLowerCase();
  return (
    PLUGINS.find((item) => text.includes(item.name.toLowerCase()) || text.includes(item.identifier.toLowerCase())) ??
    PLUGINS.find((item) => {
      if (/maven|编译|构建/.test(text) && item.identifier === 'maven_build') return true;
      if (/test|单测|用例/.test(text) && item.identifier === 'unit_test') return true;
      if (/npm|node/.test(text) && item.identifier === 'npm_build') return true;
      if (/docker|镜像/.test(text) && item.identifier === 'docker_image_build') return true;
      if (/k8s|部署|发布/.test(text) && item.identifier === 'k8s_rollout') return true;
      if (/agent|主机|shell/.test(text) && item.identifier === 'shell_script') return true;
      return false;
    })
  );
}

export function formatKnowledgeSourceLabel(record: {
  relatedPipelines?: { pipelineName: string; taskName: string }[];
  scenarioLabel: string;
}): string {
  const pipeline = record.relatedPipelines?.[0];
  if (pipeline) {
    return `${pipeline.taskName}（${pipeline.pipelineName}）`;
  }
  return record.scenarioLabel;
}

export function formatKnowledgePipelineLabel(ref: {
  pipelineName: string;
  taskName: string;
  runNumber: number;
}): string {
  return `${ref.pipelineName}（${ref.taskName}） #${ref.runNumber}`;
}

export function compileLogPatterns(patternStrings: string[]): RegExp[] {
  return patternStrings
    .map((source) => {
      try {
        return new RegExp(source, 'i');
      } catch {
        return null;
      }
    })
    .filter((pattern): pattern is RegExp => pattern !== null);
}

export function toTroubleshootKnowledgeItem(record: PipelineKnowledgeRecord): TroubleshootKnowledgeItem {
  return {
    id: record.id,
    scenario: record.scenario,
    scenarioLabel: record.scenarioLabel,
    status: record.status === 'rejected' ? 'rejected' : record.status,
    confidenceScore: record.confidenceScore,
    verifiedBySme: record.verifiedBySme,
    tags: record.tags,
    logPatterns: compileLogPatterns(record.logPatternStrings),
    intro: record.intro ?? `你好，AI 分析了你的「${record.scenarioLabel}」日志。`,
    oneLineDiagnosis: record.oneLineDiagnosis,
    goodNews: record.goodNews,
    rootCause: record.rootCause,
    fixGuide: record.fixGuide,
    quickVerify: record.quickVerify,
    errorQuickRef: record.errorQuickRef,
    pluginId: record.pluginId,
    pluginIdentifier: record.pluginIdentifier,
  };
}

export function extractAutoDiscoverSignature(logExcerpt: string): string {
  const errorLine =
    logExcerpt
      .split('\n')
      .find((line) => /\[ERROR\]|error:|failed|failure|cannot|denied/i.test(line))
      ?.trim()
      .slice(0, 120) ?? logExcerpt.trim().slice(0, 120);
  return errorLine || 'empty-log';
}
