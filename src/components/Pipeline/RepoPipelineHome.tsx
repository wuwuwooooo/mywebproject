import { useEffect, useMemo, useState } from 'react';
import { Button, Dropdown, Space, message } from 'antd';
import { useSearchParams } from 'react-router-dom';
import type { MenuProps } from 'antd';
import { DownOutlined, PlusOutlined } from '@ant-design/icons';
import { AiSparkIcon } from '../Shared/AiSparkIcon';
import { PipelineTemplateSelectModal } from './PipelineTemplateSelectModal';
import { PipelineImportModal } from './PipelineImportModal';
import { createBlankSeed, type PipelineCreateSeed } from '../../data/pipelineCreateSeed';
import type { PipelineTemplate } from '../../data/mockPipelineTemplates';
import { DEFAULT_PIPELINE_ADVANCED_CONFIG } from '../../data/mockPipelineAdvancedConfig';
import {
  REPO_PIPELINE_CONTEXT,
  REPO_PIPELINES,
} from '../../data/mockRepoPipelines';
import { REPO_BRANCHES } from '../../data/mockRepoBranches';
import { rememberBranch, resolveInitialBranch } from '../../data/repoBranchSelection';
import {
  DEFAULT_YAML_PIPELINE_TEMPLATE,
  type PipelineConfigMode,
  type PipelineItem,
} from '../../data/mockPipelines';
import {
  parsePipelineName,
  parseSourceInfoFromYaml,
  parseStagesFromYaml,
} from '../../utils/pipelineYamlUtils';
import {
  parseOrchestrationFromYaml,
  toStageSummaries,
} from '../../utils/pipelineOrchestrationYaml';
import { PipelineListFilter } from './PipelineListFilter';
import { PipelineListTable } from './PipelineListTable';
import { RepoPipelineRunList } from './RepoPipelineRunList';
import { ParamPriorityChain } from '../Shared/ParamPriorityChain';
import { ParamManagementPanel } from '../Shared/ParamManagementPanel';
import type { RunHistoryRow } from '../../data/runHistory';
import { PipelineConfigPage } from './PipelineConfigPage';
import { PipelineVisualRunPage } from './PipelineVisualRunPage';
import { PipelineRunModal } from './PipelineRunModal';
import type { RunConfirmPayload } from './PipelineRunModal';
import {
  describeSelection,
  getPipelineRunSources,
} from '../../data/mockPipelineRunSources';
import { buildPipelineTagSelectGroups } from '../../data/mockPipelineTags';
import '../../styles/pipeline.css';

/**
 * 仓库级流水线（需求原型 · 2026-11-25）
 *
 * 与平台级流水线列表（PipelineHome）的差异只有两处，其余形态与能力完全一致：
 *   1. 页面已经在一个代码库的上下文里（不提供代码库切换），因此
 *      —— 没有左栏分组树（仓库级流水线不参与平台分组）；
 *      —— 视图分类只有视图（全部 / 我创建的 / 我收藏的），没有分组 tab；
 *      —— 列表不出「分组」「源」两列（仓库即源），筛选里也没有「代码库名称」。
 *   2. 编排页的源固定为当前代码库，源阶段只读，不能添加 / 删除 / 更换源。
 */
type RepoPipelineView =
  | { type: 'list' }
  | {
      type: 'config';
      pipelineId?: string;
      configMode: PipelineConfigMode;
      createSeed?: PipelineCreateSeed;
      aiCreateMode?: boolean;
      autoOpenAssistant?: boolean;
      /** 从运行详情「使用配置 vN」跳过来：进入即打开版本记录 */
      versionsView?: { versionLabel?: string };
    }
  | { type: 'run'; pipelineId: string };

export function RepoPipelineHome() {
  const [view, setView] = useState<RepoPipelineView>({ type: 'list' });
  /**
   * 页面内容：流水线 / 运行历史 / 仓库参数。
   * 对标 GitHub Actions —— 「运行历史」是本仓库所有流水线运行的混排视图，
   * 流水线只是其中一个筛选维度；点某一行进入该次运行的执行快照。
   * 「仓库参数」是在代码库这一层定义、本仓库下所有流水线都能用的参数。
   */
  const [contentMode, setContentMode] = useState<'pipelines' | 'runs' | 'variables'>('pipelines');
  const [pipelines, setPipelines] = useState<PipelineItem[]>(REPO_PIPELINES);
  const [runTarget, setRunTarget] = useState<PipelineItem | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  /**
   * 当前查看的分支：这一屏没有「视图」，也没有分组/左栏，
   * 分支用工具条上的筛选框来切（仓库的分支数可能上百，左栏与页签都撑不住）。
   * 没有「默认分支」概念：优先取 URL 上的 `?branch=`，其次是最初访问过的分支，
   * 都没有时落到分支列表第一个；分支是必选维度，不允许清空。
   */
  const [keyword, setKeyword] = useState('');
  const [tagFilter, setTagFilter] = useState<string>();
  const [triggerFilter, setTriggerFilter] = useState<string>();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const repo = REPO_PIPELINE_CONTEXT;

  /**
   * 分支候选集＝**代码库的全部分支**，不只是已经有流水线的那些 ——
   * 否则某个新分支上永远建不了第一条流水线（新建的流水线盯的就是当前选中的分支）。
   * 流水线引用到的分支若不在清单里（数据不齐时），也一并补进来，避免选中项凭空消失。
   */
  const allBranches = useMemo(() => {
    const names = new Set(REPO_BRANCHES.map((branch) => branch.name));
    pipelines.forEach((p) => {
      if (p.sourceBranch) names.add(p.sourceBranch);
    });
    return [...names];
  }, [pipelines]);

  /**
   * 分支活跃度：**分支最近一次提交时间**（对标代码库页的「最近更新」）。
   * 用提交而不是运行，是因为没跑过流水线的分支也要有活跃度、也要能排序。
   */
  const branchActivity = useMemo(() => {
    const activity = new Map<string, string>();
    REPO_BRANCHES.forEach((branch) => activity.set(branch.name, branch.lastCommitAt));
    pipelines.forEach((p) => {
      if (!p.sourceBranch || activity.has(p.sourceBranch)) return;
      activity.set(p.sourceBranch, p.updatedAt);
    });
    return activity;
  }, [pipelines]);

  /** 分支顺序：按活跃度倒序；活跃度相同再按名称，保证顺序稳定 */
  const orderedBranches = useMemo(
    () =>
      [...allBranches].sort((a, b) => {
        const byActivity = (branchActivity.get(b) ?? '').localeCompare(
          branchActivity.get(a) ?? '',
        );
        return byActivity !== 0 ? byActivity : a.localeCompare(b);
      }),
    [allBranches, branchActivity],
  );

  /** 选项不带条数、不带时间：分支可能上百，选项越干净越好找 */
  const branchOptions = useMemo(
    () => orderedBranches.map((branch) => ({ label: branch, value: branch })),
    [orderedBranches],
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const [branchFilter, setBranchFilter] = useState<string>(() =>
    resolveInitialBranch(repo.repoName, orderedBranches, searchParams.get('branch')),
  );

  /* 分支选择落两处：本地记忆（供下次进入时恢复）+ URL（可分享 / 刷新不丢） */
  useEffect(() => {
    if (!branchFilter) return;
    rememberBranch(repo.repoName, branchFilter);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('branch', branchFilter);
        return next;
      },
      { replace: true },
    );
  }, [branchFilter, repo.repoName, setSearchParams]);

  /** 编排页的仓库上下文：源固定为当前代码库；新建的流水线就盯当前这个分支 */
  const repoScope = useMemo(
    () => ({ repoName: repo.repoName, defaultBranch: branchFilter, space: repo.space }),
    [repo.repoName, branchFilter, repo.space],
  );

  const tagOptions = useMemo(() => buildPipelineTagSelectGroups(), []);


  const filteredPipelines = useMemo(() => {
    let result = branchFilter
      ? pipelines.filter((p) => p.sourceBranch === branchFilter)
      : [...pipelines];
    if (keyword.trim()) {
      const kw = keyword.trim().toLowerCase();
      result = result.filter((p) => p.name.toLowerCase().includes(kw));
    }
    if (tagFilter) result = result.filter((p) => p.tags.includes(tagFilter));
    if (triggerFilter) result = result.filter((p) => p.triggerUser === triggerFilter);
    return result;
  }, [pipelines, branchFilter, keyword, tagFilter, triggerFilter]);

  const paginatedPipelines = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredPipelines.slice(start, start + pageSize);
  }, [filteredPipelines, currentPage, pageSize]);

  const editingPipeline = useMemo(
    () =>
      view.type === 'config' && view.pipelineId
        ? pipelines.find((p) => p.id === view.pipelineId)
        : undefined,
    [view, pipelines],
  );

  const runningPipeline = useMemo(
    () =>
      view.type === 'run' ? pipelines.find((p) => p.id === view.pipelineId) : undefined,
    [view, pipelines],
  );

  /** 新建：本仓库下的流水线，源直接就是当前代码库，不再让用户先选代码库 */
  const handleCreateFromSeed = (seed: PipelineCreateSeed, name?: string) => {
    const id = `rpl-new-${Date.now()}`;
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const newPipeline: PipelineItem = {
      id,
      name: name?.trim() || '未命名流水线',
      groupId: `repo-${repo.repoName}`,
      groupName: repo.repoName,
      tags: [],
      configMode: 'visual',
      creator: 'osc-admin',
      triggerUser: 'osc-admin',
      sourceRepo: repo.repoName,
      sourceBranch: branchFilter,
      sourceInfo: `${repo.repoName} · ${branchFilter}`,
      stages: toStageSummaries(seed.stages),
      stageRunStatuses: [],
      triggerInfo: '手动运行',
      lastRunStatus: 'idle',
      lastRunTime: '-',
      endInfo: '-',
      isCreatedByMe: true,
      updatedAt: now,
      yamlContent: seed.yamlContent,
      advancedConfig: seed.templateId
        ? { ...DEFAULT_PIPELINE_ADVANCED_CONFIG, templateId: seed.templateId }
        : undefined,
    };
    setPipelines((prev) => [newPipeline, ...prev]);
    setView({ type: 'config', pipelineId: id, configMode: 'visual', createSeed: seed });
  };

  const handleCreateBlank = () => handleCreateFromSeed(createBlankSeed(), '未命名流水线');

  const handleTemplateSelect = (template: PipelineTemplate) => {
    setTemplateModalOpen(false);
    handleCreateFromSeed(
      {
        kind: 'template',
        stages: template.orchestration.map((stage) => ({
          ...stage,
          tasks: stage.tasks.map((task) => ({ ...task })),
        })),
        templateId: template.id,
        templateName: template.name,
      },
      template.name,
    );
  };

  const handleImport = ({ yamlContent, fileName }: { yamlContent: string; fileName: string }) => {
    setImportModalOpen(false);
    const parsedStages = parseOrchestrationFromYaml(yamlContent);
    const seedStages = parsedStages.length > 0 ? parsedStages : createBlankSeed().stages;
    const pipelineName =
      parsePipelineName(yamlContent) || fileName.replace(/\.ya?ml$/i, '') || '导入的流水线';
    handleCreateFromSeed({ kind: 'import', stages: seedStages, yamlContent }, pipelineName);
  };

  const handleAiCreateOpen = () => {
    const id = `rpl-new-${Date.now()}`;
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const newPipeline: PipelineItem = {
      id,
      name: '新建流水线',
      groupId: `repo-${repo.repoName}`,
      groupName: repo.repoName,
      tags: [],
      configMode: 'yaml',
      creator: 'osc-admin',
      triggerUser: 'osc-admin',
      sourceRepo: repo.repoName,
      sourceBranch: branchFilter,
      sourceInfo: `${repo.repoName} · ${branchFilter}`,
      stages: [{ id: 'stage1', name: 'stage1', jobs: [] }],
      stageRunStatuses: [],
      triggerInfo: '手动运行',
      lastRunStatus: 'idle',
      lastRunTime: '-',
      endInfo: '-',
      isCreatedByMe: true,
      updatedAt: now,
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

  const createdMenu: MenuProps['items'] = [
    { key: 'template', label: '从模板创建', onClick: () => setTemplateModalOpen(true) },
    { key: 'import', label: '导入流水线配置', onClick: () => setImportModalOpen(true) },
  ];

  const handleEdit = (pipeline: PipelineItem) =>
    setView({ type: 'config', pipelineId: pipeline.id, configMode: pipeline.configMode });

  const handleRunClick = (pipeline: PipelineItem) => setRunTarget(pipeline);

  const handleRunConfirm = ({ sources, overrides }: RunConfirmPayload) => {
    const target = runTarget;
    setRunTarget(null);
    if (!target) return;
    const overriddenCount = Object.keys(overrides).length;
    const runSources = getPipelineRunSources(target);
    const integrated = sources.filter((s) => s.integrated);
    const skipped = sources.length - integrated.length;

    /*
     * 仓库级流水线的源固定为当前代码库，物料只有一层，因此始终列全：
     * 提示要说清「跑的是哪个分支 / 提交」（或制品、镜像 tag），而不只是「已发起执行」。
     */
    const materialText = integrated
      .map((selection) => {
        const source = runSources.find((item) => item.id === selection.sourceId);
        return source ? `${source.name}（${describeSelection(source, selection)}）` : undefined;
      })
      .filter((text): text is string => Boolean(text))
      .join('、');

    const parts: string[] = [];
    if (materialText) parts.push(materialText);
    else if (sources.length > 0) parts.push(`${integrated.length} 个源`);
    if (skipped > 0) parts.push(`${skipped} 个源不集成`);
    if (overriddenCount > 0) parts.push(`覆盖 ${overriddenCount} 项参数`);
    message.success(`已发起执行「${target.name}」（${parts.join(' · ')}）`);
    if (target.configMode === 'visual' && target.lastRunStatus !== 'idle') {
      setView({ type: 'run', pipelineId: target.id });
    }
  };

  const handleOpenRun = (pipeline: PipelineItem) => {
    if (pipeline.configMode !== 'visual' || pipeline.lastRunStatus === 'idle') {
      message.info('暂无可查看的运行记录');
      return;
    }
    setView({ type: 'run', pipelineId: pipeline.id });
  };

  /** 运行列表点某一行 → 进入对应流水线的执行快照 */
  const handleOpenRunRecord = (run: RunHistoryRow) => {
    const pipeline = pipelines.find((p) => p.id === run.pipelineId);
    if (!pipeline) return;
    setView({ type: 'run', pipelineId: pipeline.id });
  };

  const handleSave = (
    pipelineId: string,
    updates: Partial<PipelineItem>,
    options?: { silent?: boolean },
  ) => {
    setPipelines((prev) =>
      prev.map((p) => {
        if (p.id !== pipelineId) return p;
        const merged = {
          ...p,
          ...updates,
          updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
        };
        if (merged.configMode === 'yaml' && merged.yamlContent) {
          merged.stages = parseStagesFromYaml(merged.yamlContent);
          merged.sourceInfo = parseSourceInfoFromYaml(merged.yamlContent);
          const name = merged.yamlContent.match(/^pipelineName:\s*(.+)$/m)?.[1]?.trim();
          if (name) merged.name = name.replace(/^["']|["']$/g, '');
        }
        return merged;
      }),
    );
    if (!options?.silent) message.success('保存成功');
  };

  const handleResetFilters = () => {
    setKeyword('');
    setTagFilter(undefined);
    setTriggerFilter(undefined);
    setCurrentPage(1);
  };

  if (view.type === 'run' && runningPipeline) {
    return (
      <PipelineVisualRunPage
        pipeline={runningPipeline}
        onBack={() => setView({ type: 'list' })}
        onEdit={() =>
          setView({
            type: 'config',
            pipelineId: runningPipeline.id,
            configMode: runningPipeline.configMode,
          })
        }
        onOpenVersions={(versionLabel) =>
          setView({
            type: 'config',
            pipelineId: runningPipeline.id,
            configMode: runningPipeline.configMode,
            versionsView: { versionLabel },
          })
        }
      />
    );
  }

  if (view.type === 'config') {
    return (
      <PipelineConfigPage
        pipeline={editingPipeline}
        configMode={view.configMode}
        aiCreateMode={view.aiCreateMode}
        autoOpenAssistant={view.autoOpenAssistant}
        createSeed={view.createSeed}
        initialVersionsView={view.versionsView}
        repoScope={repoScope}
        onBack={() => setView({ type: 'list' })}
        onSave={(updates) => {
          if (editingPipeline) handleSave(editingPipeline.id, updates);
        }}
      />
    );
  }

  return (
    <div className="pipeline-app__body">
      <div className="pipeline">
        <div className="pipeline__main">
          {/*
            仓库上下文条：本页所有流水线都属于这一个代码库，所以不再有代码库切换器，
            改成常驻一行「当前代码库」把归属钉死，避免用户以为这里是跨仓库的全局列表。
          */}
          <div className="repo-pipeline__scope">
            <span className="repo-pipeline__scope-label">当前代码库</span>
            <span className="repo-pipeline__scope-repo">{repo.repoPath}</span>
            <span className="repo-pipeline__scope-tip">
              本页只管理该代码库自己的流水线，不提供代码库切换
            </span>
          </div>

          <div className="pipeline__content-header pipeline__content-header--repo">
            <h2 className="pipeline__group-title">仓库级流水线</h2>
            {/* 内容切换：流水线列表 / 本仓库的运行总表（对标 GitHub 的 All workflows）/ 仓库参数 */}
            <div className="view-toggle repo-pipeline__mode">
              <button
                type="button"
                className={contentMode === 'pipelines' ? 'active' : undefined}
                onClick={() => setContentMode('pipelines')}
              >
                流水线
              </button>
              <button
                type="button"
                className={contentMode === 'runs' ? 'active' : undefined}
                onClick={() => setContentMode('runs')}
              >
                运行历史
              </button>
              <button
                type="button"
                className={contentMode === 'variables' ? 'active' : undefined}
                onClick={() => setContentMode('variables')}
              >
                仓库参数
              </button>
            </div>
            <div className="pipeline__header-actions">
              {contentMode === 'variables' ? (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => message.info('新建仓库级参数（仅原型）')}
                >
                  新建参数
                </Button>
              ) : contentMode === 'pipelines' ? (
                <>
              <Button
                className="pipeline__ai-create-btn"
                icon={<AiSparkIcon size={15} />}
                aria-label="AI 创建流水线"
                onClick={handleAiCreateOpen}
              >
                <span className="pipeline__ai-create-text">AI 创建流水线</span>
              </Button>
              <Space.Compact className="pipeline__create-group">
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  aria-label="新建流水线"
                  onClick={handleCreateBlank}
                >
                  <span className="pipeline__create-text">新建流水线</span>
                </Button>
                <Dropdown menu={{ items: createdMenu }} placement="bottomRight" trigger={['click']}>
                  <Button type="primary" icon={<DownOutlined />} aria-label="其他创建方式" />
                </Dropdown>
              </Space.Compact>
                </>
              ) : null}
            </div>
          </div>

          {contentMode === 'runs' ? (
            /* 运行总表：本仓库下所有流水线的运行混排，点某一行进执行快照 */
            <div className="pipeline__filter-section">
              <RepoPipelineRunList onOpenRun={handleOpenRunRecord} pipelines={pipelines} />
            </div>
          ) : contentMode === 'variables' ? (
            /* 仓库参数：在代码库这一层定义一次，本仓库下所有流水线都能用。
               与「空间设置 - 参数管理」是同一个组件、同一套字段与交互。 */
            <div className="pipeline__filter-section">
              <ParamManagementPanel
                scope="repo"
                addText="添加参数"
                deleteHint="引用该参数的流水线会退回使用空间级参数或流水线自己的默认值。"
                notice={
                  <>
                    仓库级参数在代码库这一层定义一次，
                    <strong>本仓库下所有流水线都能用</strong>：流水线里写
                    <code>{'${{参数名}}'}</code> 即可引用。系统参数走
                    <code>{'${{pipeline.…}}'}</code> 全名，只读、不参与覆盖，
                    所以下面的优先级链只描述<strong>自定义参数</strong>同名时怎么取值：
                    <ParamPriorityChain />，越靠近「这一次运行、这一段流程」越优先。
                  </>
                }
              />
            </div>
          ) : (
          <>
          {/* 视图分类：仓库级流水线没有分组，这里只剩视图 */}
          <div className="pipeline__filter-section">
            <PipelineListFilter
              keyword={keyword}
              tagFilter={tagFilter}
              branchFilter={branchFilter}
              branchOptions={branchOptions}
              /* 分支是必选维度：不支持清空（不存在「全部分支」这种视图） */
              branchRequired
              branchDropdownHint="按分支活跃度排序，最近有提交的排在前面"
              triggerFilter={triggerFilter}
              tagOptions={tagOptions}
              hideRepoFilter
              /* 创建人筛选本期去掉 */
              hideCreatorFilter
              onKeywordChange={(v) => {
                setKeyword(v);
                setCurrentPage(1);
              }}
              onTagFilterChange={(v) => {
                setTagFilter(v);
                setCurrentPage(1);
              }}
              onBranchFilterChange={(v) => {
                if (!v) return;
                setBranchFilter(v);
                setCurrentPage(1);
              }}
              onTriggerFilterChange={(v) => {
                setTriggerFilter(v);
                setCurrentPage(1);
              }}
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
            onRun={handleRunClick}
            onOpenRun={handleOpenRun}
            onOpenVersions={(pipeline) =>
              setView({
                type: 'config',
                pipelineId: pipeline.id,
                configMode: pipeline.configMode,
                versionsView: {},
              })
            }
            onTagClick={(tagId) => {
              setTagFilter(tagId);
              setCurrentPage(1);
            }}
            /* 仓库即源，所以摘掉「源」列；「分组」也不适用。
               分支始终只有一个在选中，列表里每行都是同一个值，不再单列 */
            hiddenColumns={['groupName', 'source']}
          />
          </>
          )}
        </div>
      </div>

      <PipelineTemplateSelectModal
        open={templateModalOpen}
        onCancel={() => setTemplateModalOpen(false)}
        onSelect={handleTemplateSelect}
      />

      <PipelineImportModal
        open={importModalOpen}
        onCancel={() => setImportModalOpen(false)}
        onImport={handleImport}
      />

      <PipelineRunModal
        open={runTarget != null}
        pipeline={runTarget ?? undefined}
        onCancel={() => setRunTarget(null)}
        onConfirm={handleRunConfirm}
      />
    </div>
  );
}
