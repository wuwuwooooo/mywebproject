import type { PipeAiPipelineEditRequest, PipeAiPluginEditRequest } from '../data/pipeAiNavigation';

const PIPELINE_NAV = 'pipeline';
const SETTINGS_NAV = 'settings';
const PLUGIN_PLATFORM_MENU = 'plugin-platform';

function appBaseUrl(): string {
  if (typeof window === 'undefined') return '/';
  return `${window.location.origin}${window.location.pathname}`;
}

export function buildPipelineEditUrl(pipelineId: string): string {
  const url = new URL(appBaseUrl());
  url.searchParams.set('nav', PIPELINE_NAV);
  url.searchParams.set('pipelineId', pipelineId);
  return url.toString();
}

export function buildPluginEditUrl(pluginId: string, versionId: string): string {
  const url = new URL(appBaseUrl());
  url.searchParams.set('nav', SETTINGS_NAV);
  url.searchParams.set('settingsMenu', PLUGIN_PLATFORM_MENU);
  url.searchParams.set('pluginId', pluginId);
  url.searchParams.set('versionId', versionId);
  return url.toString();
}

export function parsePipeAiDeepLink(search: string): {
  nav?: string;
  settingsMenu?: string;
  pipelineEdit?: PipeAiPipelineEditRequest;
  pluginEdit?: PipeAiPluginEditRequest;
} {
  const params = new URLSearchParams(search);
  const nav = params.get('nav') ?? undefined;
  const settingsMenu = params.get('settingsMenu') ?? undefined;
  const pipelineId = params.get('pipelineId');
  const pluginId = params.get('pluginId');
  const versionId = params.get('versionId');

  return {
    nav: nav ?? undefined,
    settingsMenu: settingsMenu ?? undefined,
    pipelineEdit: pipelineId ? { pipelineId } : undefined,
    pluginEdit: pluginId && versionId ? { pluginId, versionId } : undefined,
  };
}

export function readPipeAiDeepLinkFromLocation(): ReturnType<typeof parsePipeAiDeepLink> {
  if (typeof window === 'undefined') return {};
  return parsePipeAiDeepLink(window.location.search);
}
