import type { PluginRuntime } from '../data/mockPlugins';
export type PluginVersionStatus = 'unpublished' | 'reviewing' | 'rejected' | 'published';

export interface PluginVersionItem {
  id: string;
  pluginId: string;
  version: string;
  description: string;
  runtime: PluginRuntime;
  status: PluginVersionStatus;
  updatedAt: string;
  updatedBy: string;
  pipelineRefCount: number;
  templateRefCount: number;
}

export const PLUGIN_VERSION_RUNTIME_LABELS: Record<PluginRuntime, string> = {
  serverless: '函数计算引擎',
  k8s: 'K8s 集群',
  host: '主机',
};

export const PLUGIN_VERSION_STATUS_LABELS: Record<PluginVersionStatus, string> = {
  unpublished: '未发布',
  reviewing: '审核中',
  rejected: '驳回',
  published: '已发布',
};

/** 按插件 ID 索引的版本 Mock 数据 */
export const PLUGIN_VERSIONS: Record<string, PluginVersionItem[]> = {
  p1: [
    {
      id: 'v1-1',
      pluginId: 'p1',
      version: '2.4.1',
      description: '支持多模块 Maven 项目与私服依赖配置',
      runtime: 'k8s',
      status: 'published',
      updatedAt: '2026-06-10 14:32:08',
      updatedBy: '超管昵称',
      pipelineRefCount: 48,
      templateRefCount: 6,
    },
    {
      id: 'v1-2',
      pluginId: 'p1',
      version: '2.5.0',
      description: '新增并行模块编译能力',
      runtime: 'k8s',
      status: 'unpublished',
      updatedAt: '2026-06-15 09:18:26',
      updatedBy: '张三',
      pipelineRefCount: 0,
      templateRefCount: 0,
    },
    {
      id: 'v1-3',
      pluginId: 'p1',
      version: '2.3.0',
      description: '历史稳定版本',
      runtime: 'k8s',
      status: 'published',
      updatedAt: '2026-03-20 11:05:41',
      updatedBy: '超管昵称',
      pipelineRefCount: 12,
      templateRefCount: 2,
    },
  ],
  p3: [
    {
      id: 'v3-1',
      pluginId: 'p3',
      version: '1.8.2',
      description: '集成 SonarQube 质量门禁',
      runtime: 'k8s',
      status: 'published',
      updatedAt: '2026-06-05 16:40:12',
      updatedBy: '超管昵称',
      pipelineRefCount: 35,
      templateRefCount: 4,
    },
    {
      id: 'v3-2',
      pluginId: 'p3',
      version: '1.9.0',
      description: '支持多语言扫描参数配置',
      runtime: 'k8s',
      status: 'reviewing',
      updatedAt: '2026-06-14 10:22:33',
      updatedBy: '李四',
      pipelineRefCount: 0,
      templateRefCount: 0,
    },
  ],
  p12: [
    {
      id: 'v12-1',
      pluginId: 'p12',
      version: '0.9.0',
      description: '初始化创建',
      runtime: 'serverless',
      status: 'unpublished',
      updatedAt: '2026-06-15 15:30:00',
      updatedBy: '王五',
      pipelineRefCount: 0,
      templateRefCount: 0,
    },
    {
      id: 'v12-2',
      pluginId: 'p12',
      version: '0.8.0',
      description: '首版 npm 构建能力',
      runtime: 'serverless',
      status: 'rejected',
      updatedAt: '2026-06-10 09:15:18',
      updatedBy: '王五',
      pipelineRefCount: 0,
      templateRefCount: 0,
    },
  ],
};

/** 获取插件版本列表，无 Mock 时返回默认初始版本 */
export function getPluginVersions(pluginId: string): PluginVersionItem[] {
  if (PLUGIN_VERSIONS[pluginId]) {
    return PLUGIN_VERSIONS[pluginId].map((v) => ({ ...v }));
  }
  return [
    {
      id: `v-${pluginId}-default`,
      pluginId,
      version: '1.0.0',
      description: '初始化创建',
      runtime: 'serverless',
      status: 'unpublished',
      updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      updatedBy: '当前用户',
      pipelineRefCount: 0,
      templateRefCount: 0,
    },
  ];
}

/** 是否开启插件审核（Mock：部分企业开启；开启后已发布版本页展示下线提示） */
export const PLUGIN_AUDIT_ENABLED = true;
