import { useEffect, useMemo, useState } from 'react';
import { Button, Dropdown, message, Space } from 'antd';
import type { MenuProps } from 'antd';
import { DownOutlined, PlusOutlined } from '@ant-design/icons';
import { AiSparkIcon } from '../Shared/AiSparkIcon';
import { PipelineTemplateSelectModal } from './PipelineTemplateSelectModal';
import { PipelineImportModal } from './PipelineImportModal';
import {
  createBlankSeed,
  type PipelineCreateSeed,
} from '../../data/pipelineCreateSeed';
import type { PipelineTemplate } from '../../data/mockPipelineTemplates';
import { DEFAULT_PIPELINE_ADVANCED_CONFIG } from '../../data/mockPipelineAdvancedConfig';
import {
  PIPELINE_GROUPS,
  PIPELINE_GROUP_TREE,
  PIPELINE_LIST_TABS,
  type PipelineListTab,
} from '../../data/mockPipelineGroups';
import {
  PIPELINES,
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
import { PipelineGroupSidebar } from './PipelineGroupSidebar';
import { PipelineGroupPermissionDrawer } from './PipelineGroupPermissionDrawer';
import {
  MOCK_PIPELINE_GROUP_PERMISSION_CONFIGS,
  type PipelineGroupPermissionConfig,
} from '../../data/mockPipelineGroupPermissions';
import { PipelineListFilter } from './PipelineListFilter';
import { PipelineListTable } from './PipelineListTable';
import { PipelineConfigPage } from './PipelineConfigPage';
import { PipelineVisualRunPage } from './PipelineVisualRunPage';
import { PipelineRunModal } from './PipelineRunModal';
import type { RunConfirmPayload } from './PipelineRunModal';
import {
  describeSelection,
  getPipelineRunSources,
  type RunSourceSelection,
} from '../../data/mockPipelineRunSources';
import { getPipeAiPipelines, subscribePipeAiAssets } from '../../data/pipeAiAssetRegistry';
import type { PipeAiPipelineEditRequest, PipeAiPipelineFixRequest } from '../../data/pipeAiNavigation';
import {
  buildPipelineTagSelectGroups,
  subscribePipelineTags,
} from '../../data/mockPipelineTags';
import '../../styles/pipeline.css';

type PipelineView =
  | { type: 'list' }
  | {
      type: 'config';
      pipelineId?: string;
      configMode: PipelineConfigMode;
      autoOpenAssistant?: boolean;
      aiCreateMode?: boolean;
      fixRequest?: PipeAiPipelineFixRequest;
      /** 进入即打开版本记录（从运行详情页「使用配置 vN」跳转） */
      versionsView?: { versionLabel?: string };
      /** 创建入口带来的初始状态（空白 / 模板 / 导入）；编辑既有流水线时不传 */
      createSeed?: PipelineCreateSeed;
    }
  | { type: 'run'; pipelineId: string };

interface PipelineHomeProps {
  editRequest?: PipeAiPipelineEditRequest | null;
  onEditRequestConsumed?: () => void;
  /** 点击「帮我修复」时，进入流水线编辑态 AI 助手发起修复轮 */
  onStartFixInEditor?: (request: PipeAiPipelineFixRequest) => void;
}

export function PipelineHome({ editRequest, onEditRequestConsumed, onStartFixInEditor }: PipelineHomeProps) {
  const [view, setView] = useState<PipelineView>({ type: 'list' });
  const [pipelines, setPipelines] = useState<PipelineItem[]>(PIPELINES);
  /** 待执行的流水线（弹「运行参数」确认） */
  const [runTarget, setRunTarget] = useState<PipelineItem | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState('all');
  /** 0904迭代：置顶（pin）分组，置顶项排到最前 */
  const [pinnedGroupIds, setPinnedGroupIds] = useState<string[]>([]);
  /** 分组权限：配置与当前授权抽屉的分组 */
  const [permissionConfigs, setPermissionConfigs] = useState<
    Record<string, PipelineGroupPermissionConfig>
  >(MOCK_PIPELINE_GROUP_PERMISSION_CONFIGS);

  /** 流水线级权限配置（「流水线级也能脱离继承」）：键是流水线 id */
  const [pipelinePermissionConfigs, setPipelinePermissionConfigs] = useState<
    Record<string, PipelineGroupPermissionConfig>
  >({});
  /** 当前打开权限管理的流水线 */
  const [permissionPipeline, setPermissionPipeline] = useState<{
    id: string;
    name: string;
    groupId?: string;
  } | null>(null);
  const [permissionGroupId, setPermissionGroupId] = useState<string | null>(null);
  /** 「使用模板创建」弹窗 */
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  /** 「导入配置文件」弹窗 */
  const [importModalOpen, setImportModalOpen] = useState(false);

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

    if (editRequest.fixRequest) {
      // 修复请求：进入编辑态并自动打开 AI 助手，强制 YAML 模式（AI 助手仅在 YAML 模式下可用）
      setView({
        type: 'config',
        pipelineId: pipeline.id,
        configMode: 'yaml',
        autoOpenAssistant: true,
        fixRequest: editRequest.fixRequest,
      });
    } else {
      setView({
        type: 'config',
        pipelineId: pipeline.id,
        configMode: pipeline.configMode,
      });
      onEditRequestConsumed?.();
    }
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
  /** 标签库版本号：标签管理页新增/改名后回到列表要能读到最新标签 */
  const [tagLibVersion, setTagLibVersion] = useState(0);

  useEffect(() => subscribePipelineTags(() => setTagLibVersion((v) => v + 1)), []);

  /** 当前选中的真实分组（「全部流水线 / 已置顶」是视图，不是分组）；左栏树上的分组优先 */
  const selectedGroupNode = PIPELINE_GROUP_TREE.find((n) => n.id === selectedGroupId);
  const selectedGroup = selectedGroupNode ?? PIPELINE_GROUPS.find((g) => g.id === selectedGroupId);
  const groupTitle =
    selectedGroupId === 'all' ? '全部流水线'
    : selectedGroupId === 'pinned' ? '已置顶'
    : selectedGroup?.name ?? '流水线';

  /* ── 置顶（pin）分组开关 ── */
  const togglePinGroup = (id: string) =>
    setPinnedGroupIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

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

  /** 标签筛选项：来自标签库（企业 + 空间两级分组），不是流水线里出现过的自由文本 */
  const tagOptions = useMemo(() => {
    void tagLibVersion;
    return buildPipelineTagSelectGroups();
  }, [tagLibVersion]);

  const tabCounts = useMemo(() => {
    let base: PipelineItem[];
    if (selectedGroupId === 'all') base = pipelines;
    else if (selectedGroupId === 'pinned')
      base = pipelines.filter((p) => pinnedGroupIds.includes(p.groupId));
    else base = pipelines.filter((p) => p.groupId === selectedGroupId);
    return {
      all: base.length,
      created: base.filter((p) => p.isCreatedByMe).length,
      favorite: base.filter((p) => p.isFavorite).length,
    };
  }, [pipelines, selectedGroupId, pinnedGroupIds]);

  const pinnedCount = useMemo(
    () => pipelines.filter((p) => pinnedGroupIds.includes(p.groupId)).length,
    [pipelines, pinnedGroupIds],
  );
  const allCount = pipelines.length;

  const filteredPipelines = useMemo(() => {
    let result: PipelineItem[];
    if (selectedGroupId === 'all') result = [...pipelines];
    else if (selectedGroupId === 'pinned')
      result = pipelines.filter((p) => pinnedGroupIds.includes(p.groupId));
    else result = pipelines.filter((p) => p.groupId === selectedGroupId);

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
  }, [pipelines, selectedGroupId, pinnedGroupIds, activeTab, keyword, tagFilter, creatorFilter, triggerFilter, sourceRepoFilter]);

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
      triggerInfo: '手动运行',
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

  /**
   * 统一的新建入口：三个来源（空白 / 模板 / 导入）都落到「图形化流程编排页」，
   * 差别只在 seed 里带进来的初始画布内容。
   *
   * 一律以 visual 模式进入：模板与导入都可能带 YAML，但用户此刻要做的是
   * 「在画布上确认 / 调整流程」，YAML 只是数据来源；进入后可在页内切到 YAML 看原文。
   */
  const handleCreateFromSeed = (seed: PipelineCreateSeed, name?: string) => {
    const id = `pl-new-${Date.now()}`;
    const group = selectedGroup ?? PIPELINE_GROUPS[0];
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const newPipeline: PipelineItem = {
      id,
      name: name?.trim() || '未命名流水线',
      groupId: group.id,
      groupName: group.name,
      tags: [],
      configMode: 'visual',
      creator: 'osc-admin',
      triggerUser: 'osc-admin',
      sourceRepo: '-',
      sourceBranch: 'master',
      sourceInfo: '-',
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

  /** 主按钮：从零新建，直接进编排页 */
  const handleCreateBlank = () => handleCreateFromSeed(createBlankSeed(), '未命名流水线');

  /** 次按钮之一：模板选择 → 弹窗 → 选中后带模板编排进编排页 */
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

  /** 次按钮之二：导入附件 → 解析 YAML → 带编排进编排页 */
  const handleImport = ({ yamlContent, fileName }: { yamlContent: string; fileName: string }) => {
    setImportModalOpen(false);
    const parsedStages = parseOrchestrationFromYaml(yamlContent);
    const seedStages =
      parsedStages.length > 0
        ? parsedStages
        : createBlankSeed().stages;
    const pipelineName =
      parsePipelineName(yamlContent) || fileName.replace(/\.ya?ml$/i, '') || '导入的流水线';
    handleCreateFromSeed(
      { kind: 'import', stages: seedStages, yamlContent },
      pipelineName,
    );
  };

  /**
   * 「创建」下拉：主按钮已经从零新建，下拉里只留另外两条差异化路径。
   *
   * 三个名字收敛到同一纬度 —— 都是「动作 + 对象」，且把「流水线」这个对象显性化：
   *   新建流水线 / 从模板创建 / 导入流水线配置
   *
   * 原先的问题：
   * - 「图形化流水线 / 空白 YAML 流水线」把**编排形态**混进了**创建方式**，
   *   形态是进了编排页之后才选的事，不该出现在创建菜单里；
   * - 「导入」只有动词没有对象，与「新建流水线」不在一个层级，用户看不出导入的是什么；
   * - 「使用模板创建」是「方式 + 动作」叠两段动词，读起来比同类项长一截。
   */
  const createMenu: MenuProps['items'] = [
    {
      key: 'template',
      label: '从模板创建',
      onClick: () => setTemplateModalOpen(true),
    },
    {
      key: 'import',
      label: '导入流水线配置',
      onClick: () => setImportModalOpen(true),
    },
  ];

  const handleOpenRun = (pipeline: PipelineItem) => {
    if (pipeline.configMode !== 'visual' || pipeline.lastRunStatus === 'idle') {
      message.info('暂无可查看的运行记录');
      return;
    }
    setView({ type: 'run', pipelineId: pipeline.id });
  };

  /** 执行流水线：先弹「运行参数」确认，再进入运行详情 */
  const handleRunClick = (pipeline: PipelineItem) => {
    setRunTarget(pipeline);
  };

  const handleRunConfirm = ({ sources, overrides }: RunConfirmPayload) => {
    const target = runTarget;
    setRunTarget(null);
    if (!target) return;
    const overriddenCount = Object.keys(overrides).length;
    const runSources = getPipelineRunSources(target);
    const integrated = sources.filter((s) => s.integrated);
    const skipped = sources.length - integrated.length;

    /*
     * 提示里要把「跑了哪个版本」写出来：多源流水线只报「已发起执行」等于什么没说。
     * 单源流水线列全部物料；多源只列前两个再补总数，否则提示会长到盖住页面。
     */
    const materialOf = (selection: RunSourceSelection) => {
      const source = runSources.find((item) => item.id === selection.sourceId);
      if (!source) return undefined;
      // 物料候选取不到时 describeSelection 会给空串，别拼成「源名（）」
      const material = describeSelection(source, selection);
      return material ? `${source.name}（${material}）` : undefined;
    };
    const integratedText = integrated
      .map((selection) => materialOf(selection))
      .filter((text): text is string => Boolean(text));
    const materialText =
      integratedText.length <= 2
        ? integratedText.join('、')
        : `${integratedText.slice(0, 2).join('、')} 等 ${integratedText.length} 个源`;

    const parts: string[] = [];
    if (materialText) parts.push(materialText);
    if (skipped > 0) parts.push(`${skipped} 个源不集成`);
    if (overriddenCount > 0) parts.push(`覆盖 ${overriddenCount} 项参数`);

    message.success(
      `已发起执行「${target.name}」${parts.length > 0 ? `（${parts.join(' · ')}）` : ''}`,
    );
    // 有运行记录才跳转到运行详情，否则留在列表（新建流水线尚无记录）
    if (target.configMode === 'visual' && target.lastRunStatus !== 'idle') {
      setView({ type: 'run', pipelineId: target.id });
    }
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
        onEdit={() => setView({ type: 'config', pipelineId: runningPipeline.id, configMode: runningPipeline.configMode })}
        onOpenVersions={(versionLabel) =>
          setView({
            type: 'config',
            pipelineId: runningPipeline.id,
            configMode: runningPipeline.configMode,
            versionsView: { versionLabel },
          })
        }
        onStartFixInEditor={onStartFixInEditor}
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
        fixRequest={view.fixRequest}
        onFixRequestConsumed={onEditRequestConsumed}
        initialVersionsView={view.versionsView}
        createSeed={view.createSeed}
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
        pinnedGroupIds={pinnedGroupIds}
        onTogglePinGroup={togglePinGroup}
        onSelectGroup={(id) => {
          setSelectedGroupId(id);
          setCurrentPage(1);
        }}
        onSearchChange={setGroupSearch}
        pinnedCount={pinnedCount}
        allCount={allCount}
        onOpenGroupPermission={setPermissionGroupId}
        permissionConfigs={permissionConfigs}
      />
      <div className="pipeline">
        <div className="pipeline__main">
          {/* 页头：当前分组标题（左）+ 主操作（右）。主操作只在这里，不重复进工具条 */}
          <div className="pipeline__content-header">
            <h2 className="pipeline__group-title">{groupTitle}</h2>
            <div className="pipeline__header-actions">
              {/*
                三个入口统一到「创建方式」这一纬度：
                  AI 创建流水线（差异化路径） / 新建流水线（主） · 使用模板创建 · 导入配置文件（次）
                主按钮带下箭，点文字直接进空白编排，点箭头才展开另一条加速路径——
                主操作收在最右，AI 作为并列能力放左侧，不再三个同级按钮平铺。
              */}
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
                <Dropdown
                  menu={{ items: createMenu }}
                  placement="bottomRight"
                  trigger={['click']}
                >
                  <Button
                    type="primary"
                    icon={<DownOutlined />}
                    aria-label="其他创建方式"
                  />
                </Dropdown>
              </Space.Compact>
            </div>
          </div>

          {/*
            层1：视图（保存的查询）。
            切换器用家族定稿组件 .view-toggle（global.css，来自 skill 的 tokens-and-stack）：
            淡蓝胶囊按钮组、无轨道、无分隔线。
            原先自绘的下划线 tab 条自带一条通栏下边框，在工具条上方多出一条没有语义的横线——
            视图切换只需要「选中在哪一项」，不需要再画一条线把内容区切开。
            计数实时派生、紧跟标签之后，不另起徽标。
          */}
          <div className="pipeline__viewbar">
            <div className="view-toggle">
              {PIPELINE_LIST_TABS.map((tab) => {
                let count: number | undefined;
                if (tab.key === 'all') count = tabCounts.all;
                if (tab.key === 'created') count = tabCounts.created;
                if (tab.key === 'favorite') count = tabCounts.favorite;
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    className={isActive ? 'active' : undefined}
                    onClick={() => {
                      setActiveTab(tab.key);
                      setCurrentPage(1);
                    }}
                  >
                    {tab.label}
                    {count != null && <span className="pipeline__view-count">{count}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 层3：工具条（搜索 + 条件 + 清空；条数只由分页器给出） */}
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
            onRun={handleRunClick}
            onOpenRun={handleOpenRun}
            /**
             * 版本记录的唯一稳定入口：从列表直达，不要求这条流水线跑过。
             * 配置历史和运行历史是两件事——刚改坏的流水线往往一次都没跑过，
             * 恰恰最需要回滚，所以这个入口不能挂在运行页后面。
             */
            customPermissionPipelineIds={Object.entries(pipelinePermissionConfigs)
              .filter(([, config]) => config.mode === 'custom')
              .map(([id]) => id)}
            onOpenPermission={(pipeline) =>
              setPermissionPipeline({
                id: pipeline.id,
                name: pipeline.name,
                groupId: pipeline.groupId,
              })
            }
            onOpenVersions={(pipeline) =>
              setView({
                type: 'config',
                pipelineId: pipeline.id,
                configMode: pipeline.configMode,
                versionsView: {},
              })
            }
            onTagClick={(tagId) => {
              // 点列表上的标签 = 用该标签筛选，筛选项回填到工具条，可一键清空
              setTagFilter(tagId);
              setActiveTab('all');
              setCurrentPage(1);
            }}
          />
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

      <PipelineGroupPermissionDrawer
        key={permissionPipeline?.id ?? 'none-pipeline'}
        groupId={null}
        pipeline={permissionPipeline}
        configs={pipelinePermissionConfigs}
        groupConfigs={permissionConfigs}
        onClose={() => setPermissionPipeline(null)}
        onSave={(subjectId, config) => {
          setPipelinePermissionConfigs((prev) => ({ ...prev, [subjectId]: config }));
          setPermissionPipeline(null);
        }}
      />

      <PipelineGroupPermissionDrawer
        key={permissionGroupId ?? 'none'}
        groupId={permissionGroupId}
        configs={permissionConfigs}
        onClose={() => setPermissionGroupId(null)}
        onSave={(groupId, config) => {
          setPermissionConfigs((prev) => ({ ...prev, [groupId]: config }));
          setPermissionGroupId(null);
        }}
      />
    </div>
  );
}
