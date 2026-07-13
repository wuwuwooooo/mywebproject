import type { ComponentType } from 'react';
import {
  ApiOutlined,
  AuditOutlined,
  BuildOutlined,
  CodeOutlined,
  DesktopOutlined,
  EditOutlined,
  KeyOutlined,
  SettingOutlined,
  TeamOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';

export type ProductConfigMenuKey =
  | 'template'
  | 'credential'
  | 'plugin-platform'
  | 'role'
  | 'host'
  | 'onboard'
  | 'plugin-audit'
  | 'operation-log'
  | 'ai-knowledge-audit'
  | 'system-settings';

export interface ProductConfigMenuItem {
  key: ProductConfigMenuKey;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

export interface ProductConfigMenuGroup {
  key: string;
  label: string;
  items: ProductConfigMenuItem[];
}

/** 按流水线「定义 → 运行 → 安全 → 扩展 → 治理」组织 */
export const PRODUCT_CONFIG_MENU_GROUPS: ProductConfigMenuGroup[] = [
  {
    key: 'pipeline',
    label: '流水线配置',
    items: [{ key: 'template', label: '模板管理', icon: BuildOutlined }],
  },
  {
    key: 'runtime',
    label: '运行资源',
    items: [
      { key: 'host', label: 'Pipe 主机管理', icon: DesktopOutlined },
      { key: 'onboard', label: '板载管理', icon: CodeOutlined },
    ],
  },
  {
    key: 'security',
    label: '安全与权限',
    items: [
      { key: 'credential', label: '凭证管理', icon: KeyOutlined },
      { key: 'role', label: 'Pipe 角色管理', icon: TeamOutlined },
    ],
  },
  {
    key: 'plugin',
    label: '插件生态',
    items: [
      { key: 'plugin-platform', label: '插件开放平台', icon: ApiOutlined },
      { key: 'plugin-audit', label: '插件审核', icon: AuditOutlined },
    ],
  },
  {
    key: 'governance',
    label: '系统治理',
    items: [
      { key: 'operation-log', label: '操作记录', icon: UnorderedListOutlined },
      { key: 'ai-knowledge-audit', label: '流水线知识库', icon: EditOutlined },
      { key: 'system-settings', label: '系统设置', icon: SettingOutlined },
    ],
  },
];

export const PRODUCT_CONFIG_MENU_LABELS: Record<ProductConfigMenuKey, string> =
  Object.fromEntries(
    PRODUCT_CONFIG_MENU_GROUPS.flatMap((g) => g.items.map((item) => [item.key, item.label])),
  ) as Record<ProductConfigMenuKey, string>;

export const DEFAULT_PRODUCT_CONFIG_MENU: ProductConfigMenuKey = 'host';
