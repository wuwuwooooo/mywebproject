import type { SecurityLevel } from '../utils/securityClassification';

export interface PipelineGroup {
  id: string;
  name: string;
  count: number;
  /** 0904迭代：分组密级（绝密/机密/秘密/内部/非密） */
  securityClassification?: SecurityLevel;
}

/** 简洁扁平结构，交给列表页/筛选使用 */
export const PIPELINE_GROUPS: PipelineGroup[] = [
  { id: 'grp-pipe', name: 'Pipe项目', count: 3, securityClassification: 'jimi' },
  { id: 'grp-walkthrough', name: 'pipe产品走查_备用空间', count: 8, securityClassification: 'jimi' },
  { id: 'grp-osc', name: 'osc全局_共享', count: 3, securityClassification: 'jimi' },
  { id: 'grp-yaml', name: 'YAML', count: 2, securityClassification: 'mimi' },
  { id: 'grp-dev', name: '研发一组', count: 2, securityClassification: 'neibu' },
  { id: 'grp-ops', name: '运维组', count: 1, securityClassification: 'feimi' },
];

/* -------------------------------------------------------------------------- */
/*                           流水线分组管理页 树形数据                          */
/* -------------------------------------------------------------------------- */

export interface PipelineGroupTreeNode extends PipelineGroup {
  parentId?: string;
  childIds?: string[];
  retentionYears?: number;
  description?: string;
}

/** 分组管理页使用的树形演示数据（用于 0904 迭代目标页原型） */
export const PIPELINE_GROUP_TREE: PipelineGroupTreeNode[] = [
  {
    id: 'grp-root-walkthrough',
    name: 'pipe产品走查_备用空间',
    count: 0,
    securityClassification: 'jimi',
    retentionYears: 3,
    description: '用于产品走查评审的备用空间',
    childIds: ['grp-walkthrough-cli'],
  },
  {
    id: 'grp-walkthrough-cli',
    parentId: 'grp-root-walkthrough',
    name: 'pipe-cli',
    count: 15,
    securityClassification: 'jimi',
    retentionYears: 5,
    description: '命令行工具相关流水线，包含 5 个前端流水线、4 个管理后台流水线、3 个测试流水线',
    childIds: [
      'grp-walkthrough-cli-1',
      'grp-walkthrough-cli-2',
      'grp-walkthrough-cli-3',
    ],
  },
  {
    id: 'grp-walkthrough-cli-1',
    parentId: 'grp-walkthrough-cli',
    name: 'pipe-cli1',
    count: 5,
    securityClassification: 'mimi',
  },
  {
    id: 'grp-walkthrough-cli-2',
    parentId: 'grp-walkthrough-cli',
    name: 'wzy的分组',
    count: 4,
    securityClassification: 'neibu',
  },
  {
    id: 'grp-walkthrough-cli-3',
    parentId: 'grp-walkthrough-cli',
    name: '测试空间07',
    count: 3,
    securityClassification: 'mimi',
    childIds: ['grp-walkthrough-cli-3-ops'],
  },
  {
    id: 'grp-walkthrough-cli-3-ops',
    parentId: 'grp-walkthrough-cli-3',
    name: '运维-测试',
    count: 2,
    securityClassification: 'neibu',
  },

  /** 按密级命名的演示分组（高保真原型展示） */
  { id: 'grp-绝密', name: '绝密分组', count: 0, securityClassification: 'juemi' },
  { id: 'grp-机密', name: '机密分组', count: 0, securityClassification: 'jimi' },
  { id: 'grp-秘密', name: '秘密分组', count: 0, securityClassification: 'mimi' },
  { id: 'grp-内部', name: '内部分组', count: 0, securityClassification: 'neibu' },
  { id: 'grp-非密', name: '非密分组', count: 0, securityClassification: 'feimi' },

  { id: 'grp-pipe', name: 'Pipe项目', count: 3, securityClassification: 'jimi' },
  { id: 'grp-osc', name: 'osc全局_共享', count: 3, securityClassification: 'jimi' },
  { id: 'grp-yaml', name: 'YAML', count: 2, securityClassification: 'mimi' },
  { id: 'grp-dev', name: '研发一组', count: 2, securityClassification: 'neibu' },
  { id: 'grp-ops', name: '运维组', count: 1, securityClassification: 'feimi' },
  /** 敏感分组示例：生产发布走完全自定义授权（打断继承链） */
  { id: 'grp-prod-release', name: '生产发布', count: 4, securityClassification: 'juemi' },
];

export type PipelineListTab = 'all' | 'created' | 'favorite' | string;

export const PIPELINE_LIST_TABS: { key: PipelineListTab; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'created', label: '我创建的' },
  { key: 'favorite', label: '我收藏的' },
  { key: 'osc全局_共享', label: 'osc全局_共享' },
  { key: 'YAML', label: 'YAML' },
];
