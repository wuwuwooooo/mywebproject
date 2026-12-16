import { useEffect, useState } from 'react';
import { Button, Checkbox, InputNumber, Radio, message } from 'antd';
import { SettingOutlined } from '@ant-design/icons';
import {
  PLUGIN_AUDIT_POLICY_LABELS,
  PLUGIN_AUDIT_POLICY_OPTIONS,
  type PluginAuditPolicy,
} from '../../data/pluginAuditPolicy';
import { savePluginAuditPolicy, usePluginAuditPolicy } from '../../utils/pluginAuditPolicyStore';
import {
  PIPELINE_CREATE_KINDS,
  PIPELINE_CREATE_KIND_DESCS,
  PIPELINE_CREATE_KIND_LABELS,
  validatePipelineCreateKinds,
  type PipelineCreateKind,
} from '../../data/pipelineCreatePolicy';
import {
  savePipelineCreateKinds,
  usePipelineCreateKinds,
} from '../../utils/pipelineCreatePolicyStore';
import {
  DEFAULT_LOG_RETENTION_DAYS,
  LOG_RETENTION_MAX_DAYS,
  LOG_RETENTION_MIN_DAYS,
  saveLogRetentionDays,
  useLogRetentionDays,
} from '../../utils/logRetentionStore';
import '../../styles/systemSettings.css';

/** 通用配置：企业级通用策略（插件审核策略、流水线创建策略、流水线任务日志保存时长）。 */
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

  /* ── 流水线创建策略（草稿 + 页脚统一保存） ── */
  const createKinds = usePipelineCreateKinds();
  const [createKindsDraft, setCreateKindsDraft] = useState<PipelineCreateKind[]>(createKinds);
  useEffect(() => {
    setCreateKindsDraft(createKinds);
  }, [createKinds]);

  const policyDirty = policyDraft !== policy;
  const retentionDirty = retentionDraft !== retentionDays;
  /*
   * 数组按集合比较而不是按索引：Checkbox.Group 回传的顺序取决于用户点选的先后，
   * 勾回原样后若按索引比会误判成「有未保存修改」。
   */
  const createKindsDirty =
    createKindsDraft.length !== createKinds.length ||
    !createKindsDraft.every((kind) => createKinds.includes(kind));
  const dirty = policyDirty || retentionDirty || createKindsDirty;
  const activePolicySummary = PLUGIN_AUDIT_POLICY_OPTIONS.find(
    (item) => item.value === policyDraft,
  )?.summary;

  /* 页脚摘要：三种全开时写「全部」，否则列出具体方式，比「3 种」更直接 */
  const activeCreateKindsText =
    createKinds.length === PIPELINE_CREATE_KINDS.length
      ? '全部'
      : createKinds.map((kind) => PIPELINE_CREATE_KIND_LABELS[kind]).join('、');

  const handleSave = () => {
    if (!dirty) return;
    /* 至少保留一种：全关等于关停创建能力，属配置失误，拦在这里而不是让它存进去 */
    const createKindsError = createKindsDirty
      ? validatePipelineCreateKinds(createKindsDraft)
      : null;
    if (createKindsError) {
      message.warning(createKindsError);
      return;
    }
    if (policyDirty) savePluginAuditPolicy(policyDraft);
    if (retentionDirty) saveLogRetentionDays(retentionDraft);
    if (createKindsDirty) savePipelineCreateKinds(createKindsDraft);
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

      {/* ── 流水线创建策略 ── */}
      <section className="system-settings__section">
        <h3 className="system-settings__section-title">流水线创建策略</h3>
        <p className="system-settings__section-desc">
          控制企业内允许的流水线创建方式，至少保留一种。取消勾选的创建入口将在流水线页面上不再出现。
        </p>

        <Checkbox.Group
          className="system-settings__create-kinds"
          value={createKindsDraft}
          /* 归一成固定顺序再存：顺序固定，页脚摘要与「唯一一种」提示才不会随点选顺序跳 */
          onChange={(value) =>
            setCreateKindsDraft(
              PIPELINE_CREATE_KINDS.filter((kind) => (value as PipelineCreateKind[]).includes(kind)),
            )
          }
        >
          {PIPELINE_CREATE_KINDS.map((kind) => (
            <Checkbox key={kind} value={kind}>
              <span className="system-settings__create-kind-label">
                {PIPELINE_CREATE_KIND_LABELS[kind]}
              </span>
              <span className="system-settings__create-kind-desc">
                {PIPELINE_CREATE_KIND_DESCS[kind]}
              </span>
            </Checkbox>
          ))}
        </Checkbox.Group>

        {/* 只勾一项时说明这是「唯一可用方式」——管理者容易以为漏勾就少了个选项 */}
        {createKindsDraft.length === 1 && (
          <p className="system-settings__hint">
            当前只剩「{PIPELINE_CREATE_KIND_LABELS[createKindsDraft[0]]}」一种创建方式，员工将只能通过该方式创建流水线。
          </p>
        )}
        {createKindsDraft.length === 0 && (
          <p className="system-settings__hint system-settings__hint--danger">
            至少保留一种创建方式，否则企业内将无法创建流水线。
          </p>
        )}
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
          创建方式 <b>{activeCreateKindsText}</b>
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
