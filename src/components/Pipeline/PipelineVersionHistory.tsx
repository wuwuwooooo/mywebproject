import { Fragment, useMemo, useState } from 'react';
import { Empty, Modal, Tag, Tooltip } from 'antd';
import {
  ArrowLeftOutlined,
  BellOutlined,
  BranchesOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  CodeOutlined,
  DiffOutlined,
  FileTextOutlined,
  MinusOutlined,
  NodeIndexOutlined,
  PlusOutlined,
  RightOutlined,
  RobotOutlined,
  SettingOutlined,
  SlidersOutlined,
  UndoOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import {
  countVersionChanges,
  getPipelineVersions,
  type PipelineVersionItem,
} from '../../data/mockPipelineVersions';
import {
  buildVersionYamlSnapshots,
  type PipelineVersionConfig,
  type PipelineVersionVariable,
  type VersionNotifyRule,
} from '../../utils/pipelineVersionYaml';
import { PIPELINE_GLOBAL_VARIABLE_TYPE_LABELS } from '../../data/mockPipelineGlobalVariables';
import {
  groupVersionStageChains,
  shouldFrameVersionChain,
} from '../../utils/pipelineVersionChains';
import { computeYamlFullDiff, type YamlFullDiffKind } from '../../utils/pipelineYamlDiff';
import { highlightYamlLine } from '../../utils/pipelineYamlHighlight';
import {
  PIPELINE_NOTIFY_SCENE_OPTIONS,
  PIPELINE_NOTIFY_TARGET_OPTIONS,
  notifyMethodLabels,
} from '../../data/mockPipelineAdvancedConfig';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import {
  PipelineVersionNodeDrawer,
  type VersionNodeRef,
} from './PipelineVersionNodeDrawer';

interface PipelineVersionHistoryProps {
  pipeline: PipelineItem;
  /** 从运行详情等入口跳转过来时，直接定位到某个版本（传版本号，如 v5） */
  focusVersionLabel?: string;
  /** 返回配置页（整页视图时显示左上角返回） */
  onBack?: () => void;
  /** 面包屑首级「分组」的去处：回流水线列表；未传时退化为回配置页 */
  onBackToList?: () => void;
}

/** 右侧两种看法：这个版本长什么样 / 勾选两版后看编排差异 */
type DetailTab = 'config' | 'diff';

/** YAML diff 行的变化符号与配色 */
const YAML_DIFF_META: Record<YamlFullDiffKind, { sign: string; className: string }> = {
  unchanged: { sign: ' ', className: '' },
  added: { sign: '+', className: 'pipeline-ov__yaml-line--added' },
  modified: { sign: '~', className: 'pipeline-ov__yaml-line--modified' },
  removed: { sign: '-', className: 'pipeline-ov__yaml-line--removed' },
};

const SCENE_LABELS = new Map(PIPELINE_NOTIFY_SCENE_OPTIONS.map((item) => [item.value, item.label]));

/** 通知对象 id（member:xx / group:xx）→ 可读名称，与配置页下拉保持同一套文案 */
const TARGET_LABELS = new Map(
  PIPELINE_NOTIFY_TARGET_OPTIONS.flatMap((group) =>
    group.options.map((option) => [option.value, option.label] as const),
  ),
);

/**
 * 两个版本的 YAML 差异：行号 + 变化符号 + 语法高亮。
 * 只保留改动行与前后各一行上下文，中间连续未改动的部分折叠成一行提示。
 */
function VersionYamlDiff({ baseYaml, targetYaml }: { baseYaml: string; targetYaml: string }) {
  const diff = useMemo(() => computeYamlFullDiff(baseYaml, targetYaml), [baseYaml, targetYaml]);

  const rows = useMemo(() => {
    const changed = diff.lines.filter((line) => line.kind !== 'unchanged');
    if (changed.length === 0) return [];
    const keep = new Set<number>();
    diff.lines.forEach((line, index) => {
      if (line.kind === 'unchanged') return;
      keep.add(index);
      if (index > 0) keep.add(index - 1);
      if (index < diff.lines.length - 1) keep.add(index + 1);
    });
    return diff.lines.filter((_line, index) => keep.has(index));
  }, [diff]);

  /**
   * 相邻两个改动块之间被折叠的未改动行数。
   * 用「上一个有效新行号」跨过删除行来算，否则删除行没有新行号会把跨距吃掉。
   */
  const rowsWithGap = useMemo(() => {
    let lastNewLine: number | undefined;
    return rows.map((line) => {
      const skipped =
        lastNewLine !== undefined && line.newLineNumber !== undefined
          ? line.newLineNumber - lastNewLine - 1
          : 0;
      if (line.newLineNumber !== undefined) lastNewLine = line.newLineNumber;
      return { line, skipped };
    });
  }, [rows]);

  return (
    <div className="pipeline-ov__yaml">
      <div className="pipeline-ov__yaml-head">
        <span className="pipeline-ov__yaml-file">.gitee-pipe.yml</span>
        <span className="pipeline-ov__yaml-legend">
          <span className="pipeline-ov__yaml-legend-item pipeline-ov__yaml-legend-item--added">
            <PlusOutlined /> 新增
          </span>
          <span className="pipeline-ov__yaml-legend-item pipeline-ov__yaml-legend-item--modified">
            <BranchesOutlined /> 修改
          </span>
          <span className="pipeline-ov__yaml-legend-item pipeline-ov__yaml-legend-item--removed">
            <MinusOutlined /> 删除
          </span>
        </span>
        <span className="pipeline-ov__yaml-stats">
          新增 {diff.stats.added} 行 · 修改 {diff.stats.modified} 行 · 删除 {diff.stats.removed} 行
        </span>
      </div>

      {rows.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="两个版本的配置完全一致" />
      ) : (
        <div className="pipeline-ov__yaml-body">
          {rowsWithGap.map(({ line, skipped }, index) => {
            const meta = YAML_DIFF_META[line.kind];
            /** 与下一行成对改写的旧行：符号用 ~，和「修改」统计口径保持一致 */
            const sign = line.kind === 'removed' && line.paired ? '~' : meta.sign;
            return (
              <Fragment key={`${line.kind}-${line.oldLineNumber ?? 'x'}-${line.newLineNumber ?? 'x'}-${index}`}>
                {skipped >= 2 && (
                  <div className="pipeline-ov__yaml-gap" aria-hidden>
                    ⋯ 省略 {skipped} 行未改动内容
                  </div>
                )}
                <div
                  className={`pipeline-ov__yaml-line ${meta.className}${
                    line.kind === 'removed' && line.paired ? ' pipeline-ov__yaml-line--paired' : ''
                  }`.trim()}
                >
                  <span className="pipeline-ov__yaml-gutter">{line.oldLineNumber ?? ''}</span>
                  <span className="pipeline-ov__yaml-gutter">{line.newLineNumber ?? ''}</span>
                  <span className="pipeline-ov__yaml-sign">{sign}</span>
                  <code
                    className="pipeline-ov__yaml-code"
                    dangerouslySetInnerHTML={{ __html: highlightYamlLine(line.content) || '&nbsp;' }}
                  />
                </div>
              </Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   配置详情：按配置页的五块分区展示「这个版本当时长什么样」
   ══════════════════════════════════════════════════════════ */

/** 一行「字段 — 取值」 */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="pipeline-ov__field">
      <span className="pipeline-ov__field-label">{label}</span>
      <span className="pipeline-ov__field-value">{children}</span>
    </div>
  );
}

/** 一块配置：标题 + 内容 */
function Section({
  icon,
  title,
  count,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="pipeline-ov__section">
      <header className="pipeline-ov__section-head">
        <span className="pipeline-ov__section-icon" aria-hidden>
          {icon}
        </span>
        <h4 className="pipeline-ov__section-title">{title}</h4>
        {count && <span className="pipeline-ov__section-count">{count}</span>}
      </header>
      <div className="pipeline-ov__section-body">{children}</div>
    </section>
  );
}

function NotifyCard({ rule }: { rule: VersionNotifyRule }) {
  const scenes = rule.scenes.length
    ? rule.scenes.map((value) => SCENE_LABELS.get(value) ?? value).join('、')
    : '未设置';
  const isGroupChat = rule.targetType === 'groupChat';
  const target = isGroupChat
    ? '通知到群（群机器人）'
    : rule.targetType === 'triggerUser'
      ? '操作人'
      : rule.targetIds.length
        ? rule.targetIds.map((id) => TARGET_LABELS.get(id) ?? id).join('、')
        : '未指定';
  /* 通知到群按机器人地址投递，四个按人投递的渠道在这条路径上不适用 */
  const methods = isGroupChat ? '群机器人' : notifyMethodLabels(rule.methods);

  return (
    <div className={`pipeline-ov__notify${rule.enabled ? '' : ' pipeline-ov__notify--off'}`}>
      <div className="pipeline-ov__notify-head">
        <span className="pipeline-ov__notify-name">{rule.name || '未命名通知'}</span>
        <Tag className="pipeline-ov__notify-state">{rule.enabled ? '已启用' : '已关闭'}</Tag>
      </div>
      <Field label="通知场景">{scenes}</Field>
      <Field label="通知方式">{methods}</Field>
      <Field label="通知对象">{target}</Field>
      {isGroupChat && rule.groupWebhook && (
        <Field label="群机器人地址">
          <span className="pipeline-ov__notify-webhook" title={rule.groupWebhook}>
            {rule.groupWebhook}
          </span>
        </Field>
      )}
      {rule.content && (
        <div className="pipeline-ov__notify-content" title={rule.content}>
          {rule.content}
        </div>
      )}
    </div>
  );
}

/**
 * 流程编排区：阶段一行、任务在其下，任务只写名字与插件标识。
 *
 * 为什么不在阶段头上标「串行 / 并行」：这个区块回答的问题是「这个版本编排成什么样」，
 * 阶段内怎么跑已经由任务的分链状态说明了 —— 同一条链里的任务挨着、不同链之间有框，
 * 再挂一个「并行」标签是同一件事说两遍。阶段的编排方式写进点开后的阶段配置抽屉。
 */
function VersionOrchestration({
  config,
  onOpenNode,
}: {
  config: PipelineVersionConfig;
  /** 未传时阶段与任务不可点（运行历史的只读抽屉走这个分支） */
  onOpenNode?: (node: VersionNodeRef) => void;
}) {
  /** 不可点时用普通容器渲染，避免出现点了没反应的按钮 */
  const interactive = Boolean(onOpenNode);

  return (
    <div className="pipeline-ov__stage-list">
      {config.stages.map((stage) => {
        const chains = groupVersionStageChains(stage);
        /** 阶段内是否真的分出了多条并行线；为 true 时才谈「哪几个任务是一条线」 */
        const hasMultipleChains = chains.length > 1;

        const stageHeadInner = (
          <>
            <span className="pipeline-ov__stage-no" aria-hidden />
            <span className="pipeline-ov__stage-name">{stage.name}</span>
            {/* 任务数弱化跟在名字后，替代原来的「串行 / 并行」标签 */}
            <span className="pipeline-ov__stage-count" title={`${stage.jobs.length} 个任务`}>
              {stage.jobs.length}
            </span>
            {/*
             * 可点态常驻一个弱化箭头：只有 hover 才给提示的话，
             * 静止看画面时根本不知道这行能点。
             */}
            {interactive && <RightOutlined className="pipeline-ov__stage-arrow" aria-hidden />}
          </>
        );

        const jobChildren = (job: PipelineVersionConfig['stages'][number]['jobs'][number]) => (
          <>
            <span className="pipeline-ov__job-icon" aria-hidden>
              <CodeOutlined />
            </span>
            <span className="pipeline-ov__job-name">{job.name}</span>
            {job.plugin && <span className="pipeline-ov__job-plugin">{job.plugin}</span>}
            {interactive && <RightOutlined className="pipeline-ov__job-arrow" aria-hidden />}
          </>
        );

        return (
          <div key={stage.id} className="pipeline-ov__stage">
            {interactive ? (
              <button
                type="button"
                className="pipeline-ov__stage-head pipeline-ov__stage-head--action"
                onClick={() => onOpenNode?.({ kind: 'stage', stageId: stage.id })}
                title={`查看阶段「${stage.name}」当时的配置`}
              >
                {stageHeadInner}
              </button>
            ) : (
              <div className="pipeline-ov__stage-head">{stageHeadInner}</div>
            )}

            {stage.jobs.length === 0 ? (
              <p className="pipeline-ov__section-empty pipeline-ov__section-empty--inset">
                该阶段没有任务
              </p>
            ) : (
              <div
                className={`pipeline-ov__job-list${
                  hasMultipleChains ? ' pipeline-ov__job-list--chained' : ''
                }`}
              >
                {chains.map((chain, chainIndex) => {
                  /*
                   * 逐条链判断要不要框：
                   * 并行阶段里 1-2-3 这组串起来的要框，单独一个任务的 x 不框 ——
                   * 单任务没有「组内先后」，框它只是给一行字加块底色。
                   */
                  const framed = shouldFrameVersionChain(chain, chains.length);
                  return (
                    <div
                      key={chain.key}
                      className={
                        framed
                          ? `pipeline-ov__chain pipeline-ov__chain--tone${
                              (chainIndex % 4) + 1
                            }`
                          : 'pipeline-ov__chain pipeline-ov__chain--plain'
                      }
                    >
                      {chain.jobs.map((job) =>
                        interactive ? (
                          <button
                            key={job.id}
                            type="button"
                            className="pipeline-ov__job pipeline-ov__job--action"
                            onClick={() =>
                              onOpenNode?.({ kind: 'job', stageId: stage.id, jobId: job.id })
                            }
                            title={`查看任务「${job.name}」当时的配置`}
                          >
                            {jobChildren(job)}
                          </button>
                        ) : (
                          <div key={job.id} className="pipeline-ov__job">
                            {jobChildren(job)}
                          </div>
                        ),
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * 一个参数：名称 + 取值 + 类型 / 必填 / 运行参数标签。
 *
 * 为什么把元信息做成标签而不是「标签—取值」两行：
 * 参数是成组出现的，一个参数铺三行会让整块变成一面文字墙，
 * 反而看不出「有几个参数、哪几个能在运行时改」。标签跟在名称后，
 * 一眼扫下去就能分辨类型分布。
 *
 * 参数名不用主色：版本页整体是只读视图，蓝色在这套界面里是「可点击 / 可操作」的信号，
 * 参数名点了没反应，给蓝色会让人以为能跳转。
 */
function VersionVariableCard({ variable }: { variable: PipelineVersionVariable }) {
  const typeLabel = PIPELINE_GLOBAL_VARIABLE_TYPE_LABELS[variable.type] ?? variable.type;
  /** 单选 / 多选才有选项来源，其余类型不占标签位 */
  const showOptionSource =
    variable.type === 'select' || variable.type === 'multiSelect';

  return (
    <div className="pipeline-ov__param-card">
      <div className="pipeline-ov__param-line">
        <span className="pipeline-ov__param-name">{variable.name}</span>
        <span className="pipeline-ov__param-value" title={variable.value || undefined}>
          {variable.value || '空'}
        </span>
      </div>
      <div className="pipeline-ov__param-tags">
        <span className="pipeline-ov__param-tag">{typeLabel}</span>
        {variable.required && (
          <span className="pipeline-ov__param-tag pipeline-ov__param-tag--required">必填</span>
        )}
        <span
          className={`pipeline-ov__param-tag${
            variable.runtimeParam ? ' pipeline-ov__param-tag--runtime' : ''
          }`}
          title={
            variable.runtimeParam
              ? '执行时可在运行弹窗里覆盖该参数的值'
              : '只能用这里的默认值，执行时不可修改'
          }
        >
          {variable.runtimeParam ? '运行参数' : '非运行参数'}
        </span>
        {variable.encrypted && (
          <span className="pipeline-ov__param-tag pipeline-ov__param-tag--encrypted">已加密</span>
        )}
        {showOptionSource && (
          <span className="pipeline-ov__param-tag">
            {variable.optionSource === 'api' ? '选项来自接口' : '选项手动录入'}
            {variable.optionCount ? ` · ${variable.optionCount} 项` : ''}
          </span>
        )}
      </div>
      {variable.description && (
        <p className="pipeline-ov__param-desc">{variable.description}</p>
      )}
    </div>
  );
}

/**
 * 一个版本的配置详情（基础信息 / 参数设计 / 流程编排 / 触发与运行 / 通知及高级配置）。
 *
 * 除了版本记录页右侧的「配置详情」，运行历史的「配置信息」抽屉也用它 ——
 * 「运行当时用的是哪版配置」和「某版配置长什么样」是同一个视图，不能再画一份。
 */
export function VersionConfigView({
  config,
  isCurrent,
  onOpenNode,
}: {
  config: PipelineVersionConfig;
  isCurrent: boolean;
  /**
   * 点阶段 / 任务时打开只读抽屉。
   * 运行历史的「配置信息」抽屉本身也是只读视图，那里不传这个回调 ——
   * 抽屉套抽屉会失去层级感，且两者回答的是同一类问题，没必要再钻一层。
   */
  onOpenNode?: (node: VersionNodeRef) => void;
}) {
  const jobCount = config.stages.reduce((sum, stage) => sum + stage.jobs.length, 0);

  return (
    <div className="pipeline-ov__config">
      {/* ① 基础信息 */}
      <Section icon={<FileTextOutlined />} title="基础信息">
        <Field label="流水线名称">{config.basic.name}</Field>
        <Field label="所属分组">{config.basic.groupName}</Field>
        <Field label="代码源">
          {config.basic.sourceRepo} · {config.basic.sourceBranch}
        </Field>
        <Field label="触发方式">{config.basic.triggerInfo}</Field>
        {config.basic.triggerRule && <Field label="触发规则">{config.basic.triggerRule}</Field>}
      </Section>

      {/* ② 参数设计 */}
      <Section
        icon={<SlidersOutlined />}
        title="参数设计"
        count={config.variables.length ? `${config.variables.length} 个` : undefined}
      >
        {config.variables.length === 0 ? (
          <p className="pipeline-ov__section-empty">该版本未配置全局参数</p>
        ) : (
          <div className="pipeline-ov__param-list">
            {config.variables.map((item) => (
              <VersionVariableCard key={item.name} variable={item} />
            ))}
          </div>
        )}
      </Section>

      {/* ③ 流程编排 */}
      <Section
        icon={<NodeIndexOutlined />}
        title="流程编排"
        count={`${config.stages.length} 个阶段 · ${jobCount} 个任务`}
      >
        {config.stages.length === 0 ? (
          <p className="pipeline-ov__section-empty">该版本没有阶段</p>
        ) : (
          <VersionOrchestration config={config} onOpenNode={onOpenNode} />
        )}
      </Section>

      {/* ④ 触发与运行 */}
      <Section icon={<SettingOutlined />} title="触发与运行">
        <Field label="定时触发">
          {config.run.cron ? <code>{config.run.cron}</code> : '未开启'}
        </Field>
        <Field label="Webhook">
          {config.run.webhookUrl ? <code>{config.run.webhookUrl}</code> : '未开启'}
        </Field>
        <Field label="并发数">{config.run.concurrency} 个实例</Field>
        <Field label="超时时间">{config.run.timeoutMinutes} 分钟</Field>
        <Field label="模板同步">
          {config.run.templateId
            ? `${config.run.templateId}${config.run.templateAutoSync ? ' · 变更时自动同步' : ' · 不自动同步'}`
            : '未引用模板'}
        </Field>
      </Section>

      {/* ⑤ 通知及高级配置 */}
      <Section
        icon={<BellOutlined />}
        title="通知及高级配置"
        count={config.notifyRules.length ? `${config.notifyRules.length} 条通知` : undefined}
      >
        {config.notifyRules.length === 0 ? (
          <p className="pipeline-ov__section-empty">该版本未配置通知</p>
        ) : (
          <div className="pipeline-ov__notify-list">
            {config.notifyRules.map((rule) => (
              <NotifyCard key={rule.id} rule={rule} />
            ))}
          </div>
        )}
      </Section>

      {isCurrent && (
        <p className="pipeline-ov__config-note">
          <ClockCircleOutlined /> 这是当前生效版本的配置，与配置页一致。
        </p>
      )}
    </div>
  );
}

/**
 * 版本记录：只为两件事存在 ——
 * 1. 流水线被改坏、运行失败时，找回某个历史版本做回滚；
 * 2. 任选两个版本对比 YAML 差异，定位是哪次改动弄坏的。
 *
 * 右侧的「配置详情」回答第三个高频问题：这个版本当时到底配成什么样。
 */
export function PipelineVersionHistory({
  pipeline,
  focusVersionLabel,
  onBack,
  onBackToList,
}: PipelineVersionHistoryProps) {
  const versions = useMemo(() => getPipelineVersions(pipeline), [pipeline]);
  const yamlSnapshots = useMemo(
    () => buildVersionYamlSnapshots(pipeline, versions),
    [pipeline, versions],
  );

  const [selectedId, setSelectedId] = useState(
    () =>
      (focusVersionLabel ? versions.find((v) => v.version === focusVersionLabel)?.id : undefined) ??
      versions[0]?.id,
  );
  /**
   * 勾选用于对比的版本（最多 2 个）。
   * 与 selectedId 是两套状态：selectedId 决定「看哪个版本的配置」，
   * checkedIds 决定「要比哪两版」—— 勾满 2 个才出现对比入口。
   */
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  /** 右侧默认只看配置详情；勾选两版后才会切到对比 */
  const [tab, setTab] = useState<DetailTab>('config');
  /** 回滚确认弹窗 + 完成后的落地提示 */
  const [rollbackTarget, setRollbackTarget] = useState<PipelineVersionItem | null>(null);
  const [rolledBackTo, setRolledBackTo] = useState<string | null>(null);
  /**
   * 点开的阶段 / 任务。
   * 只存「哪个对象」，不存它的配置 —— 配置随 selected 版本变化，
   * 换个版本再点同一个阶段，抽屉里必须是那一版的配置。
   */
  const [nodeRef, setNodeRef] = useState<VersionNodeRef | null>(null);

  const selected = versions.find((v) => v.id === selectedId) ?? versions[0];

  const selectVersion = (version: PipelineVersionItem) => {
    setSelectedId(version.id);
    setRolledBackTo(null);
    setTab('config');
    // 切版本时收起抽屉：上一个版本的阶段 / 任务不一定在这一版里还存在
    setNodeRef(null);
  };

  /** 勾选 / 取消勾选；超过 2 个时挤掉最早勾的那个，避免出现「勾了 3 个」的无效态 */
  const toggleChecked = (version: PipelineVersionItem) => {
    setCheckedIds((prev) => {
      if (prev.includes(version.id)) return prev.filter((id) => id !== version.id);
      const next = [...prev, version.id];
      return next.length > 2 ? next.slice(next.length - 2) : next;
    });
  };

  /** 对比对：勾选的两个版本，恒按「旧 → 新」排，diff 符号才不会错乱 */
  const pair = useMemo(() => {
    if (checkedIds.length !== 2) return null;
    const [a, b] = checkedIds.map((id) => versions.find((v) => v.id === id));
    if (!a || !b) return null;
    return a.versionNo <= b.versionNo ? { older: a, newer: b } : { older: b, newer: a };
  }, [checkedIds, versions]);

  if (!selected) return null;

  const stats = countVersionChanges(selected.changes);
  const snapshot = yamlSnapshots.get(selected.id);
  /** 勾满两版才允许进入对比视图；取消勾选时自动退回配置详情 */
  const showDiff = tab === 'diff' && !!pair;

  return (
    <div className="pipeline-ov-page">
      {onBack && (
        <div className="pipeline-ov-page__header">
          {/*
           * 页头与「最新运行」页同一范式：返回按钮 + 面包屑 + 末级标题挤在一行。
           * 分组 / 流水线两级可点回上级，末级是当前选中的版本号。
           */}
          <div className="pipeline-ov-page__title-row">
            <button
              type="button"
              className="pipeline-ov-page__back-btn"
              onClick={onBack}
              aria-label="返回配置"
            >
              <ArrowLeftOutlined />
            </button>
            <nav className="pipeline-ov-page__crumb" aria-label="所在位置">
              <button
                type="button"
                className="pipeline-ov-page__crumb-link"
                onClick={onBackToList ?? onBack}
                title="返回流水线列表"
              >
                {pipeline.groupName}
              </button>
              <RightOutlined className="pipeline-ov-page__crumb-sep" />
              <button
                type="button"
                className="pipeline-ov-page__crumb-link"
                onClick={onBack}
                title="返回流水线配置"
              >
                {pipeline.name}
              </button>
              <RightOutlined className="pipeline-ov-page__crumb-sep" />
              {/* 对比态下末级不能再写「当前选中版本」，否则和右边的对比对象打架 */}
              <h1 className="pipeline-ov-page__title" aria-current="page">
                {showDiff && pair
                  ? `${pair.older.version} → ${pair.newer.version}`
                  : selected.version}
              </h1>
            </nav>
            <Tag className="pipeline-ov-page__scope-tag">配置历史</Tag>
          </div>
          <p className="pipeline-ov-page__subtitle">
            每次保存配置都会留下一条版本记录。点任意一条查看它当时的完整配置，确认改坏了可以回滚到该版本。
          </p>
        </div>
      )}

      <div className="pipeline-ov">
        <div className="pipeline-ov__aside">
          <div className="pipeline-ov__aside-head">
            <span className="pipeline-ov__aside-title">版本记录</span>
            <span className="pipeline-ov__aside-count">
              {checkedIds.length > 0 ? `已选 ${checkedIds.length}/2` : `共 ${versions.length} 个`}
            </span>
          </div>

          <div className="pipeline-ov__version-list">
            {versions.map((version) => {
              const checked = checkedIds.includes(version.id);
              return (
                <div
                  key={version.id}
                  className={`pipeline-ov__version${version.id === selected.id ? ' pipeline-ov__version--active' : ''}${
                    checked ? ' pipeline-ov__version--checked' : ''
                  }`}
                >
                  {/* 勾选框：只负责「要不要拿来对比」，点条目本身才是「看这个版本」 */}
                  <button
                    type="button"
                    className={`pipeline-ov__check${checked ? ' pipeline-ov__check--on' : ''}`}
                    onClick={() => toggleChecked(version)}
                    aria-pressed={checked}
                    aria-label={`${checked ? '取消勾选' : '勾选'} ${version.version} 用于对比`}
                  >
                    {checked && <CheckOutlined />}
                  </button>
                  <button
                    type="button"
                    className="pipeline-ov__version-main"
                    onClick={() => selectVersion(version)}
                  >
                    <div className="pipeline-ov__version-top">
                      <span className="pipeline-ov__version-no">{version.version}</span>
                      {version.current && <Tag className="pipeline-ov__current-tag">当前</Tag>}
                      <span className="pipeline-ov__version-time">
                        {version.modifiedAt.slice(5, 16)}
                      </span>
                    </div>
                    <div className="pipeline-ov__version-foot">
                      <span className="pipeline-ov__version-by">{version.modifiedBy}</span>
                      <span className="pipeline-ov__version-changes">
                        {version.changes.length} 项改动
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>

          {/*
           * 勾满两版就在勾选处直接给出对比入口 —— 用户刚在这里点完勾选，
           * 不用再回头去右侧工具栏找按钮。已在对比态时收起，避免出现重复/空按钮。
           */}
          {pair && !showDiff && (
            <div className="pipeline-ov__aside-compare">
              <span className="pipeline-ov__aside-compare-pair">
                <span className="pipeline-ov__compare-from">{pair.older.version}</span>
                <RightOutlined />
                <span className="pipeline-ov__compare-to">{pair.newer.version}</span>
              </span>
              <button
                type="button"
                className="pipeline-ov__diff-btn pipeline-ov__diff-btn--aside"
                onClick={() => setTab('diff')}
              >
                <DiffOutlined />
                版本对比
              </button>
            </div>
          )}
        </div>

        <div className="pipeline-ov__detail">
          {/*
           * 对比态不展示「当前选中版本」的标题与作者 —— 那跟正在比的两版没关系，
           * 反而会让人误以为在比的是它。这里只呈现对比双方。
           */}
          {showDiff && pair ? (
            <div className="pipeline-ov__detail-head">
              <div className="pipeline-ov__detail-title-row">
                <h3 className="pipeline-ov__detail-title">流程编排对比</h3>
              </div>
              {/* 版本号只在下面写一遍，标题行不再重复方向标记 */}
              <div className="pipeline-ov__compare-meta">
                <span className="pipeline-ov__compare-meta-item">
                  <span className="pipeline-ov__compare-meta-tag">旧</span>
                  <span className="pipeline-ov__compare-meta-version">{pair.older.version}</span>
                  {pair.older.origin === 'Pipe AI 修改' ? <RobotOutlined /> : <UserOutlined />}
                  {pair.older.modifiedBy}
                  <i className="pipeline-ov__meta-dot" aria-hidden />
                  {pair.older.modifiedAt}
                </span>
                <span className="pipeline-ov__compare-meta-item">
                  <span className="pipeline-ov__compare-meta-tag pipeline-ov__compare-meta-tag--new">
                    新
                  </span>
                  <span className="pipeline-ov__compare-meta-version pipeline-ov__compare-meta-version--new">
                    {pair.newer.version}
                  </span>
                  {pair.newer.origin === 'Pipe AI 修改' ? <RobotOutlined /> : <UserOutlined />}
                  {pair.newer.modifiedBy}
                  <i className="pipeline-ov__meta-dot" aria-hidden />
                  {pair.newer.modifiedAt}
                </span>
              </div>
            </div>
          ) : (
            <div className="pipeline-ov__detail-head">
              <div className="pipeline-ov__detail-title-row">
                <h3 className="pipeline-ov__detail-title">{selected.version}</h3>
                <Tag className="pipeline-ov__origin-tag">{selected.origin}</Tag>
                {selected.current && <Tag className="pipeline-ov__current-tag">当前生效</Tag>}
                <span className="pipeline-ov__meta-row pipeline-ov__meta-row--inline">
                  <span className="pipeline-ov__meta-item">
                    {selected.origin === 'Pipe AI 修改' ? <RobotOutlined /> : <UserOutlined />}
                    {selected.modifiedBy}
                  </span>
                  <i className="pipeline-ov__meta-dot" aria-hidden />
                  <span className="pipeline-ov__meta-item">{selected.modifiedAt}</span>
                </span>

                {!selected.current && (
                  <Tooltip title={`把配置恢复成 ${selected.version} 的内容，回滚本身也会记成一条新版本`}>
                    <button
                      type="button"
                      className="pipeline-ov__rollback-btn"
                      onClick={() => setRollbackTarget(selected)}
                    >
                      <UndoOutlined />
                      回滚到此版本
                    </button>
                  </Tooltip>
                )}
              </div>

              <div className="pipeline-ov__detail-sub">
                本次修改：新增 {stats.added} 项 · 修改 {stats.modified} 项 · 删除 {stats.removed} 项
              </div>

              {rolledBackTo && (
                <div className="pipeline-ov__rollback-done">
                  <UndoOutlined />
                  配置已回滚到 {rolledBackTo}，并记成一条新版本 v
                  {(versions[0]?.versionNo ?? 0) + 1} 留痕。
                </div>
              )}
            </div>
          )}

          {/*
           * 工具栏只在勾满两版（含正在对比）时出现：
           * 没勾满两版时这里整行不渲染，也不再放引导文案 —— 勾选动作与对比入口都收在左侧版本列表里。
           */}
          {pair && (
            <div className="pipeline-ov__detail-toolbar">
              {showDiff ? (
                <>
                  <button
                    type="button"
                    className="pipeline-ov__toolbar-back"
                    onClick={() => setTab('config')}
                  >
                    <ArrowLeftOutlined />
                    返回配置详情
                  </button>
                  <span className="pipeline-ov__legend-hint">
                    仅对比流程编排；左侧两列为旧 / 新行号，只展示差异行与它前后一行
                  </span>
                </>
              ) : (
                <>
                  <span className="pipeline-ov__toolbar-label">配置详情</span>
                  <span className="pipeline-ov__compare-pair pipeline-ov__compare-pair--soft">
                    <span className="pipeline-ov__compare-from">{pair.older.version}</span>
                    <RightOutlined />
                    <span className="pipeline-ov__compare-to">{pair.newer.version}</span>
                  </span>
                </>
              )}
            </div>
          )}

          <div
            className={`pipeline-ov__detail-body${
              showDiff ? ' pipeline-ov__detail-body--yaml' : ' pipeline-ov__detail-body--config'
            }`}
          >
            {showDiff && pair ? (
              <VersionYamlDiff
                baseYaml={yamlSnapshots.get(pair.older.id)?.stagesYaml ?? ''}
                targetYaml={yamlSnapshots.get(pair.newer.id)?.stagesYaml ?? ''}
              />
            ) : snapshot ? (
              <VersionConfigView
                config={snapshot.config}
                isCurrent={!!selected.current}
                onOpenNode={setNodeRef}
              />
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="该版本没有配置快照" />
            )}
          </div>
        </div>
      </div>

      {/*
       * 阶段 / 任务的当时配置：只读，点外侧即关，不打断当前的版本浏览。
       * 没有快照时整块不挂载 —— 抽屉里只会是空内容，开了也没意义。
       */}
      {snapshot && (
        <PipelineVersionNodeDrawer
          open={nodeRef !== null}
          onClose={() => setNodeRef(null)}
          versionLabel={selected.version}
          config={snapshot.config}
          node={nodeRef}
        />
      )}

      <Modal centered width={MODAL_WIDTH.confirm}
        open={!!rollbackTarget}
        title={`回滚到 ${rollbackTarget?.version}`}
        okText="确认回滚"
        cancelText="取消"
        okButtonProps={{ danger: true }}
        onCancel={() => setRollbackTarget(null)}
        onOk={() => {
          const label = rollbackTarget?.version ?? '';
          setRollbackTarget(null);
          setRolledBackTo(label);
        }}
      >
        <p className="pipeline-ov__rollback-desc">
          配置将恢复成 {rollbackTarget?.version}（{rollbackTarget?.modifiedBy} ·{' '}
          {rollbackTarget?.modifiedAt}）的内容。现有配置不会被删除，
          回滚动作本身也会记成一条新版本，随时可以再滚回来。
        </p>
      </Modal>
    </div>
  );
}
