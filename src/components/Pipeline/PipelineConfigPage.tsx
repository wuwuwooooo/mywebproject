import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App, Button, Drawer, Form, Input, InputNumber, Segmented, Select, Tooltip, Modal } from 'antd';
import {
  ApartmentOutlined,
  ArrowLeftOutlined,
  CodeOutlined,
  HistoryOutlined,
  LockOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  RightOutlined,
  RobotOutlined,
} from '@ant-design/icons';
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
import { PipelineGraphPreviewModal } from './PipelineGraphPreviewModal';
import { PipelineGlobalVariables } from './PipelineGlobalVariables';
import { PipelineRunModal } from './PipelineRunModal';
import type { RunConfirmPayload } from './PipelineRunModal';
import { PipelineVisualPlaceholder } from './PipelineVisualPlaceholder';
import type { OrchestrationStage } from '../../data/mockPipelineOrchestration';
import type { PipelineCreateSeed } from '../../data/pipelineCreateSeed';
import {
  createDefaultTriggerConfig,
  isGerritKind,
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
 * 配置方式（图形化 / YAML）的切换放在「流程编排」页内，YAML 下参数页转为只读，
 * 参数以 YAML 的 variables 段为准。
 */
const CONFIG_TABS: { key: ConfigTab; label: string }[] = [
  { key: 'basic', label: '基础配置' },
  { key: 'parameters', label: '参数设计' },
  { key: 'orchestration', label: '流程编排' },
  { key: 'trigger', label: '触发与运行' },
  { key: 'notify', label: '通知及高级配置' },
];

interface PipelineConfigPageProps {
  pipeline?: PipelineItem;
  configMode: PipelineConfigMode;
  isNew: boolean;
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
function buildInitialSources(pipeline: PipelineItem | undefined, yamlText: string): PipelineSource[] {
  const fromYaml = parseSourcesFromYaml(yamlText);
  if (fromYaml.length > 0) return fromYaml;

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
  isNew,
  aiCreateMode,
  autoOpenAssistant,
  fixRequest,
  onFixRequestConsumed,
  initialVersionsView,
  createSeed,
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
  const [previewOpen, setPreviewOpen] = useState(false);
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
    const fromPipeline = pipeline ? buildOrchestrationFromStages(pipeline.stages) : [];
    return fromPipeline.length > 0
      ? fromPipeline
      : [{ id: 'stage-1', name: '阶段 1', mode: 'serial', tasks: [] }];
  });
  /** 画布有未保存改动（保存后复位） */
  const [orchestrationDirty, setOrchestrationDirty] = useState(false);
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
    buildInitialSources(pipeline, buildInitialYaml(pipeline, createSeed)),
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
   * 图形化 → YAML：
   *   写 stages / postCalls / variables 三段，并补上画布隐含的默认声明
   *   （executionMode、approval、plugin 兜底等），这些是用户没写过但会出现在
   *   YAML 里的内容，必须提前说明，否则会以为是系统改错了。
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
        const name = basicForm.getFieldValue('name') ?? pipeline?.name;
        // 先把参数写进 YAML，再合并画布结构（合并会保留已有 variables 段）
        const withVariables = writeVariablesToYaml(yamlText, globalVariables);
        const nextYaml = mergeOrchestrationIntoYaml(withVariables, orchestrationStages, {
          pipelineName: name,
          postCalls,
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
                  流程与参数已按当前图形化配置写入，可直接编辑；切回图形化时会重新按画布解析。
                </p>
              </div>
            ),
            okText: '知道了',
          });
        } else {
          message.success('已调整图形化流水线流程及参数，并写入 YAML');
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

        setOrchestrationMode('visual');
        message.success('已调整 YAML 流程与参数，并转为图形化流水线');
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
      basicForm,
      pipeline?.name,
      globalVariables,
      validationErrors,
    ],
  );

  const handleSave = useCallback((options?: { silent?: boolean }) => {
    if (isYamlMode && validationErrors.length > 0) {
      message.error('保存失败！请调整流水线配置');
      return;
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

    // 图形化模式：画布是唯一数据源，保存时把画布结构与后置调用写回同一份 YAML，
    // 这样切到 YAML 视图时看到的就是画布当前状态
    const visualYaml =
      !isYamlMode
        ? mergeOrchestrationIntoYaml(
            writeVariablesToYaml(yamlText, globalVariables),
            orchestrationStages,
            {
              pipelineName: basicValues.name,
              postCalls,
              sources: buildSourcesDoc(sources),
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
      groupName: basicValues.groupName,
      tags: basicValues.tags,
      securityClassification: basicValues.securityClassification,
      confidentialityPeriod: basicValues.confidentialityPeriod,
      // templateAutoSync 随「模板同步配置」回到本页签，取值来源改回 advancedValues
      advancedConfig: {
        ...DEFAULT_PIPELINE_ADVANCED_CONFIG,
        ...advancedValues,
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

  /** 画布上是否挂了 Gerrit 源（决定运行弹窗是否出现「按补丁集执行」） */
  const hasGerritSource = sources.some((source) => isGerritKind(source.kind));
  /** Gerrit 源是否开启投票回写（未开启时不出现回写勾选） */
  const gerritVoteEnabled = sources.some(
    (source) => isGerritKind(source.kind) && source.vote?.enabled,
  );

  const handleSaveAndRun = () => {
    handleSave();
    // 打开「运行参数」确认弹窗；没有可覆盖参数时弹窗内会给出提示
    setRunModalOpen(true);
  };

  const handleRunConfirm = ({ overrides, patchset }: RunConfirmPayload) => {
    setRunModalOpen(false);
    const count = Object.keys(overrides).length;
    if (patchset) {
      message.success(
        `已按补丁集发起执行（变更 #${patchset.change.number} · 补丁集 ${patchset.patchSet.number}${
          patchset.writeVote ? ' · 结论将回写' : ' · 不回写评审单'
        }）`,
      );
      return;
    }
    message.success(count > 0 ? `已发起执行（覆盖 ${count} 项运行参数）` : '已发起执行');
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
   */
  const renderFormPanels = () => (
    <>
      <div
        className="pipeline-config__tab-panel pipeline-config__tab-panel--form"
        hidden={activeTab !== 'basic'}
      >
        <Form
          form={basicForm}
          layout="vertical"
          className="pipeline-config__form"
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
              tooltip="标签统一在产品配置 / 标签管理中维护，这里只能选用已有标签；企业标签全空间可用，空间标签仅本空间可用。"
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
        hidden={activeTab !== 'trigger' && activeTab !== 'notify'}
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
          }}
        >
          <div hidden={activeTab !== 'trigger'}>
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

      /**
       * 参数设计：全宽表格，独立页签各吃满高度。
       * YAML 方式下参数以脚本 variables 段为准，这里转只读并说明原因，
       * 不做「能改但保存后消失」的欺骗性交互。
       */
      case 'parameters':
        return (
          <div className="pipeline-config__tab-panel pipeline-config__tab-panel--wide">
            <PipelineGlobalVariables
              value={isYamlMode ? readVariablesFromYaml(yamlText) : globalVariables}
              onChange={setGlobalVariables}
              readOnly={isYamlMode}
            />
          </div>
        );

      case 'orchestration':
        /**
         * 配置方式只管本页：图形化给画布，YAML 给编辑器。
         * 参数已挪回独立页签，画布因此能占满整页高度。
         */
        return (
          <div className="pipeline-config__orchestration-split">
            <div className="pipeline-config__mode-bar">
              <span className="pipeline-config__mode-bar-label">配置方式</span>
              <Segmented<PipelineConfigMode>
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
              <span className="pipeline-config__mode-bar-hint">
                {isYamlMode
                  ? '流程在 YAML 中定义，参数见「参数设计」页，保存前会校验格式'
                  : '画布编排流程；参数见「参数设计」页，内容实时写入 YAML'}
              </span>
            </div>

            <div className="pipeline-config__orchestration-main">
              {isYamlMode ? (
                <div className="pipeline-config__editor-pane">
                  <PipelineYamlEditor
                    value={yamlText}
                    errors={validationErrors}
                    onChange={setYamlText}
                    onPreview={() => setPreviewOpen(true)}
                  />
                </div>
              ) : (
                <div className="pipeline-config__orchestration-visual">
                  <PipelineVisualPlaceholder
                      stages={orchestrationStages}
                      sources={sources}
                      dirty={orchestrationDirty}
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
              )}
            </div>
            {/*
              YAML 方式下的「任务」入口：这里没有画布，插件只能以 YAML 片段的形式插入。
              图形化方式下由画布自己弹出选择面板（选中即建任务），不经过这里。
            */}
            {isYamlMode && (
              <PipelinePluginPanel
                open={pluginPanelOpen}
                onClose={() => setPluginPanelOpen(false)}
                onSelectPlugin={(plugin) => {
                  setYamlText(appendPluginSnippetToYaml(yamlText, plugin));
                  setPluginPanelOpen(false);
                  message.success(`已插入「${plugin.name}」任务配置`);
                }}
              />
            )}
          </div>
        );
      default:
        return null;
    }
  };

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
          onBackToList={onBack}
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
              onClick={onBack}
              aria-label="返回流水线列表"
            >
              <ArrowLeftOutlined />
            </button>
            {pipeline?.groupName && (
              <>
                <button type="button" className="pipeline-config__crumb" onClick={onBack}>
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
             * 左侧是「跳出编辑上下文」的入口（版本记录 / AI 助手），右侧是「提交」。
             * 这两类动作后果完全不同——前者会离开当前未保存的编辑态、后者才保存——
             * 混排成同样式按钮很容易误点丢改动，因此中间用分隔线切开。
             */}
            <div className="pipeline-config__header-actions">
              {!isNew && pipeline && (
                <Tooltip title="查看历史版本、对比两个版本的配置差异，改坏了可一键回滚">
                  <Button icon={<HistoryOutlined />} onClick={() => setView('versions')}>
                    版本记录
                  </Button>
                </Tooltip>
              )}
              {isYamlMode && (
                <Button icon={<RobotOutlined />} onClick={() => setView('assistant')}>
                  AI 助手{hasAssistantHistory ? ` (${assistantSession.messages.length - 1})` : ''}
                </Button>
              )}
            </div>
            <span className="pipeline-config__header-divider" aria-hidden />
            <div className="pipeline-config__header-actions">
              <Button onClick={() => handleSave()}>保存</Button>
              <Button type="primary" onClick={handleSaveAndRun}>
                保存并运行
              </Button>
            </div>
          </div>
        </div>

        <nav className="pipeline-config__nav-tabs">
          {CONFIG_TABS.map((tab) => (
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
      </div>

      <div className="pipeline-config__content">
        {/* 表单面板常驻挂载（按页签 hidden），保证任何页签下保存都能读到完整字段 */}
        {renderFormPanels()}
        {renderTabContent()}
      </div>

      {isYamlMode && activeTab === 'orchestration' && !pluginPanelOpen && (
        <button
          type="button"
          className="pipeline-config__task-tab"
          onClick={() => setPluginPanelOpen(true)}
        >
          <PlusOutlined />
          <span>任务</span>
        </button>
      )}

      <Tooltip title="帮助文档">
        <button type="button" className="pipeline-config__help-fab">
          <QuestionCircleOutlined />
        </button>
      </Tooltip>

      <PipelineGraphPreviewModal
        open={previewOpen}
        yamlText={yamlText}
        onClose={() => setPreviewOpen(false)}
      />

      {/* 保存并运行：先把当前编辑中的参数带入运行确认弹窗 */}
      <PipelineRunModal
        open={runModalOpen}
        pipeline={pipeline ? { ...pipeline, globalVariables } : undefined}
        gerritSource={hasGerritSource}
        voteEnabled={gerritVoteEnabled}
        onCancel={() => setRunModalOpen(false)}
        onConfirm={handleRunConfirm}
      />

      <Drawer
        open={sourceDrawerOpen}
        onClose={() => setSourceDrawerOpen(false)}
        title={null}
        closable={false}
        placement="right"
        width={520}
        destroyOnClose={false}
        styles={{ body: { padding: 0 } }}
        className="pipeline-config__source-drawer"
      >
        <PipelineSourcePanel
          onClose={() => setSourceDrawerOpen(false)}
          initialSourceId={sourceDrawerSourceId}
          sources={sources}
          onSourcesChange={(next) => {
            setSources(next);
            setOrchestrationDirty(true);
          }}
        />
      </Drawer>

      {modalContextHolder}
    </div>
  );
}
