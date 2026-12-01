import { useState } from 'react';
import { Empty } from 'antd';
import { ParamManagementPanel } from '../Shared/ParamManagementPanel';
import { ParamPriorityChain } from '../Shared/ParamPriorityChain';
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
          <div className="param-management__page">
            <ParamManagementPanel
              scope="space"
              title="参数管理"
              addText="添加参数"
              deleteHint="引用该参数的流水线与插件需另行处理。"
              notice={
                <>
                  空间参数在整个空间内定义一次，<strong>空间下所有流水线都能用</strong>：
                  流水线里写 <code>{'${{参数名}}'}</code> 即可引用。系统参数走
                  <code>{'${{pipeline.…}}'}</code> 全名，只读、不参与覆盖，
                  所以下面的优先级链只描述<strong>自定义参数</strong>同名时怎么取值：
                  <ParamPriorityChain />。这一层是链上最后一档 ——
                  同一参数名在流水线里另行定义时，以流水线那一侧为准。
                </>
              }
            />
          </div>
        ) : (
          <div className="product-config__placeholder">
            <Empty description={`${SPACE_SETTINGS_MENU_LABELS[activeKey]}功能开发中`} />
          </div>
        )}
      </div>
    </div>
  );
}
