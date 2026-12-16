import type { ComponentType } from 'react';
import {
  BuildOutlined,
  ControlOutlined,
  DesktopOutlined,
  KeyOutlined,
  TagOutlined,
} from '@ant-design/icons';

/**
 * 空间设置菜单。
 *
 * 五项与产品设置下的口径一致，差别只在空间作用域：
 *   - 只显示当前所属空间的内容；
 *   - 企业级数据只读（不可编辑/不可删除）；
 *   - 创建时只能新建空间级别的资源，仅当前空间可用。
 */
export type SpaceSettingsMenuKey = 'config' | 'credential' | 'template' | 'host' | 'pipeline-tag';

export interface SpaceSettingsMenuItem {
  key: SpaceSettingsMenuKey;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

/** 空间设置菜单 */
export const SPACE_SETTINGS_MENU_ITEMS: SpaceSettingsMenuItem[] = [
  { key: 'config', label: '参数管理', icon: ControlOutlined },
  { key: 'credential', label: '凭证管理', icon: KeyOutlined },
  { key: 'template', label: '模板管理', icon: BuildOutlined },
  { key: 'host', label: '主机管理', icon: DesktopOutlined },
  { key: 'pipeline-tag', label: '流水线标签', icon: TagOutlined },
];

/**
 * 空间设置页所在的演示空间。
 *
 * 原型只有一套空间上下文（顶栏没有空间切换器），这里固定成「研发效能空间」，
 * 与凭证 Mock 里空间凭证的归属空间保持一致——否则空间设置里建出来的凭证
 * 在列表里会挂到别的空间去。真实产品应由当前空间上下文注入。
 */
export const SPACE_SETTINGS_SPACE_KEY = 'rdspace';

export const SPACE_SETTINGS_MENU_LABELS: Record<SpaceSettingsMenuKey, string> =
  Object.fromEntries(
    SPACE_SETTINGS_MENU_ITEMS.map((item) => [item.key, item.label]),
  ) as Record<SpaceSettingsMenuKey, string>;

export const DEFAULT_SPACE_SETTINGS_MENU: SpaceSettingsMenuKey = 'config';
