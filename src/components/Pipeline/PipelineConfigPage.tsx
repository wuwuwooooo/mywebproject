import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Popover,
  Segmented,
  Select,
  Tooltip,
  Modal,
} from 'antd';
import {
  ApartmentOutlined,
  ArrowLeftOutlined,
  CodeOutlined,
  InfoCircleOutlined,
  LockOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { AiSparkIcon } from '../Shared/AiSparkIcon';
import {
  DEFAULT_YAML_PIPELINE_TEMPLATE,
  type PipelineConfigMode,
  type PipelineItem,
  type PipelinePostCall,
} from '../../data/mockPipelines';
import { DEFAULT_PIPELINE_ADVANCED_CONFIG } from '../../data/mockPipelineAdvancedConfig';
import { findPipelineTemplate } from '../../data/mockPipelineTemplates';
import {
  NotifyConfigGroup,
  RuntimeConfigGroup,
  TemplateSyncGroup,
  TriggerConfigGroup,
  TriggerScheduleGroup,
} from './PipelineAdvancedConfigPanel';
import { DEFAULT_PIPELINE_GLOBAL_VARIABLES } from '../../data/mockPipelineGlobalVariables';
import type { AiPipelineBlueprint } from '../../utils/aiPipelineGenerator';
import {
  parsePipelineName,
  parseSourceInfoFromYaml,
  parseStagesFromYaml,
} from '../../utils/pipelineYamlUtils';
import { validatePipelineYaml } from '../../utils/pipelineYamlValidator';
import {
  readVariablesFromYaml,
  writeVariablesToYaml,
} from '../../utils/pipelineVariablesYaml';
import {
  FULL_CONFIG_SECTIONS,
  mergeFullConfigIntoYaml,
  readMetaFromYaml,
  readNotifyRulesFromYaml,
  readRuntimeFromYaml,
} from '../../utils/pipelineFullConfigYaml';
import {
  checkSwitchToVisual,
  diffDefaultsAddedByCanvas,
} from '../../utils/pipelineModeSwitch';
import {
  createPipelineAssistantSession,
  createPipelineAssistantSessionForCreate,
  createPipelineMessageId,
  type PipelineAiAssistantSession,
} from '../../data/pipelineAiAssistantSession';
import type { PipelineAssistantMessage } from '../../data/pipelineAiAssistantSession';
import type { PipeAiPipelineFixRequest } from '../../data/pipeAiNavigation';
import { applyAiPipelineModificationAsync } from '../../utils/aiPipelineModifier';
import { PipelineYamlEditor } from './PipelineYamlEditor';
import { PipelinePluginPanel } from './PipelinePluginPanel';
import type { PipelinePluginCatalogItem } from '../../data/mockPipelinePluginCatalog';
import { parse, stringify } from 'yaml';
import { PipelineGlobalVariables } from './PipelineGlobalVariables';
import { PipelineRunModal } from './PipelineRunModal';
import type { RunConfirmPayload } from './PipelineRunModal';
import { PipelineVisualPlaceholder } from './PipelineVisualPlaceholder';
import type { OrchestrationStage } from '../../data/mockPipelineOrchestration';
import type { PipelineCreateSeed } from '../../data/pipelineCreateSeed';
import {
  createDefaultTriggerConfig,
  type PipelineSource,
} from '../../data/mockPipelineSources';
import {
  buildOrchestrationFromStages,
  buildYamlFromOrchestration,
  mergeOrchestrationIntoYaml,
  parseOrchestrationFromYaml,
  parsePostCallsFromYaml,
  toStageSummaries,
} from '../../utils/pipelineOrchestrationYaml';
import { findRancherClusterBlockReason } from '../../utils/rancherDeployUtils';
import { PipelineAiAssistantPage } from './PipelineAiAssistantPage';
import { PipelineVersionHistory } from './PipelineVersionHistory';
import { PipelineSourcePanel } from './PipelineSourcePanel';
import { buildSourcesDoc, parseSourcesFromYaml } from '../../utils/pipelineSourcesYaml';
import { SecurityTag } from '../Shared/SecurityTag';
import { TagSelect } from '../Shared/TagSelect';
import {
  SECURITY_LEVELS,
  isStrictlyHigherThan,
} from '../../utils/securityClassification';
import { PIPELINE_GROUPS } from '../../data/mockPipelineGroups';
import { PipeDrawer } from '../Shared/PipeDrawer';

type ConfigTab = 'basic' | 'parameters' | 'orchestration' | 'trigger' | 'notify';
type ConfigView = 'config' | 'assistant' | 'versions';

/**
 * 五个页签，按「用户要完成的事」切分：
 * - 基础配置：这条流水线是什么（名称 / 分组 / 密级）
 * - 参数设计：跑之前要先定哪些变量
 * - 流程编排：跑起来具体做什么
 * - 触发与运行：什么时候跑、跑的时候受什么约束（触发方式 / 并发 / 超时）
 * - 通知及高级配置：跑完怎么告诉人，以及模板同步这类平台侧策略
 *
 * 「参数设计」保持独立页签：它是一张全宽多维表格，与画布上下摞在一起时两边都伸不开
 * （参数多要滚、画布矮到看不见泳道），拆开各自都能吃满高度。
 *
 * 配置方式（图形化 / YAML）的切换器在**视图栏右端**，不在页签行里：
 * 图形化能配的每一项在 YAML 中都有对应段（含基础信息、触发运行、通知、后置调用），
 * 所以它决定的是「这五个页签出不出来」，而不是「流程编排页长什么样」。
 * 切到 YAML 后页签整体让位，整页交给一份脚本。
 */
const CONFIG_TABS: { key: ConfigTab; label: string }[] = [
  { key: 'basic', label: '基础配置' },
  { key: 'parameters', label: '参数设计' },
  { key: 'orchestration', label: '流程编排' },
  { key: 'trigger', label: '触发与运行' },
  { key: 'notify', label: '通知及高级配置' },
];

/** 仅保存的快捷键：菜单提示要跟着平台走，否则 Windows 用户会照着 ⌘ 去按 */
const SAVE_SHORTCUT_LABEL =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent)
    ? '⌘S'
    : 'Ctrl+S';

interface PipelineConfigPageProps {
  pipeline?: PipelineItem;
  configMode: PipelineConfigMode;
  aiCreateMode?: boolean;
  autoOpenAssistant?: boolean;
  /** 来自「帮我修复」的修复上下文：进入即按步骤发起一轮修复 */
  fixRequest?: PipeAiPipelineFixRequest;
  /** 修复轮执行完后清理父级请求，避免重复触发 */
  onFixRequestConsumed?: () => void;
  /** 从运行详情页「使用配置 vN」跳转过来时，进入即打开版本记录并定位到该版本 */
  initialVersionsView?: { versionLabel?: string };
  /** 创建入口带来的初始状态（空白 / 模板 / 导入），仅新建时传 */
  createSeed?: PipelineCreateSeed;
  /**
   * 仓库级流水线：进入编排时当前代码库已经确定。
   * - 源的初始值就是这个代码库（新建也直接立好源卡），源阶段只读，不能添加 / 删除 / 更换；
   * - 不再打开「编辑源信息」抽屉。
   * 其余编排能力（参数 / 触发与运行 / 通知 / 阶段与任务 / 后置调用 / 版本记录）与平台级流水线一致。
   */
  repoScope?: { repoName: string; defaultBranch: string; space?: string };
  onBack: () => void;
  onSave: (updates: Partial<PipelineItem>, options?: { silent?: boolean }) => void;
}

/**
 * YAML 方式下，把选中的插件作为一段 job 追加到最后一个阶段。
 *
 * 图形化方式走的是「选中插件 → 建任务 → 填表单」；YAML 方式没有画布，
 * 只能落成脚本文本，因此直接用插件目录里维护的 yamlExample。
 * 追加而不是覆盖：使用者的既有流程不该被一次「加任务」冲掉。
 */
function appendPluginSnippetToYaml(yamlText: string, plugin: PipelinePluginCatalogItem): string {
  let doc: Record<string, unknown>;
  try {
    const parsed = parse(yamlText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return yamlText;
    doc = parsed as Record<string, unknown>;
  } catch {
    return yamlText;
  }

  const stages = doc.stages;
  if (!stages || typeof stages !== 'object' || Array.isArray(stages)) return yamlText;

  const stageKeys = Object.keys(stages as Record<string, unknown>);
  if (stageKeys.length === 0) return yamlText;

  const lastStageKey = stageKeys[stageKeys.length - 1];
  const lastStage = (stages as Record<string, Record<string, unknown>>)[lastStageKey];
  const jobs = (lastStage.jobs ?? {}) as Record<string, unknown>;

  // yamlExample 形如「jobKey:\n  plugin: X\n  name: Y」，解析成 job 对象再合并
  let snippet: Record<string, unknown> = {};
  try {
    const parsedSnippet = parse(plugin.yamlExample);
    if (parsedSnippet && typeof parsedSnippet === 'object') {
      snippet = parsedSnippet as Record<string, unknown>;
    }
  } catch {
    return yamlText;
  }

  lastStage.jobs = { ...jobs, ...snippet };
  return stringify(doc, { indent: 2, lineWidth: 0 });
}

/**
 * 初始 YAML。
 *
 * 编辑既有流水线：有 yamlContent 直接用；没有则按真实阶段 + 代码源反推，
 * 避免图形化画布与 YAML 各说一套（YAML 里出现模板里的假源）。
 *
 * 新建流水线：一律按创建入口带来的画布状态生成，**不套用带演示源的默认模板** ——
 * 从零新建却一打开 YAML 就看到 osc-npm/npm，会让人以为已经绑了别人的代码库。
 * 注意也不能走「按 pipeline.sourceRepo 反推」那条路：新建流水线的 sourceRepo 是占位符
 * `-`（truthy），会生成 `sources: { "-": { repo: "-" } }` 这种脏数据。
 */
function buildInitialYaml(pipeline?: PipelineItem, createSeed?: PipelineCreateSeed): string {
  if (createSeed?.yamlContent) return createSeed.yamlContent;

  if (createSeed) {
    return buildYamlFromOrchestration(createSeed.stages, { pipelineName: pipeline?.name });
  }

  if (!pipeline) return DEFAULT_YAML_PIPELINE_TEMPLATE;
  if (pipeline.yamlContent) return pipeline.yamlContent;

  const stages = buildOrchestrationFromStages(pipeline.stages);
  if (stages.length === 0) return DEFAULT_YAML_PIPELINE_TEMPLATE;

  return buildYamlFromOrchestration(stages, {
    pipelineName: pipeline.name,
    postCalls: pipeline.postCalls,
    sources: pipeline.sourceRepo
      ? {
          [pipeline.sourceRepo]: {
            repo: pipeline.sourceRepo,
            branch: pipeline.sourceBranch ?? 'master',
          },
        }
      : undefined,
  });
}

/**
 * 初始源列表。
 * 优先级：YAML 的 sources 段（图形化 / YAML 双形态保存下来的真实结构）→
 * 流水线自身的代码库信息 → 一个空源位（新建时画布左侧不留空）。
 *
 * 新建流水线的 sourceRepo 是占位符 `-`，必须先排掉，
 * 否则画布上会立一个名叫「-」的源卡，用户以为代码库已经绑好了。
 */
function buildInitialSources(
  pipeline: PipelineItem | undefined,
  yamlText: string,
  repoSource?: { repoName: string; defaultBranch: string; space?: string },
): PipelineSource[] {
  const fromYaml = parseSourcesFromYaml(yamlText);
  if (fromYaml.length > 0) return fromYaml;

  /* 仓库级流水线：源就是当前代码库，新建时也要直接立好这张卡（只读） */
  if (repoSource) {
    return [
      {
        id: `source-${repoSource.repoName}`,
        order: 1,
        kind: 'code',
        displayName: repoSource.repoName,
        space: repoSource.space,
        refKey: repoSource.repoName,
        defaultBranch: repoSource.defaultBranch,
        trigger: createDefaultTriggerConfig(false),
        workspaceId: repoSource.repoName,
        workspaceDir: './',
      },
    ];
  }

  const repo = pipeline?.sourceRepo;
  if (repo && repo !== '-') {
    return [
      {
        id: `source-${repo}`,
        order: 1,
        kind: 'code',
        displayName: repo,
        space: pipeline.groupName,
        refKey: repo,
        defaultBranch: pipeline.sourceBranch ?? 'master',
        trigger: createDefaultTriggerConfig(false),
        workspaceId: repo,
        workspaceDir: './',
      },
    ];
  }

  return [
    {
      id: 'source-1',
      order: 1,
      kind: 'code',
      displayName: '',
      refKey: '',
      defaultBranch: 'master',
      trigger: createDefaultTriggerConfig(false),
      workspaceId: '',
      workspaceDir: './',
    },
  ];
}

export function PipelineConfigPage({
  pipeline,
  configMode: initialMode,
  aiCreateMode,
  autoOpenAssistant,
  fixRequest,
  onFixRequestConsumed,
  initialVersionsView,
  createSeed,
  repoScope,
  onBack,
  onSave,
}: PipelineConfigPageProps) {
  /**
   * 编排形态（图形可视化 / YAML）可随时切换。
   * 初始形态仍由创建入口决定，但进入编辑页后用户能在两种形态间互转。
   */
  const [orchestrationMode, setOrchestrationMode] = useState<PipelineConfigMode>(initialMode);
  /**
   * modal / message 一律用 hook 版。
   * 静态 Modal.xxx / message.xxx 读不到 ConfigProvider 主题，会告警；
   * 静态 message 还会因为拿不到 App 上下文，在某些时机静默不弹出。
   */
  const [modal, modalContextHolder] = Modal.useModal();
  const { message } = App.useApp();
  const [activeTab, setActiveTab] = useState<ConfigTab>(
    aiCreateMode ? 'orchestration' : 'orchestration',
  );
  const [view, setView] = useState<ConfigView>(
    initialVersionsView ? 'versions' : autoOpenAssistant ? 'assistant' : 'config',
  );
  const [yamlText, setYamlText] = useState(() => buildInitialYaml(pipeline, createSeed));
  const [pluginPanelOpen, setPluginPanelOpen] = useState(false);
  const [sourceDrawerOpen, setSourceDrawerOpen] = useState(false);
  const [createFlowDone, setCreateFlowDone] = useState(false);
  const [assistantSession, setAssistantSession] = useState<PipelineAiAssistantSession>(() =>
    aiCreateMode ? createPipelineAssistantSessionForCreate() : createPipelineAssistantSession(
      buildInitialYaml(pipeline, createSeed),
    ),
  );
  const [basicForm] = Form.useForm();
  const [advancedForm] = Form.useForm();
  /** 「模板变更时自动同步」开关，仅用于联动提示文案 */
  const [templateAutoSync, setTemplateAutoSync] = useState(false);
  const [globalVariables, setGlobalVariables] = useState(
    () => pipeline?.globalVariables ?? DEFAULT_PIPELINE_GLOBAL_VARIABLES,
  );
  /** 「保存并运行」的运行参数确认弹窗 */
  const [runModalOpen, setRunModalOpen] = useState(false);
  /**
   * 编排画布状态（图形化的唯一数据源，保存时生成 YAML）。
   *
   * 三个来源：
   * - 编辑既有流水线：用其真实阶段反推；
   * - 新建（空白 / 模板 / 导入）：用创建入口带来的 seed；
   * - 兜底：一个空阶段，让画布上有可落任务的位置。
   * 都不再塞演示编排 —— 用户要的是「从 0 开始」，凭空出现两条阶段会让人以为是自己的配置。
   */
  const [orchestrationStages, setOrchestrationStages] = useState<OrchestrationStage[]>(() => {
    if (createSeed) return createSeed.stages;
    /*
     * 优先按 yamlContent 反推画布，而不是按 pipeline.stages 摘要。
     *
     * 摘要只有 id / name / jobs 三项，阶段级的编排方式、审批、以及本次新增的
     * 阶段参数 / 触发策略 / 运行策略都不在里面 —— 拿它初始化，等于「保存过的东西
     * 再打开就没了」，而这些配置在 YAML 里明明都写着。
     * yamlContent 缺失或解析不出阶段时，才退回摘要。
     */
    const fromYaml = pipeline?.yamlContent ? parseOrchestrationFromYaml(pipeline.yamlContent) : [];
    if (fromYaml.length > 0) return fromYaml;

    const fromPipeline = pipeline ? buildOrchestrationFromStages(pipeline.stages) : [];
    return fromPipeline.length > 0
      ? fromPipeline
      : [{ id: 'stage-1', name: '阶段 1', mode: 'serial', tasks: [] }];
  });
  /** 画布有未保存改动（保存后复位） */
  const [orchestrationDirty, setOrchestrationDirty] = useState(false);
  /**
   * 表单侧改动标脏。
   *
   * 已核对 @rc-component/form（rc-field-form）实现：onValuesChange 只在 updateValue
   * ——也就是用户输入——里调用；setFieldsValue 走的是 notifyObservers + notifyWatch，
   * **不会**回触发 onValuesChange。
   * 所以载入流水线数据、YAML 转图形化时回填表单、AI 生成后回写名称都不会误标脏，
   * 不需要额外的「程序化回填」闸门。升级 antd 时若这条行为变了，需要重新确认。
   */
  const markDirtyFromForm = useCallback(() => {
    setOrchestrationDirty(true);
  }, []);
  /** 参数设计改动标脏：该组件不走 Form，得单独接管 */
  const handleGlobalVariablesChange = useCallback((next: typeof globalVariables) => {
    setGlobalVariables(next);
    setOrchestrationDirty(true);
  }, []);
  /**
   * 后置调用：流水线末端向外发起的接口调用。
   * 与「通知配置」分开管 —— 通知发给⼈，后置调用交给系统，配置对象与时机都不同。
   */
  const [postCalls, setPostCalls] = useState<PipelinePostCall[]>(() => pipeline?.postCalls ?? []);
  /** 画布上点开的源（决定源配置抽屉定位到哪个源） */
  const [sourceDrawerSourceId, setSourceDrawerSourceId] = useState<string | undefined>(undefined);
  /**
   * 画布源：源阶段下可并行挂多个源。
   * 初始值取 YAML 的 sources 段（与画布 / YAML 三处同源），保存时再写回 YAML。
   */
  const [sources, setSources] = useState<PipelineSource[]>(() =>
    buildInitialSources(pipeline, buildInitialYaml(pipeline, createSeed), repoScope),
  );
  /**
   * 本流水线引用的模板（模板同步配置里展示模板名称、版本与最近下发时间）。
   * 未引用时为空 —— 模板同步开关随之置灰，避免出现「开关能开但没有任何模板下发」。
   */
  const pipelineTemplate = useMemo(
    () => findPipelineTemplate(pipeline?.advancedConfig?.templateId),
    [pipeline],
  );

  const isYamlMode = orchestrationMode === 'yaml';

  /**
   * 表单回填。
   * 两个 Form 在内容区常驻挂载（按页签 hidden），useEffect 在挂载提交后执行，
   * 因此这里可以直接写入；用 ref 保证同一条流水线只初始化一次，避免覆盖用户未保存的输入。
   */
  const lastInitedPipeline = useRef<PipelineItem | undefined>(undefined);

  useEffect(() => {
    if (lastInitedPipeline.current === pipeline) return;
    lastInitedPipeline.current = pipeline;

    if (pipeline) {
      // 0904迭代：密级默认值继承分组密级
      const groupClass = PIPELINE_GROUPS.find((g) => g.id === pipeline.groupId)?.securityClassification ?? 'jimi';
      basicForm.setFieldsValue({
        name: pipeline.name,
        groupName: pipeline.groupName,
        tags: pipeline.tags,
        securityClassification: pipeline.securityClassification ?? groupClass,
        confidentialityPeriod: pipeline.confidentialityPeriod,
      });
      if (pipeline.yamlContent) setYamlText(pipeline.yamlContent);
      if (pipeline.globalVariables) setGlobalVariables(pipeline.globalVariables);
    } else {
      basicForm.setFieldsValue({ confidentialityPeriod: undefined });
    }

    const advanced = pipeline?.advancedConfig ?? DEFAULT_PIPELINE_ADVANCED_CONFIG;
    /**
     * templateAutoSync 随「模板同步配置」一起回到「通知及高级配置」页签，
     * 因此回填目标改回 advancedForm —— 与保存时的取值来源（advancedValues）保持一致。
     */
    advancedForm.setFieldsValue(advanced);
    setTemplateAutoSync(!!advanced.templateAutoSync);
  }, [pipeline, basicForm, advancedForm]);

  /**
   * 创建入口带进来的初始状态。
   * - 基础信息里先把名称填好（模板名 / 导入文件名 / 未命名），用户只需确认；
   * - 模板与导入给一条一次性提示，说明「画布上的内容从哪来」，
   *   否则一进来就有几个阶段，人会怀疑是不是串了别人的配置。
   * - 画布标脏：内容尚未保存过，页头「有未保存的改动」应如实亮起。
   */
  const seedAppliedRef = useRef(false);
  useEffect(() => {
    if (!createSeed || seedAppliedRef.current) return;
    seedAppliedRef.current = true;

    if (pipeline?.name) {
      basicForm.setFieldsValue({ name: pipeline.name });
    }
    setOrchestrationDirty(true);

    if (createSeed.kind === 'template' && createSeed.templateName) {
      message.success(
        `已按模板「${createSeed.templateName}」预置 ${createSeed.stages.length} 个阶段，可在画布上调整后保存`,
      );
    } else if (createSeed.kind === 'import') {
      message.success(
        createSeed.stages.length > 0
          ? `配置已导入，识别到 ${createSeed.stages.length} 个阶段，确认无误后保存`
          : '配置已导入，但未识别到阶段，请在画布或 YAML 中补充',
      );
    }
  }, [createSeed, pipeline, basicForm, message]);

  // 来自「帮我修复」：进入编辑态 AI 助手后，按修改步骤自动发起一轮修复（仅改编辑器缓冲区，未保存）
  const fixRanRef = useRef(false);
  useEffect(() => {
    if (!fixRequest || fixRanRef.current) return;
    fixRanRef.current = true;

    (async () => {
      const yamlBefore = yamlText;
      const configChanges = fixRequest.fixPlan.changes.filter((c) => c.category !== 'credential');
      const credentialChanges = fixRequest.fixPlan.changes.filter((c) => c.category === 'credential');
      const prompt =
        configChanges.length > 0
          ? configChanges.map((c) => `${c.field}：${c.before} → ${c.after}`).join('；')
          : '按失败分析调整流水线配置';

      const pipelineName = fixRequest.pipeline.name;
      const runNumber = fixRequest.runResult.runNumber;
      const scenarioLabel = fixRequest.analysis.scenarioLabel;

      const steps: string[] = [];
      const result = await applyAiPipelineModificationAsync(
        prompt,
        yamlBefore,
        (_idx, stepMsg) => {
          if (!steps.includes(stepMsg)) steps.push(stepMsg);
        },
      );

      const newMessages: PipelineAssistantMessage[] = [
        ...assistantSession.messages,
        {
          id: createPipelineMessageId(),
          role: 'assistant',
          kind: 'success',
          content: `基于「${pipelineName}」#${runNumber}（${scenarioLabel}）运行日志，失败原因已定位：\n${fixRequest.analysis.rootCause}\n\n我可以对构建任务做如下修改（仅写入编辑器缓冲区，尚未保存）：`,
        },
        {
          id: createPipelineMessageId(),
          role: 'assistant',
          kind: 'success',
          content: result.summary,
          changes: result.changes,
          previewYaml: result.yamlContent,
          baseYaml: yamlBefore,
          steps: steps.length > 0 ? steps : undefined,
        },
      ];

      if (credentialChanges.length > 0) {
        newMessages.push({
          id: createPipelineMessageId(),
          role: 'assistant',
          kind: 'success',
          content: `以下凭证类变更需你人工去凭证页处理，无法自动修改：\n${credentialChanges
            .map((c) => `- ${c.field}：${c.before} → ${c.after}`)
            .join('\n')}`,
        });
      }

      setAssistantSession((prev) => ({ ...prev, messages: newMessages }));
      setYamlText(result.yamlContent);
      onFixRequestConsumed?.();
    })();
  }, [fixRequest, yamlText, assistantSession.messages, setAssistantSession, setYamlText, onFixRequestConsumed]);

  const displayName = useMemo(() => {
    if (isYamlMode) {
      return parsePipelineName(yamlText) ?? pipeline?.name ?? '流水线名称';
    }
    return pipeline?.name ?? '流水线名称';
  }, [isYamlMode, yamlText, pipeline]);

  const validationErrors = useMemo(() => validatePipelineYaml(yamlText), [yamlText]);
  const hasAssistantHistory = assistantSession.messages.length > 1;

  /**
   * 切换配置方式：双向同步 + 切换前告知。
   *
   * 配置方式管辖**整页配置**，不是只管编排页：图形化能填的每一项（基础信息、
   * 参数、代码源与事件触发、触发与运行、通知、阶段与任务、后置调用），YAML 里
   * 都有对应写法。所以切换时不是「只搬 stages」，而是把两侧配置整体对齐。
   *
   * 图形化 → YAML：
   *   写 stages / postCalls / variables / sources / x-pipe-meta / x-pipe-trigger /
   *   x-pipe-notify 七段，并补上画布隐含的默认声明（executionMode、approval、
   *   plugin 兜底等），这些是用户没写过但会出现在 YAML 里的内容，必须提前说明，
   *   否则会以为是系统改错了。
   *
   * YAML → 图形化：
   *   1) YAML 校验不通过 → 直接阻断，不允许切换（错误定位留在编辑器里）；
   *   2) 校验通过但存在画布承载不了的内容 → 弹确认框逐条列出，用户确认后才
   *      清除这些内容并转为图形化；
   *   3) 一切正常 → 静默转换，只提示「已调整」。
   */
  const handleModeChange = useCallback(
    (next: PipelineConfigMode) => {
      if (next === orchestrationMode) return;

      if (next === 'yaml') {
        const basicValues = basicForm.getFieldsValue();
        const advancedValues = advancedForm.getFieldsValue(true);
        // 先把参数写进 YAML，再合并画布结构（合并会保留已有 variables 段）
        const withVariables = writeVariablesToYaml(yamlText, globalVariables);
        const withStages = mergeOrchestrationIntoYaml(withVariables, orchestrationStages, {
          pipelineName: basicValues.name ?? pipeline?.name,
          postCalls,
          sources: buildSourcesDoc(sources),
        });
        // 表单侧的其余三块（基础信息 / 触发与运行 / 通知）同样落进同一份脚本
        const nextYaml = mergeFullConfigIntoYaml(withStages, {
          meta: {
            groupName: basicValues.groupName,
            tags: basicValues.tags,
            securityClassification: basicValues.securityClassification,
            confidentialityPeriod: basicValues.confidentialityPeriod,
          },
          runtime: {
            cron: advancedValues.cron,
            webhookUrl: advancedValues.webhookUrl,
            concurrency: advancedValues.concurrency,
            timeoutMinutes: advancedValues.timeoutMinutes,
          },
          notify: advancedValues.notifyRules ?? [],
        });
        const defaults = diffDefaultsAddedByCanvas(orchestrationStages);
        setYamlText(nextYaml);
        setOrchestrationMode('yaml');

        if (defaults.length > 0) {
          modal.info({
            title: '已切换为 YAML，并补充了默认配置声明',
            width: 560,
            content: (
              <div className="pipeline-config__switch-modal">
                <p className="pipeline-config__switch-modal-lead">
                  以下内容由画布状态自动补全，此前未在 YAML 中显式声明：
                </p>
                <ul className="pipeline-config__switch-modal-list">
                  {defaults.map((item) => (
                    <li key={item.path}>
                      <code>{item.path}</code>
                      <span>{item.statement}</span>
                    </li>
                  ))}
                </ul>
                <p className="pipeline-config__switch-modal-note">
                  图形化里的全部配置（基础信息 / 参数 / 代码源 / 触发与运行 / 通知 / 阶段与任务 / 后置调用）
                  已写入同一份脚本，可直接编辑；切回图形化时会重新解析回表单与画布。
                </p>
              </div>
            ),
            okText: '知道了',
          });
        } else {
          message.success('已把图形化的全部配置写入 YAML');
        }
        return;
      }

      // ── YAML → 图形化 ──
      // 1) 格式校验不通过：阻断，不允许切换
      if (validationErrors.length > 0) {
        modal.error({
          title: '无法切换为图形化',
          width: 560,
          content: (
            <div className="pipeline-config__switch-modal">
              <p className="pipeline-config__switch-modal-lead">
                当前 YAML 存在 {validationErrors.length} 处格式问题，请先修正后再切换：
              </p>
              <ul className="pipeline-config__switch-modal-list">
                {validationErrors.slice(0, 8).map((err, index) => (
                  <li key={`${err.line}-${index}`}>
                    <code>第 {err.line} 行</code>
                    <span>{err.message}</span>
                  </li>
                ))}
              </ul>
              {validationErrors.length > 8 && (
                <p className="pipeline-config__switch-modal-note">
                  另有 {validationErrors.length - 8} 处问题，详见编辑器下方错误列表。
                </p>
              )}
            </div>
          ),
          okText: '返回修正',
        });
        return;
      }

      const parsed = parseOrchestrationFromYaml(yamlText);
      const check = checkSwitchToVisual(yamlText, parsed, validationErrors, globalVariables);
      const hasLosses = check.losses.length > 0;
      const hasParamIssues = check.parameterIssues.length > 0;

      /** 真正执行转换 */
      const applyConversion = () => {
        const sourceYaml = check.sanitizedYaml ?? yamlText;
        const nextStages = parseOrchestrationFromYaml(sourceYaml);
        setOrchestrationStages(nextStages);
        const parsedPostCalls = parsePostCallsFromYaml(sourceYaml);
        if (parsedPostCalls) setPostCalls(parsedPostCalls);
        // 源同样按 YAML 回填：sources 段是图形化源阶段的唯一数据来源
        const parsedSources = parseSourcesFromYaml(sourceYaml);
        if (parsedSources.length > 0) setSources(parsedSources);
        setYamlText(sourceYaml);

        // 参数从 YAML 回填表单，保证双向同步
        const restored = readVariablesFromYaml(sourceYaml);
        if (restored.length > 0) setGlobalVariables(restored);

        // 基础信息 / 触发与运行 / 通知：脚本里写了的就回填，没写的保持表单原值
        // （回填走 setFieldsValue，不回触发 onValuesChange，因此不会误标脏）
        const meta = readMetaFromYaml(sourceYaml);
        if (meta) {
          basicForm.setFieldsValue({
            ...(meta.groupName ? { groupName: meta.groupName } : {}),
            ...(meta.tags ? { tags: meta.tags } : {}),
            ...(meta.securityClassification
              ? { securityClassification: meta.securityClassification }
              : {}),
            ...(meta.confidentialityPeriod !== undefined
              ? { confidentialityPeriod: meta.confidentialityPeriod }
              : {}),
          });
        }
        const runtime = readRuntimeFromYaml(sourceYaml);
        if (runtime) {
          advancedForm.setFieldsValue({
            ...(runtime.cron !== undefined ? { cron: runtime.cron } : {}),
            ...(runtime.webhookUrl !== undefined ? { webhookUrl: runtime.webhookUrl } : {}),
            ...(runtime.concurrency !== undefined ? { concurrency: runtime.concurrency } : {}),
            ...(runtime.timeoutMinutes !== undefined
              ? { timeoutMinutes: runtime.timeoutMinutes }
              : {}),
          });
        }
        const notifyRules = readNotifyRulesFromYaml(sourceYaml);
        if (notifyRules) advancedForm.setFieldsValue({ notifyRules });

        setOrchestrationMode('visual');
        message.success('已把 YAML 中的配置回填到图形化各页签');
      };

      // 2) 有画布承载不了的内容：逐条列出，用户确认后才丢弃
      if (hasLosses || hasParamIssues) {
        modal.confirm({
          title: '部分 YAML 配置无法在图形化中呈现',
          width: 620,
          okText: '确认转换并丢弃这些配置',
          okButtonProps: { danger: true },
          cancelText: '留在 YAML',
          content: (
            <div className="pipeline-config__switch-modal">
              <p className="pipeline-config__switch-modal-lead">
                转为图形化后，下列内容将无法保留。确认后它们会从配置中移除：
              </p>
              <ul className="pipeline-config__switch-modal-list">
                {check.losses.map((loss, index) => (
                  <li key={`loss-${index}`}>
                    <code>{loss.location}</code>
                    <span>
                      {loss.detail}——{loss.reason}
                    </span>
                  </li>
                ))}
                {check.parameterIssues.map((issue, index) => (
                  <li key={`param-${index}`}>
                    <code>参数 {issue.name}</code>
                    <span>{issue.message}</span>
                  </li>
                ))}
              </ul>
              <p className="pipeline-config__switch-modal-note">
                建议先留在 YAML 里把这些内容调整为本平台插件，或确认它们确实可以丢弃。
              </p>
            </div>
          ),
          onOk: applyConversion,
        });
        return;
      }

      // 3) 无损失：直接转
      applyConversion();
    },
    [
      orchestrationMode,
      yamlText,
      orchestrationStages,
      postCalls,
      sources,
      basicForm,
      advancedForm,
      pipeline?.name,
      globalVariables,
      validationErrors,
    ],
  );

  /**
   * 保存；返回是否真的存下去了。
   *
   * 返回值的用处只有一处：`保存并运行` 不能在校验没过的时候照样弹运行确认框——
   * 那会让人以为已经保存了，实际什么都没写。
   */
  const handleSave = useCallback((options?: { silent?: boolean }): boolean => {
    if (isYamlMode && validationErrors.length > 0) {
      message.error('保存失败！请调整流水线配置');
      return false;
    }
    /*
     * 1218迭代：画布里放了 Rancher 部署任务、但当前编排人在 Rancher 上一个集群都看不到时，
     * 这条流水线存下去也跑不起来（执行时按凭证托管身份找不到集群）。
     * 集群候选是平台按登录身份实时拉的，不是画布上的可编辑数据，所以要在这里拦，
     * 而不是留给任务面板做必填校验 —— 那种校验能通过（值本身是空，但不会报「没有候选」）。
     */
    const rancherBlockReason =
      !isYamlMode ? findRancherClusterBlockReason(orchestrationStages) : undefined;
    if (rancherBlockReason) {
      message.error(rancherBlockReason);
      return false;
    }
    const basicValues = basicForm.getFieldsValue();
    /**
     * 必须取 `true`（含未注册字段）。
     *
     * 通知在收起态只渲染开关，名称 / 场景 / 对象 / 内容这些字段根本没挂载，
     * 而 getFieldsValue() 默认只返回**已注册**字段 —— 于是「没展开过的那条通知」
     * 保存后名称与场景全丢，回来变成「未设／通知 N」。
     * 传 true 读取整个 store（含 Form.List add 时写入的整条对象），才是配置的真实状态。
     */
    const advancedValues = advancedForm.getFieldsValue(true);

    /*
     * 参数双向同步的两个落点：
     * - 图形化：参数表单是数据源，保存时先写进 YAML 的 variables 段，再合并画布结构；
     * - YAML：YAML 是数据源，回读成参数列表，保证「保存并运行」拿到的是脚本里的值。
     * 顺序不能反：mergeOrchestrationIntoYaml 只是保留已有 variables 段、不会写入，
     * 因此必须先把参数写进去，再做画布合并。
     */
    const effectiveVariables = isYamlMode
      ? readVariablesFromYaml(yamlText)
      : globalVariables;

    /**
     * YAML 模式：脚本是唯一数据源，基础信息 / 触发与运行 / 通知一律从脚本回读，
     * 不能继续用表单里的值 —— 否则用户在 YAML 中改了密级或通知，保存后又被旧的
     * 表单值盖回去，等于「改了不生效」。
     */
    const yamlMeta = isYamlMode ? readMetaFromYaml(yamlText) : undefined;
    const yamlRuntime = isYamlMode ? readRuntimeFromYaml(yamlText) : undefined;
    /** 脚本里没写 `x-pipe-notify` 段时返回 undefined：视为「这份 YAML 不管通知」，保留原值 */
    const yamlNotify = isYamlMode ? readNotifyRulesFromYaml(yamlText) : undefined;

    // 图形化模式：表单与画布是唯一数据源，保存时把整套配置写回同一份 YAML，
    // 这样切到 YAML 视图时看到的就是图形化里的当前状态
    const visualYaml =
      !isYamlMode
        ? mergeFullConfigIntoYaml(
            mergeOrchestrationIntoYaml(
              writeVariablesToYaml(yamlText, globalVariables),
              orchestrationStages,
              {
                pipelineName: basicValues.name,
                postCalls,
                sources: buildSourcesDoc(sources),
              },
            ),
            {
              meta: {
                groupName: basicValues.groupName,
                tags: basicValues.tags,
                securityClassification: basicValues.securityClassification,
                confidentialityPeriod: basicValues.confidentialityPeriod,
              },
              runtime: {
                cron: advancedValues.cron,
                webhookUrl: advancedValues.webhookUrl,
                concurrency: advancedValues.concurrency,
                timeoutMinutes: advancedValues.timeoutMinutes,
              },
              notify: advancedValues.notifyRules ?? [],
            },
          )
        : yamlText;

    if (!isYamlMode) {
      setYamlText(visualYaml);
    } else if (effectiveVariables.length > 0) {
      // YAML 模式下在脚本里改了参数，回到图形化时应看到改后的结果
      setGlobalVariables(effectiveVariables);
    }
    setOrchestrationDirty(false);

    onSave({
      configMode: orchestrationMode,
      name: isYamlMode ? (parsePipelineName(yamlText) ?? basicValues.name) : basicValues.name,
      groupName: yamlMeta?.groupName ?? basicValues.groupName,
      tags: yamlMeta?.tags ?? basicValues.tags,
      securityClassification: yamlMeta?.securityClassification ?? basicValues.securityClassification,
      confidentialityPeriod:
        yamlMeta?.confidentialityPeriod !== undefined
          ? yamlMeta.confidentialityPeriod
          : basicValues.confidentialityPeriod,
      // templateAutoSync 随「模板同步配置」回到本页签，取值来源改回 advancedValues
      advancedConfig: {
        ...DEFAULT_PIPELINE_ADVANCED_CONFIG,
        ...advancedValues,
        ...(yamlRuntime?.cron !== undefined ? { cron: yamlRuntime.cron } : {}),
        ...(yamlRuntime?.webhookUrl !== undefined ? { webhookUrl: yamlRuntime.webhookUrl } : {}),
        ...(yamlRuntime?.concurrency !== undefined ? { concurrency: yamlRuntime.concurrency } : {}),
        ...(yamlRuntime?.timeoutMinutes !== undefined
          ? { timeoutMinutes: yamlRuntime.timeoutMinutes }
          : {}),
        ...(yamlNotify ? { notifyRules: yamlNotify } : {}),
        // 模板引用是流水线的既有归属，不在本页编辑，保存时原样保留
        templateId: pipeline?.advancedConfig?.templateId,
        templateAutoSync: !!advancedValues.templateAutoSync,
      },
      yamlContent: visualYaml,
      stages: isYamlMode
        ? parseStagesFromYaml(yamlText)
        : orchestrationStages.length > 0
          ? toStageSummaries(orchestrationStages)
          : pipeline?.stages,
      sourceInfo: isYamlMode ? parseSourceInfoFromYaml(yamlText) : parseSourceInfoFromYaml(visualYaml),
      /**
       * 参数设计与后置调用在两种方式下都要落库：
       * 图形化取表单，YAML 取脚本回读值。若在 YAML 方式下直接传 undefined，
       * 下次打开这条流水线时参数会凭空丢失（YAML 里明明有 variables 段）。
       */
      globalVariables: effectiveVariables,
      postCalls: isYamlMode ? parsePostCallsFromYaml(yamlText) : postCalls,
    }, options);
    return true;
  }, [
    isYamlMode,
    orchestrationMode,
    yamlText,
    validationErrors,
    basicForm,
    advancedForm,
    onSave,
    pipeline?.stages,
    globalVariables,
    orchestrationStages,
    postCalls,
    sources,
  ]);

  const handleSaveAndRun = () => {
    // 保存没过校验时不要弹运行确认框：弹了就等于告诉人「存好了、可以跑了」
    if (!handleSave()) return;
    // 打开「源物料 + 触发参数」确认弹窗；没有可覆盖参数时弹窗内会给出提示
    setRunModalOpen(true);
  };

  /**
   * ⌘S / Ctrl+S = 仅保存。
   *
   * 「仅保存」收进 split 下拉后不能变成两次点击 —— 天天按保存的人会立刻骂回来。
   * 只在本页配置态生效：切到 AI 助手 / 版本记录时让位给那些页面自己的快捷键语义，
   * 也避免在运行确认弹窗里误触保存。
   */
  useEffect(() => {
    if (view !== 'config' || runModalOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's') return;
      // 拦住浏览器「保存网页」：这是用户按 ⌘S 时唯一想做的事
      event.preventDefault();
      handleSave();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave, view, runModalOpen]);

  /**
   * 带未保存改动离开本页时的确认。
   *
   * 本页是整页 YAML 编辑器，返回列表会直接卸载组件、丢掉编辑缓冲区 ——
   * 而「YAML 转图形化会有损」这种事反而做了逐条确认，说明团队认可这类拦截的必要性。
   * 所以返回按钮与面包屑统一走这里，别让最常见的丢改动路径没有保护。
   */
  const confirmLeaveIfDirty = (proceed: () => void) => {
    if (!orchestrationDirty) {
      proceed();
      return;
    }
    modal.confirm({
      title: '有未保存的改动',
      content: '离开本页后这些改动会丢失，未保存的内容不会带回流水线列表。',
      okText: '放弃改动并离开',
      okButtonProps: { danger: true },
      cancelText: '留在本页',
      onOk: proceed,
    });
  };

  /**
   * 关标签 / 刷新的兜底：浏览器只给一次原生确认，文案无法自定义，
   * 但这是唯一能拦住「直接关掉页面」的手段，有胜于无。
   */
  useEffect(() => {
    if (!orchestrationDirty) return undefined;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // 部分浏览器仍要求写 returnValue 才会拦截
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [orchestrationDirty]);

  const handleRunConfirm = ({ sources, overrides }: RunConfirmPayload) => {
    setRunModalOpen(false);
    const count = Object.keys(overrides).length;
    const integrated = sources.filter((s) => s.integrated).length;
    const skipped = sources.length - integrated;
    const parts: string[] = [];
    if (sources.length > 0) {
      parts.push(skipped > 0 ? `${integrated} 个源 · ${skipped} 个不集成` : `${integrated} 个源`);
    }
    if (count > 0) parts.push(`覆盖 ${count} 项参数`);
    message.success(`已发起执行${parts.length > 0 ? `（${parts.join(' · ')}）` : ''}`);
  };

  const handleCreateComplete = (blueprint: AiPipelineBlueprint) => {
    setCreateFlowDone(true);
    basicForm.setFieldsValue({ name: blueprint.pipelineName });
    setYamlText(blueprint.yamlContent);
    const parsedStages = parseOrchestrationFromYaml(blueprint.yamlContent);
    if (parsedStages.length > 0) setOrchestrationStages(parsedStages);
    onSave({
      name: blueprint.pipelineName,
      yamlContent: blueprint.yamlContent,
      stages: parseStagesFromYaml(blueprint.yamlContent),
      sourceInfo: parseSourceInfoFromYaml(blueprint.yamlContent),
    }, { silent: true });
  };

  /**
   * 表单页签（基础配置 / 触发与运行 / 通知配置）的面板常驻挂载，只按页签切显隐。
   *
   * 为什么不能跟着 switch 分支走：切到「参数设计 / 流程编排」时 Form 会脱离 DOM，
   * 此时点保存，getFieldsValue() 只能拿到空对象 —— 基础配置与通知会被静默写空；
   * 同时 useForm 实例脱离 Form 会抛 "not connected to any Form element" 告警。
   *
   * 配置方式为 YAML 时整页由脚本承载，这些面板同样只是隐藏而不卸载，
   * 否则 YAML 下保存时读不到「模板同步」这类不进脚本的平台侧设置。
   */
  const renderFormPanels = () => (
    <>
      <div
        className="pipeline-config__tab-panel pipeline-config__tab-panel--form"
        hidden={isYamlMode || activeTab !== 'basic'}
      >
        <Form
          form={basicForm}
          layout="vertical"
          className="pipeline-config__form"
          onValuesChange={markDirtyFromForm}
        >
          <div className="pipeline-config__group">
            <h4 className="pipeline-config__group-title">基础信息</h4>
            <Form.Item label="流水线名称" name="name">
              <Input placeholder="请输入流水线名称" />
            </Form.Item>
            <Form.Item label="所属分组" name="groupName">
              <Select
                options={[
                  { label: 'pipe产品走查_备用空间', value: 'pipe产品走查_备用空间' },
                  { label: '研发一组', value: '研发一组' },
                  { label: '研发二组', value: '研发二组' },
                  { label: '运维组', value: '运维组' },
                  { label: '默认分组', value: '默认分组' },
                ]}
              />
            </Form.Item>
            <Form.Item
              label="标签"
              name="tags"
              tooltip="标签统一在产品配置 / 流水线标签中维护，这里只能选用已有标签；企业标签全空间可用，空间标签仅本空间可用。已停用的标签不再出现在可选列表里。"
            >
              <TagSelect />
            </Form.Item>
          </div>

          {/* 密级与保密期限同组：两者是同一套保密约束，分开写会像两件事 */}
          <div className="pipeline-config__group">
            <h4 className="pipeline-config__group-title">保密设置</h4>
            {/* 0904迭代：密级下拉字段 */}
            <Form.Item label="密级" name="securityClassification">
              <Select
                placeholder="请选择密级"
                options={SECURITY_LEVELS.map((level) => {
                  const groupClass = pipeline?.groupId
                    ? PIPELINE_GROUPS.find((g) => g.id === pipeline.groupId)?.securityClassification ?? 'jimi'
                    : 'jimi';
                  const disabled = isStrictlyHigherThan(level, groupClass);
                  return {
                    label: disabled ? (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <SecurityTag level={level} />
                        <LockOutlined style={{ color: '#bfbfbf' }} />
                        <span style={{ color: '#bfbfbf', fontSize: 12 }}>高于分组</span>
                      </span>
                    ) : (
                      <SecurityTag level={level} />
                    ),
                    value: level,
                    disabled,
                  };
                })}
              />
            </Form.Item>
            <Form.Item
              label="保密期限"
              name="confidentialityPeriod"
              tooltip="自流水线创建起算的保密年限，到期后按分组策略自动归档；留空表示长期"
            >
              <InputNumber
                min={1}
                max={99}
                precision={0}
                placeholder="请输入保密期限"
                style={{ width: '100%' }}
                suffix="年"
              />
            </Form.Item>
          </div>
        </Form>
      </div>

      {/*
        触发与运行 / 通知及高级配置共用同一个 Form 实例。
        只允许出现一个挂载 form={advancedForm} 的 <Form>，否则实例被重复绑定会抛
        "useForm is not connected to any Form element"，且切页签时已填值会丢失。
        因此两页的字段全部收在这一个 <Form> 内，按页签各自 hidden 切显隐。

        配置方式（图形化 / YAML）只影响「参数设计」与「流程编排」，这两页在两种方式下
        都是同一套表单，因此不加 disabled —— 让用户在 YAML 模式下也能改触发与通知，
        否则会出现「想改个超时时间还得先切回图形化」的绕路。
      */}
      <div
        className="pipeline-config__tab-panel pipeline-config__tab-panel--form"
        hidden={isYamlMode || (activeTab !== 'trigger' && activeTab !== 'notify')}
      >
        <Form
          form={advancedForm}
          layout="vertical"
          className="pipeline-config__form"
          onValuesChange={(changed) => {
            // 开关值本身由 Form 持有，这里只同步一份到 state 供 Tooltip 文案联动
            if ('templateAutoSync' in changed) {
              setTemplateAutoSync(!!changed.templateAutoSync);
            }
            // 触发与运行 / 通知的字段改动此前不标脏，页头看不到「有未保存的改动」
            markDirtyFromForm();
          }}
        >
          <div hidden={activeTab !== 'trigger'}>
            {/*
              触发能力按归属分层，不合并成一个方式列表：
              源级自动触发在源卡上（事件挂在源上），本页只管流水线级的定时 / 接口调用，
              手动运行常驻在运行页。原先本页顶端还有一块只读的「触发方式一览」汇总，
              与下方字段重复了一遍信息，已去掉。
            */}
            <TriggerConfigGroup
              onOpenSourceDrawer={() => {
                setSourceDrawerSourceId(undefined);
                setSourceDrawerOpen(true);
              }}
            />
            <TriggerScheduleGroup />
            <RuntimeConfigGroup />
          </div>

          <div hidden={activeTab !== 'notify'}>
            {/* 通知在前、模板同步在后：先讲「发什么」，再讲「模板变更时覆盖不覆盖」 */}
            <NotifyConfigGroup />
            <TemplateSyncGroup templateAutoSync={templateAutoSync} template={pipelineTemplate} />
          </div>
        </Form>
      </div>
    </>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      // 表单页签由 renderFormPanels() 常驻承载，这里不再重复渲染
      case 'basic':
      case 'trigger':
      case 'notify':
        return null;

      /** 参数设计：全宽表格，独立页签各吃满高度 */
      case 'parameters':
        return (
          <div className="pipeline-config__tab-panel pipeline-config__tab-panel--wide">
            <PipelineGlobalVariables value={globalVariables} onChange={handleGlobalVariablesChange} />
          </div>
        );

      /**
       * 流程编排：图形化模式下只给画布。
       * 配置方式的切换器已上移到页头 —— 它管的是整页配置，不再只决定本页长相。
       */
      case 'orchestration':
        return (
          <div className="pipeline-config__orchestration-split">
            <div className="pipeline-config__orchestration-main">
              <div className="pipeline-config__orchestration-visual">
                <PipelineVisualPlaceholder
                  stages={orchestrationStages}
                  sources={sources}
                  dirty={orchestrationDirty}
                  repoScoped={repoScope != null}
                  /*
                   * 阶段配置抽屉要拿流水线级参数名来判定阶段参数是「覆盖」还是「新增」。
                   * 用当前表单里的参数（而非流水线记录里的），保证刚在「参数设计」页
                   * 改过名字就立刻反映到阶段参数的判定上。
                   */
                  pipelineVariableNames={globalVariables.map((item) => item.name)}
                  pipelineVariables={globalVariables}
                  onOpenSourceDrawer={(sourceId) => {
                    setSourceDrawerSourceId(sourceId);
                    setSourceDrawerOpen(true);
                  }}
                  onStagesChange={(next) => {
                    setOrchestrationStages(next);
                    setOrchestrationDirty(true);
                  }}
                  postCalls={postCalls}
                  onPostCallsChange={(next) => {
                    setPostCalls(next);
                    setOrchestrationDirty(true);
                  }}
                />
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  /**
   * YAML 模式：整页由脚本承载。
   *
   * 图形化里的每一项配置在 YAML 中都有对应段，所以切到 YAML 后页签会整体让位 ——
   * 保留页签却让每个页签都只读，会让人以为「还有一半配置改不了」；
   * 直接给一整页编辑器，才是「这条流水线完全由脚本定义」的样子。
   *
   * 段落对照走 Popover 而不是平铺一行：八个段名横排要 1200px 以上，挤在一行会
   * 溢出、折两行又会把编辑器往下推。收进弹出层后，常态只留一句说明。
   */
  const renderYamlMode = () => (
    <div className="pipeline-config__yaml-mode">
      <div className="pipeline-config__yaml-hint">
        <span className="pipeline-config__yaml-hint-text">
          本页脚本定义整条流水线，图形化里的全部配置都在这里
        </span>
        <span className="pipeline-config__yaml-hint-actions">
          {/*
           * 「插入任务」原本是右侧贴边的竖排悬浮球（position: fixed; right: 0; top: 50%），
           * 常驻压住编辑器右边缘和滚动条。但它是个**插入动作** —— 该待的地方是编辑器
           * 自己的工具条，而不是浮在内容上；收进这一行后，插入点离光标所在区域也更近。
           */}
          <button
            type="button"
            className="pipeline-config__yaml-hint-link"
            onClick={() => setPluginPanelOpen(true)}
          >
            <PlusOutlined />
            插入任务
          </button>
          <Popover
            trigger="click"
            placement="bottomLeft"
            title="配置在脚本里的位置"
            content={
              <ul className="pipeline-config__yaml-section-list">
                {FULL_CONFIG_SECTIONS.map((section) => (
                  <li key={section.key}>
                    <code>{section.key}</code>
                    <span>{section.label}</span>
                  </li>
                ))}
              </ul>
            }
          >
            <button type="button" className="pipeline-config__yaml-hint-link">
              <InfoCircleOutlined />
              段落对照
            </button>
          </Popover>
        </span>
      </div>
      <div className="pipeline-config__yaml-editor">
        <PipelineYamlEditor
          value={yamlText}
          errors={validationErrors}
          onChange={(next) => {
            setYamlText(next);
            setOrchestrationDirty(true);
          }}
        />
      </div>
      <PipelinePluginPanel
        open={pluginPanelOpen}
        onClose={() => setPluginPanelOpen(false)}
        onSelectPlugin={(plugin) => {
          setYamlText(appendPluginSnippetToYaml(yamlText, plugin));
          setPluginPanelOpen(false);
          message.success(`已插入「${plugin.name}」任务配置`);
        }}
      />
    </div>
  );

  if (view === 'assistant' && isYamlMode) {
    return (
      <PipelineAiAssistantPage
        yamlText={yamlText}
        session={assistantSession}
        onSessionChange={setAssistantSession}
        onBack={() => setView('config')}
        onYamlChange={setYamlText}
        onClearSession={() =>
          setAssistantSession(
            aiCreateMode && !createFlowDone
              ? createPipelineAssistantSessionForCreate()
              : createPipelineAssistantSession(yamlText),
          )
        }
        createMode={aiCreateMode && !createFlowDone}
        groupId={pipeline?.groupId}
        groupName={pipeline?.groupName}
        onCreateComplete={handleCreateComplete}
      />
    );
  }

  /**
   * 版本记录：配置历史不放进运行详情页，也不与可编辑表单同级。
   * 以整页子视图呈现，画布可用满宽（泳道画布需要 1100px），返回即回配置。
   */
  if (view === 'versions' && pipeline) {
    return (
      <div className="pipeline-config">
        <PipelineVersionHistory
          pipeline={pipeline}
          focusVersionLabel={initialVersionsView?.versionLabel}
          onBack={() => setView('config')}
          /*
           * 「返回列表」也要走脏检查：版本记录是子视图，本组件的编辑态还在内存里
           * （yamlText 等仍挂在 state 上），从这里直达列表同样会丢掉未保存的改动 ——
           * 和页头返回按钮是同一条丢数据的路径，不能只拦一个。
           */
          onBackToList={() => confirmLeaveIfDirty(onBack)}
        />
      </div>
    );
  }

  return (
    <div className="pipeline-config">
      <div className="pipeline-config__header">
        <div className="pipeline-config__header-top">
          <div className="pipeline-config__title-row">
            <button
              type="button"
              className="pipeline-config__back-btn"
              onClick={() => confirmLeaveIfDirty(onBack)}
              aria-label="返回流水线列表"
            >
              <ArrowLeftOutlined />
            </button>
            {pipeline?.groupName && (
              <>
                <button
                  type="button"
                  className="pipeline-config__crumb"
                  onClick={() => confirmLeaveIfDirty(onBack)}
                >
                  {pipeline.groupName}
                </button>
                <RightOutlined className="pipeline-config__crumb-sep" />
              </>
            )}
            <h1 className="pipeline-config__title">{displayName}</h1>
            {orchestrationDirty && (
              <span className="pipeline-config__dirty-badge">
                <span className="pipeline-config__dirty-dot" aria-hidden />
                有未保存的改动
              </span>
            )}
          </div>
          <div className="pipeline-config__header-right">
            {/*
             * 两个按钮，一行放得下 —— 上方那行的「2×2 密集块」是切换器还挤在页头时的问题，
             * 它下移到视图栏、AI 助手移出页头之后，这里已经没有拥挤可言，
             * 不必再为了省一个控件把保存塞进下拉。
             *
             * 主次：保存并运行占主按钮位（一次点击走完「存下当前配置 → 发起运行」），
             * 保存作为次级常显。低频动作藏进下拉的代价是「保存」这个编辑期最高频的操作
             * 要多点一次或用快捷键，而快捷键对鼠标优先的用户几乎不存在。
             * 现在它常显，⌘S / Ctrl+S 退化成加速手段而不是唯一入口。
             */}
            <div className="pipeline-config__header-actions">
              {/*
               * 无改动时「保存」是空操作，如实置灰；保存并运行不受此限制 ——
               * 不改任何配置直接跑一趟是合理诉求，它对着的是「运行」而不是「保存」。
               */}
              <Tooltip
                title={
                  orchestrationDirty
                    ? `保存当前改动（${SAVE_SHORTCUT_LABEL}）`
                    : '当前没有未保存的改动'
                }
              >
                {/* 禁用态不派发鼠标事件，Tooltip 需要一层包裹元素才收得到 hover */}
                <span className="pipeline-config__save-wrap">
                  <Button disabled={!orchestrationDirty} onClick={() => handleSave()}>
                    保存
                  </Button>
                </span>
              </Tooltip>
              <Tooltip title="保存当前改动并发起运行">
                <Button type="primary" onClick={handleSaveAndRun}>
                  保存并运行
                </Button>
              </Tooltip>
            </div>
          </div>
        </div>

        {/*
         * 视图栏：左边「先定用什么方式配」，右边「跳到 AI 助手」，中间是本页的页签。
         *
         * 配置方式从页头挪下来的理由：
         * 1. 页头原本五件东西同排、同字号、同高度，切换器的视觉重量和
         *    「保存并运行」几乎打平，主按钮反而没了主角感；
         * 2. 它管的是内容区长什么样，放在内容区正上方才是它该待的位置；
         * 3. YAML 下页签整体让位，但这一行仍然保留 —— 否则切换器会跳回页头，
         *    来回切换时位置左右横跳，用户每次都要重新找它。
         *
         * 切换器左置而不是右置：它决定的是「这几个页签出不出来」，
         * 读序上必须先于页签。放在右端会变成「先读到结果、最后才读到原因」。
         * 但它**不进 nav** —— 进了就要坐在页签基座上（1px 下边框 + 活动项下划线），
         * 被读成第一个页签；窄屏下还会跟着页签一起被横向滚走。
         * 所以留在 nav 外，只用一条分隔线脱钩。
         *
         * AI 助手是 `view='assistant'` 的整页视图，收成导航项、贴住右端：
         * 它在 YAML 下才存在，与五个配置页签互斥，两者不会同排出现。
         */}
        <div className="pipeline-config__viewbar">
          <div className="pipeline-config__viewbar-mode">
            <Segmented<PipelineConfigMode>
              className="pipeline-config__mode-switch"
              value={orchestrationMode}
              onChange={handleModeChange}
              options={[
                {
                  value: 'visual',
                  label: (
                    <span className="pipeline-config__mode-option">
                      <ApartmentOutlined />
                      图形化
                    </span>
                  ),
                },
                {
                  value: 'yaml',
                  label: (
                    <span className="pipeline-config__mode-option">
                      <CodeOutlined />
                      YAML
                    </span>
                  ),
                },
              ]}
            />
            {/*
             * 分隔线只在后面真有页签时才画：YAML 下页签整体让位，
             * 再留一条悬空的竖线就成了没有下文的装饰。
             */}
            {!isYamlMode && <span className="pipeline-config__viewbar-divider" aria-hidden />}
          </div>
          <nav className="pipeline-config__nav-tabs">
            {!isYamlMode &&
              CONFIG_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`pipeline-config__nav-tab${activeTab === tab.key ? ' pipeline-config__nav-tab--active' : ''}`}
                  onClick={() => setActiveTab(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
          </nav>
          {/*
           * AI 助手在两种模式下都露出：它是「用自然语言生成/修改流水线」的门面，
           * 只在 YAML 下出现等于让图形化用户永远发现不了它。
           * 靠 margin-left:auto 贴住右端，和配置页签拉开距离。
           */}
          <button
            type="button"
            className="pipeline-config__nav-tab pipeline-config__nav-tab--aux"
            onClick={() => {
              /*
               * 助手改的就是 YAML，图形化下先落到 YAML 再进助手 ——
               * 否则 view='assistant' 会被下面的 isYamlMode 守卫挡掉，点了没反应。
               * handleModeChange('yaml') 会把图形化的整套配置合并进同一份脚本，
               * 所以这一步不丢画布上的改动。
               */
              if (!isYamlMode) handleModeChange('yaml');
              setView('assistant');
            }}
          >
            <AiSparkIcon size={15} />
            AI 助手{hasAssistantHistory ? ` (${assistantSession.messages.length - 1})` : ''}
          </button>
        </div>
      </div>

      <div className="pipeline-config__content">
        {/* 表单面板常驻挂载（按页签 hidden），保证任何页签下保存都能读到完整字段 */}
        {renderFormPanels()}
        {isYamlMode ? renderYamlMode() : renderTabContent()}
      </div>

      <Tooltip title="帮助文档">
        <button type="button" className="pipeline-config__help-fab">
          <QuestionCircleOutlined />
        </button>
      </Tooltip>

      {/* 保存并运行：把当前编辑中的源与参数一起带进确认弹窗 */}
      <PipelineRunModal
        open={runModalOpen}
        pipeline={pipeline ? { ...pipeline, globalVariables } : undefined}
        sourceOverride={sources}
        onCancel={() => setRunModalOpen(false)}
        onConfirm={handleRunConfirm}
      />

      <PipeDrawer
        open={sourceDrawerOpen}
        onClose={() => setSourceDrawerOpen(false)}
        title={null}
        closable={false}
        tier="config"
        destroyOnHidden={false}
        styles={{ body: { padding: 0 } }}
        className="pipeline-config__source-drawer"
      >
        <PipelineSourcePanel
          repoScoped={repoScope != null}
          onClose={() => setSourceDrawerOpen(false)}
          initialSourceId={sourceDrawerSourceId}
          sources={sources}
          onSourcesChange={(next) => {
            setSources(next);
            setOrchestrationDirty(true);
          }}
        />
      </PipeDrawer>

      {modalContextHolder}
    </div>
  );
}
