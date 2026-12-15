import { useMemo, useState } from 'react';
import { Empty, Table, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckCircleFilled,
  ClockCircleFilled,
  ClockCircleOutlined,
  CloseCircleFilled,
  MinusCircleFilled,
  SyncOutlined,
} from '@ant-design/icons';
import {
  PIPELINE_RUN_STATUS_LABELS,
  type PipelineItem,
  type PipelineRunStatus,
} from '../../data/mockPipelines';
import { getPipelineVersions } from '../../data/mockPipelineVersions';
import { buildVersionYamlSnapshots } from '../../utils/pipelineVersionYaml';
import type { RunHistoryRow } from '../../data/runHistory';
import { VersionConfigView } from './PipelineVersionHistory';
import '../../styles/pipeline.css';
import { PipeDrawer } from '../Shared/PipeDrawer';

/**
 * 运行历史表（仓库级与流水线级共用同一张表 · 2026-11-25 整合）
 *
 * 字段以仓库级运行历史为准：状态 / [流水线] / 运行 / 触发事件 / 分支 / 提交 / 触发人 / 开始时间 / 配置信息。
 * 仓库级只多一列「流水线」，流水线级只多一列「操作」——
 * 其余字段、列宽、单元格形态一律由本组件收口，两个页面不得再各写一份 column 定义。
 *
 * 状态格与流水线列表页同口径：**只有图标带语义色**（图标取语义色本体，文字中性），
 * 耗时与结束信息收进 hover 提示，不再单独占一列。
 */
const STATUS_STYLE: Record<
  PipelineRunStatus,
  { icon: React.ReactNode; label: string; color: string }
> = {
  success: { icon: <CheckCircleFilled />, label: '成功', color: 'var(--pipe-success)' },
  failed: { icon: <CloseCircleFilled />, label: '失败', color: 'var(--pipe-danger)' },
  running: { icon: <SyncOutlined spin />, label: '运行中', color: 'var(--pipe-primary)' },
  cancelled: { icon: <MinusCircleFilled />, label: '已取消', color: 'var(--pipe-text-tertiary)' },
  idle: { icon: <ClockCircleOutlined />, label: '未运行', color: 'var(--pipe-text-quaternary)' },
  waiting_approval: { icon: <ClockCircleFilled />, label: '等待审批', color: 'var(--pipe-warning)' },
};

interface PipelineRunHistoryTableProps {
  rows: RunHistoryRow[];
  /** 用于回溯「本次运行使用的配置版本」，仓库级混排时传本仓库全部流水线 */
  pipelines: PipelineItem[];
  /** 仓库级混排视图：多一列「流水线」 */
  showPipeline?: boolean;
  /** 流水线级历史：末列「操作」（详情 / 重试 / 重新运行） */
  renderActions?: (row: RunHistoryRow) => React.ReactNode;
  /** 点整行：进入该次运行的执行快照 */
  onOpenRow?: (row: RunHistoryRow) => void;
}

export function PipelineRunHistoryTable({
  rows,
  pipelines,
  showPipeline,
  renderActions,
  onOpenRow,
}: PipelineRunHistoryTableProps) {
  /** 点了「配置信息」的那一行：抽屉里展示这次运行固化的那一版配置 */
  const [configRow, setConfigRow] = useState<RunHistoryRow | null>(null);

  const configSnapshot = useMemo(() => {
    if (!configRow?.configVersion) return null;
    const pipeline = pipelines.find((item) => item.id === configRow.pipelineId);
    if (!pipeline) return null;
    const versions = getPipelineVersions(pipeline);
    const version = versions.find((item) => item.version === configRow.configVersion);
    if (!version) return null;
    const config = buildVersionYamlSnapshots(pipeline, versions).get(version.id)?.config;
    return config ? { pipeline, version, config } : null;
  }, [configRow, pipelines]);

  const columns: ColumnsType<RunHistoryRow> = [
    {
      title: '状态',
      key: 'status',
      width: 92,
      render: (_, record) => {
        const cfg = STATUS_STYLE[record.status];
        /* 耗时与结束信息合成一句进 tooltip —— 它们只在「想细看这一次」时才需要 */
        const tip = [record.endInfo, record.duration ? `耗时 ${record.duration}` : undefined]
          .filter(Boolean)
          .join(' · ');
        return (
          <Tooltip title={tip || undefined} mouseEnterDelay={0.4}>
            <span className="run-history__status" style={{ color: cfg.color }}>
              {cfg.icon}
              <span className="run-history__status-text">
                {PIPELINE_RUN_STATUS_LABELS[record.status]}
              </span>
            </span>
          </Tooltip>
        );
      },
    },
    ...(showPipeline
      ? [
          {
            title: '流水线',
            dataIndex: 'pipelineName',
            key: 'pipelineName',
            width: 188,
            ellipsis: true,
            render: (name: string) => <span className="run-history__pipeline">{name}</span>,
          } as ColumnsType<RunHistoryRow>[number],
        ]
      : []),
    {
      title: '运行',
      key: 'runNumber',
      width: 88,
      render: (_, record) => (
        <span className="run-history__no-cell">
          <span className="run-history__no mono">#{record.runNumber}</span>
          {record.isCurrent && <span className="run-history__current">最新</span>}
        </span>
      ),
    },
    {
      title: '触发事件',
      dataIndex: 'event',
      key: 'event',
      width: 88,
      render: (event: string) => <span className="run-history__muted">{event}</span>,
    },
    {
      title: '分支',
      dataIndex: 'branch',
      key: 'branch',
      width: 128,
      ellipsis: true,
      render: (branch: string) => (
        <span className="pipeline__branch-cell" title={branch}>
          <span className="pipeline__branch-name">{branch}</span>
        </span>
      ),
    },
    {
      title: '提交',
      key: 'commit',
      /* 不写列宽：这一列是唯一的弹性列，宽屏把余量都给它，提交信息才读得全 */
      ellipsis: true,
      render: (_, record) => (
        <span className="run-history__commit">
          <span className="run-history__sha">{record.commitSha}</span>
          <span className="run-history__commit-title" title={record.commitTitle}>
            {record.commitTitle}
          </span>
        </span>
      ),
    },
    {
      title: '触发人',
      dataIndex: 'triggerUser',
      key: 'triggerUser',
      width: 88,
      ellipsis: true,
      render: (user: string) => <span className="run-history__muted">{user || '—'}</span>,
    },
    {
      title: '开始时间',
      dataIndex: 'startedAt',
      key: 'startedAt',
      width: 156,
      render: (time: string) => <span className="run-history__muted mono">{time}</span>,
    },
    {
      /* 这次运行当时用的是哪一版配置 —— 点开看那一版的内容。
         与运行详情页头的「配置 v5」同一个词，指的都是「运行固化的那一版」 */
      title: '配置信息',
      key: 'configVersion',
      width: 96,
      render: (_, record) =>
        record.configVersion ? (
          <button
            type="button"
            className="run-history__config-link"
            title={`查看 #${record.runNumber} 运行当时使用的配置`}
            onClick={(ev) => {
              /* 行本身可点时（仓库级），配置入口不能顺带把行点走 */
              ev.stopPropagation();
              setConfigRow(record);
            }}
          >
            配置 {record.configVersion}
          </button>
        ) : (
          <span className="run-history__muted">—</span>
        ),
    },
    ...(renderActions
      ? [
          {
            title: '操作',
            key: 'actions',
            width: 132,
            align: 'right' as const,
            render: (_: unknown, record: RunHistoryRow) => renderActions(record),
          },
        ]
      : []),
  ];

  /** 列宽合计（提交列按 208 计入），与 Table 的 scroll.x 保持一致 */
  const scrollX = 944 + (showPipeline ? 188 : 0) + (renderActions ? 132 : 0);

  return (
    <>
      <Table
        className="run-history__table"
        size="middle"
        rowKey="key"
        dataSource={rows}
        pagination={false}
        columns={columns}
        scroll={{ x: scrollX }}
        rowClassName={(row) =>
          `run-history__row${row.isCurrent ? ' run-history__row--current' : ''}`
        }
        onRow={
          onOpenRow
            ? (record) => ({ onClick: () => onOpenRow(record), style: { cursor: 'pointer' } })
            : undefined
        }
        locale={{
          emptyText: <span className="pipeline__table-empty">没有符合条件的运行记录</span>,
        }}
      />

      <PipeDrawer
        open={configRow !== null}
        onClose={() => setConfigRow(null)}
        /* antd v6：宽度走 size（width 已废弃） */
        tier="detail"
        title={
          configRow ? (
            <span className="run-history__config-drawer-title">
              运行 <span className="mono">#{configRow.runNumber}</span> 使用的配置
              {configRow.configVersion && (
                <span className="run-history__config-drawer-version">
                  {configRow.configVersion}
                </span>
              )}
            </span>
          ) : (
            '运行配置'
          )
        }
      >
        {!configSnapshot ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="该次运行没有可回溯的配置快照"
          />
        ) : (
          <div className="run-history__config-drawer">
            {/* 元信息一行说清「哪一版、谁改的、什么时候、还是不是当前生效版本」 */}
            <p className="run-history__config-meta">
              <span>{configSnapshot.version.modifiedBy}</span>
              <span className="run-history__config-meta-sep" aria-hidden />
              <span>保存于 {configSnapshot.version.modifiedAt}</span>
              <span className="run-history__config-meta-sep" aria-hidden />
              <span>
                {configSnapshot.version.current
                  ? '当前生效版本'
                  : `历史版本 · 由「${configSnapshot.version.origin}」产生`}
              </span>
            </p>
            <VersionConfigView config={configSnapshot.config} isCurrent={false} />
          </div>
        )}
      </PipeDrawer>
    </>
  );
}
