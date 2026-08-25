import { useEffect, useMemo, useState } from 'react';
import { Button, Dropdown, message } from 'antd';
import type { MenuProps } from 'antd';
import { PlusOutlined, PushpinFilled, PushpinOutlined, RobotOutlined } from '@ant-design/icons';
import { PIPELINE_GROUPS, PIPELINE_LIST_TABS, type PipelineListTab } from '../../data/mockPipelineGroups';
import { DEFAULT_PIPELINE_GLOBAL_VARIABLES } from '../../data/mockPipelineGlobalVariables';
import {
  PIPELINES,
  DEFAULT_YAML_PIPELINE_TEMPLATE,
  type PipelineConfigMode,
  type PipelineItem,
} from '../../data/mockPipelines';
import {
  parseSourceInfoFromYaml,
  parseStagesFromYaml,
} from '../../utils/pipelineYamlUtils';
import { PipelineGroupSidebar } from './PipelineGroupSidebar';
import { PipelineListFilter } from './PipelineListFilter';
import { PipelineListTable } from './PipelineListTable';
import { PipelineConfigPage } from './PipelineConfigPage';
import { PipelineVisualRunPage } from './PipelineVisualRunPage';
import { getPipeAiPipelines, subscribePipeAiAssets } from '../../data/pipeAiAssetRegistry';
import type { PipeAiPipelineEditRequest } from '../../data/pipeAiNavigation';
import '../../styles/pipeline.css';

type PipelineView =
  | { type: 'list' }
  | {
      type: 'config';
      pipelineId?: string;
      configMode: PipelineConfigMode;
      autoOpenAssistant?: boolean;
      aiCreateMode?: boolean;
    }
  | { type: 'run'; pipelineId: string };

interface PipelineHomeProps {
  editRequest?: PipeAiPipelineEditRequest | null;
  onEditRequestConsumed?: () => void;
  /** 跳转到 Pipe AI 修复页（由失败修复弹窗触发） */
  onOpenAiFix?: () => void;
}

export function PipelineHome({ editRequest, onEditRequestConsumed, onOpenAiFix }: PipelineHomeProps) {
  const [view, setView] = useState<PipelineView>({ type: 'list' });
  const [pipelines, setPipelines] = useState<PipelineItem[]>(PIPELINES);
  const [selectedGroupId, setSelectedGroupId] = useState('grp-walkthrough');
  /** 0904迭代：置顶（pin）分组与视图，置顶项排到最前 */
  const [pinnedGroupIds, setPinnedGroupIds] = useState<string[]>([]);
  const [pinnedTabKeys, setPinnedTabKeys] = useState<string[]>([]);

  useEffect(() => {
    const syncPipeAiPipelines = () => {
      const extra = getPipeAiPipelines();
      if (extra.length === 0) return;
      setPipelines((prev) => {
        const ids = new Set(prev.map((item) => item.id));
        const toAdd = extra.filter((item) => !ids.has(item.id));
        return toAdd.length > 0 ? [...toAdd, ...prev] : prev;
      });
    };

    syncPipeAiPipelines();
    return subscribePipeAiAssets(syncPipeAiPipelines);
  }, []);

  useEffect(() => {
    if (!editRequest) return;

    const pipeline =
      pipelines.find((item) => item.id === editRequest.pipelineId) ??
      getPipeAiPipelines().find((item) => item.id === editRequest.pipelineId);

    if (!pipeline) return;

    setSelectedGroupId(pipeline.groupId);
    setView({
      type: 'config',
      pipelineId: pipeline.id,
      configMode: pipeline.configMode,
    });
    onEditRequestConsumed?.();
  }, [editRequest, onEditRequestConsumed, pipelines]);
  const [groupSearch, setGroupSearch] = useState('');
  const [activeTab, setActiveTab] = useState<PipelineListTab>('all');
  const [keyword, setKeyword] = useState('');
  const [tagFilter, setTagFilter] = useState<string>();
  const [creatorFilter, setCreatorFilter] = useState<string>();
  const [triggerFilter, setTriggerFilter] = useState<string>();
  /** 0904迭代：代码库名称筛选 */
  const [sourceRepoFilter, setSourceRepoFilter] = useState('');
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const selectedGroup = PIPELINE_GROUPS.find((g) => g.id === selectedGroupId);

  /* ── 置顶（pin）开关 ── */
  const togglePinGroup = (id: string) =>
    setPinnedGroupIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  const togglePinTab = (key: string) =>
    setPinnedTabKeys((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key],
    );

  /* ── 视图按置顶优先排序 ── */
  const sortedTabs = useMemo(() => {
    const pinned = new Set(pinnedTabKeys);
    return [...PIPELINE_LIST_TABS].sort(
      (a, b) => (pinned.has(b.key) ? 1 : 0) - (pinned.has(a.key) ? 1 : 0),
    );
  }, [pinnedTabKeys]);

  const runningPipeline = useMemo(
    () =>
      view.type === 'run' && view.pipelineId
        ? pipelines.find((p) => p.id === view.pipelineId)
        : undefined,
    [view, pipelines],
  );

  const editingPipeline = useMemo(
    () =>
      view.type === 'config' && view.pipelineId
        ? pipelines.find((p) => p.id === view.pipelineId)
        : undefined,
    [view, pipelines],
  );

  const creatorOptions = useMemo(() => {
    const names = [...new Set(pipelines.map((p) => p.creator))].sort();
    return names.map((n) => ({ label: n, value: n }));
  }, [pipelines]);

  const tagOptions = useMemo(() => {
    const tags = [...new Set(pipelines.flatMap((p) => p.tags))].sort();
    return tags.map((t) => ({ label: t, value: t }));
  }, [pipelines]);

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of pipelines) {
      counts[p.groupId] = (counts[p.groupId] ?? 0) + 1;
    }
    return counts;
  }, [pipelines]);

  const tabCounts = useMemo(
    () => ({
      all: pipelines.filter((p) => p.groupId === selectedGroupId).length,
      created: pipelines.filter((p) => p.groupId === selectedGroupId && p.isCreatedByMe).length,
      favorite: pipelines.filter((p) => p.groupId === selectedGroupId && p.isFavorite).length,
    }),
    [pipelines, selectedGroupId],
  );

  const filteredPipelines = useMemo(() => {
    let result = pipelines.filter((p) => p.groupId === selectedGroupId);

    if (activeTab === 'created') result = result.filter((p) => p.isCreatedByMe);
    if (activeTab === 'favorite') result = result.filter((p) => p.isFavorite);
    if (activeTab === 'osc全局_共享') result = result.filter((p) => p.groupName === 'osc全局_共享');
    if (activeTab === 'YAML') result = result.filter((p) => p.configMode === 'yaml');

    if (keyword.trim()) {
      const kw = keyword.trim().toLowerCase();
      result = result.filter((p) => p.name.toLowerCase().includes(kw));
    }
    if (tagFilter) result = result.filter((p) => p.tags.includes(tagFilter));
    if (creatorFilter) result = result.filter((p) => p.creator === creatorFilter);
    if (triggerFilter) result = result.filter((p) => p.triggerUser === triggerFilter);
    // 0904迭代：代码库名称模糊筛选
    if (sourceRepoFilter.trim()) {
      const repo = sourceRepoFilter.trim().toLowerCase();
      result = result.filter((p) => p.sourceRepo.toLowerCase().includes(repo));
    }

    return result;
  }, [pipelines, selectedGroupId, activeTab, keyword, tagFilter, creatorFilter, triggerFilter, sourceRepoFilter]);

  const paginatedPipelines = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredPipelines.slice(start, start + pageSize);
  }, [filteredPipelines, currentPage, pageSize]);

  const handleAiCreateOpen = () => {
    const id = `pl-new-${Date.now()}`;
    const group = selectedGroup ?? PIPELINE_GROUPS[0];
    const newPipeline: PipelineItem = {
      id,
      name: '新建流水线',
      groupId: group.id,
      groupName: group.name,
      tags: [],
      configMode: 'yaml',
      creator: 'osc-admin',
      triggerUser: 'osc-admin',
      sourceRepo: '-',
      sourceBranch: 'master',
      sourceInfo: '-',
      stages: [{ id: 'stage1', name: 'stage1', jobs: [] }],
      stageRunStatuses: [],
      triggerInfo: '手动触发',
      lastRunStatus: 'idle',
      lastRunTime: '-',
      endInfo: '-',
      isCreatedByMe: true,
      updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      yamlContent: DEFAULT_YAML_PIPELINE_TEMPLATE,
    };
    setPipelines((prev) => [newPipeline, ...prev]);
    setView({
      type: 'config',
      pipelineId: id,
      configMode: 'yaml',
      autoOpenAssistant: true,
      aiCreateMode: true,
    });
  };

  const handleCreate = (mode: PipelineConfigMode) => {
    const id = `pl-new-${Date.now()}`;
    const group = selectedGroup ?? PIPELINE_GROUPS[0];
    const newPipeline: PipelineItem = {
      id,
      name: '新建流水线',
      groupId: group.id,
      groupName: group.name,
      tags: [],
      configMode: mode,
      creator: 'osc-admin',
      triggerUser: 'osc-admin',
      sourceRepo: '-',
      sourceBranch: 'master',
      sourceInfo: '-',
      stages: mode === 'yaml' ? [{ id: 'stage1', name: 'stage1', jobs: [] }] : [],
      stageRunStatuses: [],
      triggerInfo: '手动触发',
      lastRunStatus: 'idle',
      lastRunTime: '-',
      endInfo: '-',
      isCreatedByMe: true,
      updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      yamlContent: mode === 'yaml' ? DEFAULT_YAML_PIPELINE_TEMPLATE : undefined,
      globalVariables: mode === 'visual' ? DEFAULT_PIPELINE_GLOBAL_VARIABLES.map((v) => ({ ...v })) : undefined,
    };
    setPipelines((prev) => [newPipeline, ...prev]);
    setView({ type: 'config', pipelineId: id, configMode: mode });
  };

  const createMenu: MenuProps['items'] = [
    { key: 'ai', label: 'AI 创建流水线', icon: <RobotOutlined />, onClick: handleAiCreateOpen },
    { type: 'divider' },
    { key: 'visual', label: '图形可视化流水线', onClick: () => handleCreate('visual') },
    { key: 'yaml', label: '空白 YAML 流水线', onClick: () => handleCreate('yaml') },
  ];

  const handleOpenRun = (pipeline: PipelineItem) => {
    if (pipeline.configMode !== 'visual' || pipeline.lastRunStatus === 'idle') {
      message.info('暂无可查看的运行记录');
      return;
    }
    setView({ type: 'run', pipelineId: pipeline.id });
  };

  const handleEdit = (pipeline: PipelineItem) => {
    setView({ type: 'config', pipelineId: pipeline.id, configMode: pipeline.configMode });
  };

  const handleSave = (pipelineId: string, updates: Partial<PipelineItem>, options?: { silent?: boolean }) => {
    setPipelines((prev) =>
      prev.map((p) => {
        if (p.id !== pipelineId) return p;
        const merged = { ...p, ...updates, updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' ') };
        if (merged.configMode === 'yaml' && merged.yamlContent) {
          merged.stages = parseStagesFromYaml(merged.yamlContent);
          merged.sourceInfo = parseSourceInfoFromYaml(merged.yamlContent);
          const name = merged.yamlContent.match(/^pipelineName:\s*(.+)$/m)?.[1]?.trim();
          if (name) merged.name = name.replace(/^["']|["']$/g, '');
        }
        return merged;
      }),
    );
    if (!options?.silent) {
      message.success('保存成功');
    }
  };

  const handleResetFilters = () => {
    setKeyword('');
    setTagFilter(undefined);
    setCreatorFilter(undefined);
    setTriggerFilter(undefined);
    setSourceRepoFilter('');
    setCurrentPage(1);
  };

  if (view.type === 'run' && runningPipeline) {
    return (
      <PipelineVisualRunPage
        pipeline={runningPipeline}
        onBack={() => setView({ type: 'list' })}
        onOpenAiFix={onOpenAiFix}
      />
    );
  }

  if (view.type === 'config') {
    return (
      <PipelineConfigPage
        pipeline={editingPipeline}
        configMode={view.configMode}
        isNew={!view.pipelineId || view.pipelineId.startsWith('pl-new-')}
        aiCreateMode={view.aiCreateMode}
        autoOpenAssistant={view.autoOpenAssistant}
        onBack={() => setView({ type: 'list' })}
        onSave={(updates) => {
          if (editingPipeline) handleSave(editingPipeline.id, updates);
        }}
      />
    );
  }

  return (
    <div className="pipeline-app__body">
        <PipelineGroupSidebar
          selectedGroupId={selectedGroupId}
          searchText={groupSearch}
          groupCounts={groupCounts}
          pinnedGroupIds={pinnedGroupIds}
          onTogglePinGroup={togglePinGroup}
          onSelectGroup={(id) => {
            setSelectedGroupId(id);
            setCurrentPage(1);
          }}
          onSearchChange={setGroupSearch}
        />
        <div className="pipeline">
          <div className="pipeline__main">
            <div className="pipeline__content-header">
              <h2 className="pipeline__group-title">{selectedGroup?.name ?? '流水线'}</h2>
              <div className="pipeline__header-actions">
                <Button
                  className="pipeline__ai-create-btn"
                  icon={<RobotOutlined />}
                  onClick={handleAiCreateOpen}
                >
                  AI 创建流水线
                </Button>
                <Dropdown menu={{ items: createMenu }} placement="bottomRight">
                  <Button type="primary" icon={<PlusOutlined />}>
                    新建流水线
                  </Button>
                </Dropdown>
              </div>
            </div>

            <div className="pipeline__tabs">
              {sortedTabs.map((tab) => {
                const isPinned = pinnedTabKeys.includes(tab.key);
                let count: number | undefined;
                if (tab.key === 'all') count = tabCounts.all;
                if (tab.key === 'created') count = tabCounts.created;
                if (tab.key === 'favorite') count = tabCounts.favorite;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    className={`pipeline__tab${activeTab === tab.key ? ' pipeline__tab--active' : ''}${
                      isPinned ? ' pipeline__tab--pinned' : ''
                    }`}
                    onClick={() => {
                      setActiveTab(tab.key);
                      setCurrentPage(1);
                    }}
                  >
                    {tab.label}
                    {count != null && <span className="pipeline__tab-count">{count}</span>}
                    <span
                      role="button"
                      aria-label={isPinned ? '取消置顶' : '置顶视图'}
                      title={isPinned ? '取消置顶' : '置顶视图'}
                      className={`pipeline__tab-pin${isPinned ? ' pipeline__tab-pin--pinned' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePinTab(tab.key);
                      }}
                    >
                      {isPinned ? <PushpinFilled /> : <PushpinOutlined />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pipeline__filter-section">
              <PipelineListFilter
                keyword={keyword}
                tagFilter={tagFilter}
                creatorFilter={creatorFilter}
                triggerFilter={triggerFilter}
                sourceRepoFilter={sourceRepoFilter}
                creatorOptions={creatorOptions}
                tagOptions={tagOptions}
                onKeywordChange={(v) => { setKeyword(v); setCurrentPage(1); }}
                onTagFilterChange={(v) => { setTagFilter(v); setCurrentPage(1); }}
                onCreatorFilterChange={(v) => { setCreatorFilter(v); setCurrentPage(1); }}
                onTriggerFilterChange={(v) => { setTriggerFilter(v); setCurrentPage(1); }}
                onSourceRepoFilterChange={(v) => { setSourceRepoFilter(v); setCurrentPage(1); }}
                onReset={handleResetFilters}
              />
            </div>

            <PipelineListTable
              data={paginatedPipelines}
              total={filteredPipelines.length}
              currentPage={currentPage}
              pageSize={pageSize}
              selectedRowKeys={selectedRowKeys}
              onSelectionChange={setSelectedRowKeys}
              onPageChange={(page, size) => {
                setCurrentPage(page);
                setPageSize(size);
              }}
              onEdit={handleEdit}
              onRun={handleOpenRun}
              onOpenRun={handleOpenRun}
            />
          </div>
        </div>
    </div>
  );
}
