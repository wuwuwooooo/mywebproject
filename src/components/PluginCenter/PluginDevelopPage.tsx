import { useMemo, useState } from 'react';
import { Button, message } from 'antd';
import { ArrowLeftOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { AiSparkIcon } from '../Shared/AiSparkIcon';
import { PipeConfirm } from '../Shared/PipeConfirm';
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
import { PluginDevCancelCallbackConfig } from './PluginDevCancelCallbackConfig';
import { PluginDevFooter } from './PluginDevFooter';
import { PluginAiAssistantPage } from './PluginAiAssistantPage';
import {
  PluginDevSaveModal,
  type PluginDevSaveFormValues,
} from './PluginDevSaveModal';
import {
  createAssistantSession,
  createAssistantSessionForCreate,
  type PluginAiAssistantSession,
} from '../../data/pluginAiAssistantSession';

type DevelopView = 'config' | 'assistant';

interface PluginDevelopPageProps {
  plugin: PluginItem;
  version: PluginVersionItem;
  existingVersions: string[];
  /** 企业是否开启插件审核；开启后已发布版本顶部展示下线提示 */
  auditEnabled?: boolean;
  /**
   * 版本内容是否允许修改。
   * 系统预置插件的版本随平台版本提供，整页只读：面板禁用、AI 助手藏起、
   * 页脚不留保存按钮。
   */
  canEditVersion?: boolean;
  onBack: () => void;
  onVersionUpdate: (version: PluginVersionItem) => void;
  onVersionCreate: (version: PluginVersionItem, config: PluginDevConfig) => void;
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
  const names = all.flatMap((c) => [
    c.name,
    ...(c.approval?.fields.map((f) => f.name) ?? []),
  ]);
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

/** 未发布与驳回同等对待；审核中也可覆盖保存 */
function canOverwriteVersion(status: PluginVersionItem['status']): boolean {
  return status !== 'published';
}

export function PluginDevelopPage({
  plugin,
  version,
  existingVersions,
  auditEnabled = false,
  canEditVersion = true,
  onBack,
  onVersionUpdate,
  onVersionCreate,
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
  const [saveModalOpen, setSaveModalOpen] = useState(false);

  const isPublished = version.status === 'published';
  const isReviewing = version.status === 'reviewing';
  const allowOverwrite = canOverwriteVersion(version.status);
  /** 系统预置插件不走「下线再改」那套：它的版本内容本就不允许改，只留只读提示 */
  const showPublishedTip = auditEnabled && isPublished;
  const readonly = !canEditVersion;

  const patchConfig = (patch: Partial<PluginDevConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const applyOverwriteSave = () => {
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

  const applyCreateSave = (newVersionNumber: string, description: string) => {
    const newVersion: PluginVersionItem = {
      id: `v-${plugin.id}-${Date.now()}`,
      pluginId: plugin.id,
      version: newVersionNumber,
      description,
      runtime: config.runtime,
      status: 'unpublished',
      updatedAt: nowStr(),
      updatedBy: '当前用户',
      pipelineRefCount: 0,
      templateRefCount: 0,
    };
    const nextConfig: PluginDevConfig = {
      ...config,
      versionId: newVersion.id,
      version: newVersionNumber,
      description,
    };
    savePluginDevConfig(nextConfig);
    onVersionCreate(newVersion, nextConfig);
    setConfig(nextConfig);
    message.success(`已保存为新版本 v${newVersionNumber}`);
  };

  const handleSave = () => {
    if (isReviewing) {
      message.warning('审核中不可保存，请先撤回审核');
      return;
    }
    if (!validateConfig(config, setActiveMenu)) return;
    setSaveModalOpen(true);
  };

  const handleSaveSubmit = (values: PluginDevSaveFormValues) => {
    if (values.mode === 'overwrite') {
      if (!allowOverwrite) {
        message.warning('已发布版本不可覆盖，请保存为新版本或先下线');
        return;
      }
      const nextVersion = config.version.replace(/^v/, '');
      if (nextVersion !== version.version && existingVersions.includes(nextVersion)) {
        message.error('版本号已存在');
        setActiveMenu('version');
        return;
      }
      applyOverwriteSave();
      setSaveModalOpen(false);
      return;
    }

    if (!values.version || !values.description) return;
    applyCreateSave(values.version, values.description);
    setSaveModalOpen(false);
  };

  /** 版本下线可逆（可重新发布）→ 确认已下沉到提示条里那个按钮上的 PipeConfirm */
  const handleOfflineVersion = () => {
    onVersionUpdate({
      ...version,
      status: 'unpublished',
      updatedAt: nowStr(),
      updatedBy: '当前用户',
    });
    message.success(`版本 v${version.version} 已下线`);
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
      case 'cancelCallback':
        return (
          <PluginDevCancelCallbackConfig
            enabled={config.cancelCallbackEnabled}
            config={config.cancelCallbackConfig}
            onChange={(next) =>
              patchConfig({
                cancelCallbackEnabled: next.cancelCallbackEnabled,
                cancelCallbackConfig: next.cancelCallbackConfig,
              })
            }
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
          {readonly ? (
            <span className="plugin-dev__readonly-tag">只读</span>
          ) : null}
        </div>
        <div className="plugin-dev__topbar-right">
          {readonly ? null : (
            <Button
              type="primary"
              icon={<AiSparkIcon size={14} />}
              onClick={() => setView('assistant')}
            >
              AI 助手{hasAssistantHistory ? ` (${assistantSession.messages.length - 1})` : ''}
            </Button>
          )}
        </div>
      </header>

      <div className="plugin-dev__body">
        <PluginDevSidebar activeKey={activeMenu} onSelect={setActiveMenu} />
        <main className="plugin-dev__content plugin-dev__content--with-footer">
          {readonly && (
            <div className="plugin-detail__notice">
              <InfoCircleOutlined className="plugin-detail__notice-icon" />
              <span>该插件为系统预置，版本内容随产品版本升级维护，此处仅供查看。</span>
            </div>
          )}
          {showPublishedTip && (
            <div className="plugin-detail__notice">
              <InfoCircleOutlined className="plugin-detail__notice-icon" />
              <span>
                所有配置已发布，若要修改请先{' '}
                <PipeConfirm
                  title="下线当前版本？"
                  description="下线后，编排流水线时不可选择此插件版本。"
                  okText="下线版本"
                  onConfirm={handleOfflineVersion}
                >
                  <Button type="link" className="plugin-dev__offline-link">
                    下线
                  </Button>
                </PipeConfirm>{' '}
                当前版本，或者保存为新版本
              </span>
            </div>
          )}
          {renderVisualContent()}
        </main>
      </div>

      <PluginDevFooter
        activeKey={activeMenu}
        onNavigate={navigateMenu}
        onSave={handleSave}
        saveDisabled={isReviewing}
        /* 只读版本不留保存按钮：按不动的保存键比没有更让人困惑 */
        saveHidden={readonly}
      />

      <PluginDevSaveModal
        open={saveModalOpen}
        allowOverwrite={allowOverwrite}
        currentVersion={config.version.replace(/^v/, '')}
        currentDescription={config.description}
        existingVersions={existingVersions}
        onCancel={() => setSaveModalOpen(false)}
        onSubmit={handleSaveSubmit}
      />
    </div>
  );
}
