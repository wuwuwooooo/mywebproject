import { useState } from 'react';
import { Empty } from 'antd';
import { ConfigManagement } from '../ConfigManagement/ConfigManagement';
import {
  DEFAULT_SPACE_SETTINGS_MENU,
  SPACE_SETTINGS_MENU_LABELS,
  type SpaceSettingsMenuKey,
} from '../../data/spaceSettingsNav';
import { SpaceSettingsSidebar } from './SpaceSettingsSidebar';
import '../../styles/productConfig.css';

export function SpaceSettingsLayout() {
  const [activeKey, setActiveKey] = useState<SpaceSettingsMenuKey>(DEFAULT_SPACE_SETTINGS_MENU);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div
      className={`product-config${sidebarCollapsed ? ' product-config--sidebar-collapsed' : ''}`}
    >
      {sidebarCollapsed ? (
        <button
          type="button"
          className="product-config__sidebar-expand"
          onClick={() => setSidebarCollapsed(false)}
          aria-label="展开侧边栏"
          title="展开侧边栏"
        >
          {'>'}
        </button>
      ) : (
        <SpaceSettingsSidebar
          activeKey={activeKey}
          onSelect={setActiveKey}
          onCollapse={() => setSidebarCollapsed(true)}
        />
      )}
      <div className="product-config__content">
        {activeKey === 'config' ? (
          <ConfigManagement />
        ) : (
          <div className="product-config__placeholder">
            <Empty description={`${SPACE_SETTINGS_MENU_LABELS[activeKey]}功能开发中`} />
          </div>
        )}
      </div>
    </div>
  );
}
