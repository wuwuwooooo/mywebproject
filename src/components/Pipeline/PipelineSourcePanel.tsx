import { useMemo, useState } from 'react';
import { Button, Collapse, Input, Select, Tooltip, message } from 'antd';
import {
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
} from '../../data/mockPipelineSources';
import '../../styles/pipelineSourceEdit.css';

const KIND_OPTIONS: { value: PipelineSourceKind; label: string }[] = (
  Object.values(PIPELINE_SOURCE_KIND_META)
).map((meta) => ({ value: meta.kind, label: meta.label }));

const PRIMARY_KINDS: PipelineSourceKind[] = ['code', 'gitlab', 'svn'];
const EXTRA_KINDS: PipelineSourceKind[] = KIND_OPTIONS
  .map((k) => k.value)
  .filter((k) => !PRIMARY_KINDS.includes(k));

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
  const [moreKind, setMoreKind] = useState<PipelineSourceKind | undefined>(undefined);
  const [workspaceId, setWorkspaceId] = useState<string>(sources[0]?.workspaceId ?? '');
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const selected = useMemo(
    () => sources.find((s) => s.id === selectedSourceId) ?? sources[0],
    [sources, selectedSourceId],
  );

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
    }
    message.success('已删除当前源');
  };

  const handleAddSource = () => {
    const newId = `src-${Date.now()}`;
    const baseKind: PipelineSourceKind = moreKind ?? 'code';
    const meta = PIPELINE_SOURCE_KIND_META[baseKind];
    const newSource: PipelineSource = {
      id: newId,
      order: sources.length,
      kind: baseKind,
      refKey: meta.label,
      displayName: meta.label,
      space: '',
      defaultBranch: 'master',
      triggerEnabled: false,
      workspaceId: '',
    };
    setSources([...sources, newSource]);
    setSelectedSourceId(newId);
    setWorkspaceId('');
    setWorkspaceError(null);
    message.success(`已新增源：${meta.label}`);
  };

  const handleWorkspaceChange = (value: string) => {
    setWorkspaceId(value);
    const trimmed = value.trim();
    if (!trimmed) {
      setWorkspaceError('工作区标识不能为空');
      return;
    }
    if (!isValidWorkspaceId(trimmed)) {
      setWorkspaceError('仅支持英文、数字、下划线和中划线');
      return;
    }
    setWorkspaceError(null);
    if (selected) {
      setSources((prev) =>
        prev.map((s) => (s.id === selected.id ? { ...s, workspaceId: trimmed } : s)),
      );
    }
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
                  value={moreKind}
                  onChange={(v) => setMoreKind(v)}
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
              <label className="pipeline-source-edit__label">触发类型</label>
              <Select
                placeholder="请选择触发类型"
                value={selected?.triggerEnabled ? 'enabled' : undefined}
                options={[
                  { value: 'enabled', label: '代码推送触发' },
                  { value: 'disabled', label: '关闭' },
                ]}
                style={{ width: '100%' }}
              />
            </div>
          </Collapse.Panel>

          {/* === 折叠面板 3：工作区配置 === */}
          <Collapse.Panel header="工作区配置" key="workspace">
            <div className="pipeline-source-edit__field">
              <label className="pipeline-source-edit__label">
                工作区名称
                <Tooltip title="用于在插件中通过 cd ${工作区名称} 切换工作区，支持英文、数字、下划线和中划线">
                  <QuestionCircleOutlined className="pipeline-source-edit__label-tip" />
                </Tooltip>
              </label>
              <Input
                value={workspaceId}
                onChange={(e) => handleWorkspaceChange(e.target.value)}
                placeholder="请输入工作区名称"
                status={workspaceError ? 'error' : ''}
              />
              {workspaceError && (
                <div className="pipeline-source-edit__error">{workspaceError}</div>
              )}
            </div>
          </Collapse.Panel>
        </Collapse>

        {sources.length > 1 && (
          <div className="pipeline-source-edit__add-source-bar">
            <Button
              type="dashed"
              block
              icon={<PlusOutlined />}
              onClick={handleAddSource}
            >
              添加源
            </Button>
          </div>
        )}
    </div>
  );
}
