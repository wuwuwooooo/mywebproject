/** YAML 编排首期已接入、可直接引用的插件标识（归一化后） */
export const SUPPORTED_PIPELINE_PLUGIN_IDS = new Set([
  'JAVA_MAVEN',
  'MAVEN_UNIT_TEST',
  'NPM_BUILD',
  'BUG_BYE_JAVA',
  'BUG_BYE_JS',
  'IMAGE_BUILD',
  'K8S_DEPLOY',
  'HOST_SCRIPT',
  'HOST_COMPILATION',
]);

/** 归一化插件标识：去掉 _system@ 前缀与版本号，统一大写与下划线 */
export function normalizePluginId(plugin: string): string {
  return plugin
    .replace(/^_system@/i, '')
    .split('@')[0]
    .replace(/-/g, '_')
    .toUpperCase();
}

export function isPipelinePluginSupported(plugin: string): boolean {
  return SUPPORTED_PIPELINE_PLUGIN_IDS.has(normalizePluginId(plugin));
}
