import { useMemo, useState } from 'react';
import { Button, Drawer, Dropdown, Empty, Popover, Segmented, Space, Table, Tabs, Tag, Tooltip, message } from 'antd';
import type { MenuProps } from 'antd';
import {
  ArrowLeftOutlined,
  BranchesOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  CloseCircleFilled,
  DeploymentUnitOutlined,
  DownOutlined,
  FileTextOutlined,
  HistoryOutlined,
  LoadingOutlined,
  MinusCircleFilled,
  PullRequestOutlined,
  RightOutlined,
  SolutionOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { PipelineItem, PipelineRunStatus } from '../../data/mockPipelines';
import { PIPELINE_RUN_STATUS_LABELS } from '../../data/mockPipelines';
import {
  buildPipelineRunDetail,
  describeTrigger,
  findJobRun,
  getFailedJobs,
  isExternalTrigger,
  PIPELINE_TRIGGER_MODE_LABELS,
  type PipelineJobRun,
  type PipelineRunTrigger,
  type RunTriggerSourceKind,
} from '../../data/mockPipelineRunDetail';
import { simulatePipelineRunAsync } from '../../utils/aiPipelineRunSimulator';
import { PipelineRunGraphView } from './PipelineRunGraphView';
import { PipelineRunDevtoolPanel } from './PipelineRunDevtoolPanel';
import { getPipelineVersions } from '../../data/mockPipelineVersions';
import type { PipeAiPipelineFixRequest } from '../../data/pipeAiNavigation';

interface PipelineVisualRunPageProps {
  pipeline: PipelineItem;
  onBack: () => void;
  /** 点击「编辑」进入流水线编辑页 */
  onEdit?: () => void;
  /** 点击「使用配置 v5」跳到流水线的版本记录（配置历史不属于运行记录） */
  onOpenVersions?: (versionLabel?: string) => void;
  /** 点击「帮我修复」时，进入流水线编辑态 AI 助手发起修复轮 */
  onStartFixInEditor?: (request: PipeAiPipelineFixRequest) => void;
}

type RunSubTab = 'latest' | 'history';
type StatsDrawerKey = 'params' | 'artifacts' | 'reports';
type HistoryFilter = 'all' | 'success' | 'failed' | 'cancelled';

/** 运行历史一行：只留「这次是谁、怎么触发、什么时候、跑了多久、成没成」，结束信息放 tooltip */
interface RunHistoryRow {
  key: string;
  no: number;
  status: PipelineRunStatus;
  /** 触发源与触发事件（手动触发时 fields 为空） */
  trigger: PipelineRunTrigger;
  /** 仅手动运行时展示的触发人；外部触发的人已在事件明细里，这里不重复挂 chip */
  triggerUser?: string;
  start: string;
  duration: string;
  endInfo: string;
  isCurrent?: boolean;
}

/** 状态展示与流水线列表页保持一致：彩色状态图标 + 同色文字（不用 Tag 底色块） */
const RUN_STATUS_RENDER: Record<PipelineRunStatus, { icon: React.ReactNode; className: string }> = {
  success: { icon: <CheckCircleFilled />, className: 'pipeline-status--success' },
  failed: { icon: <CloseCircleFilled />, className: 'pipeline-status--failed' },
  running: { icon: <SyncOutlined spin />, className: 'pipeline-status--running' },
  idle: { icon: <MinusCircleFilled />, className: 'pipeline-status--idle' },
  cancelled: { icon: <MinusCircleFilled />, className: 'pipeline-status--cancelled' },
};

/** 报告统计抽屉的 mock 报告列表（口径：与画布上的扫描/单测/覆盖率任务一一对应） */
const MOCK_REPORTS = [
  { id: 'rpt-unit', name: '单元测试报告', desc: 'Maven Surefire · 36 个用例，0 失败' },
  { id: 'rpt-jacoco', name: 'Jacoco 覆盖率报告', desc: '行覆盖率 62.1%（阈值 80%，未达标）' },
  { id: 'rpt-scan', name: '代码扫描报告', desc: '静态扫描 · 新增问题 3 个' },
];

/** 触发渠道 → 图标；口径与数据层的 RunTriggerSourceKind 一一对应。
    pr 与 push 分开给图标：PR 门禁与直推构建是两条不同流程，图标一样会读成同一件事。 */
const TRIGGER_ICON: Record<RunTriggerSourceKind, React.ReactNode> = {
  manual: <UserOutlined />,
  schedule: <ClockCircleOutlined />,
  push: <BranchesOutlined />,
  pr: <PullRequestOutlined />,
  webhook: <ThunderboltOutlined />,
  // 与源配置面板里 Gerrit 源的图标保持同一个（SolutionOutlined），别让人认两遍
  gerrit: <SolutionOutlined />,
  upstream: <DeploymentUnitOutlined />,
};

/**
 * 触发链路明细（Popover 内容）：页头 meta 行与运行历史的「触发来源」列共用，
 *  保证两处展开看到的是同一套结构，不各写一份。
 *  首行是「方式 · 渠道」（自动触发 · Gitee 代码库），次要信息才是明细字段。 */
function renderTriggerEventDetail(trigger: PipelineRunTrigger): React.ReactNode {
  const modeLabel = PIPELINE_TRIGGER_MODE_LABELS[trigger.mode];
  return (
    <div className="pipeline-visual-run__trigger-detail">
      <p className="pipeline-visual-run__trigger-detail-lead">
        {trigger.mode === 'source' ? modeLabel : `${modeLabel}`}
        {trigger.sourceName ? ` · ${trigger.sourceName}` : ''}
        {trigger.sourceRef ? ` · ${trigger.sourceRef}` : ''}
      </p>
      <dl className="pipeline-visual-run__trigger-fields">
        {(trigger.fields ?? []).map((field) => (
          <div key={field.label} className="pipeline-visual-run__trigger-field">
            <dt>{field.label}</dt>
            <dd className={field.mono ? 'is-mono' : undefined}>{field.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function PipelineVisualRunPage({
  pipeline,
  onBack,
  onEdit,
  onOpenVersions,
  onStartFixInEditor,
}: PipelineVisualRunPageProps) {
  const runDetail = useMemo(() => buildPipelineRunDetail(pipeline), [pipeline]);
  /**
   * 页头两版配置的关系（不额外造数据，直接从流水线自身的两个时间戳推导）：
   * - 本次运行固化的版本（runVersion）—— meta 行 `配置 v5` 指的就是它
   * - 在线配置是否已经领先（hasUnrunSave）—— updatedAt 晚于 lastRunTime，
   *   说明保存过但还没被任何运行带走；领先的那部分就是当前版本的改动条数。
   * 两者现在只用于 meta 行的版本跳转与「运行」成功后的配置说明，
   * 不再撑起任何常驻提示条。
   */
  const configDrift = useMemo(() => {
    const versions = getPipelineVersions(pipeline);
    const current = versions.find((item) => item.current) ?? versions[0];
    const savedAt = pipeline.updatedAt;
    const hasUnrunSave = Boolean(savedAt) && savedAt > pipeline.lastRunTime;
    return {
      runVersion: current,
      hasUnrunSave,
      savedAt,
      pendingChangeCount: hasUnrunSave ? (current?.changes.length ?? 0) : 0,
    };
  }, [pipeline]);
  const usedVersion = configDrift.runVersion;
  const defaultFailedJob = useMemo(
    () => getFailedJobs(runDetail)[0] ?? findJobRun(runDetail, runDetail.failedJobId ?? ''),
    [runDetail],
  );

  const [activeSubTab, setActiveSubTab] = useState<RunSubTab>('latest');
  const [selectedJobId, setSelectedJobId] = useState<string | undefined>(defaultFailedJob?.id);
  const [devtoolOpen, setDevtoolOpen] = useState(Boolean(defaultFailedJob));
  const [showAiAnalysis, setShowAiAnalysis] = useState(Boolean(defaultFailedJob));
  const [statsDrawer, setStatsDrawer] = useState<StatsDrawerKey | null>(null);

  /** 「运行」按钮是否在执行中；「重试」是即时演示，不占这个状态 */
  const [running, setRunning] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');

  const selectedJob = selectedJobId ? findJobRun(runDetail, selectedJobId) : undefined;

  const paramCount = pipeline.globalVariables?.length ?? 0;
  const stats: { key: StatsDrawerKey; count: number; label: string }[] = [
    { key: 'params', count: paramCount, label: '参数' },
    { key: 'artifacts', count: 0, label: '产物' },
    { key: 'reports', count: MOCK_REPORTS.length, label: '报告' },
  ];

  const handleSelectJob = (job: typeof runDetail.jobs[number], openAi = false) => {
    setSelectedJobId(job.id);
    setDevtoolOpen(true);
    setShowAiAnalysis(openAi || job.status === 'failed');
    setActiveSubTab('latest');
  };

  /**
   * 发起一次全新运行，用当前在线配置（会带上已保存但还没跑过的改动）。
   * 与「重试」是两个动作：重试补跑本次运行失败 / 跳过的内容，这里另起一次运行。
   */
  const handleRun = async () => {
    setRunning(true);
    try {
      const result = await simulatePipelineRunAsync(pipeline, undefined, undefined);
      const configNote = configDrift.hasUnrunSave
        ? `按在线配置（含保存于 ${configDrift.savedAt.slice(5, 16)} 的 ${configDrift.pendingChangeCount} 项改动）`
        : '按在线配置';
      if (result.status === 'success') {
        message.success(`流水线「${pipeline.name}」运行成功 #${result.runNumber} · ${configNote}`);
      } else {
        message.error(`流水线「${pipeline.name}」运行失败 #${result.runNumber} · ${configNote}`);
      }
    } finally {
      setRunning(false);
    }
  };

  /**
   * 重试本次运行：只补跑本次运行中失败 / 被跳过的阶段与任务，沿用本次运行号，
   * 不另起一次全新运行。
   */
  const handleRetryRun = () => {
    message.success(`已重试本次运行 #${runDetail.runNumber}：仅重跑失败 / 被跳过的阶段与任务`);
  };

  /**
   * 「更多」里的配置级操作。
   * 这一组动的是流水线配置本身，与运行无关，因此和「编辑」同族，统一收进下拉，
   * 避免删除这类不可逆操作在页面上常驻成一个可误点的按钮。
   */
  const moreMenuItems: MenuProps['items'] = [
    /*
     * 版本记录排在配置组第一位：它只读、无副作用，是这一组里最安全的入口。
     * 自查「这次跑的是哪版配置、上次改了什么」时，用户的第一反应是来这里找，
     * 而不是先点「编辑」再找页头按钮——多一步跳转就多一次离开当前运行现场的成本。
     */
    {
      key: 'versions',
      label: '版本记录',
      icon: <HistoryOutlined />,
      disabled: !onOpenVersions,
      onClick: () => onOpenVersions?.(),
    },
    { type: 'divider' },
    {
      key: 'copy',
      label: '复制流水线',
      onClick: () => message.info(`复制流水线「${pipeline.name}」（仅原型）`),
    },
    { type: 'divider' },
    {
      key: 'delete',
      label: '删除流水线',
      danger: true,
      onClick: () => message.info(`删除流水线「${pipeline.name}」（仅原型）`),
    },
  ];

  const handleRetryDemo = (label: string) => {
    message.info(`演示：${label}，将按原配置重新执行`);
  };

  /** 运行中任务：取消 / 跳过（演示） */
  const handleCancelDemo = (job: PipelineJobRun) => {
    message.info(`演示：取消任务「${job.name}」`);
  };
  const handleSkipDemo = (job: PipelineJobRun) => {
    message.info(`演示：跳过任务「${job.name}」`);
  };

  /* 运行历史：当前运行 + 既往 mock 记录（按时间倒序，序号与时间必须同向） */
  const historyRows = useMemo<RunHistoryRow[]>(() => {
    const n = runDetail.runNumber;
    const repo = pipeline.sourceRepo || 'core-service';
    const branch = pipeline.sourceBranch || 'develop';
    return [
      {
        key: 'current',
        no: n,
        status: pipeline.lastRunStatus,
        /*
         * 当前运行这一行的触发方式改用推导出的触发源，不再靠 triggerInfo 里有没有「定时」二选一。
         * 原写法会把所有非定时流水线的当前运行都写成「手动触发」——
         * 一条代码推送触发的流水线，它的最新一次运行在历史里显示成人工点的，是错的。
         */
        trigger: runDetail.trigger,
        triggerUser: runDetail.trigger.mode === 'manual' ? runDetail.triggeredBy : undefined,
        start: runDetail.triggeredAt,
        duration: runDetail.duration,
        endInfo: pipeline.endInfo,
        isCurrent: true,
      },
      {
        key: 'h1',
        no: Math.max(n - 1, 1),
        status: 'success',
        trigger: { mode: 'manual', kind: 'manual', sourceName: '手动运行' },
        triggerUser: 'osc-admin',
        start: '2026-06-27 16:12:33',
        duration: '21m 47s',
        endInfo: 'osc-admin 在 2026-06-27 16:34:20 运行成功',
      },
      {
        key: 'h2',
        no: Math.max(n - 2, 1),
        status: 'success',
        trigger: {
          mode: 'schedule',
          kind: 'schedule',
          sourceName: '定时任务',
          summary: '按计划 0 2 * * * 到点触发',
          fields: [
            { label: '计划', value: '0 2 * * *', mono: true },
            { label: '触发时间', value: '2026-06-27 02:00:05' },
          ],
        },
        start: '2026-06-27 02:00:05',
        duration: '20m 55s',
        endInfo: '定时任务在 2026-06-27 02:21:00 运行成功',
      },
      {
        key: 'h3',
        no: Math.max(n - 3, 1),
        status: 'failed',
        trigger: { mode: 'manual', kind: 'manual', sourceName: '手动运行' },
        triggerUser: 'osc-admin',
        start: '2026-06-26 15:41:10',
        duration: '8m 12s',
        endInfo: 'osc-admin 在 2026-06-26 15:49:22 运行失败',
      },
      {
        key: 'h4',
        no: Math.max(n - 4, 1),
        status: 'cancelled',
        trigger: {
          mode: 'source',
          event: '创建/更新PR',
          kind: 'pr',
          sourceName: 'Gitee 代码库',
          sourceRef: repo,
          summary: `osc-admin 向 ${branch} 提交了合并请求`,
          fields: [
            { label: '合并请求', value: '!1287', mono: true },
            { label: '源分支', value: 'feature/order-split', mono: true },
            { label: '目标分支', value: branch, mono: true },
            { label: '提交人', value: 'osc-admin' },
          ],
        },
        start: '2026-06-25 11:02:41',
        duration: '3m 06s',
        endInfo: 'osc-admin 在 2026-06-25 11:05:47 取消运行',
      },
    ];
  }, [pipeline, runDetail]);

  /** 时长文案（21m 47s / 12s）→ 秒，用于算平均 */
  const parseDuration = (text: string): number => {
    const m = text.match(/(?:(\d+)m)?\s*(?:(\d+)s)?/);
    if (!m) return 0;
    return Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
  };

  const successRate = useMemo(() => {
    if (historyRows.length === 0) return 0;
    const ok = historyRows.filter((row) => row.status === 'success').length;
    return Math.round((ok / historyRows.length) * 100);
  }, [historyRows]);

  const avgDuration = useMemo(() => {
    if (historyRows.length === 0) return '—';
    const total = historyRows.reduce((sum, row) => sum + parseDuration(row.duration), 0);
    const avg = Math.round(total / historyRows.length);
    const min = Math.floor(avg / 60);
    const sec = avg % 60;
    return min > 0 ? `${min}m ${String(sec).padStart(2, '0')}s` : `${sec}s`;
  }, [historyRows]);

  const visibleHistoryRows = useMemo(
    () => (historyFilter === 'all' ? historyRows : historyRows.filter((row) => row.status === historyFilter)),
    [historyRows, historyFilter],
  );

  const historyColumns: ColumnsType<RunHistoryRow> = [
    {
      title: '运行号',
      dataIndex: 'no',
      width: 116,
      render: (no: number, row) => (
        <span className="pipeline-run-history__no-cell">
          <button
            type="button"
            className="pipeline-run-history__no mono"
            onClick={() => message.info(`演示：查看 #${no} 的运行详情`)}
          >
            #{no}
          </button>
          {row.isCurrent && <span className="pipeline-run-history__current">最新</span>}
        </span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 120,
      render: (status: PipelineRunStatus, row) => {
        const cfg = RUN_STATUS_RENDER[status];
        return (
          /* 结束信息是「状态 + 人 + 时间」的拼句，与相邻列完全重复，只留 hover 提示 */
          <Tooltip title={row.endInfo} placement="topLeft">
            <span className={`pipeline-status ${cfg.className}`}>
              <span className="pipeline-status__icon">{cfg.icon}</span>
              <span className="pipeline-status__text">{PIPELINE_RUN_STATUS_LABELS[status]}</span>
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: '触发来源',
      dataIndex: 'trigger',
      width: 250,
      render: (_: PipelineRunTrigger, row) => {
        const { trigger } = row;
        return (
          <div className="pipeline-run-history__trigger">
            <span className={`pipeline-run-history__trigger-icon pipeline-run-history__trigger-icon--${trigger.kind}`}>
              {TRIGGER_ICON[trigger.kind]}
            </span>
            {isExternalTrigger(trigger) ? (
              /*
               * 外部事件触发：方式 + 渠道 + 事件摘要，点开看明细。
               * 方式是主标签（「自动触发」「定时触发」「接口调用」），渠道与摘要作为副行 ——
               * 先答「哪种方式」，再答「哪条渠道、带了什么」。
               */
              <Popover
                trigger="click"
                placement="bottomLeft"
                title="触发链路"
                content={renderTriggerEventDetail(trigger)}
              >
                <button
                  type="button"
                  className={`pipeline-run-history__trigger-source pipeline-run-history__trigger-source--${trigger.kind}`}
                >
                  <span className="pipeline-run-history__trigger-source-name">
                    {describeTrigger(trigger)}
                  </span>
                  {trigger.summary && (
                    <span className="pipeline-run-history__trigger-summary">{trigger.summary}</span>
                  )}
                </button>
              </Popover>
            ) : (
              <span className="pipeline-run-history__trigger-text">
                <span className="pipeline-run-history__trigger-label">
                  {PIPELINE_TRIGGER_MODE_LABELS[trigger.mode]}
                </span>
                {row.triggerUser && <span className="pipeline-run-history__trigger-user">{row.triggerUser}</span>}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: '开始时间',
      dataIndex: 'start',
      width: 176,
      render: (start: string) => (
        <span className="pipeline-run-history__time">
          <span className="pipeline-run-history__time-date">{start.slice(0, 10)}</span>
          <span className="pipeline-run-history__time-clock mono">{start.slice(11)}</span>
        </span>
      ),
    },
    {
      title: '运行时长',
      dataIndex: 'duration',
      width: 110,
      align: 'right',
      render: (duration: string) => <span className="pipeline-run-history__duration mono">{duration}</span>,
    },
    {
      title: '操作',
      key: 'actions',
      width: 132,
      align: 'right',
      render: (_, row) => (
        <Space size={12} className="pipeline-run-history__actions">
          <a className="pipeline-run-history__action" onClick={() => message.info(`演示：查看 #${row.no} 的运行详情`)}>
            详情
          </a>
          <a
            className="pipeline-run-history__action"
            /* 当前行是「重试」（补跑本次失败 / 跳过），历史行是「重新运行」（复现那一行当时的配置） */
            onClick={() => (row.isCurrent ? handleRetryRun() : handleRetryDemo(`重新运行 #${row.no}`))}
          >
            {row.isCurrent ? '重试' : '重新运行'}
          </a>
        </Space>
      ),
    },
  ];

  /** 页头状态：彩色图标 + 同色文字，与列表页「最新运行」列同一套语义色 */
  const stateIcon =
    pipeline.lastRunStatus === 'failed' ? (
      <CloseCircleFilled />
    ) : pipeline.lastRunStatus === 'success' ? (
      <CheckCircleFilled />
    ) : pipeline.lastRunStatus === 'running' ? (
      <LoadingOutlined spin />
    ) : (
      <MinusCircleFilled />
    );

  /** 页头 meta 的可读三要素：谁触发 / 何时开始 / 本次用哪版配置 */
  const triggerBy = runDetail.triggeredBy || pipeline.triggerUser;
  /** 结束时间：从「结束信息」长句里取时间，取不到就不展示该段 */
  const endTime = pipeline.endInfo.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/)?.[0];

  const drawerTitle = statsDrawer
    ? `${stats.find((s) => s.key === statsDrawer)?.label ?? ''}（${stats.find((s) => s.key === statsDrawer)?.count ?? 0}）`
    : '';

  return (
    <div className="pipeline-visual-run">
      <div className="pipeline-visual-run__header">
        <div className="pipeline-visual-run__header-top">
          <div className="pipeline-visual-run__title-row">
            <button type="button" className="pipeline-visual-run__back-btn" onClick={onBack} aria-label="返回流水线列表">
              <ArrowLeftOutlined />
            </button>
            <button type="button" className="pipeline-visual-run__crumb" onClick={onBack}>
              {pipeline.groupName}
            </button>
            <RightOutlined className="pipeline-visual-run__crumb-sep" />
            <h1 className="pipeline-visual-run__title">
              #{runDetail.runNumber} {pipeline.name}
            </h1>
          </div>
          {/*
            平铺四个控件，按「作用对象」分组，不按「谁更常用」重排：
            编辑 / 更多 动的是流水线配置本身，重试 / 运行 动的是执行。
            运行类用 primary 且放最右，是这页唯一强调的动作。
          */}
          <div className="pipeline-visual-run__header-right">
            <Button size="small" onClick={onEdit}>
              编辑
            </Button>
            <Dropdown
              menu={{ items: moreMenuItems }}
              trigger={['click']}
              placement="bottomRight"
              overlayClassName="pipeline-visual-run__more-dropdown"
            >
              <Button size="small" className="pipeline-visual-run__more-btn">
                更多
                <DownOutlined className="pipeline-visual-run__more-arrow" />
              </Button>
            </Dropdown>
            <span className="pipeline-visual-run__header-divider" aria-hidden />
            {/*
              两个运行类动作的差别：
              重试 = 补跑本次运行中失败 / 被跳过的内容（沿用本次运行号）
              运行 = 用当前在线配置起一次全新运行
            */}
            <Button
              size="small"
              onClick={handleRetryRun}
              disabled={running}
              className="pipeline-visual-run__rerun-btn"
            >
              重试
            </Button>
            <Button
              size="small"
              type="primary"
              onClick={() => void handleRun()}
              loading={running}
              className="pipeline-visual-run__run-btn"
            >
              运行
            </Button>
          </div>
        </div>

        <div className="pipeline-visual-run__meta">
          {/* 状态前置：结论先于元信息，且带语义色，不再是一枚灰点混在长句里 */}
          <span className={`pipeline-visual-run__state pipeline-visual-run__state--${pipeline.lastRunStatus}`}>
            <span className="pipeline-visual-run__state-icon">{stateIcon}</span>
            {PIPELINE_RUN_STATUS_LABELS[pipeline.lastRunStatus]}
          </span>
          <i className="pipeline-visual-run__meta-dot" aria-hidden />
          <span className="pipeline-visual-run__meta-item">
            <span className="pipeline-visual-run__meta-key">触发</span>
            {/*
              外部事件触发（推送 / Webhook / 定时 / Gerrit 补丁集 / 上游流水线）与手动触发
              要分开表达：
              - 手动：一句话说清「谁点的」就够了，没有外部事件可看；
              - 外部：先标出**触发源**（哪条渠道把运行推起来的），再把**触发事件**挂在
                同一个入口上。出问题时第一个要回答的是「这次是谁把代码推进来的」，
                所以事件不能只写成一句摘要，得能展开看明细（提交号、分支、变更号、补丁集）。
                触发人不再单独挂一枚 chip：外部触发时它在事件明细里（提交人），
                而 triggerUser 往往是「系统（流水线）」，挂在旁边只是噪音。
            */}
            {isExternalTrigger(runDetail.trigger) ? (
              <Popover
                trigger="click"
                placement="bottomLeft"
                title="触发链路"
                content={renderTriggerEventDetail(runDetail.trigger)}
              >
                <button
                  type="button"
                  className={`pipeline-visual-run__trigger-source pipeline-visual-run__trigger-source--${runDetail.trigger.kind}`}
                >
                  <span className="pipeline-visual-run__trigger-source-icon" aria-hidden>
                    {TRIGGER_ICON[runDetail.trigger.kind]}
                  </span>
                  <span className="pipeline-visual-run__trigger-source-name">
                    {describeTrigger(runDetail.trigger)}
                  </span>
                  {runDetail.trigger.summary && (
                    <span className="pipeline-visual-run__trigger-summary">
                      {runDetail.trigger.summary}
                    </span>
                  )}
                </button>
              </Popover>
            ) : (
              <>
                {PIPELINE_TRIGGER_MODE_LABELS[runDetail.trigger.mode]}
                {triggerBy && <span className="pipeline-visual-run__meta-user">{triggerBy}</span>}
              </>
            )}
          </span>
          <i className="pipeline-visual-run__meta-dot" aria-hidden />
          <span className="pipeline-visual-run__meta-item">
            <span className="pipeline-visual-run__meta-key">开始</span>
            {runDetail.triggeredAt}
          </span>
          {endTime && endTime !== runDetail.triggeredAt && (
            <>
              <i className="pipeline-visual-run__meta-dot" aria-hidden />
              <span className="pipeline-visual-run__meta-item">
                <span className="pipeline-visual-run__meta-key">结束</span>
                {endTime}
              </span>
            </>
          )}
          <i className="pipeline-visual-run__meta-dot" aria-hidden />
          <span className="pipeline-visual-run__meta-item">
            <span className="pipeline-visual-run__meta-key">耗时</span>
            {runDetail.duration}
          </span>
          {usedVersion && onOpenVersions && (
            <>
              <i className="pipeline-visual-run__meta-dot" aria-hidden />
              {/* 配置版本是运行的上下文，不是运行的一部分，因此做成跳转入口而非同级页签 */}
              <button
                type="button"
                className="pipeline-visual-run__config-link"
                onClick={() => onOpenVersions(usedVersion.version)}
                title="本次运行使用的配置版本，点击查看该流水线的全部配置变更"
              >
                配置 {usedVersion.version}
                <RightOutlined className="pipeline-visual-run__config-link-arrow" />
              </button>
            </>
          )}
        </div>
      </div>

      <Tabs
        size="small"
        activeKey={activeSubTab}
        onChange={(key) => setActiveSubTab(key as RunSubTab)}
        className="pipeline-visual-run__subtabs"
        tabBarExtraContent={{
          right: (
            <div className="pipeline-visual-run__stat-group">
              <span className="pipeline-visual-run__stat-divider" aria-hidden />
              {stats.map((stat) => (
                <button
                  key={stat.key}
                  type="button"
                  className="pipeline-visual-run__stat"
                  onClick={() => setStatsDrawer(stat.key)}
                >
                  <span className="pipeline-visual-run__stat-num">{stat.count}</span>
                  <span className="pipeline-visual-run__stat-label">{stat.label}</span>
                </button>
              ))}
            </div>
          ),
        }}
        items={[
          { key: 'latest', label: '最新运行' },
          { key: 'history', label: '运行历史' },
        ]}
      />

      <Drawer open={statsDrawer !== null} onClose={() => setStatsDrawer(null)} width={640} title={drawerTitle}>
        {statsDrawer === 'params' &&
          (paramCount === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="该流水线未配置全局参数" />
          ) : (
            <div className="pipeline-visual-run__param-list">
              {pipeline.globalVariables?.map((v) => (
                <div key={v.id} className="pipeline-visual-run__param-row">
                  <div className="pipeline-visual-run__param-head">
                    <span className="pipeline-visual-run__param-name">{v.name}</span>
                    <Tag className="pipeline-visual-run__param-tag">
                      {v.type === 'multiSelect' ? '多选' : v.type === 'select' ? '单选' : v.type === 'textarea' ? '多行文本' : '文本'}
                    </Tag>
                    {v.required && <Tag className="pipeline-visual-run__param-tag">必填</Tag>}
                    {v.encrypted && <Tag className="pipeline-visual-run__param-tag">加密存储</Tag>}
                  </div>
                  <div className="pipeline-visual-run__param-value">
                    默认值：{v.encrypted ? '********' : v.defaultValue || '—'}
                  </div>
                  {v.description && <div className="pipeline-visual-run__param-desc">{v.description}</div>}
                </div>
              ))}
            </div>
          ))}
        {statsDrawer === 'artifacts' && (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="本次运行未产出制品" />
        )}
        {statsDrawer === 'reports' && (
          <div className="pipeline-visual-run__report-list">
            {MOCK_REPORTS.map((report) => (
              <div key={report.id} className="pipeline-visual-run__report-row">
                <FileTextOutlined className="pipeline-visual-run__report-icon" />
                <div className="pipeline-visual-run__report-main">
                  <div className="pipeline-visual-run__report-name">{report.name}</div>
                  <div className="pipeline-visual-run__report-desc">{report.desc}</div>
                </div>
                <Button
                  type="link"
                  size="small"
                  onClick={() => message.info('演示：打开报告预览')}
                >
                  查看
                </Button>
              </div>
            ))}
          </div>
        )}
      </Drawer>

      {activeSubTab === 'latest' && (
        <>
          <div className={`pipeline-visual-run__execution${devtoolOpen ? ' pipeline-visual-run__execution--split' : ''}`}>
            <div className="pipeline-visual-run__graph-area">
              <PipelineRunGraphView
                pipeline={pipeline}
                runDetail={runDetail}
                selectedJobId={selectedJobId}
                onSelectJob={handleSelectJob}
                onRetry={handleRetryDemo}
                onPreview={() => setStatsDrawer('reports')}
                onArtifacts={() => setStatsDrawer('artifacts')}
                onCancel={handleCancelDemo}
                onSkip={handleSkipDemo}
              />
            </div>

            {devtoolOpen && selectedJob && (
              <PipelineRunDevtoolPanel
                pipeline={pipeline}
                runDetail={runDetail}
                job={selectedJob}
                showAiAnalysis={showAiAnalysis}
                onSelectJob={(jobId) => {
                  const nextJob = findJobRun(runDetail, jobId);
                  if (nextJob) handleSelectJob(nextJob, nextJob.status === 'failed');
                }}
                onClose={() => {
                  setDevtoolOpen(false);
                  setShowAiAnalysis(false);
                }}
                onToggleAi={() => setShowAiAnalysis((prev) => !prev)}
                onRetry={handleRetryDemo}
                onStartFixInEditor={onStartFixInEditor}
                /* 版本入口保留：定位到本次运行固化的那一版，查看其变更记录 */
                onOpenVersion={onOpenVersions}
              />
            )}
          </div>
        </>
      )}

      {activeSubTab === 'history' && (
        <div className="pipeline-visual-run__history">
          <div className="pipeline-run-history">
            <div className="pipeline-run-history__head">
              <div className="pipeline-run-history__summary">
                <span className="pipeline-run-history__summary-item">
                  近 <b>{historyRows.length}</b> 次运行
                </span>
                <i className="pipeline-run-history__summary-dot" aria-hidden />
                <span className="pipeline-run-history__summary-item">
                  成功率 <b className={successRate >= 80 ? 'is-good' : 'is-warn'}>{successRate}%</b>
                </span>
                <i className="pipeline-run-history__summary-dot" aria-hidden />
                <span className="pipeline-run-history__summary-item">
                  平均时长 <b>{avgDuration}</b>
                </span>
              </div>
              <Segmented<HistoryFilter>
                size="small"
                value={historyFilter}
                onChange={(value) => setHistoryFilter(value)}
                options={[
                  { label: '全部', value: 'all' },
                  { label: '成功', value: 'success' },
                  { label: '失败', value: 'failed' },
                  { label: '已取消', value: 'cancelled' },
                ]}
              />
            </div>

            <Table
              className="pipeline-run-history__table"
              size="small"
              rowKey="key"
              dataSource={visibleHistoryRows}
              pagination={false}
              columns={historyColumns}
              scroll={{ x: 844 }}
              locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="该状态下暂无运行记录" /> }}
              rowClassName={(row) => (row.isCurrent ? 'pipeline-run-history__row--current' : '')}
            />
          </div>
        </div>
      )}
    </div>
  );
}
