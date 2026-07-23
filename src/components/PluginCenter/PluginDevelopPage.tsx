import { useMemo, useState } from 'react';
import { Alert, Button, message } from 'antd';
import { ArrowLeftOutlined, RobotOutlined } from '@ant-design/icons';
import type { PluginItem } from '../../data/mockPlugins';
import type { PluginVersionItem } from '../../data/mockPluginVersions';
import { PLUGIN_VERSION_STATUS_LABELS } from '../../data/mockPluginVersions';
import {
  PLUGIN_DEV_MENU_ORDER,
  createAiPendingDevConfig,
  getPluginDevConfig,
  savePluginDevConfig,
  type PluginDevConfig,
  type PluginDevMenuKey,
} from '../../data/mockPluginDevConfig';
import { getPluginIconText, validatePluginVersion, validateVersionDescription } from '../../utils/pluginUtils';
import type { AiPluginBlueprint } from '../../utils/aiPluginGenerator';
import { blueprintToDevConfig } from '../../utils/aiPluginGenerator';
import { PluginIcon } from './PluginIcon';
import { PluginDevSidebar } from './PluginDevSidebar';
import { PluginDevVersionInfo } from './PluginDevVersionInfo';
import { PluginDevEnvironmentConfig } from './PluginDevEnvironmentConfig';
import { PluginDevStepConfig } from './PluginDevStepConfig';
import { PluginDevFormConfig } from './PluginDevFormConfig';
import { PluginDevResultConfig } from './PluginDevResultConfig';
import { PluginDevCallbackConfig } from './PluginDevCallbackConfig';
import { PluginDevFooter } from './PluginDevFooter';
import { PluginAiAssistantPage } from './PluginAiAssistantPage';
import {
  createAssistantSession,
  createAssistantSessionForCreate,
  type PluginAiAssistantSession,
} from '../../data/pluginAiAssistantSession';

type DevelopView = 'config' | 'assistant';

interface PluginDevelopPageProps {
  plugin: PluginItem;
  version: PluginVersionItem;
  onBack: () => void;
  onVersionUpdate: (version: PluginVersionItem) => void;
  onPluginUpdate?: (plugin: PluginItem) => void;
  aiCreateMode?: boolean;
  autoOpenAssistant?: boolean;
  existingPluginIdentifiers?: string[];
}

function nowStr() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function findDuplicateComponentNames(config: PluginDevConfig): boolean {
  const all = [...config.configComponents, ...config.resultComponents];
  const names = all.map((c) => c.name);
  return new Set(names).size !== names.length;
}

function validateConfig(config: PluginDevConfig, setActiveMenu: (k: PluginDevMenuKey) => void): boolean {
  const versionErr = validatePluginVersion(config.version.replace(/^v/, ''));
  if (versionErr) {
    message.error(versionErr);
    setActiveMenu('version');
    return false;
  }
  const descErr = validateVersionDescription(config.description);
  if (descErr) {
    message.error(descErr);
    setActiveMenu('version');
    return false;
  }
  if (findDuplicateComponentNames(config)) {
    message.error('表单组件存在重复标识，请修改后再保存');
    setActiveMenu('form');
    return false;
  }
  if (!config.steps.some((s) => s.type === 'custom')) {
    message.error('至少需要一个自定义步骤');
    setActiveMenu('steps');
    return false;
  }
  return true;
}

export function PluginDevelopPage({
  plugin,
  version,
  onBack,
  onVersionUpdate,
  onPluginUpdate,
  aiCreateMode,
  autoOpenAssistant,
  existingPluginIdentifiers,
}: PluginDevelopPageProps) {
  const skeletonConfig = useMemo(() => createAiPendingDevConfig(version.id), [version.id]);

  const [activeMenu, setActiveMenu] = useState<PluginDevMenuKey>('version');
  const [config, setConfig] = useState<PluginDevConfig>(() =>
    aiCreateMode
      ? skeletonConfig
      : getPluginDevConfig(version.id, version.version, version.description, version.runtime),
  );
  const [view, setView] = useState<DevelopView>(autoOpenAssistant ? 'assistant' : 'config');
  const [assistantSession, setAssistantSession] = useState<PluginAiAssistantSession>(() =>
    aiCreateMode
      ? createAssistantSessionForCreate()
      : createAssistantSession(
          getPluginDevConfig(version.id, version.version, version.description, version.runtime),
        ),
  );
  const [createFlowDone, setCreateFlowDone] = useState(false);

  const readonly = version.status === 'reviewing' || version.status === 'published';
  const readonlyHint =
    version.status === 'reviewing'
      ? '审核中不可修改，请先撤回审核'
      : version.status === 'published'
        ? '已发布不可修改，请先取消发布'
        : '';
  const readonlyAlertMessage =
    version.status === 'reviewing'
      ? '当前版本审核中，配置只读。撤回审核后方可修改。'
      : '当前版本已发布，配置只读。取消发布后方可修改。';

  const patchConfig = (patch: Partial<PluginDevConfig>) => {
    if (readonly) {
      message.warning(readonlyHint);
      return;
    }
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleSave = () => {
    if (readonly) {
      message.warning(readonlyHint);
      return;
    }
    if (!validateConfig(config, setActiveMenu)) return;
    savePluginDevConfig(config);
    onVersionUpdate({
      ...version,
      version: config.version.replace(/^v/, ''),
      description: config.description,
      runtime: config.runtime,
      updatedAt: nowStr(),
      updatedBy: '当前用户',
    });
    message.success('已保存');
  };

  const statusClass = useMemo(() => {
    switch (version.status) {
      case 'published':
        return 'plugin-center__version-status-tag--published';
      case 'reviewing':
        return 'plugin-center__version-status-tag--reviewing';
      case 'rejected':
        return 'plugin-center__version-status-tag--rejected';
      default:
        return 'plugin-center__version-status-tag--unpublished';
    }
  }, [version.status]);

  const displayVersion = config.version.startsWith('v') ? config.version : `v${config.version}`;
  const hasAssistantHistory = assistantSession.messages.length > 1;

  const renderVisualContent = () => {
    switch (activeMenu) {
      case 'version':
        return <PluginDevVersionInfo config={config} onChange={patchConfig} readonly={readonly} />;
      case 'environment':
        return (
          <PluginDevEnvironmentConfig config={config} onChange={patchConfig} readonly={readonly} />
        );
      case 'steps':
        return (
          <PluginDevStepConfig
            steps={config.steps}
            onChange={(steps) => patchConfig({ steps })}
            readonly={readonly}
          />
        );
      case 'form':
        return (
          <PluginDevFormConfig
            components={config.configComponents}
            onChange={(c) => patchConfig({ configComponents: c })}
            readonly={readonly}
          />
        );
      case 'result':
        return (
          <PluginDevResultConfig
            tabs={config.resultTabs}
            components={config.resultComponents}
            onTabsChange={(tabs) => patchConfig({ resultTabs: tabs })}
            onComponentsChange={(c) => patchConfig({ resultComponents: c })}
            readonly={readonly}
          />
        );
      case 'callback':
        return (
          <PluginDevCallbackConfig
            enabled={config.callbackEnabled}
            script={config.callbackScript}
            onChange={patchConfig}
            readonly={readonly}
          />
        );
      default:
        return null;
    }
  };

  const handleCreateComplete = (blueprint: AiPluginBlueprint) => {
    setCreateFlowDone(true);
    onPluginUpdate?.({
      ...plugin,
      name: blueprint.name,
      identifier: blueprint.identifier,
      description: blueprint.description,
      category: blueprint.category,
      iconText: getPluginIconText(blueprint.name),
      updatedAt: nowStr(),
    });
    onVersionUpdate({
      ...version,
      description: blueprint.versionDescription,
      runtime: blueprint.runtime,
      updatedAt: nowStr(),
      updatedBy: '当前用户',
    });
    savePluginDevConfig(blueprintToDevConfig(version.id, version.version, blueprint));
  };

  const navigateMenu = (key: PluginDevMenuKey) => {
    if (PLUGIN_DEV_MENU_ORDER.includes(key)) {
      setActiveMenu(key);
    }
  };

  if (view === 'assistant') {
    return (
      <PluginAiAssistantPage
        plugin={plugin}
        version={version}
        config={config}
        session={assistantSession}
        onSessionChange={setAssistantSession}
        readonly={readonly}
        onBack={() => setView('config')}
        onConfigChange={setConfig}
        onClearSession={() =>
          setAssistantSession(
            aiCreateMode && !createFlowDone
              ? createAssistantSessionForCreate()
              : createAssistantSession(config),
          )
        }
        createMode={aiCreateMode && !createFlowDone}
        existingPluginIdentifiers={existingPluginIdentifiers}
        onCreateComplete={handleCreateComplete}
      />
    );
  }

  return (
    <div className="plugin-dev">
      <header className="plugin-dev__topbar">
        <div className="plugin-dev__topbar-left">
          <button type="button" className="plugin-detail__back-btn" onClick={onBack} aria-label="返回">
            <ArrowLeftOutlined />
          </button>
          <PluginIcon color={plugin.iconColor} text={plugin.iconText} size="small" />
          <span className="plugin-dev__plugin-name">
            {plugin.name}@{displayVersion}
          </span>
          <span className={`plugin-center__version-status-tag ${statusClass}`}>
            {PLUGIN_VERSION_STATUS_LABELS[version.status]}
          </span>
        </div>
        <div className="plugin-dev__topbar-right">
          <Button
            type="primary"
            icon={<RobotOutlined />}
            onClick={() => setView('assistant')}
            disabled={readonly}
          >
            AI 助手{hasAssistantHistory ? ` (${assistantSession.messages.length - 1})` : ''}
          </Button>
        </div>
      </header>

      <div className="plugin-dev__body">
        <PluginDevSidebar activeKey={activeMenu} onSelect={setActiveMenu} />
        <main className="plugin-dev__content plugin-dev__content--with-footer">
          {readonly && (
            <Alert
              className="plugin-dev__readonly-alert"
              type="warning"
              showIcon
              message={readonlyAlertMessage}
            />
          )}
          {renderVisualContent()}
        </main>
      </div>

      <PluginDevFooter
        activeKey={activeMenu}
        onNavigate={navigateMenu}
        onSave={handleSave}
        readonly={readonly}
      />
    </div>
  );
}
