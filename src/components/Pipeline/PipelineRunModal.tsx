import { useEffect, useMemo, useState } from 'react';
import { Alert, Checkbox, Input, Modal, Radio, Select, Tag, Tooltip } from 'antd';
import { InfoCircleOutlined, LockOutlined, WarningOutlined } from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import type { PipelineGlobalVariable } from '../../data/mockPipelineGlobalVariables';
import {
  CHANGE_STATUS_LABEL,
  DEMO_GERRIT_CHANGES,
  PATCHSET_KIND_LABEL,
  type GerritChange,
  type GerritPatchSet,
} from '../../data/mockGerritChanges';
import {
  isCredentialVariableType,
  isSelectVariableType,
  parseMultiSelectDefaultValue,
  resolveVariableOptions,
  stringifyMultiSelectDefaultValue,
} from '../../utils/pipelineGlobalVariableUtils';
import { CredentialVariableSelect } from './CredentialVariableSelect';
import { useDefaultSchedulingCluster } from '../../utils/schedulingClusterStore';

/** 本次运行的代码检出方式 */
export type RunMode = 'branch' | 'patchset';

/** 运行确认后回传的结果：参数覆盖值 + 手动执行的补丁集与投票选择 */
export interface RunConfirmPayload {
  overrides: Record<string, string>;
  /** 按补丁集执行时选中的补丁集；按分支执行时为 undefined */
  patchset?: {
    change: GerritChange;
    patchSet: GerritPatchSet;
    /** 是否显式勾选回写投票 */
    writeVote: boolean;
  };
}

interface PipelineRunModalProps {
  open: boolean;
  pipeline?: PipelineItem;
  onCancel: () => void;
  /** 确认执行：回传运行参数覆盖值与手动执行选择 */
  onConfirm: (payload: RunConfirmPayload) => void;
  /** 该流水线的源是否为 Gerrit（是才展示「按补丁集执行」） */
  gerritSource?: boolean;
  /** 源配置的投票设置：未启用投票回写时，回写勾选项不可用 */
  voteEnabled?: boolean;
}

/** 可覆盖的运行参数；加密参数同样可覆盖（不回显原值） */
function getRuntimeVariables(pipeline?: PipelineItem): PipelineGlobalVariable[] {
  if (!pipeline?.globalVariables) return [];
  return pipeline.globalVariables.filter((item) => item.runtimeParam);
}

export function PipelineRunModal({
  open,
  pipeline,
  onCancel,
  onConfirm,
  gerritSource = false,
  voteEnabled = false,
}: PipelineRunModalProps) {
  const runtimeVariables = useMemo(() => getRuntimeVariables(pipeline), [pipeline]);
  /** 默认调度集群：来自「产品配置 → 通用配置 → 调度集群配置」，此处只读展示 */
  const schedulingCluster = useDefaultSchedulingCluster();
  /** 本次运行的覆盖值，初始化取参数默认值 */
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  /* ── 手动指定补丁集执行（场景六） ── */
  const [runMode, setRunMode] = useState<RunMode>('branch');
  const [changeNumber, setChangeNumber] = useState<number | undefined>(undefined);
  const [patchSetNumber, setPatchSetNumber] = useState<number | undefined>(undefined);
  /** 默认不勾选：手动执行默认不回写，避免排查时的重复执行把补丁集"顺手"投成通过 */
  const [writeVote, setWriteVote] = useState(false);

  // 依赖参数签名字符串而非对象引用：父级每次渲染都会新建 pipeline 对象，
  // 若直接依赖数组会让 effect 反复重置用户已填写的覆盖值。
  const runtimeSignature = runtimeVariables
    .map((item) => `${item.id}:${item.encrypted ? 1 : 0}:${item.defaultValue}`)
    .join('|');

  useEffect(() => {
    if (!open) return;
    const initial: Record<string, string> = {};
    runtimeVariables.forEach((item) => {
      // 加密参数不回显明文，留空表示沿用已存储的密文
      initial[item.id] = item.encrypted ? '' : item.defaultValue;
    });
    setOverrides(initial);
    // 每次打开都回到「按分支执行」，避免上一次手动选的补丁集被当成默认值
    setRunMode('branch');
    setChangeNumber(undefined);
    setPatchSetNumber(undefined);
    setWriteVote(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, runtimeSignature]);

  const setValue = (id: string, value: string) => {
    setOverrides((prev) => ({ ...prev, [id]: value }));
  };

  const renderField = (variable: PipelineGlobalVariable) => {
    const value = overrides[variable.id] ?? '';
    const encryptedHint = variable.encrypted
      ? '加密参数：留空则沿用已保存的密文，填写则覆盖'
      : undefined;

    /* 凭证参数：执行时换一条凭证，同样是选而不是填明文 */
    if (isCredentialVariableType(variable.type)) {
      return (
        <CredentialVariableSelect
          value={value}
          placeholder="选择本次运行使用的凭证"
          onChange={(next) => setValue(variable.id, next)}
        />
      );
    }

    if (isSelectVariableType(variable.type)) {
      const options = resolveVariableOptions(variable).map((opt) => ({
        value: opt.value,
        label: opt.label || opt.value,
      }));

      if (variable.type === 'multiSelect') {
        return (
          <Select
            mode="multiple"
            allowClear
            placeholder="请选择，留空则使用默认值"
            options={options}
            value={parseMultiSelectDefaultValue(value)}
            onChange={(vals) => setValue(variable.id, stringifyMultiSelectDefaultValue(vals))}
            maxTagCount="responsive"
          />
        );
      }

      return (
        <Select
          allowClear
          placeholder="请选择，留空则使用默认值"
          options={options}
          value={value || undefined}
          onChange={(val) => setValue(variable.id, val ?? '')}
        />
      );
    }

    return (
      <Input
        value={value}
        placeholder={encryptedHint ?? '留空则使用默认值'}
        onChange={(e) => setValue(variable.id, e.target.value)}
      />
    );
  };

  const fixedVariables = (pipeline?.globalVariables ?? []).filter((item) => !item.runtimeParam);

  /* ── 补丁集选择 ── */

  const selectedChange = useMemo(
    () => DEMO_GERRIT_CHANGES.find((c) => c.number === changeNumber),
    [changeNumber],
  );

  const selectedPatchSet = useMemo(
    () => selectedChange?.patchSets.find((p) => p.number === patchSetNumber),
    [selectedChange, patchSetNumber],
  );

  /** 最新补丁集号：用于判断所选补丁集是否已过期 */
  const latestPatchSetNumber = selectedChange?.patchSets[0]?.number;

  /** 所选补丁集是否为最新一版。非最新则不允许投正分 —— 历史版本通过不代表当前版本可用 */
  const isLatestPatchSet = selectedPatchSet
    ? selectedPatchSet.number === latestPatchSetNumber
    : false;

  /** 是否允许勾选回写投票：源要开启投票回写，且所选补丁集是最新一版 */
  const canWriteVote = voteEnabled && isLatestPatchSet;

  const changeOptions = DEMO_GERRIT_CHANGES.map((change) => ({
    value: change.number,
    label: `#${change.number} ${change.subject}`,
  }));

  const patchSetOptions = (selectedChange?.patchSets ?? []).map((patchSet) => ({
    value: patchSet.number,
    label: `补丁集 ${patchSet.number} · ${patchSet.revision} · ${PATCHSET_KIND_LABEL[patchSet.kind]}${
      patchSet.number === latestPatchSetNumber ? '（最新）' : ''
    }`,
  }));

  /** 补丁集模式必须选齐变更与补丁集；分支模式不受影响 */
  const patchsetIncomplete = runMode === 'patchset' && !(selectedChange && selectedPatchSet);

  /** 必填参数不能留空（加密参数留空可沿用已存密文，不算缺失） */
  const missingRequired = runtimeVariables.filter(
    (item) => item.required && !item.encrypted && !(overrides[item.id] ?? '').trim(),
  );

  return (
    <Modal
      open={open}
      title={`运行「${pipeline?.name ?? ''}」`}
      centered
      width={620}
      okText="开始运行"
      cancelText="取消"
      onCancel={onCancel}
      onOk={() => {
        // 分支模式只回传参数；补丁集模式额外带回变更与补丁集，是否投 replay 由 writeVote 决定
        onConfirm({
          overrides,
          patchset:
            runMode === 'patchset' && selectedChange && selectedPatchSet
              ? { change: selectedChange, patchSet: selectedPatchSet, writeVote: canWriteVote && writeVote }
              : undefined,
        });
      }}
      okButtonProps={{ disabled: missingRequired.length > 0 || patchsetIncomplete }}
      destroyOnHidden
      className="pipeline-run-modal"
    >
      <div className="pipeline-run-modal__body">
        <div className="pipeline-run-modal__row">
          <span className="pipeline-run-modal__label">代码源</span>
          <span className="pipeline-run-modal__static">
            {pipeline?.sourceRepo ?? '-'}
            <Tag className="pipeline-run-modal__branch">{pipeline?.sourceBranch ?? 'main'}</Tag>
          </span>
        </div>

        {/* ── 调度集群：取通用配置里的默认集群，只读；单条流水线的指定入口在编排侧 ── */}
        <div className="pipeline-run-modal__row">
          <Tooltip title="在「产品配置 → 通用配置 → 调度集群配置」中调整默认集群">
            <span className="pipeline-run-modal__label">调度集群</span>
          </Tooltip>
          <span className="pipeline-run-modal__static">
            {schedulingCluster.name}
            <Tag className="pipeline-run-modal__branch">默认</Tag>
          </span>
        </div>

        {/* ── 执行方式：Gerrit 源才提供「按补丁集执行」 ── */}
        {gerritSource ? (
          <div className="pipeline-run-modal__row pipeline-run-modal__row--mode">
            <span className="pipeline-run-modal__label">执行方式</span>
            <Radio.Group
              value={runMode}
              onChange={(e) => {
                setRunMode(e.target.value as RunMode);
                setWriteVote(false);
              }}
              className="pipeline-run-modal__mode-group"
            >
              <Radio value="branch">按分支最新提交</Radio>
              <Radio value="patchset">
                按补丁集执行
                <span className="pipeline-run-modal__new-badge">本期新增</span>
              </Radio>
            </Radio.Group>
          </div>
        ) : (
          <div className="pipeline-run-modal__row">
            <span className="pipeline-run-modal__label">触发方式</span>
            <span className="pipeline-run-modal__static">手动运行</span>
          </div>
        )}

        {/* ── 补丁集选择 ── */}
        {gerritSource && runMode === 'patchset' && (
          <div className="pipeline-run-modal__patchset">
            <div className="pipeline-run-modal__field">
              <div className="pipeline-run-modal__field-head">
                <span className="pipeline-run-modal__field-name">选择变更</span>
                <span className="pipeline-run-modal__field-desc">
                  仅可选择已上传到评审系统的补丁集，不支持本地代码
                </span>
              </div>
              <Select
                showSearch
                value={changeNumber}
                placeholder="按变更号或提交信息检索"
                options={changeOptions}
                onChange={(value) => {
                  setChangeNumber(value);
                  // 换变更后旧补丁集号不再适用，默认落到最新一版
                  const latest = DEMO_GERRIT_CHANGES.find((c) => c.number === value)?.patchSets[0];
                  setPatchSetNumber(latest?.number);
                  setWriteVote(false);
                }}
                optionFilterProp="label"
              />
            </div>

            {selectedChange && (
              <div className="pipeline-run-modal__field">
                <div className="pipeline-run-modal__field-head">
                  <span className="pipeline-run-modal__field-name">选择补丁集</span>
                  <span className="pipeline-run-modal__field-desc">
                    {selectedChange.project} · {selectedChange.branch} ·{' '}
                    {CHANGE_STATUS_LABEL[selectedChange.status]}
                  </span>
                </div>
                <Select
                  value={patchSetNumber}
                  options={patchSetOptions}
                  onChange={(value) => {
                    setPatchSetNumber(value);
                    setWriteVote(false);
                  }}
                />
              </div>
            )}

            {selectedPatchSet && (
              <div className="pipeline-run-modal__patchset-meta">
                <span className="pipeline-run-modal__chip">
                  Change-Id {selectedChange?.changeId.slice(0, 12)}…
                </span>
                <span className="pipeline-run-modal__chip">提交 {selectedPatchSet.revision}</span>
                <span className="pipeline-run-modal__chip">
                  {selectedPatchSet.uploader} 上传于 {selectedPatchSet.uploadedAt}
                </span>
              </div>
            )}

            {/* 过期补丁集：只提示，不阻止执行 —— 排查历史版本正是这个入口的用途 */}
            {selectedPatchSet && !isLatestPatchSet && (
              <Alert
                type="warning"
                showIcon
                icon={<WarningOutlined />}
                message="所选的不是该变更的最新补丁集"
                description="可正常执行用于排查问题，但即使全部通过也不会投正分——历史版本通过不代表当前版本可用。"
              />
            )}

            {selectedPatchSet && isLatestPatchSet && (
              <div className="pipeline-run-modal__vote">
                <Tooltip
                  title={
                    voteEnabled
                      ? '勾选后本次结论会投到评审单，与人工评审共同决定能否合入'
                      : '该源的自动触发配置里未开启「投票回写」，手动执行不会投票'
                  }
                >
                  <Checkbox
                    checked={writeVote && canWriteVote}
                    disabled={!canWriteVote}
                    onChange={(e) => setWriteVote(e.target.checked)}
                  >
                    将本次结论回写到评审单
                  </Checkbox>
                </Tooltip>
                {!writeVote && (
                  <span className="pipeline-run-modal__vote-hint">
                    默认不回写：手动执行只做验证，不改变合入判定
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        <div className="pipeline-run-modal__divider" />

        <div className="pipeline-run-modal__section-head">
          <span className="pipeline-run-modal__section-title">运行参数</span>
          <span className="pipeline-run-modal__section-hint">
            仅列出已开启「运行参数」的参数，本次填写只对这一次运行生效
          </span>
        </div>

        {runtimeVariables.length === 0 ? (
          <Alert
            type="info"
            showIcon
            icon={<InfoCircleOutlined />}
            message="该流水线没有可覆盖的运行参数"
            description="如需在执行时按需调整参数，请到「参数设计」中为对应参数开启「运行参数」。"
          />
        ) : (
          <div className="pipeline-run-modal__fields">
            {runtimeVariables.map((variable) => (
              <div key={variable.id} className="pipeline-run-modal__field">
                <div className="pipeline-run-modal__field-head">
                  <span className="mono pipeline-run-modal__field-name">{variable.name || '未命名参数'}</span>
                  {variable.required && <span className="pipeline-run-modal__field-required">必填</span>}
                  {variable.encrypted && (
                    <span className="pipeline-run-modal__field-encrypted">
                      <LockOutlined /> 加密
                    </span>
                  )}
                  {variable.description && (
                    <span className="pipeline-run-modal__field-desc">{variable.description}</span>
                  )}
                </div>
                {renderField(variable)}
              </div>
            ))}
          </div>
        )}

        {fixedVariables.length > 0 && (
          <p className="pipeline-run-modal__fixed-hint">
            另有 {fixedVariables.length} 个参数未开启「运行参数」，本次运行将使用其默认值：
            <span className="mono pipeline-run-modal__fixed-names">
              {fixedVariables.map((item) => item.name || '未命名').join('、')}
            </span>
          </p>
        )}

        {missingRequired.length > 0 && (
          <p className="pipeline-run-modal__required-hint">
            请先填写必填参数：
            {missingRequired.map((item) => item.name || '未命名').join('、')}
          </p>
        )}
      </div>
    </Modal>
  );
}
