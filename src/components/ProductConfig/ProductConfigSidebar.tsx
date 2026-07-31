import { useMemo, useState } from 'react';
import { Input } from 'antd';
import { DownOutlined, RightOutlined, SearchOutlined } from '@ant-design/icons';
import {
  PRODUCT_CONFIG_MENU_GROUPS,
  type ProductConfigMenuKey,
} from '../../data/productConfigNav';
import '../../styles/productConfig.css';

interface ProductConfigSidebarProps {
  activeKey: ProductConfigMenuKey;
  onSelect: (key: ProductConfigMenuKey) => void;
  onCollapse?: () => void;
}

export function ProductConfigSidebar({ activeKey, onSelect, onCollapse }: ProductConfigSidebarProps) {
  const [searchText, setSearchText] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(PRODUCT_CONFIG_MENU_GROUPS.map((g) => [g.key, true])),
  );

  const filteredGroups = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return PRODUCT_CONFIG_MENU_GROUPS;

    return PRODUCT_CONFIG_MENU_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.label.toLowerCase().includes(keyword) ||
          group.label.toLowerCase().includes(keyword),
      ),
    })).filter((group) => group.items.length > 0);
  }, [searchText]);

  const toggleGroup = (groupKey: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  return (
    <aside className="product-config__sidebar">
      <div className="product-config__sidebar-header">
        <span>产品配置</span>
        <button
          type="button"
          className="product-config__sidebar-collapse"
          onClick={onCollapse}
          aria-label="收起侧边栏"
          title="收起侧边栏"
        >
          {'<'}
        </button>
      </div>
      <div className="product-config__sidebar-search">
        <Input
          size="middle"
          placeholder="输入名称搜索"
          prefix={<SearchOutlined style={{ color: 'var(--pipe-text-tertiary)' }} />}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          allowClear
        />
      </div>

      <div className="product-config__sidebar-body">
        <div className="product-config__product-title">Gitee Pipe</div>

        {filteredGroups.map((group) => {
          const expanded = expandedGroups[group.key] ?? true;
          return (
            <div key={group.key} className="product-config__group">
              <button
                type="button"
                className="product-config__group-title"
                onClick={() => toggleGroup(group.key)}
              >
                {expanded ? (
                  <DownOutlined className="product-config__group-arrow" />
                ) : (
                  <RightOutlined className="product-config__group-arrow" />
                )}
                <span>{group.label}</span>
              </button>

              {expanded && (
                <div className="product-config__group-items">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeKey === item.key;
                    return (
                      <div
                        key={item.key}
                        className={`product-config__menu-item${
                          isActive ? ' product-config__menu-item--active' : ''
                        }`}
                        onClick={() => onSelect(item.key)}
                      >
                        <Icon className="product-config__menu-item-icon" />
                        <span className="product-config__menu-item-label">{item.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
