import { useEffect, useMemo, useState } from 'react';
import { Button, Checkbox, Collapse, Input, Select, Switch, Tooltip, message } from 'antd';
import {
  CloseOutlined,
  DeleteOutlined,
  DownOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  RightOutlined,
} from '@ant-design/icons';
import {
  DEMO_PIPELINE_SOURCES,
  PIPELINE_SOURCE_KIND_META,
  isValidWorkspaceId,
  resolveWorkspaceIds,
  type PipelineSource,
  type PipelineSourceKind,
  type SourceTriggerConfig,
} from '../../data/mockPipelineSources';
import '../../styles/pipelineSourceEdit.css';

const KIND_OPTIONS: { value: PipelineSourceKind; label: string }[] = (
  Object.values(PIPELINE_SOURCE_KIND_META)
).map((meta) => ({ value: meta.kind, label: meta.label }));

const PRIMARY_KINDS: PipelineSourceKind[] = ['code', 'gitlab', 'svn'];
const EXTRA_KINDS: PipelineSourceKind[] = KIND_OPTIONS
  .map((k) => k.value)
  .filter((k) => !PRIMARY_KINDS.includes(k));

type RuleArrayKey =
  | 'branchMatchRules'
  | 'fileDirMatchRules'
  | 'commitMsgMatchRules'
  | 'prFileDirMatchRules'
  | 'prTargetBranchRules'
  | 'tagMatchRules';

interface ModeRule {
  mode: string;
  pattern: string;
}

interface RuleListProps {
  label: string;
  tooltip?: string;
  rules: string[];
  placeholder?: string;
  onAdd: () => void;
  onChange: (index: number, value: string) => void;
  onDelete: (index: number) => void;
}

function RuleList({
  label,
  tooltip,
  rules,
  placeholder = '请输入匹配规则',
  onAdd,
  onChange,
  onDelete,
}: RuleListProps) {
  return (
    <div className="pipeline-source-edit__trigger-rule">
      <div className="pipeline-source-edit__trigger-rule-head">
        <label className="pipeline-source-edit__label">
          {label}
          {tooltip && (
            <Tooltip title={tooltip}>
              <QuestionCircleOutlined className="pipeline-source-edit__label-tip" />
            </Tooltip>
          )}
        </label>
        <Button
          type="link"
          size="small"
          className="pipeline-source-edit__trigger-add"
          onClick={onAdd}
        >
          <PlusOutlined /> 添加
        </Button>
      </div>
      {rules.map((rule, idx) => (
        <div key={idx} className="pipeline-source-edit__trigger-rule-item">
          <Input
            value={rule}
            placeholder={placeholder}
            onChange={(e) => onChange(idx, e.target.value)}
          />
          <Button
            type="text"
            size="small"
            icon={<CloseOutlined />}
            onClick={() => onDelete(idx)}
            className="pipeline-source-edit__trigger-rule-delete"
          />
        </div>
      ))}
    </div>
  );
}

interface ModeRuleListProps {
  label: string;
  tooltip?: string;
  rules: ModeRule[];
  /** 匹配方式选项，如 正则匹配/正则排除、精确匹配/正则匹配 */
  modeOptions: { value: string; label: string }[];
  placeholder?: string;
  onAdd: () => void;
  onChange: (index: number, patch: Partial<ModeRule>) => void;
  onDelete: (index: number) => void;
}

const MATCH_MODE_OPTIONS = [
  { value: 'include', label: '正则匹配' },
  { value: 'exclude', label: '正则排除' },
];

const PR_FILE_MATCH_MODE_OPTIONS = [
  { value: 'exact', label: '精确匹配' },
  { value: 'regex', label: '正则匹配' },
];

function ModeRuleList({
  label,
  tooltip,
  rules,
  modeOptions,
  placeholder = '请输入正则表达式',
  onAdd,
  onChange,
  onDelete,
}: ModeRuleListProps) {
  return (
    <div className="pipeline-source-edit__trigger-rule">
      <div className="pipeline-source-edit__trigger-rule-head">
        <label className="pipeline-source-edit__label">
          {label}
          {tooltip && (
            <Tooltip title={tooltip}>
              <QuestionCircleOutlined className="pipeline-source-edit__label-tip" />
            </Tooltip>
          )}
        </label>
        <Button
          type="link"
          size="small"
          className="pipeline-source-edit__trigger-add"
          onClick={onAdd}
        >
          <PlusOutlined /> 添加
        </Button>
      </div>
      {rules.map((rule, idx) => (
        <div key={idx} className="pipeline-source-edit__trigger-rule-item">
          <Select
            value={rule.mode}
            options={modeOptions}
            onChange={(value) => onChange(idx, { mode: value })}
            className="pipeline-source-edit__trigger-rule-mode"
            popupMatchSelectWidth={false}
          />
          <Input
            value={rule.pattern}
            placeholder={placeholder}
            onChange={(e) => onChange(idx, { pattern: e.target.value })}
          />
          <Button
            type="text"
            size="small"
            icon={<CloseOutlined />}
            onClick={() => onDelete(idx)}
            className="pipeline-source-edit__trigger-rule-delete"
          />
        </div>
      ))}
    </div>
  );
}

interface PipelineSourcePanelProps {
  /** Drawer 关闭回调（仅在嵌入 Drawer 时使用） */
  onClose?: () => void;
}

/**
 * 流水线源配置面板（0904 迭代）
 * 严格按照生产页面"编辑源信息"侧拉样式实现：
 * - 顶部标题栏：编辑源信息 | 源计数 | 删除 | 关闭
 * - 折叠面板 1：源配置（默认展开）
 * - 折叠面板 2：自动触发配置（默认收起）
 * - 折叠面板 3：工作区配置（默认收起，展开后仅含一个输入框）
 */
export function PipelineSourcePanel({ onClose }: PipelineSourcePanelProps = {}) {
  const [sources, setSources] = useState<PipelineSource[]>(() => {
    const resolved = resolveWorkspaceIds(
      DEMO_PIPELINE_SOURCES.map((s) => ({ kind: s.kind, refKey: s.refKey })),
    );
    return DEMO_PIPELINE_SOURCES.map((s, i) => ({ ...s, workspaceId: resolved[i] }));
  });
  const [selectedSourceId, setSelectedSourceId] = useState<string>(sources[0]?.id ?? '');
  const [workspaceId, setWorkspaceId] = useState<string>(sources[0]?.workspaceId ?? '');
  const [workspaceDir, setWorkspaceDir] = useState<string>(sources[0]?.workspaceDir ?? sources[0]?.refKey ?? './');
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspaceDirError, setWorkspaceDirError] = useState<string | null>(null);

  const selected = useMemo(
    () => sources.find((s) => s.id === selectedSourceId) ?? sources[0],
    [sources, selectedSourceId],
  );

  // 切换源时同步工作区参数名 / 工作目录到受控输入框
  useEffect(() => {
    setWorkspaceId(selected?.workspaceId ?? '');
    setWorkspaceDir(selected?.workspaceDir ?? selected?.refKey ?? './');
    setWorkspaceError(null);
    setWorkspaceDirError(null);
  }, [selected?.id]);

  const handleDeleteSource = () => {
    if (!selected || sources.length <= 1) {
      message.warning('至少保留一个源');
      return;
    }
    const next = sources.filter((s) => s.id !== selected.id);
    setSources(next);
    if (next.length > 0) {
      setSelectedSourceId(next[0].id);
      setWorkspaceId(next[0].workspaceId);
      setWorkspaceDir(next[0].workspaceDir ?? next[0].refKey ?? './');
    }
    message.success('已删除当前源');
  };

  const handleWorkspaceChange = (value: string) => {
    setWorkspaceId(value);
    const trimmed = value.trim();
    if (!trimmed) {
      setWorkspaceError('工作区参数名不能为空');
      return;
    }
    if (!isValidWorkspaceId(trimmed)) {
      setWorkspaceError('仅支持英文、数字、下划线和中划线');
      return;
    }
    // 唯一性校验：除当前源外不得与其他源的工作区参数名重名
    if (sources.some((s) => s.id !== selected?.id && s.workspaceId === trimmed)) {
      setWorkspaceError('工作区参数名已存在，请使用其他名称');
      return;
    }
    setWorkspaceError(null);
    if (selected) {
      setSources((prev) =>
        prev.map((s) => (s.id === selected.id ? { ...s, workspaceId: trimmed } : s)),
      );
    }
  };

  const handleWorkspaceDirChange = (value: string) => {
    setWorkspaceDir(value);
    const trimmed = value.trim();
    if (!trimmed) {
      setWorkspaceDirError('工作目录不能为空');
      return;
    }
    if (trimmed.startsWith('/')) {
      setWorkspaceDirError('请填写相对路径，不要以 / 开头');
      return;
    }
    setWorkspaceDirError(null);
    if (selected) {
      setSources((prev) =>
        prev.map((s) => (s.id === selected.id ? { ...s, workspaceDir: trimmed } : s)),
      );
    }
  };

  // ===== 自动触发配置更新 =====
  const updateTrigger = (
    patch:
      | Partial<SourceTriggerConfig>
      | ((prev: SourceTriggerConfig) => SourceTriggerConfig),
  ) => {
    if (!selected) return;
    setSources((prev) =>
      prev.map((s) =>
        s.id === selected.id
          ? {
              ...s,
              trigger:
                typeof patch === 'function'
                  ? patch(s.trigger)
                  : { ...s.trigger, ...patch },
            }
          : s,
      ),
    );
  };

  const handleToggleEvent = (eventKey: keyof SourceTriggerConfig['events']) => {
    updateTrigger((prev) => ({
      ...prev,
      events: { ...prev.events, [eventKey]: !prev.events[eventKey] },
    }));
  };

  const handleAddRule = (key: RuleArrayKey) => {
    updateTrigger((prev) => ({ ...prev, [key]: [...prev[key], ''] }));
  };

  const handleUpdateRule = (key: RuleArrayKey, index: number, value: string) => {
    updateTrigger((prev) => {
      const next = [...prev[key]];
      next[index] = value;
      return { ...prev, [key]: next };
    });
  };

  const handleDeleteRule = (key: RuleArrayKey, index: number) => {
    updateTrigger((prev) => ({
      ...prev,
      [key]: prev[key].filter((_, i) => i !== index),
    }));
  };

  const handleAddCommitMsgRule = () => {
    updateTrigger((prev) => ({
      ...prev,
      commitMsgMatchRules: [...prev.commitMsgMatchRules, { mode: 'include', pattern: '' }],
    }));
  };

  const handleUpdateCommitMsgRule = (index: number, patch: Partial<ModeRule>) => {
    updateTrigger((prev) => {
      const next = [...prev.commitMsgMatchRules];
      next[index] = {
        ...next[index],
        ...patch,
      } as { mode: 'include' | 'exclude'; pattern: string };
      return { ...prev, commitMsgMatchRules: next };
    });
  };

  const handleDeleteCommitMsgRule = (index: number) => {
    updateTrigger((prev) => ({
      ...prev,
      commitMsgMatchRules: prev.commitMsgMatchRules.filter((_, i) => i !== index),
    }));
  };

  const handleAddPrFileDirRule = () => {
    updateTrigger((prev) => ({
      ...prev,
      prFileDirMatchRules: [...prev.prFileDirMatchRules, { mode: 'exact', pattern: '' }],
    }));
  };

  const handleUpdatePrFileDirRule = (index: number, patch: Partial<ModeRule>) => {
    updateTrigger((prev) => {
      const next = [...prev.prFileDirMatchRules];
      next[index] = {
        ...next[index],
        ...patch,
      } as { mode: 'exact' | 'regex'; pattern: string };
      return { ...prev, prFileDirMatchRules: next };
    });
  };

  const handleDeletePrFileDirRule = (index: number) => {
    updateTrigger((prev) => ({
      ...prev,
      prFileDirMatchRules: prev.prFileDirMatchRules.filter((_, i) => i !== index),
    }));
  };

  const activeKind = selected?.kind ?? 'code';
  const selectedMeta = PIPELINE_SOURCE_KIND_META[activeKind];

  return (
    <div className="pipeline-source-edit__panel">
      {/* 顶部标题栏 */}
        <div className="pipeline-source-edit__panel-header">
          <span className="pipeline-source-edit__panel-title">编辑源信息</span>
          <span className="pipeline-source-edit__panel-count">{sources.length}</span>
          <Tooltip title="删除当前源">
            <Button
              type="text"
              size="small"
              icon={<DeleteOutlined />}
              onClick={handleDeleteSource}
              disabled={sources.length <= 1}
              className="pipeline-source-edit__panel-action"
            />
          </Tooltip>
          <Tooltip title="关闭">
            <Button
              type="text"
              size="small"
              icon={<PlusOutlined style={{ transform: 'rotate(45deg)' }} />}
              onClick={() => (onClose ? onClose() : message.info('此为面板原型，未实现关闭'))}
              className="pipeline-source-edit__panel-action pipeline-source-edit__panel-close"
            />
          </Tooltip>
        </div>

        <Collapse
          bordered={false}
          defaultActiveKey={['source']}
          expandIcon={({ isActive }) =>
            isActive ? <DownOutlined /> : <RightOutlined />
          }
          className="pipeline-source-edit__collapse"
        >
          {/* === 折叠面板 1：源配置 === */}
          <Collapse.Panel header="源配置" key="source" forceRender>
            <div className="pipeline-source-edit__field">
              <label className="pipeline-source-edit__label">
                <span className="pipeline-source-edit__required">*</span>源选择
              </label>
              <div className="pipeline-source-edit__source-types">
                {PRIMARY_KINDS.map((kind) => {
                  const meta = PIPELINE_SOURCE_KIND_META[kind];
                  const active = activeKind === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      className={`pipeline-source-edit__type-chip ${
                        active ? 'pipeline-source-edit__type-chip--active' : ''
                      }`}
                      style={active ? { borderColor: meta.color, color: meta.color } : undefined}
                    >
                      <span
                        className="pipeline-source-edit__type-chip-dot"
                        style={{ background: meta.color }}
                      />
                      {meta.label}
                      {active && <span className="pipeline-source-edit__type-chip-check">✓</span>}
                    </button>
                  );
                })}
                <Select
                  size="middle"
                  placeholder="更多源"
                  options={EXTRA_KINDS.map((k) => ({
                    value: k,
                    label: PIPELINE_SOURCE_KIND_META[k].label,
                  }))}
                  style={{ minWidth: 120 }}
                  suffixIcon={<DownOutlined />}
                />
              </div>
            </div>

            <div className="pipeline-source-edit__field">
              <label className="pipeline-source-edit__label">
                所属空间
                <Tooltip title="源所属的工作空间">
                  <QuestionCircleOutlined className="pipeline-source-edit__label-tip" />
                </Tooltip>
              </label>
              <Select
                placeholder="请选择所属空间"
                value={selected?.space}
                options={selected?.space ? [{ value: selected.space, label: selected.space }] : []}
                style={{ width: '100%' }}
              />
            </div>

            <div className="pipeline-source-edit__field">
              <label className="pipeline-source-edit__label">
                <span className="pipeline-source-edit__required">*</span>
                {selectedMeta?.label ?? '代码库'}
              </label>
              <Select
                value={selected?.refKey}
                placeholder={`请选择${selectedMeta?.label ?? '代码库'}`}
                showSearch
                options={
                  selected?.refKey ? [{ value: selected.refKey, label: selected.refKey }] : []
                }
                style={{ width: '100%' }}
              />
            </div>

            <div className="pipeline-source-edit__field">
              <label className="pipeline-source-edit__label">
                <span className="pipeline-source-edit__required">*</span>默认分支/标签
                <Tooltip title="代码源未匹配到分支时使用的默认分支">
                  <QuestionCircleOutlined className="pipeline-source-edit__label-tip" />
                </Tooltip>
              </label>
              <Select
                value={selected?.defaultBranch}
                placeholder="请选择默认分支"
                options={
                  selected?.defaultBranch
                    ? [{ value: selected.defaultBranch, label: selected.defaultBranch }]
                    : []
                }
                style={{ width: '100%' }}
              />
            </div>
          </Collapse.Panel>

          {/* === 折叠面板 2：自动触发配置 === */}
          <Collapse.Panel header="自动触发配置" key="trigger">
            <div className="pipeline-source-edit__field">
              <div className="pipeline-source-edit__trigger-toggle">
                <span className="pipeline-source-edit__label">启用自动触发</span>
                <Switch
                  checked={selected?.trigger.enabled}
                  onChange={(checked) =>
                    updateTrigger((prev) => ({ ...prev, enabled: checked }))
                  }
                />
              </div>
            </div>

            {selected?.trigger.enabled && (
              <div className="pipeline-source-edit__field">
                <label className="pipeline-source-edit__label">
                  <span className="pipeline-source-edit__required">*</span>触发事件
                </label>

                {/* 代码提交 */}
                <div className="pipeline-source-edit__trigger-event">
                  <Checkbox
                    checked={selected.trigger.events.codeCommit}
                    onChange={() => handleToggleEvent('codeCommit')}
                  >
                    代码提交
                  </Checkbox>
                  {selected.trigger.events.codeCommit && (
                    <div className="pipeline-source-edit__trigger-rules">
                      <RuleList
                        label="分支匹配规则"
                        tooltip="触发自动构建的分支匹配规则，例如 master、release/*"
                        rules={selected.trigger.branchMatchRules}
                        onAdd={() => handleAddRule('branchMatchRules')}
                        onChange={(idx, val) =>
                          handleUpdateRule('branchMatchRules', idx, val)
                        }
                        onDelete={(idx) => handleDeleteRule('branchMatchRules', idx)}
                      />
                      <RuleList
                        label="提交文件/目录匹配规则"
                        tooltip="按提交变更的文件或目录路径过滤触发"
                        rules={selected.trigger.fileDirMatchRules}
                        onAdd={() => handleAddRule('fileDirMatchRules')}
                        onChange={(idx, val) =>
                          handleUpdateRule('fileDirMatchRules', idx, val)
                        }
                        onDelete={(idx) => handleDeleteRule('fileDirMatchRules', idx)}
                      />
                      <ModeRuleList
                        label="提交信息匹配规则"
                        tooltip="按提交信息（commit message）正则匹配或排除触发"
                        rules={selected.trigger.commitMsgMatchRules}
                        modeOptions={MATCH_MODE_OPTIONS}
                        placeholder="请输入正则表达式"
                        onAdd={handleAddCommitMsgRule}
                        onChange={handleUpdateCommitMsgRule}
                        onDelete={handleDeleteCommitMsgRule}
                      />
                    </div>
                  )}
                </div>

                {/* 创建/更新 PR */}
                <div className="pipeline-source-edit__trigger-event">
                  <Checkbox
                    checked={selected.trigger.events.createUpdatePR}
                    onChange={() => handleToggleEvent('createUpdatePR')}
                  >
                    创建/更新 PR
                  </Checkbox>
                  {selected.trigger.events.createUpdatePR && (
                    <div className="pipeline-source-edit__trigger-rules">
                      <RuleList
                        label="目标分支匹配规则"
                        tooltip="PR 目标分支匹配规则"
                        rules={selected.trigger.prTargetBranchRules}
                        onAdd={() => handleAddRule('prTargetBranchRules')}
                        onChange={(idx, val) =>
                          handleUpdateRule('prTargetBranchRules', idx, val)
                        }
                        onDelete={(idx) =>
                          handleDeleteRule('prTargetBranchRules', idx)
                        }
                      />
                      <ModeRuleList
                        label="提交文件/目录匹配规则"
                        tooltip="仅当触发使用的 PR 中包含匹配的文件或目录时才触发流水线；支持精确匹配（完整路径/文件名）与正则匹配"
                        rules={selected.trigger.prFileDirMatchRules}
                        modeOptions={PR_FILE_MATCH_MODE_OPTIONS}
                        placeholder="请输入文件或目录路径"
                        onAdd={handleAddPrFileDirRule}
                        onChange={handleUpdatePrFileDirRule}
                        onDelete={handleDeletePrFileDirRule}
                      />
                    </div>
                  )}
                </div>

                {/* 创建标签 */}
                <div className="pipeline-source-edit__trigger-event">
                  <Checkbox
                    checked={selected.trigger.events.createTag}
                    onChange={() => handleToggleEvent('createTag')}
                  >
                    创建标签
                  </Checkbox>
                  {selected.trigger.events.createTag && (
                    <div className="pipeline-source-edit__trigger-rules">
                      <RuleList
                        label="匹配规则"
                        tooltip="按标签名匹配触发"
                        rules={selected.trigger.tagMatchRules}
                        onAdd={() => handleAddRule('tagMatchRules')}
                        onChange={(idx, val) =>
                          handleUpdateRule('tagMatchRules', idx, val)
                        }
                        onDelete={(idx) => handleDeleteRule('tagMatchRules', idx)}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </Collapse.Panel>

          {/* === 折叠面板 3：工作区配置 === */}
          <Collapse.Panel header="工作区配置" key="workspace">
            <div className="pipeline-source-edit__field">
              <label className="pipeline-source-edit__label">
                <span className="pipeline-source-edit__required">*</span>工作区参数名
                <Tooltip title="工作区参数名作为唯一标识，用于在插件中通过 ${工作区参数名} 引用该工作区，需全局唯一">
                  <QuestionCircleOutlined className="pipeline-source-edit__label-tip" />
                </Tooltip>
              </label>
              <Input
                value={workspaceId}
                onChange={(e) => handleWorkspaceChange(e.target.value)}
                placeholder="请输入工作区参数名"
                status={workspaceError ? 'error' : ''}
              />
              {workspaceError && (
                <div className="pipeline-source-edit__error">{workspaceError}</div>
              )}
            </div>

            <div className="pipeline-source-edit__field">
              <label className="pipeline-source-edit__label">
                <span className="pipeline-source-edit__required">*</span>工作目录
                <Tooltip title="代码克隆的相对路径，例如 ./ 或 src/，作为该工作区代码的根目录">
                  <QuestionCircleOutlined className="pipeline-source-edit__label-tip" />
                </Tooltip>
              </label>
              <Input
                value={workspaceDir}
                onChange={(e) => handleWorkspaceDirChange(e.target.value)}
                placeholder="请输入工作目录，如 ./ 或 src/"
                status={workspaceDirError ? 'error' : ''}
              />
              {workspaceDirError && (
                <div className="pipeline-source-edit__error">{workspaceDirError}</div>
              )}
            </div>
          </Collapse.Panel>
        </Collapse>

    </div>
  );
}
