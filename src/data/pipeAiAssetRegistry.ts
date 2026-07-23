import type { PipelineItem } from './mockPipelines';
import { PIPELINES } from './mockPipelines';
import type { PluginItem } from './mockPlugins';
import type { PluginVersionItem } from './mockPluginVersions';
import { parseSourceInfoFromYaml, parseStagesFromYaml } from '../utils/pipelineYamlUtils';

export interface PipeAiCreatedPluginBundle {
  plugin: PluginItem;
  version: PluginVersionItem;
}

export interface PipeAiPipelineVersionRecord {
  id: string;
  pipelineId: string;
  version: string;
  yamlContent: string;
  summary: string;
  createdAt: string;
}

type Listener = () => void;

const listeners = new Set<Listener>();
const pipelines: PipelineItem[] = [];
const plugins: PipeAiCreatedPluginBundle[] = [];
const pipelineVersions: PipeAiPipelineVersionRecord[] = [];

function notify() {
  listeners.forEach((listener) => listener());
}

function nowText() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

export function bumpPipelineVersion(version = '1.0.0'): string {
  const parts = version.split('.').map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return '1.0.1';
  parts[2] += 1;
  return parts.join('.');
}

export function subscribePipeAiAssets(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function registerPipeAiPipeline(pipeline: PipelineItem): void {
  if (pipelines.some((item) => item.id === pipeline.id)) return;
  const withVersion: PipelineItem = {
    ...pipeline,
    version: pipeline.version ?? '1.0.0',
  };
  pipelines.unshift(withVersion);
  pipelineVersions.unshift({
    id: `pv-${withVersion.id}-1.0.0`,
    pipelineId: withVersion.id,
    version: withVersion.version ?? '1.0.0',
    yamlContent: withVersion.yamlContent ?? '',
    summary: '初始版本',
    createdAt: withVersion.updatedAt,
  });
  notify();
}

export function registerPipeAiPlugin(bundle: PipeAiCreatedPluginBundle): void {
  if (plugins.some((item) => item.plugin.id === bundle.plugin.id)) return;
  plugins.unshift(bundle);
  notify();
}

export function getPipeAiPipelines(): PipelineItem[] {
  return [...pipelines];
}

export function getPipeAiPlugins(): PipeAiCreatedPluginBundle[] {
  return [...plugins];
}

export function getPipeAiPluginIdentifiers(): string[] {
  return plugins.map((item) => item.plugin.identifier);
}

export function getPipeAiPluginBundle(pluginId: string): PipeAiCreatedPluginBundle | undefined {
  return plugins.find((item) => item.plugin.id === pluginId);
}

export function getPipeAiPipeline(pipelineId: string): PipelineItem | undefined {
  return pipelines.find((item) => item.id === pipelineId);
}

/** 合并 Mock 列表与 AI 创建列表，供检索 */
export function getAllPipelinesForAi(): PipelineItem[] {
  const aiIds = new Set(pipelines.map((item) => item.id));
  return [...pipelines, ...PIPELINES.filter((item) => !aiIds.has(item.id))];
}

export function ensurePipeAiPipelineTracked(pipeline: PipelineItem): PipelineItem {
  const existing = getPipeAiPipeline(pipeline.id);
  if (existing) return existing;
  const tracked: PipelineItem = {
    ...pipeline,
    version: pipeline.version ?? '1.0.0',
    yamlContent: pipeline.yamlContent,
  };
  pipelines.unshift(tracked);
  pipelineVersions.unshift({
    id: `pv-${tracked.id}-${tracked.version}`,
    pipelineId: tracked.id,
    version: tracked.version ?? '1.0.0',
    yamlContent: tracked.yamlContent ?? '',
    summary: '导入版本',
    createdAt: tracked.updatedAt,
  });
  notify();
  return tracked;
}

/** 应用修改：保存为新版本，不覆盖旧版本记录 */
export function applyPipeAiPipelineNewVersion(
  pipelineId: string,
  yamlContent: string,
  summary: string,
  pipelineName?: string,
): PipelineItem | null {
  const current = getPipeAiPipeline(pipelineId);
  if (!current) return null;

  const nextVersion = bumpPipelineVersion(current.version ?? '1.0.0');
  const stages = parseStagesFromYaml(yamlContent);
  const sourceInfo = parseSourceInfoFromYaml(yamlContent);
  const updated: PipelineItem = {
    ...current,
    name: pipelineName?.trim() || current.name,
    yamlContent,
    stages,
    sourceInfo: sourceInfo || current.sourceInfo,
    version: nextVersion,
    updatedAt: nowText(),
  };

  const idx = pipelines.findIndex((item) => item.id === pipelineId);
  if (idx >= 0) pipelines[idx] = updated;

  pipelineVersions.unshift({
    id: `pv-${pipelineId}-${nextVersion}-${Date.now()}`,
    pipelineId,
    version: nextVersion,
    yamlContent,
    summary,
    createdAt: updated.updatedAt,
  });
  notify();
  return updated;
}

export function getPipeAiPipelineVersions(pipelineId: string): PipeAiPipelineVersionRecord[] {
  return pipelineVersions.filter((item) => item.pipelineId === pipelineId);
}

export function peekNextPipelineVersion(pipelineId: string): string {
  const current = getPipeAiPipeline(pipelineId);
  return bumpPipelineVersion(current?.version ?? '1.0.0');
}
