import type { ComponentType } from 'react';
import { ControlOutlined, KeyOutlined } from '@ant-design/icons';

/**
 * 空间设置菜单。
 *
 * 只有两项：空间级资源就这两类需要空间管理员自己维护——
 *   参数管理  空间内共享的自定义参数；
 *   凭证管理  归属本空间的空间凭证（产品设置里只能建个人与企业，空间凭证必须在这儿建）。
 * 分组密级管理不在这里，迁出到流水线页。
 */
export type SpaceSettingsMenuKey = 'config' | 'credential';

export interface SpaceSettingsMenuItem {
  key: SpaceSettingsMenuKey;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

/** 空间设置菜单（企业管理员维护空间级资源） */
export const SPACE_SETTINGS_MENU_ITEMS: SpaceSettingsMenuItem[] = [
  { key: 'config', label: '参数管理', icon: ControlOutlined },
  { key: 'credential', label: '凭证管理', icon: KeyOutlined },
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
