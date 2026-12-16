import type { PluginItem } from '../data/mockPlugins';
import type { PluginVersionItem } from '../data/mockPluginVersions';
import { CURRENT_USER } from '../data/mockCurrentUser';
import { getPluginVersions } from '../data/mockPluginVersions';
import { getPluginDevConfig, savePluginDevConfig } from '../data/mockPluginDevConfig';
import { createDefaultPermissionConfig } from './pluginPermissionUtils';

export interface PluginCopyResult {
  plugin: PluginItem;
  versions: PluginVersionItem[];
}

function nowStr() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * 复制插件 —— 系统预置插件唯一「继承平台能力」的正路。
 *
 * 系统预置插件本体不允许改基础信息、版本内容、管理权限，企业想改就只能复制一份；
 * 复制出来的**一律是企业自建**（`isBuiltIn: false`），否则复制毫无意义：
 * 副本若仍是系统预置，照样什么都改不了。
 *
 * 几处刻意的处理：
 * - 标识顺延（`_copy` → `_copy2`…）：标识企业内唯一，直接沿用会撞车；
 * - 版本全部落为**未发布**：发布状态属于原插件的运维事实，不该被副本继承，
 *   否则副本一出生就在编排侧可选，等于绕过上线流程；
 * - 引用数清零：副本还没被任何流水线 / 模板引用；
 * - 开发配置逐版本带过来：只复制版本号不复制配置，副本点进去是空壳；
 * - 使用权限回落默认（非公开，仅当前用户有管理权限）：副本面向谁用要重新决定，
 *   直接继承原插件的公开范围容易把内部插件意外扩散出去。
 */
export function buildPluginCopy(
  source: PluginItem,
  takenIdentifiers: string[],
  /** 源插件的当前版本列表：详情页里可能刚新建/发布过，不能用 mock 常量兜底 */
  sourceVersions: PluginVersionItem[] = getPluginVersions(source.id),
): PluginCopyResult {
  const now = nowStr();
  const pluginId = `p_copy_${Date.now()}`;

  let identifier = `${source.identifier}_copy`;
  let suffix = 2;
  while (takenIdentifiers.includes(identifier)) {
    identifier = `${source.identifier}_copy${suffix}`;
    suffix += 1;
  }

  const permissionConfig = createDefaultPermissionConfig(CURRENT_USER.name);

  const plugin: PluginItem = {
    ...source,
    id: pluginId,
    name: `${source.name} 副本`,
    identifier,
    status: 'offline',
    permission: permissionConfig.usage.visibility,
    permissionConfig,
    developer: CURRENT_USER.name,
    createdAt: now,
    updatedAt: now,
    isBuiltIn: false,
  };

  const versions: PluginVersionItem[] = sourceVersions.map((version, index) => {
    const versionId = `v-${pluginId}-${index + 1}`;
    const sourceConfig = getPluginDevConfig(
      version.id,
      version.version,
      version.description,
      version.runtime,
    );
    savePluginDevConfig({ ...sourceConfig, versionId });
    return {
      id: versionId,
      pluginId,
      version: version.version,
      description: version.description,
      runtime: version.runtime,
      status: 'unpublished',
      updatedAt: now,
      updatedBy: CURRENT_USER.name,
      pipelineRefCount: 0,
      templateRefCount: 0,
    };
  });

  return { plugin, versions };
}
