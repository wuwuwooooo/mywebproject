import type { PluginCapabilities } from '../../utils/pluginPermissionUtils';

export type PluginDetailMenuKey =
  | 'basic'
  | 'versions'
  | 'advanced_config'
  | 'permission'
  | 'delete';

interface PluginDetailSidebarProps {
  activeKey: PluginDetailMenuKey;
  onSelect: (key: PluginDetailMenuKey) => void;
  capabilities: PluginCapabilities;
}

interface MenuItem {
  key: PluginDetailMenuKey;
  label: string;
  /** 该页在本插件上只读（页内自行给出原因），侧栏挂一个锁标便于提前识别 */
  readonly?: boolean;
  /** 可见性：整项在本插件上不存在（如系统预置插件不可删除） */
  visible: boolean;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

/**
 * 侧栏菜单按插件能力生成，不再是一份对所有插件都一样的静态清单。
 * - 系统预置：基础信息 / 高级配置可看不可改（挂锁标），不出现「删除插件」；
 * - 企业自建：全量出现；
 * - 无管理权限：进不到本页（列表层已拦），这里只管有权限的那部分差异。
 */
export function PluginDetailSidebar({
  activeKey,
  onSelect,
  capabilities,
}: PluginDetailSidebarProps) {
  const menuGroups: MenuGroup[] = [
    {
      title: '基础信息',
      items: [
        {
          key: 'basic',
          label: '基础信息',
          readonly: !capabilities.canEditBasicInfo,
          visible: true,
        },
      ],
    },
    {
      title: '版本管理',
      items: [{ key: 'versions', label: '版本与发布', visible: true }],
    },
    {
      title: '高级设置',
      items: [
        {
          key: 'advanced_config',
          label: '高级配置',
          readonly: !capabilities.canEditAdvancedConfig,
          visible: true,
        },
        {
          key: 'permission',
          label: '权限管理',
          /* 使用权限始终可配（系统预置也允许），只有管理权限会锁；
             这里不挂锁，锁只标在管理权限页签上，避免整项看着都不能动 */
          visible: true,
        },
        { key: 'delete', label: '删除插件', visible: capabilities.canDeletePlugin },
      ],
    },
  ];

  return (
    <aside className="plugin-detail__sidebar">
      {menuGroups.map((group) => {
        const visibleItems = group.items.filter((item) => item.visible);
        if (visibleItems.length === 0) return null;

        return (
          <div key={group.title} className="plugin-detail__sidebar-group">
            <div className="plugin-detail__sidebar-group-title">{group.title}</div>
            {visibleItems.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`plugin-detail__sidebar-item${
                  activeKey === item.key ? ' plugin-detail__sidebar-item--active' : ''
                }`}
                onClick={() => onSelect(item.key)}
              >
                <span>{item.label}</span>
                {item.readonly ? (
                  <span className="plugin-detail__sidebar-lock" aria-label="只读">
                    只读
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        );
      })}
    </aside>
  );
}
