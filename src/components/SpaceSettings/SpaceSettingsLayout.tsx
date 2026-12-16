import { useState } from 'react';
import { Empty } from 'antd';
import { CredentialManagement } from '../CredentialManagement/CredentialManagement';
import { HostManagement } from '../HostManagement/HostManagement';
import { ParamManagementPanel } from '../Shared/ParamManagementPanel';
import { ParamPriorityChain } from '../Shared/ParamPriorityChain';
import { TagManagement } from '../ProductConfig/TagManagement';
import { TemplateManagement } from '../ProductConfig/TemplateManagement';
import {
  DEFAULT_SPACE_SETTINGS_MENU,
  SPACE_SETTINGS_MENU_LABELS,
  SPACE_SETTINGS_SPACE_KEY,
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
        ) : activeKey === 'credential' ? (
          /*
           * 空间侧凭证管理：只列「本空间的空间凭证 + 可在本空间用的企业凭证」。
           * 个人凭证一条都不出现——个人凭证归创建人本人，只在产品设置里维护。
           * spaceKey 传进去是为了让新建的空间凭证固定归属当前空间，
           * 表单里那一步「所属空间」不可选。
           */
          <CredentialManagement pageScope="space" spaceKey={SPACE_SETTINGS_SPACE_KEY} />
        ) : activeKey === 'template' ? (
          /*
           * 空间侧模板管理：显示空间权限的模板 + 企业/内置模板（只读）。
           * 创建模板时只能建空间权限的，仅当前空间可用。
           */
          <TemplateManagement pageScope="space" />
        ) : activeKey === 'host' ? (
          /*
           * 空间侧主机管理：主机是企业级资源，空间下全部只读。
           * 空间管理员可以查看本空间能用哪些主机，但无法纳管/编辑/删除。
           */
          <HostManagement pageScope="space" />
        ) : activeKey === 'pipeline-tag' ? (
          /*
           * 空间侧流水线标签：企业标签只读，只能新建/编辑空间标签。
           * 企业标签由企业管理员在产品设置里统一维护。
           */
          <TagManagement pageScope="space" />
        ) : (
          <div className="product-config__placeholder">
            <Empty description={`${SPACE_SETTINGS_MENU_LABELS[activeKey]}功能开发中`} />
          </div>
        )}
      </div>
    </div>
  );
}
