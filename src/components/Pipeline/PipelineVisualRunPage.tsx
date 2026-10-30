import { useMemo, useState } from 'react';
import { Button, Drawer, Empty, Table, Tabs, Tag, message } from 'antd';
import {
  ArrowLeftOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  FileTextOutlined,
  LoadingOutlined,
  MinusCircleFilled,
  RightOutlined,
} from '@ant-design/icons';
import type { PipelineItem, PipelineRunStatus } from '../../data/mockPipelines';
import { PIPELINE_RUN_STATUS_LABELS } from '../../data/mockPipelines';
import { buildPipelineRunDetail, findJobRun, getFailedJobs, type PipelineJobRun } from '../../data/mockPipelineRunDetail';
import { simulatePipelineRunAsync } from '../../utils/aiPipelineRunSimulator';
import { PipelineRunGraphView } from './PipelineRunGraphView';
import { PipelineRunDevtoolPanel } from './PipelineRunDevtoolPanel';
import type { PipeAiPipelineFixRequest } from '../../data/pipeAiNavigation';

interface PipelineVisualRunPageProps {
  pipeline: PipelineItem;
  onBack: () => void;
  /** 点击「编辑」进入流水线编辑页 */
  onEdit?: () => void;
  /** 点击「帮我修复」时，进入流水线编辑态 AI 助手发起修复轮 */
  onStartFixInEditor?: (request: PipeAiPipelineFixRequest) => void;
}

type RunSubTab = 'latest' | 'history' | 'script';
type StatsDrawerKey = 'params' | 'artifacts' | 'reports';

const RUN_STATUS_TAG_COLOR: Record<PipelineRunStatus, string> = {
  success: 'success',
  failed: 'error',
  running: 'processing',
  cancelled: 'default',
  idle: 'default',
};

/** 报告统计抽屉的 mock 报告列表（口径：与画布上的扫描/单测/覆盖率任务一一对应） */
const MOCK_REPORTS = [
  { id: 'rpt-unit', name: '单元测试报告', desc: 'Maven Surefire · 36 个用例，0 失败' },
  { id: 'rpt-jacoco', name: 'Jacoco 覆盖率报告', desc: '行覆盖率 62.1%（阈值 80%，未达标）' },
  { id: 'rpt-scan', name: '代码扫描报告', desc: '静态扫描 · 新增问题 3 个' },
];

export function PipelineVisualRunPage({ pipeline, onBack, onEdit, onStartFixInEditor }: PipelineVisualRunPageProps) {
  const runDetail = useMemo(() => buildPipelineRunDetail(pipeline), [pipeline]);
  const defaultFailedJob = useMemo(
    () => getFailedJobs(runDetail)[0] ?? findJobRun(runDetail, runDetail.failedJobId ?? ''),
    [runDetail],
  );

  const [activeSubTab, setActiveSubTab] = useState<RunSubTab>('latest');
  const [selectedJobId, setSelectedJobId] = useState<string | undefined>(defaultFailedJob?.id);
  const [devtoolOpen, setDevtoolOpen] = useState(Boolean(defaultFailedJob));
  const [showAiAnalysis, setShowAiAnalysis] = useState(Boolean(defaultFailedJob));
  const [statsDrawer, setStatsDrawer] = useState<StatsDrawerKey | null>(null);

  const [running, setRunning] = useState(false);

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

  /** 真实模拟一次运行 */
  const handleRun = async () => {
    setRunning(true);
    try {
      const result = await simulatePipelineRunAsync(pipeline, undefined, undefined);
      if (result.status === 'success') {
        message.success(`流水线「${pipeline.name}」运行成功 #${result.runNumber}`);
      }
    } finally {
      setRunning(false);
    }
  };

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

  /* 运行历史：当前运行 + 既往 mock 记录 */
  const historyRows = useMemo(() => {
    const n = runDetail.runNumber;
    return [
      {
        key: 'current',
        no: `#${n}`,
        status: pipeline.lastRunStatus,
        trigger: `${pipeline.triggerInfo}（${runDetail.triggeredBy}）`,
        start: runDetail.triggeredAt,
        duration: runDetail.duration,
        end: pipeline.endInfo,
      },
      {
        key: 'h1',
        no: `#${Math.max(n - 1, 1)}`,
        status: 'success' as PipelineRunStatus,
        trigger: '手动触发（osc-admin）',
        start: '2026-07-28 10:12:33',
        duration: '21m 47s',
        end: 'osc-admin 在 2026-07-28 10:34:20 运行成功',
      },
      {
        key: 'h2',
        no: `#${Math.max(n - 2, 1)}`,
        status: 'success' as PipelineRunStatus,
        trigger: '自动触发 - 定时',
        start: '2026-07-27 02:00:05',
        duration: '20m 55s',
        end: '定时任务在 2026-07-27 02:21:00 运行成功',
      },
      {
        key: 'h3',
        no: `#${Math.max(n - 3, 1)}`,
        status: 'failed' as PipelineRunStatus,
        trigger: '手动触发（osc-admin）',
        start: '2026-07-26 15:41:10',
        duration: '8m 12s',
        end: 'osc-admin 在 2026-07-26 15:49:22 运行失败',
      },
      {
        key: 'h4',
        no: `#${Math.max(n - 4, 1)}`,
        status: 'cancelled' as PipelineRunStatus,
        trigger: '手动触发（osc-admin）',
        start: '2026-07-25 11:02:41',
        duration: '3m 06s',
        end: 'osc-admin 在 2026-07-25 11:05:47 取消运行',
      },
    ];
  }, [pipeline, runDetail]);

  const statusIcon =
    pipeline.lastRunStatus === 'failed' ? (
      <CloseCircleFilled className="pipeline-visual-run__meta-status pipeline-visual-run__meta-status--failed" />
    ) : pipeline.lastRunStatus === 'success' ? (
      <CheckCircleFilled className="pipeline-visual-run__meta-status pipeline-visual-run__meta-status--success" />
    ) : pipeline.lastRunStatus === 'running' ? (
      <LoadingOutlined className="pipeline-visual-run__meta-status pipeline-visual-run__meta-status--running" spin />
    ) : (
      <MinusCircleFilled className="pipeline-visual-run__meta-status" />
    );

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
          <div className="pipeline-visual-run__header-right">
            <Button size="small" onClick={() => void handleRun()} loading={running}>
              重新运行
            </Button>
            <Button size="small" onClick={onEdit}>
              编辑
            </Button>
            <Button size="small" type="primary" onClick={() => void handleRun()} loading={running}>
              运行
            </Button>
          </div>
        </div>

        <div className="pipeline-visual-run__meta">
          {statusIcon}
          <span>触发来源 - {pipeline.triggerInfo}（{runDetail.triggeredBy}）</span>
          <i className="pipeline-visual-run__meta-dot" aria-hidden />
          <span>开始时间: {runDetail.triggeredAt}</span>
          <i className="pipeline-visual-run__meta-dot" aria-hidden />
          <span>运行时长: {runDetail.duration}</span>
          <i className="pipeline-visual-run__meta-dot" aria-hidden />
          <span>结束信息: {pipeline.endInfo}</span>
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
          { key: 'script', label: '编辑脚本' },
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
              />
            )}
          </div>
        </>
      )}

      {activeSubTab === 'history' && (
        <div className="pipeline-visual-run__history">
          <Table
            size="small"
            dataSource={historyRows}
            pagination={false}
            columns={[
              {
                title: '运行号',
                dataIndex: 'no',
                width: 90,
                render: (no: string) => <a onClick={() => message.info('演示：跳转该次运行详情')}>{no}</a>,
              },
              {
                title: '状态',
                dataIndex: 'status',
                width: 90,
                render: (status: PipelineRunStatus) => (
                  <Tag color={RUN_STATUS_TAG_COLOR[status]}>{PIPELINE_RUN_STATUS_LABELS[status]}</Tag>
                ),
              },
              { title: '触发来源', dataIndex: 'trigger', width: 200 },
              { title: '开始时间', dataIndex: 'start', width: 170 },
              { title: '运行时长', dataIndex: 'duration', width: 100 },
              { title: '结束信息', dataIndex: 'end' },
              {
                title: '操作',
                width: 70,
                render: () => (
                  <a onClick={() => message.info('演示：跳转该次运行详情')}>查看</a>
                ),
              },
            ]}
          />
        </div>
      )}

      {activeSubTab === 'script' &&
        (pipeline.configMode === 'yaml' && pipeline.yamlContent ? (
          <pre className="pipeline-visual-run__script mono">{pipeline.yamlContent}</pre>
        ) : (
          <div className="pipeline-visual-run__script-empty">
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="图形可视化编排的流水线暂无 YAML 脚本，可前往编辑页查看" />
          </div>
        ))}
    </div>
  );
}
