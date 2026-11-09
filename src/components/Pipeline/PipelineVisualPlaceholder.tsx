import { Fragment, useEffect, useMemo, useState } from 'react';
import { Drawer, Tooltip, message } from 'antd';
import {
  BellOutlined,
  BuildOutlined,
  CloudUploadOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  ExperimentOutlined,
  InboxOutlined,
  PictureOutlined,
  PlusOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import {
  DEMO_ORCHESTRATION_STAGES,
  type OrchestrationStage,
  type OrchestrationTask,
  type TaskIconKey,
} from '../../data/mockPipelineOrchestration';
import {
  DEMO_PIPELINE_SOURCES,
  PIPELINE_SOURCE_KIND_META,
  isNativeKind,
  triggerEventLabels,
  type PipelineSource,
} from '../../data/mockPipelineSources';
import { SOURCE_ICONS } from './pipelineSourceIcons';
import { PipelineTaskInspector } from './PipelineTaskInspector';
import { PipelinePluginPanel } from './PipelinePluginPanel';
import { buildInitialFormValues, type PluginFormValues } from './PluginFormRenderer';
import {
  getPluginConfigComponents,
  toTaskIconKey,
  PIPELINE_PLUGIN_CATEGORIES,
  type PipelinePluginCatalogItem,
} from '../../data/mockPipelinePluginCatalog';
import { PLUGINS } from '../../data/mockPlugins';
import { getPluginVersions } from '../../data/mockPluginVersions';
import { canSelectPluginVersion } from '../../utils/pluginPermissionUtils';
import { PipelinePostCallDrawer, PostCallSummaryCard } from './PipelinePostCallConfig';
import type { PipelinePostCall } from '../../data/mockPipelines';

interface PipelineVisualPlaceholderProps {
  /** 点击源节点触发，在右侧打开「编辑源信息」Drawer */
  onOpenSourceDrawer?: (sourceId?: string) => void;
  /** 画布状态变化（保存时据此生成 YAML） */
  onStagesChange?: (stages: OrchestrationStage[]) => void;
  /**
   * 受控的阶段数据。不传则内部维护 demo 数据；
   * 传入后画布完全由父级驱动（图形化 / YAML 双形态互转需要）。
   */
  stages?: OrchestrationStage[];
  /**
   * 受控的代码源列表。传入真实流水线的源，画布才与 YAML / 源配置一致；
   * 不传则退回演示数据（仅用于独立演示画布）。
   */
  sources?: PipelineSource[];
  /** 有未保存改动时提示（画布自身不负责保存） */
  dirty?: boolean;
  /** 后置调用：流水线末端挂的回调配置 */
  postCalls?: PipelinePostCall[];
  onPostCallsChange?: (next: PipelinePostCall[]) => void;
}

/** 任务类型 → 图标 */
const TASK_ICONS: Record<TaskIconKey, React.ReactNode> = {
  build: <BuildOutlined />,
  image: <PictureOutlined />,
  test: <ExperimentOutlined />,
  scan: <SafetyOutlined />,
  archive: <InboxOutlined />,
  deploy: <CloudUploadOutlined />,
  notify: <BellOutlined />,
};

/**
 * 取某插件在开放平台上的可选版本，供任务面板切换。
 * 单版本插件返回一项，面板会退化为只读展示。
 */
function listPluginVersionsFor(pluginId?: string) {
  if (!pluginId) return [];
  const plugin = PLUGINS.find((p) => p.id === pluginId);
  if (!plugin) return [];
  return getPluginVersions(pluginId)
    .filter((v) => canSelectPluginVersion(plugin, v))
    .map((v) => ({ id: v.id, version: v.version }));
}

/**
 * 切换插件版本：换版本等于换表单，因此用新版本的表单定义重建默认值。
 * 已填内容按字段名保留 —— 同名字段的用户输入不该因为升版本被清空。
 */
function applyPluginVersion(
  task: OrchestrationTask,
  versionId: string,
): Partial<OrchestrationTask> | null {
  if (!task.pluginId) return null;
  const plugin = PLUGINS.find((p) => p.id === task.pluginId);
  const version = getPluginVersions(task.pluginId).find((v) => v.id === versionId);
  if (!plugin || !version) return null;

  const components = getPluginConfigComponents({
    pluginId: task.pluginId,
    versionId: version.id,
    version: version.version,
    description: version.description,
  });
  const rebuilt = buildInitialFormValues(components);
  const preserved: PluginFormValues = { ...rebuilt };
  for (const key of Object.keys(rebuilt)) {
    const previous = task.pluginFormValues?.[key];
    if (previous !== undefined) preserved[key] = previous;
  }

  return {
    pluginVersionId: version.id,
    pluginVersion: `v${version.version}`,
    pluginFormValues: preserved,
  };
}

/** 任务卡副标题：分类 · 插件标识@版本（如「编译·JAVA_MAVEN_BUILD@v1.0.0」） */
function taskSummary(task: OrchestrationTask): string {
  const pluginTag = task.pluginVersion ? `${task.plugin}@${task.pluginVersion}` : task.plugin;
  if (!pluginTag) return task.category || '未配置插件';
  return task.category ? `${task.category}·${pluginTag}` : pluginTag;
}

/** 源类型 → 图标（与源配置抽屉共用一份） */

/**
 * 源卡上的自动触发摘要。
 * 未开启自动触发时返回 null —— 卡片上不展示这一行（没有触发配置就没什么可摘要的）。
 */
function triggerSummary(source: PipelineSource): string | null {
  const events = triggerEventLabels(source.trigger, source.kind);
  if (!source.trigger.enabled) return null;
  return events.length ? `自动触发 · ${events.join(' / ')}` : '自动触发 · 未选择事件';
}

/**
 * 源卡：与任务卡同款两行结构。
 * - 首行：源图标 + 源名称（代码源即代码库名称）
 * - 正文：自动触发摘要 + 唯一标识（上下两行，240px 宽一行放不下两项）
 * 源卡上会标出「需配 Webhook」，因为第三方源的自动触发不配就收不到事件，
 * 这个前提不能只藏在抽屉里。
 */
function OrchestrationSourceCard({
  source,
  showBadge,
  onOpen,
}: {
  source: PipelineSource;
  showBadge: boolean;
  onOpen?: () => void;
}) {
  const meta = PIPELINE_SOURCE_KIND_META[source.kind];
  const summary = triggerSummary(source);
  const needWebhook = source.trigger.enabled && !isNativeKind(source.kind);

  return (
    <div
      className="pipeline-orch__source"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen?.();
        }
      }}
    >
      <div className="pipeline-orch__source-head">
        <span className="pipeline-orch__source-icon" aria-hidden>
          {SOURCE_ICONS[source.kind]}
        </span>
        <span className="pipeline-orch__source-name" title={source.displayName || meta.label}>
          {source.displayName || `未选择${meta.label}`}
        </span>
        {showBadge && <span className="pipeline-orch__source-badge">默认源</span>}
        {needWebhook && <span className="pipeline-orch__source-warn">需配 Webhook</span>}
      </div>

      <div className="pipeline-orch__source-body">
        {/* 仅开启自动触发时展示触发摘要 */}
        {summary && (
          <span className="pipeline-orch__source-trigger" title={summary}>
            {summary}
          </span>
        )}
        <span className="pipeline-orch__source-row">
          <span className="pipeline-orch__source-row-label">唯一标识</span>
          <span className="pipeline-orch__source-id" title={source.workspaceId}>
            {source.workspaceId || '未填写'}
          </span>
        </span>
      </div>
    </div>
  );
}

/** 编排画布上的任务卡（与运行页任务卡同款两行结构） */
function OrchestrationTaskCard({
  task,
  onOpen,
  onCopy,
  onDelete,
}: {
  task: OrchestrationTask;
  onOpen: () => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  return (
    /* 整卡可点：点击卡片任意位置进入任务配置 */
    <div
      className="pipeline-orch__item"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="pipeline-orch__card-head">
        <span className="pipeline-orch__card-title">
          <span className="pipeline-orch__card-icon">{TASK_ICONS[task.iconKey]}</span>
          <span className="pipeline-orch__card-name" title={task.name}>
            {task.name}
          </span>
        </span>

        <span className="pipeline-orch__card-tools">
          <Tooltip title="复制任务">
            <button
              type="button"
              className="pipeline-orch__card-action"
              onClick={(e) => {
                e.stopPropagation();
                onCopy();
              }}
            >
              <CopyOutlined />
            </button>
          </Tooltip>
          <Tooltip title="删除任务">
            <button
              type="button"
              className="pipeline-orch__card-action is-danger"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
            >
              <DeleteOutlined />
            </button>
          </Tooltip>
        </span>
      </div>

      <div className="pipeline-orch__card-foot">
        <span className="pipeline-orch__card-duration" title={taskSummary(task)}>
          {taskSummary(task)}
        </span>
      </div>
    </div>
  );
}

/**
 * 流程编排 Tab 的可视化画布。
 *
 * 布局与「最新运行」页（PipelineRunGraphView）保持一致 —— 泳道式横向流水：
 *   源卡 → 连接线 → [阶段箭头 + 任务卡] → 连接线 → … → 结束
 * - 阶段箭头块：左圆角、右尖角，右侧挂阶段操作（hover 才现）
 * - 任务卡：白底两行（首行图标 + 名称 + 复制/删除，次行分类 · 插件标识@版本）；
 *   整卡可点，点击即打开右侧任务配置抽屉
 * - 阶段之间用带圆点的水平连接线串联
 * - 阶段与任务是平级的：阶段箭头独立成块，任务卡直接挂在下方，不做卡片套卡片
 *
 * 编排方式（阶段内任务之间、阶段与阶段之间）由 YAML 表达，画布只负责呈现结构，
 * 不再在画布上提供串行 / 并行的说明与切换 —— 同一件事有两个入口会让人以为
 * 改其中一个不影响另一个。
 */
export function PipelineVisualPlaceholder({
  onOpenSourceDrawer,
  onStagesChange,
  stages: controlledStages,
  sources: controlledSources,
  dirty,
  postCalls,
  onPostCallsChange,
}: PipelineVisualPlaceholderProps) {
  const [innerStages, setInnerStages] = useState<OrchestrationStage[]>(
    () => controlledStages ?? DEMO_ORCHESTRATION_STAGES,
  );
  /** 当前打开配置抽屉的任务 */
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  /** 正在重命名的阶段 id（阶段头原地切换为输入框） */
  const [renamingStageId, setRenamingStageId] = useState<string | null>(null);
  const [renamingValue, setRenamingValue] = useState('');
  /** 后置调用抽屉 */
  const [postCallOpen, setPostCallOpen] = useState(false);
  /** 非受控时的后置调用（独立演示画布用；配置页会传入受控值） */
  const [innerPostCalls, setInnerPostCalls] = useState<PipelinePostCall[]>([]);
  const demoSources = DEMO_PIPELINE_SOURCES;
  /** 优先用父级传入的真实源，避免画布源与 YAML / 源配置三处口径不一致 */
  const sources = controlledSources ?? demoSources;

  /** 受控模式下画布数据来自父级（YAML 解析结果会回填到这里） */
  const stages = controlledStages ?? innerStages;

  /** 后置调用：受控优先，父级不传时退内部状态 */
  const resolvedPostCalls = postCalls ?? innerPostCalls;
  const commitPostCalls = (next: PipelinePostCall[]) => {
    if (postCalls) {
      onPostCallsChange?.(next);
      return;
    }
    setInnerPostCalls(next);
  };

  const editing = useMemo(() => {
    if (!editingTaskId) return null;
    for (const stage of stages) {
      const task = stage.tasks.find((t) => t.id === editingTaskId);
      if (task) return { task, stage };
    }
    return null;
  }, [stages, editingTaskId]);

  /**
   * 非受控模式下才需要把内部状态同步给父级。
   * 受控模式下父级本来就是数据源（onStagesChange 由它自己的 setState 驱动），
   * 在这里再上报一次会在每次父级重渲染时回调 —— 父级把「收到回调」当成用户改动，
   * 于是点保存复位 dirty 后立刻又被置脏，保存成功却一直显示「有未保存的改动」。
   */
  useEffect(() => {
    if (controlledStages) return;
    onStagesChange?.(innerStages);
  }, [controlledStages, innerStages, onStagesChange]);

  /** 统一的写回入口：受控时上报父级，非受控时改内部状态 */
  const commitStages = (next: OrchestrationStage[]) => {
    if (controlledStages) {
      onStagesChange?.(next);
      return;
    }
    setInnerStages(next);
  };

  const updateTask = (taskId: string, patch: Partial<OrchestrationTask>) => {
    commitStages(
      stages.map((s) => ({
        ...s,
        tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
      })),
    );
  };

  /** 复制任务：在同阶段内插入一份副本 */
  const copyTask = (taskId: string) => {
    commitStages(
      stages.map((s) => {
        const idx = s.tasks.findIndex((t) => t.id === taskId);
        if (idx < 0) return s;
        const src = s.tasks[idx];
        const copy: OrchestrationTask = {
          ...src,
          id: `${src.id}-copy-${Date.now()}`,
          name: `${src.name} 副本`,
        };
        const tasks = [...s.tasks];
        tasks.splice(idx + 1, 0, copy);
        return { ...s, tasks };
      }),
    );
  };

  /** 删除任务 */
  const deleteTask = (taskId: string) => {
    commitStages(stages.map((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== taskId) })));
    setEditingTaskId((cur) => (cur === taskId ? null : cur));
  };

  /* ── 阶段级操作：重命名 / 复制 / 删除 ── */

  const startRename = (stage: OrchestrationStage) => {
    setRenamingStageId(stage.id);
    setRenamingValue(stage.name);
  };

  const submitRename = () => {
    if (!renamingStageId) return;
    const name = renamingValue.trim();
    if (name) {
      commitStages(stages.map((s) => (s.id === renamingStageId ? { ...s, name } : s)));
    }
    setRenamingStageId(null);
  };

  /** 复制阶段：插到其后，任务与编排方式一并复制 */
  const copyStage = (stageId: string) => {
    const idx = stages.findIndex((s) => s.id === stageId);
    if (idx < 0) return;
    const src = stages[idx];
    const copy: OrchestrationStage = {
      ...src,
      id: `${src.id}-copy-${Date.now()}`,
      name: `${src.name} 副本`,
      linkMode: 'serial',
      tasks: src.tasks.map((t) => ({ ...t, id: `${t.id}-copy-${Date.now()}` })),
    };
    const next = [...stages];
    next.splice(idx + 1, 0, copy);
    commitStages(next);
  };

  /** 删除阶段（至少保留一个阶段，否则流水线不成型） */
  const deleteStage = (stageId: string) => {
    if (stages.length <= 1) {
      message.warning('流水线至少保留一个阶段');
      return;
    }
    commitStages(stages.filter((s) => s.id !== stageId));
  };

  /** 新增阶段：追加到末尾，默认串行、单任务留空 */
  const addStage = () => {
    const index = stages.length + 1;
    commitStages([
      ...stages,
      {
        id: `stage-new-${Date.now()}`,
        name: `阶段 ${index}`,
        mode: 'serial',
        linkMode: 'serial',
        tasks: [],
      },
    ]);
  };

  /** 新增任务：先选插件，再按该插件的表单定义初始化任务 */
  const [addingToStageId, setAddingToStageId] = useState<string | null>(null);

  const addTaskFromPlugin = (plugin: PipelinePluginCatalogItem) => {
    const stageId = addingToStageId;
    if (!stageId) return;
    const components = getPluginConfigComponents(plugin);
    const task: OrchestrationTask = {
      id: `${stageId}-task-${Date.now()}`,
      name: plugin.name,
      plugin: plugin.identifier,
      pluginVersion: plugin.version ? `v${plugin.version}` : undefined,
      pluginId: plugin.pluginId,
      pluginVersionId: plugin.versionId,
      category: PIPELINE_PLUGIN_CATEGORIES.find((c) => c.key === plugin.category)?.label ?? '',
      iconKey: toTaskIconKey(plugin.category),
      // 用插件表单的默认值初始化，使用者打开任务配置即可看到预填内容
      pluginFormValues: components.length > 0 ? buildInitialFormValues(components) : undefined,
    };
    commitStages(
      stages.map((s) => (s.id === stageId ? { ...s, tasks: [...s.tasks, task] } : s)),
    );
    setAddingToStageId(null);
    // 建完直接打开配置面板，省掉「建好再找那张卡」的一步
    setEditingTaskId(task.id);
  };

  return (

    <div className="pipeline-orch">
      <div className="pipeline-orch__scroll">
        <div className="pipeline-orch__canvas">
          {/*
            ── 源阶段 ──
            源本身就是一个阶段：有自己的紫色箭头条（头两行讲清「几个源、怎么拉」），
            下面挂源卡。一个源阶段可以并行挂多个源 —— 多个代码库 / 制品库同时拉取，
            因此源卡之间不画串行连线，只在下方的引导线上标「并行」。
          */}
          <div className="pipeline-orch__lane">
            <div className="pipeline-orch__stage pipeline-orch__stage--source">
              <div className="pipeline-orch__stage-name">源</div>
              <div className="pipeline-orch__stage-sub">
                {sources.length} 个源 · 并行拉取
              </div>
              <span className="pipeline-orch__stage-tools">
                <Tooltip title="管理源">
                  <button
                    type="button"
                    className="pipeline-orch__icon-btn"
                    onClick={() => onOpenSourceDrawer?.()}
                  >
                    <EditOutlined />
                  </button>
                </Tooltip>
              </span>
            </div>

            <div className="pipeline-orch__source-list">
              {sources.map((src, index) => (
                <OrchestrationSourceCard
                  key={src.id}
                  source={src}
                  showBadge={index === 0}
                  onOpen={() => onOpenSourceDrawer?.(src.id)}
                />
              ))}
              <button
                type="button"
                className="pipeline-orch__add pipeline-orch__source-add"
                onClick={() => onOpenSourceDrawer?.()}
              >
                <PlusOutlined />
                <span>添加源</span>
              </button>
            </div>
          </div>

          {/* ── 阶段泳道 ── */}
          {stages.map((stage) => (
            <Fragment key={stage.id}>
              {/* 阶段间连接线只表达「先后顺序」，串行 / 并行由 YAML 声明，画布不做语义区分 */}
              <div className="pipeline-orch__link" aria-hidden />

              <div className="pipeline-orch__lane">
                {/* 阶段箭头块 */}
                <div className="pipeline-orch__stage">
                  {renamingStageId === stage.id ? (
                    <input
                      className="pipeline-orch__stage-name-input"
                      value={renamingValue}
                      autoFocus
                      onChange={(e) => setRenamingValue(e.target.value)}
                      onBlur={submitRename}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitRename();
                        if (e.key === 'Escape') setRenamingStageId(null);
                      }}
                    />
                  ) : (
                    <div className="pipeline-orch__stage-name">{stage.name}</div>
                  )}
                  <div className="pipeline-orch__stage-sub">{stage.tasks.length} 个任务</div>

                  <span className="pipeline-orch__stage-tools">
                    <Tooltip title="重命名阶段">
                      <button
                        type="button"
                        className="pipeline-orch__icon-btn"
                        onClick={() => startRename(stage)}
                      >
                        <EditOutlined />
                      </button>
                    </Tooltip>
                    <Tooltip title="复制阶段">
                      <button
                        type="button"
                        className="pipeline-orch__icon-btn"
                        onClick={() => copyStage(stage.id)}
                      >
                        <CopyOutlined />
                      </button>
                    </Tooltip>
                    <Tooltip title="删除阶段">
                      <button
                        type="button"
                        className="pipeline-orch__icon-btn is-danger"
                        onClick={() => deleteStage(stage.id)}
                      >
                        <DeleteOutlined />
                      </button>
                    </Tooltip>
                  </span>
                </div>

                {/* 任务泳道：任务是并列铺开的，阶段内并行与否由 YAML 声明 */}
                <div className="pipeline-orch__track">
                  {stage.tasks.map((task) => (
                    <OrchestrationTaskCard
                      key={task.id}
                      task={task}
                      onOpen={() => setEditingTaskId(task.id)}
                      onCopy={() => copyTask(task.id)}
                      onDelete={() => deleteTask(task.id)}
                    />
                  ))}

                  {/* 新建任务入口：先选插件，再用该插件初始化任务 */}
                  <button
                    type="button"
                    className="pipeline-orch__add"
                    onClick={() => setAddingToStageId(stage.id)}
                  >
                    <PlusOutlined />
                    <span>新建任务</span>
                  </button>
                </div>
              </div>
            </Fragment>
          ))}

          {/*
            ── 末尾：新增阶段（结构操作）→ 后置调用（出口节点） ──
            顺序即语义：阶段串在主轴上一路向前，新阶段只能加在最后一段之后、
            后置调用（整条流水跑完才发生）之前。所以「新增阶段」不做成卡片，
            而是骑在主轴上的一枚虚线胶囊 —— 它标的是「这里还能插一段」，
            不是流水里的一个节点，也不挤占后置调用的位置。
            后置调用是流水线定义的一部分（YAML 里是与 stages 平级的 postCalls 段），
            摆在这枚结构点之后、主轴终点，与阶段同级：240 宽、同款两行卡片。
          */}
          <div className="pipeline-orch__link pipeline-orch__link--stub" aria-hidden />
          <Tooltip title="在最后一个阶段之后、后置调用之前插入新阶段">
            <button type="button" className="pipeline-orch__add-stage" onClick={addStage}>
              <PlusOutlined />
              <span>新增阶段</span>
            </button>
          </Tooltip>
          <div className="pipeline-orch__link pipeline-orch__link--stub" aria-hidden />
          <div className="pipeline-orch__lane pipeline-orch__lane--tail">
            <PostCallSummaryCard
              postCalls={resolvedPostCalls}
              onOpen={() => setPostCallOpen(true)}
            />
          </div>
        </div>
      </div>

      {dirty && (
        <div className="pipeline-orch__dirty-hint">
          <span className="pipeline-orch__dirty-dot" aria-hidden />
          有未保存的编排改动，点右上角「保存」后生效
        </div>
      )}

      {/* 任务配置抽屉：点击任务卡打开 */}
      <Drawer
        open={Boolean(editing)}
        onClose={() => setEditingTaskId(null)}
        title={editing ? `任务配置 — ${editing.task.name}` : '任务配置'}
        placement="right"
        width={480}
        destroyOnHidden
      >
        {editing && (
          <PipelineTaskInspector
            task={editing.task}
            mode={editing.stage.mode}
            pluginComponents={getPluginConfigComponents({
              pluginId: editing.task.pluginId,
              versionId: editing.task.pluginVersionId,
              version: editing.task.pluginVersion?.replace(/^v/, ''),
              description: '',
            })}
            pluginVersions={listPluginVersionsFor(editing.task.pluginId)}
            onChangePluginVersion={(versionId) => {
              const next = applyPluginVersion(editing.task, versionId);
              if (next) updateTask(editing.task.id, next);
            }}
            onChange={(patch) => updateTask(editing.task.id, patch)}
          />
        )}
      </Drawer>

      {/* 后置调用配置抽屉：从流水末端入口卡打开 */}
      <PipelinePostCallDrawer
        open={postCallOpen}
        postCalls={resolvedPostCalls}
        onChange={commitPostCalls}
        onClose={() => setPostCallOpen(false)}
      />

      {/*
        选择插件面板：新建任务的入口。
        任务由插件初始化，所以「选插件」是建任务的第一步，
        而不是先建一个空任务、再进去找插件。
      */}
      <PipelinePluginPanel
        open={Boolean(addingToStageId)}
        onClose={() => setAddingToStageId(null)}
        onSelectPlugin={addTaskFromPlugin}
      />
    </div>
  );
}
