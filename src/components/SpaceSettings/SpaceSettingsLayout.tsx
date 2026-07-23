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

  return (
    <div className="product-config">
      <SpaceSettingsSidebar activeKey={activeKey} onSelect={setActiveKey} />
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
