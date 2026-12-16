import { useMemo, useState } from 'react';
import { Button, Empty, Modal, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { PluginItem } from '../../data/mockPlugins';
import {
  getPluginVersions,
  type PluginVersionItem,
} from '../../data/mockPluginVersions';
import {
  PLUGIN_AUDIT_POLICY_LABELS,
  isPluginAuditRequired,
} from '../../data/pluginAuditPolicy';
import { usePluginAuditPolicy } from '../../utils/pluginAuditPolicyStore';
import { resolvePluginCapabilities } from '../../utils/pluginPermissionUtils';
import { PluginDetailTopBar } from './PluginDetailTopBar';
import { PluginDetailSidebar, type PluginDetailMenuKey } from './PluginDetailSidebar';
import { PluginVersionCreateModal, type PluginVersionFormValues } from './PluginVersionCreateModal';
import { PluginDevelopPage } from './PluginDevelopPage';
import { PluginVersionListTable } from './PluginVersionListTable';
import { PluginPermissionManagement } from './PluginPermissionManagement';
import { DeleteConfirmModal } from '../Shared/DeleteConfirmModal';
import { PluginBasicInfoPanel } from './PluginBasicInfoPanel';

const UNPUBLISH_CONFIRM =
  '取消发布后，编排流水线时不可选择此插件版本，确认取消？';

interface PluginVersionManagementProps {
  plugin: PluginItem;
  onBack: () => void;
  onPluginUpdate: (plugin: PluginItem) => void;
  onPluginCopy: (plugin: PluginItem, versions: PluginVersionItem[]) => void;
  initialVersions?: PluginVersionItem[];
  autoDevelopVersionId?: string;
  autoOpenAssistant?: boolean;
  aiCreateMode?: boolean;
  existingPluginIdentifiers?: string[];
}

function nowStr() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

export function PluginVersionManagement({
  plugin,
  onBack,
  onPluginUpdate,
  onPluginCopy,
  initialVersions,
  autoDevelopVersionId,
  autoOpenAssistant,
  aiCreateMode,
  existingPluginIdentifiers,
}: PluginVersionManagementProps) {
  const [activeMenu, setActiveMenu] = useState<PluginDetailMenuKey>('versions');
  /** 审核策略来自「产品配置 → 系统设置 → 通用配置 → 插件审核策略」，保存后此处即时生效 */
  const auditPolicy = usePluginAuditPolicy();
  const [versions, setVersions] = useState<PluginVersionItem[]>(
    () => initialVersions ?? getPluginVersions(plugin.id),
  );
  const [createModalOpen, setCreateModalOpen] = useState(false);
  /** 待删除的版本：重删除走 DeleteConfirmModal（输入版本号才解锁） */
  const [pendingDelete, setPendingDelete] = useState<PluginVersionItem | null>(null);
  const [developVersionId, setDevelopVersionId] = useState<string | null>(
    autoDevelopVersionId ?? null,
  );
  const [copySource, setCopySource] = useState<PluginVersionItem | null>(null);

  /** 本插件允许做什么，全页唯一来源（系统预置与企业自建在此分叉） */
  const capabilities = resolvePluginCapabilities(plugin);
  /** 系统预置插件不受企业插件审核策略约束：版本发布 = 启用某个平台版本 */
  const auditApplies = !plugin.isBuiltIn;
  const auditEnabled = auditApplies && isPluginAuditRequired(auditPolicy);

  const existingVersionNumbers = useMemo(() => versions.map((v) => v.version), [versions]);

  const handleCreateVersion = (values: PluginVersionFormValues) => {
    const sourceRuntime = copySource?.runtime ?? 'serverless';
    const newVersion: PluginVersionItem = {
      id: `v-${plugin.id}-${Date.now()}`,
      pluginId: plugin.id,
      version: values.version,
      description: values.description,
      runtime: sourceRuntime,
      status: 'unpublished',
      updatedAt: nowStr(),
      updatedBy: '当前用户',
      pipelineRefCount: 0,
      templateRefCount: 0,
    };
    setVersions((prev) => [newVersion, ...prev]);
    setCreateModalOpen(false);
    setCopySource(null);
    message.success(`版本 v${values.version} 已创建`);
  };

  const handleCopyVersion = (source: PluginVersionItem) => {
    setCopySource(source);
    setCreateModalOpen(true);
  };

  const handleConfigure = (version: PluginVersionItem) => {
    setDevelopVersionId(version.id);
  };

  const handlePublish = (version: PluginVersionItem) => {
    setVersions((prev) =>
      prev.map((v) =>
        v.id === version.id
          ? { ...v, status: 'published', updatedAt: nowStr(), updatedBy: '当前用户' }
          : v,
      ),
    );
    message.success(`版本 v${version.version} 已发布`);
  };

  const handleUnpublish = (version: PluginVersionItem) => {
    Modal.confirm({
      title: '确认取消发布',
      content: UNPUBLISH_CONFIRM,
      okText: '确认',
      cancelText: '取消',
      onOk: () => {
        setVersions((prev) =>
          prev.map((v) =>
            v.id === version.id
              ? { ...v, status: 'unpublished', updatedAt: nowStr(), updatedBy: '当前用户' }
              : v,
          ),
        );
        message.success(`版本 v${version.version} 已取消发布`);
      },
    });
  };

  const handleSubmitReview = (version: PluginVersionItem) => {
    setVersions((prev) =>
      prev.map((v) =>
        v.id === version.id
          ? { ...v, status: 'reviewing', updatedAt: nowStr(), updatedBy: '当前用户' }
          : v,
      ),
    );
    message.success(`版本 v${version.version} 已提交审核`);
  };

  const handleWithdrawReview = (version: PluginVersionItem) => {
    Modal.confirm({
      title: '确认撤回审核',
      content: '撤回后版本将恢复为未发布状态，可继续编辑。',
      okText: '确认撤回',
      cancelText: '取消',
      onOk: () => {
        setVersions((prev) =>
          prev.map((v) =>
            v.id === version.id
              ? { ...v, status: 'unpublished', updatedAt: nowStr(), updatedBy: '当前用户' }
              : v,
          ),
        );
        message.success('已撤回审核');
      },
    });
  };

  const handleResubmitReview = (version: PluginVersionItem) => {
    handleSubmitReview(version);
  };

  const handleDelete = (version: PluginVersionItem) => {
    if (version.status === 'published') {
      message.warning('请先取消发布再进行删除');
      return;
    }
    /* 版本删除不可恢复，且可能被流水线 / 模板引用 → 交给双重保险弹窗，
       后果文案在弹窗里按引用数分支出（原来这里的 refHint 拼接逻辑整体搬了过去） */
    setPendingDelete(version);
  };

  /** 上线 / 下线可逆，确认已下沉到顶栏按钮上的 PipeConfirm（飞书：频繁确认用气泡确认框） */
  const handleTogglePluginStatus = () => {
    const isOnline = plugin.status === 'online';
    onPluginUpdate({
      ...plugin,
      status: isOnline ? 'offline' : 'online',
      updatedAt: nowStr(),
    });
    message.success(isOnline ? `插件「${plugin.name}」已下线` : `插件「${plugin.name}」已上线`);
  };

  const renderContent = () => {
    if (activeMenu === 'versions') {
      return (
        <>
          <div className="plugin-detail__content-header">
            <div className="plugin-detail__content-heading">
              <h2 className="plugin-detail__content-title">版本管理与发布</h2>
              {plugin.isBuiltIn ? (
                <p className="plugin-detail__content-tip">
                  系统预置插件的版本随产品版本提供，不支持新建、复制、删除或修改版本内容。
                  <span className="plugin-detail__content-policy">
                    发布 / 取消发布用于启停该版本在编排页的可选状态；点版本号可查看完整配置。
                  </span>
                </p>
              ) : (
                <p className="plugin-detail__content-tip">
                  若需要供企业内其他用户使用，须先发布版本。
                  <span className="plugin-detail__content-policy">
                    {`当前审核策略：${PLUGIN_AUDIT_POLICY_LABELS[auditPolicy]}，可在「产品配置 → 系统设置 → 通用配置 → 插件审核策略」中调整`}
                  </span>
                </p>
              )}
            </div>
            {capabilities.canCreateVersion ? (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setCopySource(null);
                  setCreateModalOpen(true);
                }}
              >
                新建版本
              </Button>
            ) : null}
          </div>
          <PluginVersionListTable
            plugin={plugin}
            versions={versions}
            auditEnabled={auditEnabled}
            capabilities={capabilities}
            onConfigure={handleConfigure}
            onCopy={handleCopyVersion}
            onDelete={handleDelete}
            onPublish={handlePublish}
            onUnpublish={handleUnpublish}
            onSubmitReview={handleSubmitReview}
            onWithdrawReview={handleWithdrawReview}
            onResubmitReview={handleResubmitReview}
          />
        </>
      );
    }

    if (activeMenu === 'basic') {
      return (
        <PluginBasicInfoPanel
          plugin={plugin}
          editable={capabilities.canEditBasicInfo}
          onSave={onPluginUpdate}
        />
      );
    }

    if (activeMenu === 'permission') {
      return (
        <PluginPermissionManagement
          plugin={plugin}
          capabilities={capabilities}
          onPluginUpdate={onPluginUpdate}
        />
      );
    }

    const placeholders: Record<PluginDetailMenuKey, string> = {
      basic: '',
      versions: '',
      advanced_config: plugin.isBuiltIn
        ? '系统预置插件的高级配置随产品版本维护，不支持修改'
        : '高级配置页开发中',
      permission: '',
      delete: '删除插件页开发中',
    };

    return (
      <div className="plugin-center__placeholder-panel">
        <Empty description={placeholders[activeMenu]} />
      </div>
    );
  };

  const developVersion = versions.find((v) => v.id === developVersionId);

  if (developVersion) {
    return (
      <PluginDevelopPage
        key={developVersion.id}
        plugin={plugin}
        version={developVersion}
        existingVersions={existingVersionNumbers}
        auditEnabled={auditEnabled}
        canEditVersion={capabilities.canEditVersion}
        onBack={() => setDevelopVersionId(null)}
        onVersionUpdate={(updated) => {
          setVersions((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
        }}
        onVersionCreate={(created) => {
          setVersions((prev) => [created, ...prev]);
          setDevelopVersionId(created.id);
        }}
        onPluginUpdate={onPluginUpdate}
        aiCreateMode={aiCreateMode}
        autoOpenAssistant={autoOpenAssistant}
        existingPluginIdentifiers={existingPluginIdentifiers}
      />
    );
  }

  return (
    <div className="plugin-detail">
      <PluginDetailTopBar
        plugin={plugin}
        capabilities={capabilities}
        onBack={onBack}
        onCopyPlugin={() => onPluginCopy(plugin, versions)}
        onTogglePluginStatus={handleTogglePluginStatus}
      />

      <div className="plugin-detail__body">
        <PluginDetailSidebar
          activeKey={activeMenu}
          onSelect={setActiveMenu}
          capabilities={capabilities}
        />
        <main className="plugin-detail__content">{renderContent()}</main>
      </div>

      <PluginVersionCreateModal
        open={createModalOpen}
        title={copySource ? `复制版本 v${copySource.version}` : '新建版本'}
        existingVersions={existingVersionNumbers}
        initialValues={
          copySource
            ? { description: copySource.description }
            : { description: '初始化创建' }
        }
        onCancel={() => {
          setCreateModalOpen(false);
          setCopySource(null);
        }}
        onSubmit={handleCreateVersion}
      />

      <DeleteConfirmModal
        open={pendingDelete !== null}
        title="删除插件版本"
        targetName={pendingDelete ? `v${pendingDelete.version}` : ''}
        confirmText="删除版本"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          setVersions((prev) => prev.filter((v) => v.id !== pendingDelete.id));
          message.success(`版本 v${pendingDelete.version} 已删除`);
          setPendingDelete(null);
        }}
      >
        <p>版本删除后不可恢复。</p>
        {pendingDelete &&
        (pendingDelete.pipelineRefCount > 0 || pendingDelete.templateRefCount > 0) ? (
          <p>
            当前版本已被 {pendingDelete.pipelineRefCount} 条流水线、
            {pendingDelete.templateRefCount} 个模板使用，删除后对应的流水线和模板将不可被正常使用。
          </p>
        ) : null}
      </DeleteConfirmModal>
    </div>
  );
}
