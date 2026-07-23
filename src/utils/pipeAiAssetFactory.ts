import { PIPELINE_GROUPS } from '../data/mockPipelineGroups';
import type { PipelineItem } from '../data/mockPipelines';
import { savePluginDevConfig } from '../data/mockPluginDevConfig';
import type { PluginVersionItem } from '../data/mockPluginVersions';
import type { AiPipelineBlueprint } from './aiPipelineGenerator';
import {
  blueprintToDevConfig,
  createPluginItemFromBlueprint,
  type AiPluginBlueprint,
} from './aiPluginGenerator';
import { parseSourceInfoFromYaml, parseStagesFromYaml } from './pipelineYamlUtils';

export function buildPipelineItemFromBlueprint(
  blueprint: AiPipelineBlueprint,
  groupId = 'grp-walkthrough',
): PipelineItem {
  const group = PIPELINE_GROUPS.find((item) => item.id === groupId) ?? PIPELINE_GROUPS[1];
  const stages = parseStagesFromYaml(blueprint.yamlContent);
  const sourceInfo = parseSourceInfoFromYaml(blueprint.yamlContent);
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

  return {
    id: `pl-ai-${Date.now()}`,
    name: blueprint.pipelineName,
    groupId: group.id,
    groupName: group.name,
    tags: [],
    configMode: 'yaml',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    sourceRepo: sourceInfo || '-',
    sourceBranch: 'master',
    sourceInfo: sourceInfo || '-',
    stages,
    stageRunStatuses: [],
    triggerInfo: '手动触发',
    lastRunStatus: 'idle',
    lastRunTime: '-',
    endInfo: '-',
    isCreatedByMe: true,
    updatedAt: now,
    yamlContent: blueprint.yamlContent,
    version: '1.0.0',
  };
}

export function buildPluginBundleFromBlueprint(blueprint: AiPluginBlueprint) {
  const plugin = createPluginItemFromBlueprint(blueprint, 'osc-admin');
  const versionId = `v-${plugin.id}-${Date.now()}`;
  const version: PluginVersionItem = {
    id: versionId,
    pluginId: plugin.id,
    version: '1.0.0',
    description: blueprint.versionDescription || 'v1.0.0 AI 生成',
    runtime: blueprint.runtime,
    status: 'unpublished',
    updatedAt: plugin.updatedAt,
    updatedBy: '当前用户',
    pipelineRefCount: 0,
    templateRefCount: 0,
  };
  const devConfig = blueprintToDevConfig(versionId, version.version, blueprint);
  savePluginDevConfig(devConfig);
  return { plugin, version, devConfig };
}
