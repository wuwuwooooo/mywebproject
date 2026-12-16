import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pagination, message } from 'antd';
import { PLUGINS, type PluginCategory, type PluginItem } from '../../data/mockPlugins';
import type { PluginVersionItem } from '../../data/mockPluginVersions';
import { canOpenPluginDetail, formatUsernameLabel, resolvePluginCapabilities } from '../../utils/pluginPermissionUtils';
import { PluginCenterToolbar, type PluginViewMode } from './PluginCenterToolbar';
import {
  PluginCreateModal,
  createPluginFromForm,
  type PluginCreateFormValues,
} from './PluginCreateModal';
import { PluginCardGrid } from './PluginCardGrid';
import { PluginListTable } from './PluginListTable';
import { PluginVersionManagement } from './PluginVersionManagement';
import { getPipeAiPlugins, getPipeAiPluginBundle, subscribePipeAiAssets } from '../../data/pipeAiAssetRegistry';
import type { PipeAiPluginEditRequest } from '../../data/pipeAiNavigation';
import { buildPluginCopy } from '../../utils/pluginCopy';
import '../../styles/pluginCenter.css';

function nowDatetime() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

type PluginCenterView =
  | { type: 'list' }
  | {
      type: 'versions';
      pluginId: string;
      initialVersions?: PluginVersionItem[];
      autoDevelopVersionId?: string;
      autoOpenAssistant?: boolean;
      aiCreateMode?: boolean;
    };

interface PluginCenterHomeProps {
  editRequest?: PipeAiPluginEditRequest | null;
  onEditRequestConsumed?: () => void;
}

export function PluginCenterHome({ editRequest, onEditRequestConsumed }: PluginCenterHomeProps) {
  const navigate = useNavigate();
  const [view, setView] = useState<PluginCenterView>({ type: 'list' });
  const [plugins, setPlugins] = useState<PluginItem[]>(PLUGINS);
  const [keyword, setKeyword] = useState('');

  useEffect(() => {
    const syncPipeAiPlugins = () => {
      const extra = getPipeAiPlugins();
      if (extra.length === 0) return;
      setPlugins((prev) => {
        const ids = new Set(prev.map((item) => item.id));
        const toAdd = extra
          .map((bundle) => bundle.plugin)
          .filter((plugin) => !ids.has(plugin.id));
        return toAdd.length > 0 ? [...toAdd, ...prev] : prev;
      });
    };

    syncPipeAiPlugins();
    return subscribePipeAiAssets(syncPipeAiPlugins);
  }, []);

  useEffect(() => {
    if (!editRequest) return;

    const bundle = getPipeAiPluginBundle(editRequest.pluginId);
    if (bundle) {
      setPlugins((prev) => {
        if (prev.some((item) => item.id === bundle.plugin.id)) return prev;
        return [bundle.plugin, ...prev];
      });
    }

    setView({
      type: 'versions',
      pluginId: editRequest.pluginId,
      initialVersions: bundle ? [bundle.version] : undefined,
      autoDevelopVersionId: editRequest.versionId,
      autoOpenAssistant: false,
      aiCreateMode: false,
    });
    onEditRequestConsumed?.();
  }, [editRequest, onEditRequestConsumed]);
  const [developerFilter, setDeveloperFilter] = useState<string | undefined>();
  const [categoryFilter, setCategoryFilter] = useState<PluginCategory | undefined>();
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<PluginViewMode>('card');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  const selectedPlugin = useMemo(
    () => (view.type === 'versions' ? plugins.find((p) => p.id === view.pluginId) : undefined),
    [view, plugins],
  );

  // 仅当前用户有管理权限的插件才可见，无管理权限的插件不在列表中出现
  const manageablePlugins = useMemo(
    () => plugins.filter((p) => canOpenPluginDetail(p)),
    [plugins],
  );

  const developerOptions = useMemo(() => {
    const names = [...new Set(manageablePlugins.map((p) => p.developer))].sort();
    return names.map((name) => ({ label: formatUsernameLabel(name), value: name }));
  }, [manageablePlugins]);

  const filteredPlugins = useMemo(() => {
    let result = [...manageablePlugins];

    if (keyword.trim()) {
      const kw = keyword.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(kw) ||
          p.identifier.toLowerCase().includes(kw),
      );
    }

    if (developerFilter) {
      result = result.filter((p) => p.developer === developerFilter);
    }

    if (categoryFilter && categoryFilter !== 'all') {
      result = result.filter((p) => p.category === categoryFilter);
    }

    return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [manageablePlugins, keyword, developerFilter, categoryFilter]);

  const paginatedPlugins = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredPlugins.slice(start, start + pageSize);
  }, [filteredPlugins, currentPage, pageSize]);

  /** 上下线可逆 → 确认已下沉到列表行按钮上的 PipeConfirm（弹窗只留权限拦截） */
  const handleToggleStatus = (plugin: PluginItem) => {
    if (!resolvePluginCapabilities(plugin).canToggleStatus) {
      message.warning('没有该插件的管理权限');
      return;
    }
    const isOnline = plugin.status === 'online';
    setPlugins((prev) =>
      prev.map((p) =>
        p.id === plugin.id
          ? { ...p, status: isOnline ? 'offline' : 'online', updatedAt: nowDatetime() }
          : p,
      ),
    );
    message.success(isOnline ? `插件「${plugin.name}」已下线` : `插件「${plugin.name}」已上线`);
  };

  const handleOpenPlugin = (plugin: PluginItem) => {
    if (!canOpenPluginDetail(plugin)) {
      message.warning('没有该插件的管理权限，无法进入详情页进行管理');
      return;
    }
    setView({ type: 'versions', pluginId: plugin.id });
  };

  const handleCreatePlugin = (values: PluginCreateFormValues) => {
    const newPlugin = createPluginFromForm(values, 'osc-admin');
    setPlugins((prev) => [newPlugin, ...prev]);
    setCreateModalOpen(false);
    message.success('插件创建成功');
    setView({ type: 'versions', pluginId: newPlugin.id });
  };

  /**
   * 复制插件：系统预置插件唯一的「改」的途径。
   * 复制出来是企业自建、版本未发布、无引用，然后直接进副本详情继续配置。
   */
  const handleCopyPlugin = (source: PluginItem, sourceVersions: PluginVersionItem[]) => {
    const { plugin: copy, versions } = buildPluginCopy(
      source,
      plugins.map((p) => p.identifier),
      sourceVersions,
    );
    setPlugins((prev) => [copy, ...prev]);
    setView({ type: 'versions', pluginId: copy.id, initialVersions: versions });
    if (source.isBuiltIn) {
      message.success(
        `已复制为「${copy.name}」，副本为企业自建插件，可修改基础信息、版本内容与管理权限`,
      );
    } else {
      message.success(`已复制为「${copy.name}」`);
    }
  };

  const handleAiCreateOpen = () => {
    navigate('/pipe-ai?action=create_plugin');
  };

  if (view.type === 'versions' && selectedPlugin) {
    return (
      <PluginVersionManagement
        plugin={selectedPlugin}
        onBack={() => setView({ type: 'list' })}
        initialVersions={view.initialVersions}
        autoDevelopVersionId={view.autoDevelopVersionId}
        autoOpenAssistant={view.autoOpenAssistant}
        aiCreateMode={view.aiCreateMode}
        existingPluginIdentifiers={plugins
          .filter((p) => p.id !== view.pluginId)
          .map((p) => p.identifier)}
        onPluginUpdate={(updated) => {
          setPlugins((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        }}
        onPluginCopy={handleCopyPlugin}
      />
    );
  }

  return (
    <div className="plugin-center">
      <main className="plugin-center__main plugin-center__main--full">
        <div className="plugin-center__page-header">
          <PluginCenterToolbar
            keyword={keyword}
            onKeywordChange={(v) => {
              setKeyword(v);
              setCurrentPage(1);
            }}
            developerFilter={developerFilter}
            onDeveloperFilterChange={(v) => {
              setDeveloperFilter(v || undefined);
              setCurrentPage(1);
            }}
            developerOptions={developerOptions}
            categoryFilter={categoryFilter}
            onCategoryFilterChange={(v) => {
              setCategoryFilter(v);
              setCurrentPage(1);
            }}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onCreatePlugin={() => setCreateModalOpen(true)}
            onAiCreatePlugin={handleAiCreateOpen}
          />
        </div>

        <div className="plugin-center__content">
          {viewMode === 'card' ? (
            <>
              <PluginCardGrid
                plugins={paginatedPlugins}
                onOpen={handleOpenPlugin}
                canOpen={canOpenPluginDetail}
              />
              {filteredPlugins.length > pageSize && (
                <div className="plugin-center__pagination">
                  <Pagination
                    current={currentPage}
                    pageSize={pageSize}
                    total={filteredPlugins.length}
                    showSizeChanger
                    pageSizeOptions={['12', '24', '48']}
                    showTotal={(total) => `共 ${total} 个插件`}
                    onChange={(page, size) => {
                      setCurrentPage(page);
                      setPageSize(size);
                    }}
                  />
                </div>
              )}
            </>
          ) : (
            <PluginListTable
              plugins={paginatedPlugins}
              pagination={{
                current: currentPage,
                pageSize,
                total: filteredPlugins.length,
              }}
              onPaginationChange={(page, size) => {
                setCurrentPage(page);
                setPageSize(size);
              }}
              onToggleStatus={handleToggleStatus}
              onOpen={handleOpenPlugin}
              canOpen={canOpenPluginDetail}
            />
          )}
        </div>
      </main>

      <PluginCreateModal
        open={createModalOpen}
        existingIdentifiers={plugins.map((p) => p.identifier)}
        onCancel={() => setCreateModalOpen(false)}
        onSaveAndConfigure={handleCreatePlugin}
      />

    </div>
  );
}
