import { useEffect, useState } from 'react';
import { CredentialManagement } from '../CredentialManagement/CredentialManagement';
import { HostManagement } from '../HostManagement/HostManagement';
import { SchedulingClusterManagement } from '../SchedulingCluster/SchedulingClusterManagement';
import { PluginCenterHome } from '../PluginCenter/PluginCenterHome';
import {
  DEFAULT_PRODUCT_CONFIG_MENU,
  type ProductConfigMenuKey,
} from '../../data/productConfigNav';
import type { PipeAiPluginEditRequest } from '../../data/pipeAiNavigation';
import { AiKnowledgeAuditPage } from '../Troubleshoot/AiKnowledgeAuditPage';
import { AiModelConfigPage } from './AiModelConfigPage';
import { DictionarySettings } from './DictionarySettings';
import { PlaceholderPage } from './PlaceholderPage';
import { ProductConfigSidebar } from './ProductConfigSidebar';
import { SystemSettings } from './SystemSettings';
import { TagManagement } from './TagManagement';
import { TemplateManagement } from './TemplateManagement';
import '../../styles/productConfig.css';

interface ProductConfigLayoutProps {
  initialMenuKey?: ProductConfigMenuKey;
  pluginEditRequest?: PipeAiPluginEditRequest | null;
  onPluginEditRequestConsumed?: () => void;
}

export function ProductConfigLayout({
  initialMenuKey,
  pluginEditRequest,
  onPluginEditRequestConsumed,
}: ProductConfigLayoutProps) {
  const [activeKey, setActiveKey] = useState<ProductConfigMenuKey>(
    initialMenuKey ?? DEFAULT_PRODUCT_CONFIG_MENU,
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    if (initialMenuKey) {
      setActiveKey(initialMenuKey);
    }
  }, [initialMenuKey]);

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
        <ProductConfigSidebar
          activeKey={activeKey}
          onSelect={setActiveKey}
          onCollapse={() => setSidebarCollapsed(true)}
        />
      )}
      <div className="product-config__content">
        {activeKey === 'host' ? (
          <HostManagement />
        ) : activeKey === 'cluster' ? (
          <SchedulingClusterManagement />
        ) : activeKey === 'dictionary' ? (
          <DictionarySettings />
        ) : activeKey === 'pipeline-tag' ? (
          <TagManagement />
        ) : activeKey === 'template' ? (
          <TemplateManagement />
        ) : activeKey === 'credential' ? (
          <CredentialManagement />
        ) : activeKey === 'plugin-platform' ? (
          <PluginCenterHome
            editRequest={pluginEditRequest}
            onEditRequestConsumed={onPluginEditRequestConsumed}
          />
        ) : activeKey === 'ai-knowledge-audit' ? (
          <AiKnowledgeAuditPage />
        ) : activeKey === 'ai-model-config' ? (
          <AiModelConfigPage />
        ) : activeKey === 'system-settings' ? (
          <SystemSettings />
        ) : (
          <PlaceholderPage menuKey={activeKey} />
        )}
      </div>
    </div>
  );
}
