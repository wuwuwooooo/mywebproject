export type PluginDetailMenuKey =
  | 'basic'
  | 'versions'
  | 'advanced_config'
  | 'permission'
  | 'delete';

interface PluginDetailSidebarProps {
  activeKey: PluginDetailMenuKey;
  onSelect: (key: PluginDetailMenuKey) => void;
}

interface MenuGroup {
  title: string;
  items: { key: PluginDetailMenuKey; label: string }[];
}

const MENU_GROUPS: MenuGroup[] = [
  {
    title: '基础信息',
    items: [{ key: 'basic', label: '基础信息' }],
  },
  {
    title: '版本管理',
    items: [{ key: 'versions', label: '版本与发布' }],
  },
  {
    title: '高级设置',
    items: [
      { key: 'advanced_config', label: '高级配置' },
      { key: 'permission', label: '权限管理' },
      { key: 'delete', label: '删除插件' },
    ],
  },
];

export function PluginDetailSidebar({ activeKey, onSelect }: PluginDetailSidebarProps) {
  return (
    <aside className="plugin-detail__sidebar">
      {MENU_GROUPS.map((group) => (
        <div key={group.title} className="plugin-detail__sidebar-group">
          <div className="plugin-detail__sidebar-group-title">{group.title}</div>
          {group.items.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`plugin-detail__sidebar-item${
                activeKey === item.key ? ' plugin-detail__sidebar-item--active' : ''
              }`}
              onClick={() => onSelect(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      ))}
    </aside>
  );
}
