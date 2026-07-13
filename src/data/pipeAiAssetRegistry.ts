import type { PipelineItem } from './mockPipelines';
import type { PluginItem } from './mockPlugins';
import type { PluginVersionItem } from './mockPluginVersions';

export interface PipeAiCreatedPluginBundle {
  plugin: PluginItem;
  version: PluginVersionItem;
}

type Listener = () => void;

const listeners = new Set<Listener>();
const pipelines: PipelineItem[] = [];
const plugins: PipeAiCreatedPluginBundle[] = [];

function notify() {
  listeners.forEach((listener) => listener());
}

export function subscribePipeAiAssets(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function registerPipeAiPipeline(pipeline: PipelineItem): void {
  if (pipelines.some((item) => item.id === pipeline.id)) return;
  pipelines.unshift(pipeline);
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
