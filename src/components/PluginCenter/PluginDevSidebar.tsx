import type { PluginDevMenuKey } from '../../data/mockPluginDevConfig';

interface PluginDevSidebarProps {
  activeKey: PluginDevMenuKey;
  onSelect: (key: PluginDevMenuKey) => void;
}

interface MenuGroup {
  title: string;
  items: { key: PluginDevMenuKey; label: string }[];
}

const MENU_GROUPS: MenuGroup[] = [
  {
    title: '基础信息',
    items: [
      { key: 'version', label: '版本信息' },
      { key: 'environment', label: '环境配置' },
    ],
  },
  {
    title: '插件配置',
    items: [
      { key: 'steps', label: '步骤配置' },
      { key: 'form', label: '表单配置' },
      { key: 'result', label: '结果卡片配置' },
    ],
  },
  {
    title: '高级能力',
    items: [
      { key: 'callback', label: '回调解析' },
      { key: 'cancelCallback', label: '取消调用' },
    ],
  },
];

export function PluginDevSidebar({ activeKey, onSelect }: PluginDevSidebarProps) {
  return (
    <aside className="plugin-dev__sidebar">
      {MENU_GROUPS.map((group) => (
        <div key={group.title} className="plugin-dev__sidebar-group">
          <div className="plugin-dev__sidebar-group-title">{group.title}</div>
          {group.items.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`plugin-dev__sidebar-item${
                activeKey === item.key ? ' plugin-dev__sidebar-item--active' : ''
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

export type { PluginDevMenuKey };
