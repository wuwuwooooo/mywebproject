import type { ComponentType } from 'react';
import {
  ApiOutlined,
  AuditOutlined,
  BuildOutlined,
  ClusterOutlined,
  CodeOutlined,
  DesktopOutlined,
  EditOutlined,
  KeyOutlined,
  RobotOutlined,
  SettingOutlined,
  TagOutlined,
  TagsOutlined,
  TeamOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';

export type ProductConfigMenuKey =
  | 'template'
  | 'credential'
  | 'plugin-platform'
  | 'role'
  | 'host'
  | 'cluster'
  | 'dictionary'
  | 'pipeline-tag'
  | 'onboard'
  | 'plugin-audit'
  | 'operation-log'
  | 'ai-knowledge-audit'
  | 'ai-model-config'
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

export const PRODUCT_CONFIG_MENU_GROUPS: ProductConfigMenuGroup[] = [
  {
    key: 'resource',
    label: '资源管理',
    items: [
      { key: 'credential', label: '凭证管理', icon: KeyOutlined },
      { key: 'template', label: '模板管理', icon: BuildOutlined },
      { key: 'host', label: '主机管理', icon: DesktopOutlined },
      /* 调度集群紧跟主机管理：两者同为「任务去哪儿跑」的资源，放在一起才好对照 */
      { key: 'cluster', label: '调度集群', icon: ClusterOutlined },
      { key: 'onboard', label: '板载管理', icon: CodeOutlined },
    ],
  },
  {
    key: 'plugin',
    label: '插件管理',
    items: [
      { key: 'plugin-platform', label: '插件开放平台', icon: ApiOutlined },
      { key: 'plugin-audit', label: '插件审核管理', icon: AuditOutlined },
    ],
  },
  {
    key: 'role-audit',
    label: '角色与审计',
    items: [
      { key: 'role', label: '角色管理', icon: TeamOutlined },
      { key: 'operation-log', label: '操作审计', icon: UnorderedListOutlined },
    ],
  },
  {
    key: 'system',
    label: '系统设置',
    items: [
      { key: 'system-settings', label: '通用配置', icon: SettingOutlined },
      { key: 'dictionary', label: '分类管理', icon: TagsOutlined },
      /* 标签与分类是两件不同的事：分类是受控字典（决定分组），标签是流水线自身的属性，
         维护人和使用场景都不同，因此拆成两个平级菜单，不再塞进同一个页签组 */
      { key: 'pipeline-tag', label: '流水线标签', icon: TagOutlined },
      { key: 'ai-model-config', label: 'AI 模型配置', icon: RobotOutlined },
      { key: 'ai-knowledge-audit', label: 'AI 知识库管理', icon: EditOutlined },
    ],
  },
];

export const PRODUCT_CONFIG_MENU_LABELS: Record<ProductConfigMenuKey, string> =
  Object.fromEntries(
    PRODUCT_CONFIG_MENU_GROUPS.flatMap((g) => g.items.map((item) => [item.key, item.label])),
  ) as Record<ProductConfigMenuKey, string>;

export const DEFAULT_PRODUCT_CONFIG_MENU: ProductConfigMenuKey = 'host';
