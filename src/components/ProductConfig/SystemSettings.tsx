import { useEffect, useState } from 'react';
import { Button, Modal, Radio, message } from 'antd';
import { PlusOutlined, SettingOutlined } from '@ant-design/icons';
import {
  PLUGIN_AUDIT_POLICY_LABELS,
  PLUGIN_AUDIT_POLICY_OPTIONS,
  type PluginAuditPolicy,
} from '../../data/pluginAuditPolicy';
import {
  SCHEDULING_CLUSTER_AUTH_LABELS,
  SCHEDULING_CLUSTER_STATUS_LABELS,
  resolveSchedulingCluster,
  type SchedulingCluster,
} from '../../data/pipelineSchedulingClusters';
import { savePluginAuditPolicy, usePluginAuditPolicy } from '../../utils/pluginAuditPolicyStore';
import {
  addSchedulingCluster,
  markSchedulingClusterChecked,
  removeSchedulingCluster,
  setDefaultSchedulingCluster,
  updateSchedulingCluster,
  useDefaultSchedulingClusterId,
  useSchedulingClusters,
} from '../../utils/schedulingClusterStore';
import {
  SchedulingClusterFormModal,
  type SchedulingClusterSubmitPayload,
} from './SchedulingClusterFormModal';
import '../../styles/systemSettings.css';

/** 通用配置：企业级通用策略（插件审核策略）与资源接入配置（调度集群）。 */
export function SystemSettings() {
  /* ── 插件审核策略（草稿 + 页脚统一保存） ── */
  const policy = usePluginAuditPolicy();
  const [policyDraft, setPolicyDraft] = useState<PluginAuditPolicy>(policy);
  useEffect(() => {
    setPolicyDraft(policy);
  }, [policy]);

  /* ── 调度集群（接入/编辑即时生效；默认集群与策略一起保存） ── */
  const clusters = useSchedulingClusters();
  const defaultClusterId = useDefaultSchedulingClusterId();
  const [clusterDraft, setClusterDraft] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCluster, setEditingCluster] = useState<SchedulingCluster | null>(null);

  // 草稿集群可能已被删除，或在外部被切换，取一个仍然有效的值
  const effectiveClusterDraft =
    clusterDraft && clusters.some((cluster) => cluster.id === clusterDraft)
      ? clusterDraft
      : defaultClusterId;

  const policyDirty = policyDraft !== policy;
  const clusterDirty = effectiveClusterDraft !== defaultClusterId;
  const dirty = policyDirty || clusterDirty;
  const activePolicySummary = PLUGIN_AUDIT_POLICY_OPTIONS.find(
    (item) => item.value === policyDraft,
  )?.summary;
  const currentCluster = resolveSchedulingCluster(clusters, defaultClusterId);

  const handleSave = () => {
    if (!dirty) return;
    if (policyDirty) savePluginAuditPolicy(policyDraft);
    if (clusterDirty) setDefaultSchedulingCluster(effectiveClusterDraft);
    message.success('通用配置已保存');
  };

  const handleSubmitCluster = ({ input, testResult }: SchedulingClusterSubmitPayload) => {
    if (editingCluster) {
      const updated = updateSchedulingCluster(editingCluster.id, input);
      if (updated && testResult) {
        markSchedulingClusterChecked(updated.id, 'connected', testResult.load);
      }
      message.success(`集群「${input.name}」已更新`);
    } else {
      const created = addSchedulingCluster(input);
      if (testResult) {
        markSchedulingClusterChecked(created.id, 'connected', testResult.load);
      }
      message.success(`集群「${input.name}」已接入`);
    }
    setFormOpen(false);
    setEditingCluster(null);
  };

  const handleDeleteCluster = (cluster: SchedulingCluster) => {
    if (clusters.length <= 1) {
      message.warning('至少保留一个调度集群，可直接编辑该集群的接入信息');
      return;
    }
    const isDefault = cluster.id === defaultClusterId;
    Modal.confirm({
      title: `确认删除集群「${cluster.name}」`,
      content: isDefault
        ? '该集群当前为默认调度集群，删除后将自动改选剩余集群中的第一个为默认集群；已发布流水线的历史运行记录不受影响。'
        : '删除后该集群不可再被流水线调度，历史运行记录不受影响。',
      okText: '确认删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: () => {
        const next = removeSchedulingCluster(cluster.id);
        message.success(
          `集群「${cluster.name}」已删除${isDefault && next ? `，默认集群已切换为「${next.name}」` : ''}`,
        );
      },
    });
  };

  const clusterMeta = (cluster: SchedulingCluster) =>
    [
      cluster.apiServer,
      `命名空间 ${cluster.namespace}`,
      SCHEDULING_CLUSTER_AUTH_LABELS[cluster.authType],
      cluster.load !== undefined ? `负载 ${cluster.load}%` : undefined,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <div className="system-settings">
      <div className="system-settings__header">
        <h2 className="system-settings__title">
          <SettingOutlined className="system-settings__title-icon" />
          通用配置
        </h2>
      </div>

      <p className="system-settings__intro">企业级通用策略，保存后即对全企业生效。</p>

      {/* ── 插件审核策略 ── */}
      <section className="system-settings__section">
        <h3 className="system-settings__section-title">插件审核策略</h3>
        <p className="system-settings__section-desc">
          控制新建的插件版本在发布前是否需要插件管理员审核。
        </p>

        <Radio.Group
          className="system-settings__radios"
          value={policyDraft}
          onChange={(event) => setPolicyDraft(event.target.value as PluginAuditPolicy)}
        >
          {PLUGIN_AUDIT_POLICY_OPTIONS.map((option) => (
            <Radio key={option.value} value={option.value}>
              {option.label}
            </Radio>
          ))}
        </Radio.Group>
        <p className="system-settings__hint">{activePolicySummary}</p>
      </section>

      {/* ── 调度集群配置 ── */}
      <section className="system-settings__section">
        <div className="system-settings__section-head">
          <div className="system-settings__section-heading">
            <h3 className="system-settings__section-title">调度集群配置</h3>
            <p className="system-settings__section-desc">
              接入客户自有集群，流水线任务默认调度到所选集群执行；集群凭证由平台加密存储。
            </p>
          </div>
          <Button
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingCluster(null);
              setFormOpen(true);
            }}
          >
            接入集群
          </Button>
        </div>

        <Radio.Group
          className="system-settings__clusters"
          value={effectiveClusterDraft}
          onChange={(event) => setClusterDraft(event.target.value as string)}
        >
          {clusters.map((cluster) => (
            <div className="system-settings__cluster" key={cluster.id}>
              <Radio value={cluster.id} className="system-settings__cluster-radio">
                <span className="system-settings__cluster-line">
                  <span className="system-settings__cluster-name">{cluster.name}</span>
                  <span
                    className={`system-settings__cluster-status system-settings__cluster-status--${cluster.status}`}
                  >
                    {SCHEDULING_CLUSTER_STATUS_LABELS[cluster.status]}
                  </span>
                </span>
                <span className="system-settings__cluster-meta">{clusterMeta(cluster)}</span>
              </Radio>
              <span className="system-settings__cluster-actions">
                <Button
                  type="link"
                  size="small"
                  onClick={() => {
                    setEditingCluster(cluster);
                    setFormOpen(true);
                  }}
                >
                  编辑
                </Button>
                <Button
                  type="link"
                  size="small"
                  danger
                  onClick={() => handleDeleteCluster(cluster)}
                >
                  删除
                </Button>
              </span>
            </div>
          ))}
        </Radio.Group>

        <p className="system-settings__hint">
          选中项即为默认调度集群；集群连通性可随时在「编辑」中重新测试。
        </p>
      </section>

      <div className="system-settings__footer">
        <span className="system-settings__footer-status">
          当前生效：<b>{PLUGIN_AUDIT_POLICY_LABELS[policy]}</b>
          <span className="system-settings__footer-sep">·</span>
          默认调度集群 <b>{currentCluster?.name ?? '-'}</b>
          {dirty && <span className="system-settings__footer-dirty">（有未保存修改）</span>}
        </span>
        <Button type="primary" disabled={!dirty} onClick={handleSave}>
          保存配置
        </Button>
      </div>

      <SchedulingClusterFormModal
        open={formOpen}
        cluster={editingCluster}
        existingNames={clusters.map((cluster) => cluster.name)}
        onCancel={() => {
          setFormOpen(false);
          setEditingCluster(null);
        }}
        onSubmit={handleSubmitCluster}
      />
    </div>
  );
}
