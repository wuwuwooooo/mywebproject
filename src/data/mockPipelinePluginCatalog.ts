import { PLUGINS, type PluginItem } from './mockPlugins';
import { getPluginVersions, type PluginVersionItem } from './mockPluginVersions';
import { getPluginDevConfig, type PluginFormComponent } from './mockPluginDevConfig';
import type { TaskIconKey } from './mockPipelineOrchestration';
import {
  canSelectPluginVersion,
  isPluginVersionTestMode,
} from '../utils/pluginPermissionUtils';

export type PipelinePluginCategoryKey = 'security' | 'test' | 'build' | 'deploy' | 'tool';

export interface PipelinePluginCatalogItem {
  id: string;
  name: string;
  description: string;
  category: PipelinePluginCategoryKey;
  identifier: string;
  iconColor: string;
  iconText: string;
  yamlExample: string;
  /** 调试态：版本未发布或插件未上线，仅开发者可见，名称后展示「测试」 */
  isTest?: boolean;
  pluginId?: string;
  versionId?: string;
  version?: string;
}

export const PIPELINE_PLUGIN_CATEGORIES: { key: PipelinePluginCategoryKey; label: string }[] = [
  { key: 'security', label: '代码扫描' },
  { key: 'test', label: '单元测试' },
  { key: 'build', label: '编译构建' },
  { key: 'deploy', label: '发布部署' },
  { key: 'tool', label: '工具' },
];

const scanDesc = '基于 Gitee Scan 的代码扫描，快速检测源码规范';

/** 内置扫描类等静态插件（视为已上线正式版） */
export const PIPELINE_PLUGIN_CATALOG: PipelinePluginCatalogItem[] = [
  { id: 'scan-java', name: 'Java 代码扫描', description: scanDesc, category: 'security', identifier: 'JAVA_SCAN', iconColor: '#e76f00', iconText: 'Java', yamlExample: 'JAVA_SCAN_1:\n  plugin: JAVA_SCAN@v1.0\n  name: Java 代码扫描' },
  { id: 'scan-android', name: 'Android 代码扫描', description: scanDesc, category: 'security', identifier: 'ANDROID_SCAN', iconColor: '#3ddc84', iconText: 'And', yamlExample: 'ANDROID_SCAN_1:\n  plugin: ANDROID_SCAN@v1.0\n  name: Android 代码扫描' },
  { id: 'scan-cobol', name: 'Cobol 代码扫描', description: scanDesc, category: 'security', identifier: 'COBOL_SCAN', iconColor: '#005ca5', iconText: 'Cob', yamlExample: 'COBOL_SCAN_1:\n  plugin: COBOL_SCAN@v1.0\n  name: Cobol 代码扫描' },
  { id: 'scan-css', name: 'CSS 代码扫描', description: scanDesc, category: 'security', identifier: 'CSS_SCAN', iconColor: '#264de4', iconText: 'CSS', yamlExample: 'CSS_SCAN_1:\n  plugin: CSS_SCAN@v1.0\n  name: CSS 代码扫描' },
  { id: 'scan-dart', name: 'Dart 代码扫描', description: scanDesc, category: 'security', identifier: 'DART_SCAN', iconColor: '#0175c2', iconText: 'Drt', yamlExample: 'DART_SCAN_1:\n  plugin: DART_SCAN@v1.0\n  name: Dart 代码扫描' },
  { id: 'scan-go', name: 'Golang 代码扫描', description: scanDesc, category: 'security', identifier: 'GOLANG_SCAN', iconColor: '#00add8', iconText: 'Go', yamlExample: 'GOLANG_SCAN_1:\n  plugin: GOLANG_SCAN@v1.0\n  name: Golang 代码扫描' },
  { id: 'scan-html', name: 'HTML 代码扫描', description: scanDesc, category: 'security', identifier: 'HTML_SCAN', iconColor: '#e44d26', iconText: 'Htm', yamlExample: 'HTML_SCAN_1:\n  plugin: HTML_SCAN@v1.0\n  name: HTML 代码扫描' },
  { id: 'scan-js', name: 'JavaScript 代码扫描', description: scanDesc, category: 'security', identifier: 'JS_SCAN', iconColor: '#f7df1e', iconText: 'JS', yamlExample: 'JS_SCAN_1:\n  plugin: JS_SCAN@v1.0\n  name: JavaScript 代码扫描' },
  { id: 'scan-kotlin', name: 'Kotlin 代码扫描', description: scanDesc, category: 'security', identifier: 'KOTLIN_SCAN', iconColor: '#7f52ff', iconText: 'Kot', yamlExample: 'KOTLIN_SCAN_1:\n  plugin: KOTLIN_SCAN@v1.0\n  name: Kotlin 代码扫描' },
  { id: 'scan-node', name: 'NodeJs 代码扫描', description: scanDesc, category: 'security', identifier: 'NODE_SCAN', iconColor: '#68a063', iconText: 'Nod', yamlExample: 'NODE_SCAN_1:\n  plugin: NODE_SCAN@v1.0\n  name: NodeJs 代码扫描' },
  { id: 'scan-objc', name: 'Object-c 代码扫描', description: scanDesc, category: 'security', identifier: 'OBJC_SCAN', iconColor: '#4381ff', iconText: 'Obj', yamlExample: 'OBJC_SCAN_1:\n  plugin: OBJC_SCAN@v1.0\n  name: Object-c 代码扫描' },
  { id: 'scan-php', name: 'PHP 代码扫描', description: scanDesc, category: 'security', identifier: 'PHP_SCAN', iconColor: '#777bb4', iconText: 'PHP', yamlExample: 'PHP_SCAN_1:\n  plugin: PHP_SCAN@v1.0\n  name: PHP 代码扫描' },
  { id: 'test-unit', name: '单元测试', description: '运行 JUnit / pytest 等单元测试', category: 'test', identifier: 'unit_test', iconColor: '#52c41a', iconText: '单测', yamlExample: 'unit_test_1:\n  plugin: unit_test@v1.0\n  name: 单元测试' },
  { id: 'tool-host', name: '主机命令执行', description: '支持使用主机执行 shell、bat、powershell 脚本', category: 'tool', identifier: 'HOST_SCRIPT', iconColor: '#595959', iconText: 'Host', yamlExample: 'HOST_SCRIPT_1:\n  plugin: HOST_SCRIPT\n  name: 主机命令执行\n  language: shell\n  os: Linux\n  command: |\n    echo hello' },
];

function mapPluginCategory(category: PluginItem['category']): PipelinePluginCategoryKey {
  return category;
}

function buildYamlExample(plugin: PluginItem, version: PluginVersionItem): string {
  const jobKey = `${plugin.identifier.replace(/[^a-zA-Z0-9_]/g, '_')}_1`;
  return `${jobKey}:\n  plugin: ${plugin.identifier}@v${version.version}\n  name: ${plugin.name}`;
}

function toCatalogItem(
  plugin: PluginItem,
  version: PluginVersionItem,
  isTest: boolean,
): PipelinePluginCatalogItem {
  return {
    id: `${plugin.id}-${version.id}`,
    name: plugin.name,
    description: version.description || plugin.description,
    category: mapPluginCategory(plugin.category),
    identifier: plugin.identifier,
    iconColor: plugin.iconColor,
    iconText: plugin.iconText,
    yamlExample: buildYamlExample(plugin, version),
    isTest,
    pluginId: plugin.id,
    versionId: version.id,
    version: version.version,
  };
}

/**
 * 编排页可选插件列表：
 * - 静态内置插件（正式）
 * - 开放平台插件版本：正式可用或开发者调试（未上线 / 未发布 → isTest）
 */
export function listOrchestrationPlugins(
  plugins: PluginItem[] = PLUGINS,
): PipelinePluginCatalogItem[] {
  const fromOpenPlatform: PipelinePluginCatalogItem[] = [];
  const seenIdentifiers = new Set(PIPELINE_PLUGIN_CATALOG.map((p) => p.identifier));

  plugins.forEach((plugin) => {
    const versions = getPluginVersions(plugin.id);
    versions.forEach((version) => {
      if (!canSelectPluginVersion(plugin, version)) return;
      const isTest = isPluginVersionTestMode(plugin, version);
      // 正式版优先覆盖同 identifier 的静态占位（如 Maven / Docker）
      if (!isTest) {
        seenIdentifiers.add(plugin.identifier);
      }
      fromOpenPlatform.push(toCatalogItem(plugin, version, isTest));
    });
  });

  const staticItems = PIPELINE_PLUGIN_CATALOG.filter((p) => !seenIdentifiers.has(p.identifier));

  return [...fromOpenPlatform, ...staticItems];
}

/**
 * 取某个插件版本的表单定义。
 *
 * 这是「插件即任务模板」的落点：使用者在编排页选中插件后，
 * 任务配置表单完全由这份 `configComponents` 渲染，平台不写死任何插件字段。
 *
 * 静态内置插件（没有 pluginId / versionId）没有开放平台表单定义，返回空数组，
 * 此时任务面板退化为「基础信息 + 通用字段」。
 */
export function getPluginConfigComponents(
  item: Pick<PipelinePluginCatalogItem, 'pluginId' | 'versionId' | 'version' | 'description'>,
): PluginFormComponent[] {
  if (!item.pluginId || !item.versionId) return [];

  const plugin = PLUGINS.find((p) => p.id === item.pluginId);
  const version = getPluginVersions(item.pluginId).find((v) => v.id === item.versionId);
  if (!plugin || !version) return [];

  const config = getPluginDevConfig(
    version.id,
    version.version,
    version.description,
    version.runtime,
  );
  return config.configComponents;
}

/** 插件分类 → 任务卡图标 key */
export function toTaskIconKey(category: PipelinePluginCategoryKey): TaskIconKey {
  switch (category) {
    case 'build':
      return 'build';
    case 'test':
      return 'test';
    case 'security':
      return 'scan';
    case 'deploy':
      return 'deploy';
    default:
      return 'build';
  }
}

/**
 * 按 `identifier` + 版本号反查插件清单条目。
 *
 * YAML 里只留了 `plugin: maven_build@v2.5.0`，没有开放平台的 pluginId / versionId。
 * 从 YAML 切回图形化时，要靠这个反查把任务重新挂回插件，
 * 否则任务面板拿不到 `configComponents`，插件表单会整块消失。
 *
 * 版本号为空时退化为「取该标识下的第一个可选项」，
 * 兼容手写 YAML 只写 `plugin: maven_build` 的情况。
 */
export function findPluginByIdentifier(
  identifier: string,
  version?: string,
): PipelinePluginCatalogItem | undefined {
  if (!identifier.trim()) return undefined;
  const bare = identifier.split('@')[0].trim().toLowerCase();
  const wantedVersion = (version ?? '').replace(/^v/i, '').trim();

  const candidates = listOrchestrationPlugins().filter(
    (p) => p.identifier.toLowerCase() === bare && p.pluginId && p.versionId,
  );
  if (candidates.length === 0) return undefined;
  if (!wantedVersion) return candidates[0];

  return (
    candidates.find((p) => (p.version ?? '').replace(/^v/i, '') === wantedVersion) ??
    candidates[0]
  );
}
