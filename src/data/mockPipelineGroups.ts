import type { SecurityLevel } from '../utils/securityClassification';
import { PIPELINES } from './mockPipelines';

export interface PipelineGroup {
  id: string;
  name: string;
  count: number;
  /** 0904迭代：分组密级（绝密/机密/秘密/内部/非密） */
  securityClassification?: SecurityLevel;
}

/**
 * 分组下真实存在的流水线数量。
 *
 * 计数一律由流水线数据算出来，不在分组表里手写：手写的数字和左栏点进去
 * 实际列出的行数一旦不一致（曾出现「走查分组写 8、点进去 0 条」），
 * 用户看到的就是「分组里有东西但列表是空的」，比不显示数字更难排查。
 */
const realGroupCounts: Record<string, number> = PIPELINES.reduce<Record<string, number>>(
  (acc, pipeline) => {
    acc[pipeline.groupId] = (acc[pipeline.groupId] ?? 0) + 1;
    return acc;
  },
  {},
);

/** 扁平分组的骨架：数量统一由 realGroupCounts 填充 */
const FLAT_GROUP_SKELETON: Omit<PipelineGroup, 'count'>[] = [
  { id: 'grp-pipe', name: 'Pipe项目', securityClassification: 'jimi' },
  { id: 'grp-walkthrough', name: 'pipe产品走查_备用空间', securityClassification: 'jimi' },
  { id: 'grp-osc', name: 'osc全局_共享', securityClassification: 'jimi' },
  { id: 'grp-yaml', name: 'YAML', securityClassification: 'mimi' },
  { id: 'grp-dev', name: '研发一组', securityClassification: 'neibu' },
  { id: 'grp-ops', name: '运维组', securityClassification: 'feimi' },
];

/** 简洁扁平结构，交给列表页/筛选使用 */
export const PIPELINE_GROUPS: PipelineGroup[] = FLAT_GROUP_SKELETON.map((group) => ({
  ...group,
  count: realGroupCounts[group.id] ?? 0,
}));

/* -------------------------------------------------------------------------- */
/*                           流水线分组管理页 树形数据                          */
/* -------------------------------------------------------------------------- */

export interface PipelineGroupTreeNode extends PipelineGroup {
  parentId?: string;
  childIds?: string[];
  retentionYears?: number;
  description?: string;
}

/**
 * 分组管理页使用的树形演示数据（用于 0904 迭代目标页原型）。
 *
 * 两条硬口径：
 * 1. 顶层节点 id 必须与流水线记录上的 `groupId` 同一个值。左栏点分组是按 `groupId`
 *    过滤列表的，写成两个 id（曾出现 root 用 `grp-root-walkthrough`、流水线用
 *    `grp-walkthrough`）会让该分组永远列出 0 条。
 * 2. `count` 一律取 realGroupCounts，不手写。左栏的徽章是「自身 + 子分组」汇总，
 *    子分组若写占位数字（15 / 5 / 4），顶层就会显示成 6 + 15 = 21，
 *    而点进去只有 6 行 —— 数字必须先可信，徽章才有意义。
 */
export const PIPELINE_GROUP_TREE: PipelineGroupTreeNode[] = [
  {
    id: 'grp-walkthrough',
    name: 'pipe产品走查_备用空间',
    count: realGroupCounts['grp-walkthrough'] ?? 0,
    securityClassification: 'jimi',
    retentionYears: 3,
    description: '用于产品走查评审的备用空间',
    childIds: ['grp-walkthrough-cli'],
  },
  {
    id: 'grp-walkthrough-cli',
    parentId: 'grp-walkthrough',
    name: 'pipe-cli',
    count: 0,
    securityClassification: 'jimi',
    retentionYears: 5,
    description: '命令行工具相关的流水线分组（演示层级，暂未挂流水线）',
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
    count: 0,
    securityClassification: 'mimi',
  },
  {
    id: 'grp-walkthrough-cli-2',
    parentId: 'grp-walkthrough-cli',
    name: 'wzy的分组',
    count: 0,
    securityClassification: 'neibu',
  },
  {
    id: 'grp-walkthrough-cli-3',
    parentId: 'grp-walkthrough-cli',
    name: '测试空间07',
    count: 0,
    securityClassification: 'mimi',
    childIds: ['grp-walkthrough-cli-3-ops'],
  },
  {
    id: 'grp-walkthrough-cli-3-ops',
    parentId: 'grp-walkthrough-cli-3',
    name: '运维-测试',
    count: 0,
    securityClassification: 'neibu',
  },

  /** 按密级命名的演示分组（高保真原型展示，无流水线） */
  { id: 'grp-绝密', name: '绝密分组', count: 0, securityClassification: 'juemi' },
  { id: 'grp-机密', name: '机密分组', count: 0, securityClassification: 'jimi' },
  { id: 'grp-秘密', name: '秘密分组', count: 0, securityClassification: 'mimi' },
  { id: 'grp-内部', name: '内部分组', count: 0, securityClassification: 'neibu' },
  { id: 'grp-非密', name: '非密分组', count: 0, securityClassification: 'feimi' },

  { id: 'grp-pipe', name: 'Pipe项目', count: realGroupCounts['grp-pipe'] ?? 0, securityClassification: 'jimi' },
  { id: 'grp-osc', name: 'osc全局_共享', count: realGroupCounts['grp-osc'] ?? 0, securityClassification: 'jimi' },
  { id: 'grp-yaml', name: 'YAML', count: realGroupCounts['grp-yaml'] ?? 0, securityClassification: 'mimi' },
  { id: 'grp-dev', name: '研发一组', count: realGroupCounts['grp-dev'] ?? 0, securityClassification: 'neibu' },
  { id: 'grp-ops', name: '运维组', count: realGroupCounts['grp-ops'] ?? 0, securityClassification: 'feimi' },
  /** 敏感分组示例：生产发布走完全自定义授权（打断继承链），演示分组内无流水线 */
  { id: 'grp-prod-release', name: '生产发布', count: 0, securityClassification: 'juemi' },
];

export type PipelineListTab = 'all' | 'created' | 'favorite' | string;

export const PIPELINE_LIST_TABS: { key: PipelineListTab; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'created', label: '我创建的' },
  { key: 'favorite', label: '我收藏的' },
  { key: 'osc全局_共享', label: 'osc全局_共享' },
  { key: 'YAML', label: 'YAML' },
];
