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
      description: '支持多模块并行编译；表单新增选择器组件，选项支持手动录入与调用接口获取',
      runtime: 'k8s',
      status: 'unpublished',
      updatedAt: '2026-09-15 17:40:12',
      updatedBy: '当前用户',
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
  /* 本期新增：人工审批组件支持自定义审批弹窗内容 */
  p13: [
    {
      id: 'v13-1',
      pluginId: 'p13',
      version: '1.2.0',
      description: '支持自定义审批弹窗内容：可勾选上游产出中通过手工测试的镜像后晋级',
      runtime: 'k8s',
      status: 'unpublished',
      updatedAt: '2026-09-15 10:20:36',
      updatedBy: 'osc-admin',
      pipelineRefCount: 12,
      templateRefCount: 2,
    },
  ],
  p10: [
    {
      id: 'v10-1',
      pluginId: 'p10',
      version: '1.1.0',
      description: '支持自定义审批弹窗内容：审批人可指定发布窗口并登记变更单号',
      runtime: 'serverless',
      status: 'unpublished',
      updatedAt: '2026-09-15 10:12:04',
      updatedBy: 'osc-admin',
      pipelineRefCount: 26,
      templateRefCount: 4,
    },
  ],
  /* 本期新增：镜像发布审批（与流水线运行页「执行中选择镜像」人工卡位弹窗对应） */
  p16: [
    {
      id: 'v16-1',
      pluginId: 'p16',
      version: '1.1.0',
      description: '支持生产发布前人工审批：审批人从上游产出镜像列表中选择本次发布镜像，并指定目标集群与发布窗口',
      runtime: 'k8s',
      status: 'unpublished',
      updatedAt: '2026-09-18 11:30:05',
      updatedBy: 'osc-admin',
      pipelineRefCount: 9,
      templateRefCount: 2,
    },
  ],
  /* 本期新增：制品晋级卡位（贴合方案文档的人工审批卡位 demo，审批弹窗选择器引用上游镜像参数 imagelist） */
  p17: [
    {
      id: 'v17-1',
      pluginId: 'p17',
      version: '1.0.0',
      description: '制品晋级卡位：人工审批弹窗内选择器引用上游镜像参数 imagelist，审批后晋级到生产制品库',
      runtime: 'k8s',
      status: 'unpublished',
      updatedAt: '2026-09-22 14:00:00',
      updatedBy: 'osc-admin',
      pipelineRefCount: 0,
      templateRefCount: 0,
    },
  ],
  /* iPipe-16645：触发流水线。内置插件，正式版已发布，编排侧可直接选用 */
  p18: [
    {
      id: 'v18-1',
      pluginId: 'p18',
      version: '1.0.0',
      description: '触发指定流水线并传递触发参数；参数值支持引用本流水线变量',
      runtime: 'serverless',
      status: 'published',
      updatedAt: '2026-11-11 10:00:00',
      updatedBy: 'osc-admin',
      pipelineRefCount: 2,
      templateRefCount: 0,
    },
  ],
  /* Rancher 对接：osc helm 部署。企业内置、已上线，编排侧可直接选用 */
  p19: [
    {
      id: 'v19-1',
      pluginId: 'p19',
      version: '1.0.0',
      description: '把代码源目录里的 Helm Chart 部署到所选 Rancher 集群，按所选凭证托管的身份执行',
      runtime: 'k8s',
      status: 'published',
      updatedAt: '2026-12-01 10:00:00',
      updatedBy: 'osc-admin',
      pipelineRefCount: 1,
      templateRefCount: 0,
    },
  ],
  /* Rancher 对接：osc k8s 部署 */
  p20: [
    {
      id: 'v20-1',
      pluginId: 'p20',
      version: '1.0.0',
      description: '新建或更新所选 Rancher 集群里的工作负载，按所选凭证托管的身份执行',
      runtime: 'k8s',
      status: 'published',
      updatedAt: '2026-12-01 10:00:00',
      updatedBy: 'osc-admin',
      pipelineRefCount: 1,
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

/** 是否开启插件审核改由「产品配置 → 系统设置 → 通用配置 → 插件审核策略」决定，
 *  见 data/pluginAuditPolicy.ts 与 utils/pluginAuditPolicyStore.ts（默认：发布前需要审核）。 */
