import { useEffect, useState } from 'react';
import { Button, InputNumber, Radio, message } from 'antd';
import { SettingOutlined } from '@ant-design/icons';
import {
  PLUGIN_AUDIT_POLICY_LABELS,
  PLUGIN_AUDIT_POLICY_OPTIONS,
  type PluginAuditPolicy,
} from '../../data/pluginAuditPolicy';
import { savePluginAuditPolicy, usePluginAuditPolicy } from '../../utils/pluginAuditPolicyStore';
import {
  DEFAULT_LOG_RETENTION_DAYS,
  LOG_RETENTION_MAX_DAYS,
  LOG_RETENTION_MIN_DAYS,
  saveLogRetentionDays,
  useLogRetentionDays,
} from '../../utils/logRetentionStore';
import '../../styles/systemSettings.css';

/** 通用配置：企业级通用策略（插件审核策略、流水线任务日志保存时长）。 */
export function SystemSettings() {
  /* ── 插件审核策略（草稿 + 页脚统一保存） ── */
  const policy = usePluginAuditPolicy();
  const [policyDraft, setPolicyDraft] = useState<PluginAuditPolicy>(policy);
  useEffect(() => {
    setPolicyDraft(policy);
  }, [policy]);

  /* ── 流水线任务日志保存时长（草稿 + 页脚统一保存） ── */
  const retentionDays = useLogRetentionDays();
  const [retentionDraft, setRetentionDraft] = useState<number>(retentionDays);
  useEffect(() => {
    setRetentionDraft(retentionDays);
  }, [retentionDays]);

  const policyDirty = policyDraft !== policy;
  const retentionDirty = retentionDraft !== retentionDays;
  const dirty = policyDirty || retentionDirty;
  const activePolicySummary = PLUGIN_AUDIT_POLICY_OPTIONS.find(
    (item) => item.value === policyDraft,
  )?.summary;

  const handleSave = () => {
    if (!dirty) return;
    if (policyDirty) savePluginAuditPolicy(policyDraft);
    if (retentionDirty) saveLogRetentionDays(retentionDraft);
    message.success('通用配置已保存');
  };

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

      {/* ── 流水线任务日志保存时长 ── */}
      <section className="system-settings__section">
        <h3 className="system-settings__section-title">流水线任务日志保存时长</h3>
        <p className="system-settings__section-desc">
          设置流水线任务日志的保存时长，超过保存时长的日志将被清理，查看时提示「日志过期已清理」。
        </p>

        <div className="system-settings__retention">
          <InputNumber
            min={LOG_RETENTION_MIN_DAYS}
            max={LOG_RETENTION_MAX_DAYS}
            precision={0}
            value={retentionDraft}
            className="system-settings__retention-input"
            onChange={(value) => {
              if (value !== null) setRetentionDraft(value);
            }}
          />
          <span className="system-settings__retention-unit">天</span>
          <span className="system-settings__retention-range">
            支持 7～90 天，默认 {DEFAULT_LOG_RETENTION_DAYS} 天
          </span>
        </div>
      </section>

      <div className="system-settings__footer">
        <span className="system-settings__footer-status">
          当前生效：<b>{PLUGIN_AUDIT_POLICY_LABELS[policy]}</b>
          <span className="system-settings__footer-sep">·</span>
          日志保存 <b>{retentionDays}</b> 天
          {dirty && <span className="system-settings__footer-dirty">（有未保存修改）</span>}
        </span>
        <Button type="primary" disabled={!dirty} onClick={handleSave}>
          保存配置
        </Button>
      </div>
    </div>
  );
}
