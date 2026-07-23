import { useState } from 'react';
import { Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import {
  SPACE_SETTINGS_MENU_ITEMS,
  type SpaceSettingsMenuKey,
} from '../../data/spaceSettingsNav';
import '../../styles/productConfig.css';

interface SpaceSettingsSidebarProps {
  activeKey: SpaceSettingsMenuKey;
  onSelect: (key: SpaceSettingsMenuKey) => void;
}

export function SpaceSettingsSidebar({ activeKey, onSelect }: SpaceSettingsSidebarProps) {
  const [searchText, setSearchText] = useState('');

  const filteredItems = SPACE_SETTINGS_MENU_ITEMS.filter((item) => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return true;
    return item.label.toLowerCase().includes(keyword);
  });

  return (
    <aside className="product-config__sidebar">
      <div className="product-config__sidebar-header">空间设置</div>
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
        {filteredItems.map((item) => {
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
    </aside>
  );
}
