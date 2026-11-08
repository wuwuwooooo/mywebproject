import { useMemo, useState } from 'react';
import { Button, Drawer, Dropdown, Empty, Segmented, Space, Table, Tabs, Tag, Tooltip, message } from 'antd';
import type { MenuProps } from 'antd';
import {
  ArrowLeftOutlined,
  BranchesOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  CloseCircleFilled,
  DownOutlined,
  FileTextOutlined,
  LoadingOutlined,
  MinusCircleFilled,
  RightOutlined,
  SyncOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { PipelineItem, PipelineRunStatus } from '../../data/mockPipelines';
import { PIPELINE_RUN_STATUS_LABELS } from '../../data/mockPipelines';
import { buildPipelineRunDetail, findJobRun, getFailedJobs, type PipelineJobRun } from '../../data/mockPipelineRunDetail';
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
type RunTriggerKind = 'manual' | 'schedule' | 'push';
type HistoryFilter = 'all' | 'success' | 'failed' | 'cancelled';

/** 运行历史一行：只留「这次是谁、怎么触发、什么时候、跑了多久、成没成」，结束信息放 tooltip */
interface RunHistoryRow {
  key: string;
  no: number;
  status: PipelineRunStatus;
  triggerKind: RunTriggerKind;
  triggerLabel: string;
  triggerUser: string;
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
   * 只有领先时才有必要提示，也才有必要区分两个运行按钮。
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

  /** 记下是哪个按钮在跑，两个运行按钮各自 loading，互不联动 */
  const [runningSource, setRunningSource] = useState<'online' | 'original' | null>(null);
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
   * 发起一次运行。`configSource` 决定这次用哪份配置：
   * - online：用当前在线配置手动执行（会带上已保存但还没跑过的改动）
   * - original：沿用最新那次运行关联的配置，即复现它当时用的那份快照
   * 两个动作都会起一次新运行，差别只在配置快照，因此共用一个模拟器。
   */
  const handleRun = async (configSource: 'online' | 'original') => {
    setRunningSource(configSource);
    try {
      const result = await simulatePipelineRunAsync(pipeline, undefined, undefined);
      const configNote =
        configSource === 'online'
          ? configDrift.hasUnrunSave
            ? `按在线配置（含保存于 ${configDrift.savedAt.slice(5, 16)} 的 ${configDrift.pendingChangeCount} 项改动）`
            : '按在线配置'
          : `沿用配置 ${usedVersion?.version ?? ''}`;
      if (result.status === 'success') {
        message.success(`流水线「${pipeline.name}」运行成功 #${result.runNumber} · ${configNote}`);
      } else {
        message.error(`流水线「${pipeline.name}」运行失败 #${result.runNumber} · ${configNote}`);
      }
    } finally {
      setRunningSource(null);
    }
  };

  /**
   * 「更多」里的配置级操作。
   * 这一组动的是流水线配置本身，与运行无关，因此和「编辑」同族，统一收进下拉，
   * 避免删除这类不可逆操作在页面上常驻成一个可误点的按钮。
   */
  const moreMenuItems: MenuProps['items'] = [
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
    return [
      {
        key: 'current',
        no: n,
        status: pipeline.lastRunStatus,
        triggerKind: pipeline.triggerInfo.includes('定时') ? 'schedule' : 'manual',
        triggerLabel: pipeline.triggerInfo,
        triggerUser: runDetail.triggeredBy,
        start: runDetail.triggeredAt,
        duration: runDetail.duration,
        endInfo: pipeline.endInfo,
        isCurrent: true,
      },
      {
        key: 'h1',
        no: Math.max(n - 1, 1),
        status: 'success',
        triggerKind: 'manual',
        triggerLabel: '手动触发',
        triggerUser: 'osc-admin',
        start: '2026-06-27 16:12:33',
        duration: '21m 47s',
        endInfo: 'osc-admin 在 2026-06-27 16:34:20 运行成功',
      },
      {
        key: 'h2',
        no: Math.max(n - 2, 1),
        status: 'success',
        triggerKind: 'schedule',
        triggerLabel: '定时触发',
        triggerUser: '系统调度',
        start: '2026-06-27 02:00:05',
        duration: '20m 55s',
        endInfo: '定时任务在 2026-06-27 02:21:00 运行成功',
      },
      {
        key: 'h3',
        no: Math.max(n - 3, 1),
        status: 'failed',
        triggerKind: 'manual',
        triggerLabel: '手动触发',
        triggerUser: 'osc-admin',
        start: '2026-06-26 15:41:10',
        duration: '8m 12s',
        endInfo: 'osc-admin 在 2026-06-26 15:49:22 运行失败',
      },
      {
        key: 'h4',
        no: Math.max(n - 4, 1),
        status: 'cancelled',
        triggerKind: 'push',
        triggerLabel: '代码推送触发',
        triggerUser: 'osc-admin',
        start: '2026-06-25 11:02:41',
        duration: '3m 06s',
        endInfo: 'osc-admin 在 2026-06-25 11:05:47 取消运行',
      },
    ];
  }, [pipeline, runDetail]);

  /** 触发方式 → 图标（手动 / 定时 / 代码推送三种口径） */
  const TRIGGER_ICON: Record<RunTriggerKind, React.ReactNode> = {
    manual: <UserOutlined />,
    schedule: <ClockCircleOutlined />,
    push: <BranchesOutlined />,
  };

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
      dataIndex: 'triggerLabel',
      width: 190,
      render: (_: string, row) => (
        <div className="pipeline-run-history__trigger">
          <span className={`pipeline-run-history__trigger-icon pipeline-run-history__trigger-icon--${row.triggerKind}`}>
            {TRIGGER_ICON[row.triggerKind]}
          </span>
          <span className="pipeline-run-history__trigger-text">
            <span className="pipeline-run-history__trigger-label">{row.triggerLabel}</span>
            <span className="pipeline-run-history__trigger-user">{row.triggerUser}</span>
          </span>
        </div>
      ),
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
            /* 历史行的「重新运行」是复现那一行当时的配置，不是按当前在线配置跑 */
            onClick={() => row.isCurrent ? void handleRun('original') : handleRetryDemo(`重新运行 #${row.no}`)}
          >
            重新运行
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
            编辑 / 更多 动的是流水线配置本身，重新运行 / 运行 动的是执行。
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
              两个运行按钮的差别只在「用哪份配置」：
              重新运行 = 沿用最新那次运行关联的配置（复现当时的快照）
              运行     = 用当前在线配置（会带上已保存还没跑过的改动）
            */}
            <Button
              size="small"
              onClick={() => void handleRun('original')}
              loading={runningSource === 'original'}
              disabled={runningSource === 'online'}
              className="pipeline-visual-run__rerun-btn"
            >
              重新运行
            </Button>
            <Button
              size="small"
              type="primary"
              onClick={() => void handleRun('online')}
              loading={runningSource === 'online'}
              disabled={runningSource === 'original'}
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
            {pipeline.triggerInfo}
            {triggerBy && <span className="pipeline-visual-run__meta-user">{triggerBy}</span>}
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

        {/*
          D：配置漂移提示。只在「上次运行之后又保存过配置」时出现，
          平时不占位置、不影响页头高度；出现时由文案自己解释这条提示的来由。
          文案直接点名两个按钮的差别，不另立第三种运行方式。
        */}
        {configDrift.hasUnrunSave && (
          <div className="pipeline-visual-run__drift" role="status">
            <span className="pipeline-visual-run__drift-icon" aria-hidden>
              !
            </span>
            <div className="pipeline-visual-run__drift-body">
              <span className="pipeline-visual-run__drift-title">
                在线配置比本次运行更新
              </span>
              <span className="pipeline-visual-run__drift-desc">
                {configDrift.savedAt.slice(0, 16)} 保存的 {configDrift.pendingChangeCount} 项改动尚未被任何运行带走。
                「重新运行」会沿用配置 {usedVersion?.version ?? ''} 复现这次运行，不含这些改动；
                想用新配置请点「运行」。
              </span>
            </div>
            <button
              type="button"
              className="pipeline-visual-run__drift-action"
              onClick={() => void handleRun('online')}
              disabled={runningSource !== null}
            >
              用在线配置运行
              <RightOutlined className="pipeline-visual-run__drift-action-arrow" />
            </button>
          </div>
        )}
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
