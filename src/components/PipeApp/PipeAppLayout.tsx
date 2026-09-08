import { useEffect, useState } from 'react';
import { PipelineHome } from '../Pipeline/PipelineHome';
import { PipelineAppHeader } from '../Pipeline/PipelineAppHeader';
import { PipelinePrimaryNav, type PipelineNavKey } from '../Pipeline/PipelinePrimaryNav';
import { ProductConfigLayout } from '../ProductConfig/ProductConfigLayout';
import { SpaceSettingsLayout } from '../SpaceSettings/SpaceSettingsLayout';
import { PipeProductAiAssistantPage } from './PipeProductAiAssistantPage';
import type { ProductConfigMenuKey } from '../../data/productConfigNav';
import type { PipeAiPipelineEditRequest, PipeAiPluginEditRequest, PipeAiPipelineFixRequest } from '../../data/pipeAiNavigation';
import { readPipeAiDeepLinkFromLocation } from '../../utils/pipeAiDeepLink';
import '../../styles/pipeline.css';

function resolveInitialState() {
  const deepLink = readPipeAiDeepLinkFromLocation();

  if (deepLink.nav === 'pipeline' && deepLink.pipelineEdit) {
    return {
      activeNav: 'pipeline' as PipelineNavKey,
      settingsMenuKey: undefined as ProductConfigMenuKey | undefined,
      pipelineEditRequest: deepLink.pipelineEdit,
      pluginEditRequest: null as PipeAiPluginEditRequest | null,
    };
  }

  if (deepLink.nav === 'settings' && deepLink.pluginEdit) {
    return {
      activeNav: 'settings' as PipelineNavKey,
      settingsMenuKey: (deepLink.settingsMenu as ProductConfigMenuKey | undefined) ?? 'plugin-platform',
      pipelineEditRequest: null as PipeAiPipelineEditRequest | null,
      pluginEditRequest: deepLink.pluginEdit,
    };
  }

  return {
    activeNav: 'pipeline' as PipelineNavKey,
    settingsMenuKey: undefined as ProductConfigMenuKey | undefined,
    pipelineEditRequest: null as PipeAiPipelineEditRequest | null,
    pluginEditRequest: null as PipeAiPluginEditRequest | null,
  };
}

export function PipeAppLayout() {
  const initial = resolveInitialState();
  const [activeNav, setActiveNav] = useState<PipelineNavKey>(initial.activeNav);
  const [settingsMenuKey, setSettingsMenuKey] = useState<ProductConfigMenuKey | undefined>(
    initial.settingsMenuKey,
  );
  const [pipelineEditRequest, setPipelineEditRequest] = useState<PipeAiPipelineEditRequest | null>(
    initial.pipelineEditRequest,
  );
  const [pluginEditRequest, setPluginEditRequest] = useState<PipeAiPluginEditRequest | null>(
    initial.pluginEditRequest,
  );

  useEffect(() => {
    const deepLink = readPipeAiDeepLinkFromLocation();
    if (deepLink.nav === 'pipeline' && deepLink.pipelineEdit) {
      setActiveNav('pipeline');
      setPipelineEditRequest(deepLink.pipelineEdit);
    }
    if (deepLink.nav === 'settings' && deepLink.pluginEdit) {
      setActiveNav('settings');
      setSettingsMenuKey((deepLink.settingsMenu as ProductConfigMenuKey | undefined) ?? 'plugin-platform');
      setPluginEditRequest(deepLink.pluginEdit);
    }
  }, []);

  return (
    <div className="pipe-app pipe-app--column">
      <PipelineAppHeader activeNav={activeNav} />
      <div className="pipe-app__body-row">
        <PipelinePrimaryNav activeKey={activeNav} onSelect={setActiveNav} />
        <div className="pipe-app__content">
          {activeNav === 'settings' ? (
            <ProductConfigLayout
              initialMenuKey={settingsMenuKey}
              pluginEditRequest={pluginEditRequest}
              onPluginEditRequestConsumed={() => setPluginEditRequest(null)}
            />
          ) : activeNav === 'space-settings' ? (
            <SpaceSettingsLayout />
          ) : activeNav === 'pipeline' ? (
            <PipelineHome
              editRequest={pipelineEditRequest}
              onEditRequestConsumed={() => setPipelineEditRequest(null)}
              onStartFixInEditor={(req: PipeAiPipelineFixRequest) => {
                setActiveNav('pipeline');
                setPipelineEditRequest({ pipelineId: req.pipeline.id, fixRequest: req });
              }}
            />
          ) : activeNav === 'pipe-ai' ? (
            <PipeProductAiAssistantPage />
          ) : (
            <div className="pipe-app__placeholder">
              {activeNav === 'approval' ? '审批待办（开发中）' : '数据报表（开发中）'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
