import type { ReactNode } from 'react';
import {
  ApartmentOutlined,
  AppstoreOutlined,
  AuditOutlined,
  BarChartOutlined,
  BranchesOutlined,
  RobotOutlined,
  SettingOutlined,
} from '@ant-design/icons';

export type NavKey =
  | '/pipeline'
  | '/repo-pipeline'
  | '/approval'
  | '/report'
  | '/pipe-ai'
  | '/space-settings'
  | '/settings';

interface NavLeaf {
  key: NavKey;
  icon: ReactNode;
  label: string;
}

/**
 * 侧栏菜单数据。
 * 一级分组用 type:'group'（标题常驻、子项永远可见），不用 SubMenu 堆叠——
 * SubMenu 会让导航看起来像"叠起来的可折叠子菜单"，是用户点名过的返工点。
 * 设置类入口归入菜单尾部「平台」分组，不做侧栏底部 absolute 固定入口。
 */
export const MENU_ITEMS = [
  {
    key: 'g-pipeline',
    label: '流水线',
    type: 'group' as const,
    children: [
      { key: '/pipeline', icon: <ApartmentOutlined />, label: '流水线列表' },
      /*
        仓库级流水线：真实产品里位于「代码库 → 流水线」下，管理的是**某一个代码库**
        自己的流水线（对标 GitHub Actions）。原型上先与平台级列表并列放在流水线分组里，
        进入即处在演示用的那个代码库上下文里。
      */
      { key: '/repo-pipeline', icon: <BranchesOutlined />, label: '仓库级流水线' },
      { key: '/approval', icon: <AuditOutlined />, label: '审批待办' },
      { key: '/report', icon: <BarChartOutlined />, label: '数据报表' },
    ] satisfies NavLeaf[],
  },
  { key: '/pipe-ai', icon: <RobotOutlined />, label: 'Pipe AI' },
  {
    key: 'g-platform',
    label: '平台',
    type: 'group' as const,
    children: [
      { key: '/space-settings', icon: <AppstoreOutlined />, label: '空间设置' },
      { key: '/settings', icon: <SettingOutlined />, label: '产品配置' },
    ] satisfies NavLeaf[],
  },
];

/** 所有可导航叶子项（用于顶栏搜索的数据源与面包屑文案） */
export const NAV_LEAVES: NavLeaf[] = MENU_ITEMS.flatMap((item) =>
  'children' in item && item.children ? [...item.children] : [item as NavLeaf],
);

/** 路由 path → 中文标签，供面包屑使用 */
export const NAV_LABELS: Record<string, string> = NAV_LEAVES.reduce(
  (acc, item) => ({ ...acc, [item.key]: item.label }),
  {} as Record<string, string>,
);
