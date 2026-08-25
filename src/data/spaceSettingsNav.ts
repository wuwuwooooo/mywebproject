import type { ComponentType } from 'react';
import { ControlOutlined } from '@ant-design/icons';

/** 空间设置菜单：仅保留参数管理，分组密级管理迁出到流水线页 */
export type SpaceSettingsMenuKey = 'config';

export interface SpaceSettingsMenuItem {
  key: SpaceSettingsMenuKey;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

/** 空间设置菜单（企业管理员维护空间级资源） */
export const SPACE_SETTINGS_MENU_ITEMS: SpaceSettingsMenuItem[] = [
  { key: 'config', label: '参数管理', icon: ControlOutlined },
];

export const SPACE_SETTINGS_MENU_LABELS: Record<SpaceSettingsMenuKey, string> =
  Object.fromEntries(
    SPACE_SETTINGS_MENU_ITEMS.map((item) => [item.key, item.label]),
  ) as Record<SpaceSettingsMenuKey, string>;

export const DEFAULT_SPACE_SETTINGS_MENU: SpaceSettingsMenuKey = 'config';
