import { useMemo, useState } from 'react';
import { Badge, Button, DatePicker, Input, Pagination, Popover, Select, message } from 'antd';
import type { Dayjs } from 'dayjs';
import { CloseCircleOutlined, FilterOutlined } from '@ant-design/icons';
import type { PipelineItem, PipelineRunStatus } from '../../data/mockPipelines';
import { REPO_RUN_STATUSES } from '../../data/mockRepoPipelineRuns';
import {
  RUN_TRIGGER_MODES,
  buildRepoRunRows,
  type RunHistoryRow,
  type RunTriggerMode,
} from '../../data/runHistory';
import { PipelineRunHistoryTable } from './PipelineRunHistoryTable';

/**
 * 仓库级「运行历史」（对标 GitHub Actions 的 All workflows）
 *
 * 一次运行 = 一行：本仓库下所有流水线的运行按时间倒序混排，
 * 流水线只是筛选维度之一。点某一行进入该次运行的执行快照 —— 复用流水线运行详情页。
 *
 * 表格本体是 `PipelineRunHistoryTable`（与流水线级运行历史同一张表），
 * 本组件只负责「混排视图」特有的两件事：多一列「流水线」、六维筛选 + 分页。
 *
 * 筛选按使用频率分两层：
 *   常驻工具条（高频）：流水线 / 分支 / 触发方式 / 状态
 *   「高筛」浮层（低频）：运行编号 / Commit ID / 触发人 / 触发时间
 */
interface RepoPipelineRunListProps {
  /** 点某一行：进入该次运行的执行快照 */
  onOpenRun: (run: RunHistoryRow) => void;
  /** 本仓库的流水线：用于回溯每一行「运行当时使用的配置」 */
  pipelines: PipelineItem[];
}

/** 高筛条件：低频维度，先改草稿，点「应用」才落到筛选 */
interface AdvancedFilters {
  runNumber: string;
  commit: string;
  user?: string;
  range: [Dayjs, Dayjs] | null;
}

const EMPTY_ADVANCED: AdvancedFilters = {
  runNumber: '',
  commit: '',
  user: undefined,
  range: null,
};

export function RepoPipelineRunList({ onOpenRun, pipelines }: RepoPipelineRunListProps) {
  const [pipelineFilter, setPipelineFilter] = useState<string>();
  const [branchFilter, setBranchFilter] = useState<string>();
  const [modeFilter, setModeFilter] = useState<RunTriggerMode>();
  const [statusFilter, setStatusFilter] = useState<PipelineRunStatus>();

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [advanced, setAdvanced] = useState<AdvancedFilters>(EMPTY_ADVANCED);
  const [draft, setDraft] = useState<AdvancedFilters>(EMPTY_ADVANCED);

  const rows = useMemo(() => buildRepoRunRows(pipelines), [pipelines]);

  const pipelineOptions = useMemo(() => {
    const names = [...new Set(rows.map((run) => run.pipelineName))];
    return names.map((name) => ({ label: name, value: name }));
  }, [rows]);

  const branchOptions = useMemo(() => {
    const branches = [...new Set(rows.map((run) => run.branch))].sort();
    return branches.map((branch) => ({ label: branch, value: branch }));
  }, [rows]);

  const userOptions = useMemo(() => {
    const users = [...new Set(rows.map((run) => run.triggerUser).filter((u) => u && u !== '—'))].sort();
    return users.map((user) => ({ label: user, value: user }));
  }, [rows]);

  const filtered = useMemo(() => {
    const runNumber = advanced.runNumber.trim();
    const commit = advanced.commit.trim().toLowerCase();
    const from = advanced.range?.[0].startOf('day').format('YYYY-MM-DD HH:mm:ss');
    const to = advanced.range?.[1].endOf('day').format('YYYY-MM-DD HH:mm:ss');
    return rows.filter((run) => {
      if (pipelineFilter && run.pipelineName !== pipelineFilter) return false;
      if (branchFilter && run.branch !== branchFilter) return false;
      if (modeFilter && run.mode !== modeFilter) return false;
      if (statusFilter && run.status !== statusFilter) return false;
      if (runNumber && !String(run.runNumber).includes(runNumber)) return false;
      if (commit && !run.commitSha.toLowerCase().includes(commit)) return false;
      if (advanced.user && run.triggerUser !== advanced.user) return false;
      if (from && to && (run.startedAt < from || run.startedAt > to)) return false;
      return true;
    });
  }, [rows, pipelineFilter, branchFilter, modeFilter, statusFilter, advanced]);

  const basicCount =
    (pipelineFilter ? 1 : 0) +
    (branchFilter ? 1 : 0) +
    (modeFilter ? 1 : 0) +
    (statusFilter ? 1 : 0);
  const advancedCount =
    (advanced.runNumber.trim() ? 1 : 0) +
    (advanced.commit.trim() ? 1 : 0) +
    (advanced.user ? 1 : 0) +
    (advanced.range ? 1 : 0);
  const hasAnyFilter = basicCount + advancedCount > 0;

  const resetFilters = () => {
    setPipelineFilter(undefined);
    setBranchFilter(undefined);
    setModeFilter(undefined);
    setStatusFilter(undefined);
    setAdvanced(EMPTY_ADVANCED);
    setDraft(EMPTY_ADVANCED);
  };

  const advancedContent = (
    <div className="pipeline-filter__advanced">
      <div className="pipeline-filter__advanced-field">
        <div className="pipeline-filter__advanced-label">运行编号</div>
        <Input
          allowClear
          placeholder="如 128，支持模糊匹配"
          value={draft.runNumber}
          onChange={(e) => setDraft((prev) => ({ ...prev, runNumber: e.target.value }))}
        />
      </div>
      <div className="pipeline-filter__advanced-field">
        <div className="pipeline-filter__advanced-label">Commit ID</div>
        <Input
          allowClear
          placeholder="输入提交号，支持模糊匹配"
          value={draft.commit}
          onChange={(e) => setDraft((prev) => ({ ...prev, commit: e.target.value }))}
        />
      </div>
      <div className="pipeline-filter__advanced-field">
        <div className="pipeline-filter__advanced-label">触发人</div>
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="不限"
          value={draft.user}
          onChange={(user) => setDraft((prev) => ({ ...prev, user }))}
          options={userOptions}
          style={{ width: '100%' }}
        />
      </div>
      <div className="pipeline-filter__advanced-field">
        <div className="pipeline-filter__advanced-label">触发时间</div>
        <DatePicker.RangePicker
          allowClear
          placeholder={['开始日期', '结束日期']}
          value={draft.range}
          onChange={(range) =>
            setDraft((prev) => ({ ...prev, range: (range as [Dayjs, Dayjs] | null) ?? null }))
          }
          style={{ width: '100%' }}
        />
      </div>
      <div className="pipeline-filter__advanced-actions">
        <Button size="small" onClick={() => setDraft(EMPTY_ADVANCED)}>
          重置
        </Button>
        <Button
          size="small"
          type="primary"
          onClick={() => {
            setAdvanced(draft);
            setAdvancedOpen(false);
          }}
        >
          应用
        </Button>
      </div>
    </div>
  );

  return (
    <div className="pipeline__table-wrap repo-run">
      <div className="pipeline-filter repo-run__filter">
        {/* 常驻四项：这一屏最常用的四个维度 */}
        <Select
          className="pipeline-filter__select"
          placeholder="流水线"
          allowClear
          showSearch
          optionFilterProp="label"
          value={pipelineFilter}
          onChange={setPipelineFilter}
          options={pipelineOptions}
        />
        <Select
          className="pipeline-filter__select"
          placeholder="分支"
          allowClear
          showSearch
          optionFilterProp="label"
          value={branchFilter}
          onChange={setBranchFilter}
          options={branchOptions}
        />
        <Select
          className="pipeline-filter__select"
          placeholder="触发方式"
          allowClear
          value={modeFilter}
          onChange={setModeFilter}
          options={RUN_TRIGGER_MODES.map((mode) => ({ label: mode, value: mode }))}
        />
        <Select
          className="pipeline-filter__select"
          placeholder="状态"
          allowClear
          value={statusFilter}
          onChange={setStatusFilter}
          options={REPO_RUN_STATUSES.map((status) => ({ label: status.label, value: status.value }))}
        />
        {/* 低频维度收进「高筛」，避免工具条摊成两行 */}
        <Popover
          trigger="click"
          placement="bottomLeft"
          open={advancedOpen}
          onOpenChange={(open) => {
            if (open) setDraft(advanced);
            setAdvancedOpen(open);
          }}
          content={advancedContent}
        >
          <Badge dot={advancedCount > 0} offset={[-4, 3]}>
            <Button
              className={`pipeline-filter__more${advancedCount > 0 ? ' is-active' : ''}`}
              icon={<FilterOutlined />}
            >
              高筛{advancedCount > 0 ? ` · ${advancedCount}` : ''}
            </Button>
          </Badge>
        </Popover>

        <div className="pipeline-filter__right">
          <span className="pipeline-filter__count">
            共 <strong>{filtered.length}</strong> 条
          </span>
          {hasAnyFilter && (
            <Button
              type="text"
              className="pipeline-filter__clear"
              icon={<CloseCircleOutlined />}
              onClick={resetFilters}
            >
              清空
            </Button>
          )}
        </div>
      </div>

      <PipelineRunHistoryTable
        rows={filtered}
        pipelines={pipelines}
        showPipeline
        onOpenRow={onOpenRun}
      />

      <div className="pipeline__pagination">
        <Pagination
          current={1}
          pageSize={10}
          total={filtered.length}
          showSizeChanger={false}
          showTotal={(total) => `共 ${total} 条`}
          onChange={() => message.info('运行记录翻页（仅原型）')}
        />
      </div>
    </div>
  );
}
