/**
 * 模板导出 / 导入（企业自建模板的跨环境搬迁）
 *
 * 口径说明（与真实实现的关系）：
 * - 导出物是**单个 JSON 文档**：多个模板写在同一个文档里（不是 zip、不是多文件），
 *   文档带 `format` + `formatVersion` 两个标记字段，用来在导入时识别「是不是本产品导出的文件」。
 * - 只有 `enterprise`（企业自建）模板能进入导出文档；产品内置模板在入口处就禁用，
 *   这里再兜底过滤一次，避免有人绕过页面调用。
 * - 文档**不含凭证内容**（密码 / 密钥 / token），只保留凭证引用名（`credentialRef`）。
 * - 文档**不含模板权限**：权限由导入入口决定，本原型模板管理挂在产品设置（企业设置）下，
 *   因此导入进来的一律是**企业**权限；导出侧也不写 `permission`。
 * - 同名策略两种：`skip`（默认，跳过不导入）与 `update`（原地覆盖同名模板当前的编排与公共配置，
 *   不新增版本、不保留旧内容）；与产品内置模板同名时无论选哪种都跳过（内置不可被覆盖）。
 * - 导入**不因插件缺失而失败**：插件缺失只影响后续查看/应用模板时的提示。
 * - 校验顺序与文案在模板管理页与导入弹窗里成对使用（文件大小 → 格式 → 数量）。
 *
 * 真实的导出/导入由后端完成同一份结构的序列化与落库，前端这层是原型的可运行等价物。
 */
import dayjs from 'dayjs';
import type { OrchestrationStage } from './mockPipelineOrchestration';
import {
  isTemplatePluginAvailable,
  listMissingPluginTasks,
  type PipelineTemplate,
  type TemplateCommonConfig,
  type TemplateGlobalParameter,
  type TemplateParameterType,
} from './mockPipelineTemplates';

/* ────────────────────────── 文档常量 ────────────────────────── */

/** 文档格式标记：导入时据此判断「不是本产品导出格式」 */
export const TEMPLATE_DOCUMENT_FORMAT = 'pipe-template-bundle';
/** 文档格式版本：结构有破坏性变更时递增；原型只认 format 标记，不因版本号拒绝文件 */
export const TEMPLATE_DOCUMENT_FORMAT_VERSION = 1;
/** 单次导入的文件大小上限：10 MB */
export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;
/** 单次导入的模板条数上限 */
export const MAX_IMPORT_TEMPLATE_COUNT = 50;

/* ────────────────────────── 文档结构 ────────────────────────── */

/** ② 预置编排：任务（与模板里任务结构一致，只保留导出需要的执行字段） */
export interface TemplateTransferTask {
  name: string;
  /** 插件标识，如 JAVA_MAVEN_BUILD */
  plugin: string;
  /** 插件版本，如 v1.0.0 */
  pluginVersion?: string;
  image?: string;
  command?: string;
  timeoutMinutes?: number;
  maxRetries?: number;
  /** 质量门禁开关 */
  gateEnabled?: boolean;
}

/** ② 预置编排：阶段 */
export interface TemplateTransferStage {
  name: string;
  /** 阶段内任务编排：serial 串行 / parallel 并行 */
  mode: OrchestrationStage['mode'];
  /** 阶段间关系：与上一阶段串行等待或并行开始 */
  linkMode?: OrchestrationStage['mode'];
  /** 是否需要审批 */
  needsApproval?: boolean;
  tasks: TemplateTransferTask[];
}

/** ① 模板信息（不含模板权限：权限由导入入口决定，导出文件不携带） */
export interface TemplateTransferMeta {
  name: string;
  description: string;
  /** 是否允许基于模板创建的流水线节点变更 */
  allowNodeChangeOnCreate: boolean;
}

/** 文档里的一条模板：四部分齐备 */
export interface TemplateTransferItem {
  /** ① 模板信息 */
  template: TemplateTransferMeta;
  /** ② 预置编排 */
  orchestration: TemplateTransferStage[];
  /** ③ 公共配置（定时 / webhook / 构建设置） */
  commonConfig: TemplateCommonConfig;
  /** ④ 全局参数定义 */
  globalParameters: TemplateGlobalParameter[];
}

export interface TemplateTransferDocument {
  format: typeof TEMPLATE_DOCUMENT_FORMAT;
  formatVersion: number;
  exportedAt: string;
  /** 导出范围：只导出企业自建模板 */
  scope: 'enterprise';
  templates: TemplateTransferItem[];
}

/* ────────────────────────── 序列化（导出） ────────────────────────── */

function toTransferStage(stage: OrchestrationStage): TemplateTransferStage {
  return {
    name: stage.name,
    mode: stage.mode,
    ...(stage.linkMode ? { linkMode: stage.linkMode } : {}),
    needsApproval: Boolean(stage.needsApproval),
    tasks: stage.tasks.map((task) => ({
      name: task.name,
      plugin: task.plugin,
      ...(task.pluginVersion ? { pluginVersion: task.pluginVersion } : {}),
      ...(task.image ? { image: task.image } : {}),
      ...(task.command ? { command: task.command } : {}),
      ...(typeof task.timeoutMinutes === 'number' ? { timeoutMinutes: task.timeoutMinutes } : {}),
      ...(typeof task.maxRetries === 'number' ? { maxRetries: task.maxRetries } : {}),
      gateEnabled: Boolean(task.gateEnabled),
    })),
  };
}

function toTransferItem(template: PipelineTemplate): TemplateTransferItem {
  return {
    template: {
      name: template.name,
      description: template.description,
      allowNodeChangeOnCreate: template.allowNodeChangeOnCreate,
    },
    orchestration: template.orchestration.map(toTransferStage),
    commonConfig: structuredCloneSafe(template.commonConfig),
    globalParameters: structuredCloneSafe(template.globalParameters),
  };
}

/**
 * 深拷贝一份配置对象。
 * 用 JSON 往返而不是 structuredClone：配置里只有纯数据，且避免旧浏览器/测试环境缺 API。
 */
function structuredCloneSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * 构造导出文档。
 * 产品内置模板在这里被剔除（页面入口已禁用，这里是二次兜底）。
 */
export function buildTemplateTransferDocument(
  templates: PipelineTemplate[],
  exportedAt: string = dayjs().format('YYYY-MM-DD HH:mm:ss'),
): TemplateTransferDocument {
  const exportable = templates.filter((template) => template.scope === 'enterprise');
  return {
    format: TEMPLATE_DOCUMENT_FORMAT,
    formatVersion: TEMPLATE_DOCUMENT_FORMAT_VERSION,
    exportedAt,
    scope: 'enterprise',
    templates: exportable.map(toTransferItem),
  };
}

/** 文档 → 文本（缩进 2 空格，便于「查看导出内容」直接读） */
export function stringifyTemplateTransferDocument(document: TemplateTransferDocument): string {
  return JSON.stringify(document, null, 2);
}

/**
 * 导出文件名：
 * - 无论单个还是多个模板，都叫 `流水线模板<yyyyMMddHHmmss>.json`
 */
export function buildTemplateExportFileName(
  templates: PipelineTemplate[],
  timestamp: string = dayjs().format('YYYYMMDDHHmmss'),
): string {
  if (templates.length === 1) {
    return `流水线模板${timestamp}.json`;
  }
  return `pipe-template-${timestamp}.json`;
}

/** 页面上一次导出的产物：文件名 + JSON 文本 + 条数，供「查看导出内容」抽屉复用 */
export interface TemplateExportPayload {
  fileName: string;
  json: string;
  count: number;
  exportedNames: string[];
}

export function createTemplateExportPayload(
  templates: PipelineTemplate[],
  timestamp?: string,
): TemplateExportPayload {
  const document = buildTemplateTransferDocument(templates);
  return {
    fileName: buildTemplateExportFileName(templates, timestamp),
    json: stringifyTemplateTransferDocument(document),
    count: templates.length,
    exportedNames: templates.map((template) => template.name),
  };
}

/**
 * 真实触发浏览器下载（Blob + createObjectURL + a.download）。
 * revokeObjectURL 放到下一个宏任务：立刻 revoke 在部分浏览器会打断下载。
 */
export function downloadTextFile(fileName: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

/* ────────────────────────── 反序列化（导入） ────────────────────────── */

export type TemplateImportStrategy = 'skip' | 'update';

export const TEMPLATE_IMPORT_STRATEGY_LABELS: Record<TemplateImportStrategy, string> = {
  skip: '跳过不导入',
  update: '更新模板',
};

interface RawRecord {
  [key: string]: unknown;
}

function asRecord(value: unknown): RawRecord | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  return value as RawRecord;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  return [];
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

const PARAMETER_TYPES: TemplateParameterType[] = ['string', 'number', 'boolean', 'select'];

/**
 * 宽容解析：字段缺失/类型不对时给默认值，**不因此整份拒绝**。
 * 只有「不是本产品导出的文档」才整体拒绝（见 parseTemplateTransferDocument）。
 * 单条模板的硬伤（如缺模板名称）留到落地阶段报「导入失败」，这样才能逐条给出原因。
 */
function normalizeItem(raw: unknown): TemplateTransferItem {
  const record = asRecord(raw) ?? {};
  const meta = asRecord(record.template) ?? {};

  const orchestrationRaw = Array.isArray(record.orchestration) ? record.orchestration : [];
  const orchestration: TemplateTransferStage[] = orchestrationRaw.map((stageRaw) => {
    const stage = asRecord(stageRaw) ?? {};
    const tasksRaw = Array.isArray(stage.tasks) ? stage.tasks : [];
    return {
      name: asString(stage.name),
      mode: stage.mode === 'parallel' ? 'parallel' : 'serial',
      ...(stage.linkMode === 'parallel' || stage.linkMode === 'serial'
        ? { linkMode: stage.linkMode }
        : {}),
      needsApproval: Boolean(stage.needsApproval),
      tasks: tasksRaw.map((taskRaw) => {
        const task = asRecord(taskRaw) ?? {};
        return {
          name: asString(task.name),
          plugin: asString(task.plugin),
          ...(asString(task.pluginVersion) ? { pluginVersion: asString(task.pluginVersion) } : {}),
          ...(asString(task.image) ? { image: asString(task.image) } : {}),
          ...(asString(task.command) ? { command: asString(task.command) } : {}),
          ...(asNumber(task.timeoutMinutes) != null
            ? { timeoutMinutes: asNumber(task.timeoutMinutes) }
            : {}),
          ...(asNumber(task.maxRetries) != null ? { maxRetries: asNumber(task.maxRetries) } : {}),
          gateEnabled: Boolean(task.gateEnabled),
        };
      }),
    };
  });

  const commonRaw = asRecord(record.commonConfig) ?? {};
  const scheduleRaw = asRecord(commonRaw.schedule) ?? {};
  const webhookRaw = asRecord(commonRaw.webhook) ?? {};
  const buildRaw = asRecord(commonRaw.buildSettings) ?? {};

  const commonConfig: TemplateCommonConfig = {
    schedule: {
      enabled: Boolean(scheduleRaw.enabled),
      cron: asString(scheduleRaw.cron),
      timezone: asString(scheduleRaw.timezone) || 'Asia/Shanghai',
    },
    webhook: {
      enabled: Boolean(webhookRaw.enabled),
      url: asString(webhookRaw.url),
      ...(asString(webhookRaw.secretRef) ? { secretRef: asString(webhookRaw.secretRef) } : {}),
    },
    buildSettings: {
      concurrency: buildRaw.concurrency === 'serialize' ? 'serialize' : 'allow',
      timeoutMinutes: asNumber(buildRaw.timeoutMinutes) ?? 0,
      maxRetries: asNumber(buildRaw.maxRetries) ?? 0,
      ...(asString(buildRaw.credentialRef) ? { credentialRef: asString(buildRaw.credentialRef) } : {}),
    },
  };

  const paramsRaw = Array.isArray(record.globalParameters) ? record.globalParameters : [];
  const globalParameters: TemplateGlobalParameter[] = paramsRaw.map((paramRaw) => {
    const param = asRecord(paramRaw) ?? {};
    const type = PARAMETER_TYPES.includes(param.type as TemplateParameterType)
      ? (param.type as TemplateParameterType)
      : 'string';
    const options = asStringArray(param.options);
    return {
      name: asString(param.name),
      type,
      defaultValue: asString(param.defaultValue),
      required: Boolean(param.required),
      ...(options.length > 0 ? { options } : {}),
      ...(asString(param.description) ? { description: asString(param.description) } : {}),
    };
  });

  return {
    template: {
      name: asString(meta.name).trim(),
      description: asString(meta.description),
      allowNodeChangeOnCreate: meta.allowNodeChangeOnCreate !== false,
    },
    orchestration,
    commonConfig,
    globalParameters,
  };
}

export type TemplateDocumentParseResult =
  | { ok: true; document: TemplateTransferDocument }
  | { ok: false };

/**
 * 解析导入文件。
 * 只有两种情况判定为「文件格式不正确」：JSON 解析失败、或缺少本产品的格式标记 / 模板数组。
 * 「插件不存在」不影响解析，也不影响落地。
 */
export function parseTemplateTransferDocument(text: string): TemplateDocumentParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false };
  }

  const record = asRecord(parsed);
  if (!record) return { ok: false };
  if (record.format !== TEMPLATE_DOCUMENT_FORMAT) return { ok: false };
  if (!Array.isArray(record.templates)) return { ok: false };

  const formatVersion = asNumber(record.formatVersion) ?? 0;
  return {
    ok: true,
    document: {
      format: TEMPLATE_DOCUMENT_FORMAT,
      formatVersion,
      exportedAt: asString(record.exportedAt),
      scope: 'enterprise',
      templates: record.templates.map(normalizeItem),
    },
  };
}

/* ────────────────────────── 落地（导入结果） ────────────────────────── */

/** 导入结果状态：新建成功 / 更新成功 / 已跳过 / 导入失败 */
export type TemplateImportStatus = 'created' | 'updated' | 'skipped' | 'failed';

export const TEMPLATE_IMPORT_STATUS_LABELS: Record<TemplateImportStatus, string> = {
  created: '新建成功',
  updated: '更新成功',
  skipped: '已跳过',
  failed: '导入失败',
};

/** 逐字文案：与 PM 确认过，不要在别处另写一份 */
export const TEMPLATE_IMPORT_REASON = {
  /** 同名 + 跳过策略 */
  duplicateName: '目标环境已存在同名模板',
  /** 与系统预置模板同名 */
  builtinConflict: '同名模板为系统预置模板，不可覆盖',
  /** 模板必填信息缺失 */
  missingName: '模板配置缺少必填的模板名称',
} as const;

export interface TemplateImportResultItem {
  /** 结果行的稳定 key（同名模板可能出现多条，用索引兜底） */
  key: string;
  name: string;
  status: TemplateImportStatus;
  /** 原因 / 提示，没有就不展示 */
  reason?: string;
}

export interface TemplateImportSummary {
  total: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
}

export interface TemplateImportOutcome {
  results: TemplateImportResultItem[];
  /** 落地后的完整模板列表（页面用它整体替换 useState 里的模板） */
  templates: PipelineTemplate[];
  summary: TemplateImportSummary;
}

/** 文档里一条模板名缺失时用于结果行展示的占位名 */
const UNNAMED_TEMPLATE_LABEL = '未命名模板';

function cloneOrchestration(stages: TemplateTransferStage[]): OrchestrationStage[] {
  return stages.map((stage, stageIndex) => ({
    id: `imported-stage-${stageIndex + 1}`,
    name: stage.name,
    mode: stage.mode,
    ...(stage.linkMode ? { linkMode: stage.linkMode } : {}),
    needsApproval: Boolean(stage.needsApproval),
    tasks: stage.tasks.map((task, taskIndex) => ({
      id: `imported-job-${stageIndex + 1}-${taskIndex + 1}`,
      name: task.name,
      plugin: task.plugin,
      ...(task.pluginVersion ? { pluginVersion: task.pluginVersion } : {}),
      category: '导入任务',
      iconKey: 'build',
      taskType: 'custom',
      ...(task.image ? { image: task.image } : {}),
      ...(task.command ? { command: task.command } : {}),
      ...(task.timeoutMinutes != null ? { timeoutMinutes: task.timeoutMinutes } : {}),
      ...(task.maxRetries != null ? { maxRetries: task.maxRetries } : {}),
      gateEnabled: Boolean(task.gateEnabled),
    })),
  }));
}

/** 缺失插件提示（导入不阻塞，但要在结果里说清楚） */
function describeMissingPlugins(stages: TemplateTransferStage[]): string | undefined {
  const missing = new Set<string>();
  stages.forEach((stage) =>
    stage.tasks.forEach((task) => {
      if (task.plugin && !isTemplatePluginAvailable(task.plugin)) missing.add(task.plugin);
    }),
  );
  if (missing.size === 0) return undefined;
  return `含 ${missing.size} 个当前环境不存在的插件（${[...missing].join('、')}）；未修正时模板不允许保存、不允许对应流水线运行`;
}

/**
 * 应用导入结果。
 *
 * 逐条判定顺序：名称必填 → 同名且为产品内置（跳过）→ 同名 + skip（跳过）/ update（原地覆盖）
 * → 无同名（新建）。整份文件的校验（大小/格式/条数）在调用这里之前完成，
 * 因此本函数一定是在「可以写入」的前提下执行，失败只针对单条模板。
 *
 * 覆盖口径：**原地覆盖**同名模板的内容（编排、公共配置、全局参数，连同描述与权限），
 * 保留模板 ID 与启用状态，
 * 不新增版本、不保留旧内容；`releasedAt` 只在新建时写入。
 *
 * 权限口径：导入进来的模板权限**由导入入口决定**，本原型模板管理挂在产品设置（企业设置）下，
 * 因此不论新建还是覆盖，落地后的 `permission` 一律为 `enterprise`（企业）。
 */
export function applyTemplateImport({
  items,
  existing,
  strategy,
  now = dayjs().format('YYYY-MM-DD HH:mm:ss'),
  idSeed = Date.now(),
}: {
  items: TemplateTransferItem[];
  existing: PipelineTemplate[];
  strategy: TemplateImportStrategy;
  now?: string;
  idSeed?: number;
}): TemplateImportOutcome {
  const working = [...existing];
  const results: TemplateImportResultItem[] = [];

  items.forEach((item, index) => {
    const name = item.template.name.trim();

    if (!name) {
      results.push({
        key: `import-${idSeed}-${index}`,
        name: item.template.name || UNNAMED_TEMPLATE_LABEL,
        status: 'failed',
        reason: TEMPLATE_IMPORT_REASON.missingName,
      });
      return;
    }

    const target = working.find((template) => template.name === name);

    if (target && target.scope === 'builtin') {
      results.push({
        key: `import-${idSeed}-${index}`,
        name,
        status: 'skipped',
        reason: TEMPLATE_IMPORT_REASON.builtinConflict,
      });
      return;
    }

    if (target && strategy === 'skip') {
      results.push({
        key: `import-${idSeed}-${index}`,
        name,
        status: 'skipped',
        reason: TEMPLATE_IMPORT_REASON.duplicateName,
      });
      return;
    }

    const missingNote = describeMissingPlugins(item.orchestration);

    if (target) {
      const updated: PipelineTemplate = {
        ...target,
        /*
         * 权限按入口判定（产品设置 → 企业），启用状态保持目标模板自己的：
         * 导入内容不改变「这条模板在本环境是启用还是停用」。
         */
        permission: 'enterprise',
        description: item.template.description,
        orchestration: cloneOrchestration(item.orchestration),
        commonConfig: structuredCloneSafe(item.commonConfig),
        globalParameters: structuredCloneSafe(item.globalParameters),
        updatedAt: now,
      };
      working[working.indexOf(target)] = updated;
      results.push({
        key: `import-${idSeed}-${index}`,
        name,
        status: 'updated',
        reason: ['原地覆盖当前内容', missingNote]
          .filter(Boolean)
          .join('；'),
      });
      return;
    }

    const created: PipelineTemplate = {
      id: `tpl-imported-${idSeed}-${index + 1}`,
      name,
      allowNodeChangeOnCreate: item.template.allowNodeChangeOnCreate,
      /*
       * 存量字段（待废弃）：导入进来的模板没有分组，统一占位「未分组」，本页面不使用该字段。
       * 另外文件里的条目一律按**企业自建**落地：导出范围只含企业自建，
       * 即便有人手改文件把 scope 标成 builtin，也不允许凭空造出「产品内置」模板。
       */
      groupName: '未分组',
      releasedAt: now,
      updatedAt: now,
      description: item.template.description,
      scope: 'enterprise',
      /* 权限由导入入口决定：本入口在产品设置（企业设置）下，因此一律企业权限 */
      permission: 'enterprise',
      enabled: true,
      orchestration: cloneOrchestration(item.orchestration),
      commonConfig: structuredCloneSafe(item.commonConfig),
      globalParameters: structuredCloneSafe(item.globalParameters),
    };
    working.push(created);
    results.push({
      key: `import-${idSeed}-${index}`,
      name,
      status: 'created',
      ...(missingNote ? { reason: missingNote } : {}),
    });
  });

  return {
    results,
    templates: working,
    summary: {
      total: results.length,
      created: results.filter((item) => item.status === 'created').length,
      updated: results.filter((item) => item.status === 'updated').length,
      skipped: results.filter((item) => item.status === 'skipped').length,
      failed: results.filter((item) => item.status === 'failed').length,
    },
  };
}

/* ────────────────────────── 内置示例文件 ────────────────────────── */

/**
 * 演示用示例文件：一份文档覆盖五种典型情形——
 * 1. 新建（文档里的模板名在目标环境不存在）；
 * 2. 同名跳过（与现有企业自建模板同名，默认策略下跳过）；
 * 3. 与**产品内置**模板同名 → 跳过且给出「不可覆盖」原因；
 * 4. 插件缺失（引用 MAVEN_UNIT_TEST）→ 仍新建成功，并带上插件缺失提示；
 * 5. 字段不合法（缺模板名称）→ 导入失败。
 */
export function createSampleTemplateDocumentJson(): string {
  const document: TemplateDocumentTransferSample = {
    format: TEMPLATE_DOCUMENT_FORMAT,
    formatVersion: TEMPLATE_DOCUMENT_FORMAT_VERSION,
    exportedAt: '2026-11-16 10:24:00',
    scope: 'enterprise',
    templates: [
      {
        // ① 新建
        template: {
          name: '内网 Java 编译流水线',
          description: '内网环境下的 Java 编译与归档，含主机环境准备，导入后可直接落地成新模板。',
          allowNodeChangeOnCreate: true,
        },
        orchestration: [
          {
            name: '环境准备',
            mode: 'serial',
            needsApproval: false,
            tasks: [
              {
                name: '准备编译环境',
                plugin: 'HOST_SCRIPT',
                pluginVersion: 'v1.0',
                image: 'alpine:3.19',
                command: 'sh -c "java -version"',
                timeoutMinutes: 10,
                maxRetries: 1,
                gateEnabled: false,
              },
            ],
          },
          {
            name: '编译与归档',
            mode: 'serial',
            needsApproval: false,
            tasks: [
              {
                name: 'Maven 编译构建',
                plugin: 'JAVA_MAVEN_BUILD',
                pluginVersion: 'v1.0.0',
                image: 'maven:3.9-eclipse-temurin-17',
                command: 'mvn -B clean package -DskipTests',
                timeoutMinutes: 30,
                maxRetries: 0,
                gateEnabled: false,
              },
              {
                name: '归档构建产物',
                plugin: 'ARTIFACT_ARCHIVE',
                pluginVersion: 'v1.2.0',
                command: 'archive target/*.jar',
                timeoutMinutes: 10,
                maxRetries: 0,
                gateEnabled: false,
              },
            ],
          },
        ],
        commonConfig: {
          schedule: { enabled: false, cron: '', timezone: 'Asia/Shanghai' },
          webhook: { enabled: false, url: '', secretRef: '示例回调密钥' },
          buildSettings: { concurrency: 'allow', timeoutMinutes: 120, maxRetries: 1, credentialRef: '企业构建凭证' },
        },
        globalParameters: [
          {
            name: 'JDK_VERSION',
            type: 'select',
            defaultValue: '17',
            required: true,
            options: ['11', '17'],
            description: '编译使用的 JDK 版本',
          },
          {
            name: 'SKIP_TESTS',
            type: 'boolean',
            defaultValue: 'false',
            required: false,
            description: '打开后跳过单元测试',
          },
        ],
      },
      {
        // ② 同名跳过（与现有企业自建模板同名）
        template: {
          name: '容器镜像构建与推送',
          description: '示例文件里的同名模板：默认策略下跳过，不改动目标环境已有模板。',
          allowNodeChangeOnCreate: true,
        },
        orchestration: [
          {
            name: '镜像构建',
            mode: 'serial',
            needsApproval: false,
            tasks: [
              {
                name: '构建并推送镜像',
                plugin: 'DOCKER_BUILD_PUSH',
                pluginVersion: 'v9.9.9',
                command: 'docker build .',
                timeoutMinutes: 30,
                maxRetries: 0,
                gateEnabled: false,
              },
            ],
          },
        ],
        commonConfig: {
          schedule: { enabled: false, cron: '', timezone: 'Asia/Shanghai' },
          webhook: { enabled: false, url: '' },
          buildSettings: { concurrency: 'allow', timeoutMinutes: 60, maxRetries: 0 },
        },
        globalParameters: [],
      },
      {
        // ③ 与产品内置模板同名 → 无论策略都跳过
        template: {
          name: 'Java Maven 标准构建',
          description: '示例文件里与系统预置模板同名的条目，用于演示「系统预置不可覆盖」。',
          allowNodeChangeOnCreate: true,
        },
        orchestration: [
          {
            name: '编译构建',
            mode: 'serial',
            needsApproval: false,
            tasks: [
              {
                name: 'Maven 编译构建',
                plugin: 'JAVA_MAVEN_BUILD',
                pluginVersion: 'v1.0.0',
                image: 'maven:3.9-eclipse-temurin-17',
                command: 'mvn -B clean package -DskipTests',
                timeoutMinutes: 20,
                maxRetries: 0,
                gateEnabled: false,
              },
            ],
          },
        ],
        commonConfig: {
          schedule: { enabled: false, cron: '', timezone: 'Asia/Shanghai' },
          webhook: { enabled: false, url: '' },
          buildSettings: { concurrency: 'allow', timeoutMinutes: 90, maxRetries: 0 },
        },
        globalParameters: [],
      },
      {
        // ④ 插件缺失：不阻塞导入，结果里带上提示
        template: {
          name: '主机编译插件标准编排（内网版）',
          description: '引用了一个当前环境不存在的插件（MAVEN_UNIT_TEST），导入仍会成功。',
          allowNodeChangeOnCreate: true,
        },
        orchestration: [
          {
            name: '编译与单测',
            mode: 'serial',
            needsApproval: false,
            tasks: [
              {
                name: '主机编译构建',
                plugin: 'JAVA_MAVEN_BUILD',
                pluginVersion: 'v1.0.0',
                image: 'maven:3.9-eclipse-temurin-17',
                command: 'mvn -B clean package -DskipTests',
                timeoutMinutes: 30,
                maxRetries: 0,
                gateEnabled: false,
              },
              {
                name: 'Maven 单元测试',
                plugin: 'MAVEN_UNIT_TEST',
                pluginVersion: 'v2.1.0',
                image: 'maven:3.9-eclipse-temurin-17',
                command: 'mvn -B test',
                timeoutMinutes: 25,
                maxRetries: 1,
                gateEnabled: true,
              },
            ],
          },
        ],
        commonConfig: {
          schedule: { enabled: true, cron: '0 2 * * *', timezone: 'Asia/Shanghai' },
          webhook: { enabled: false, url: '', secretRef: '主机运维回调密钥' },
          buildSettings: { concurrency: 'serialize', timeoutMinutes: 180, maxRetries: 1, credentialRef: '主机运维凭证' },
        },
        globalParameters: [
          {
            name: 'HOST_GROUP',
            type: 'select',
            defaultValue: 'proxima',
            required: true,
            options: ['proxima', 'Gitee-Repo'],
            description: '编译所用的主机组',
          },
        ],
      },
      {
        // ⑤ 字段不合法：缺模板名称
        template: {
          description: '这条模板没有名称，用于演示「模板配置缺少必填的模板名称」。',
          allowNodeChangeOnCreate: true,
        },
        orchestration: [],
        commonConfig: {
          schedule: { enabled: false, cron: '', timezone: 'Asia/Shanghai' },
          webhook: { enabled: false, url: '' },
          buildSettings: { concurrency: 'allow', timeoutMinutes: 60, maxRetries: 0 },
        },
        globalParameters: [],
      },
    ],
  };

  return JSON.stringify(document, null, 2);
}

/** 示例文档里「缺名称」那条的结构（仅本地类型用，名称可选） */
interface TemplateDocumentTransferSample extends Omit<TemplateTransferDocument, 'templates'> {
  templates: (Omit<TemplateTransferItem, 'template'> & {
    template: Omit<TemplateTransferMeta, 'name'> & { name?: string };
  })[];
}

/** 示例文件的文件名（与真实导出文件同前缀，便于演示时辨认） */
export const SAMPLE_TEMPLATE_FILE_NAME = '流水线模板-示例文件.json';

/** 构造示例 File，直接喂给 Upload 的 fileList（beforeUpload 返回 false，不走上传） */
export function createSampleTemplateFile(): File {
  return new File([createSampleTemplateDocumentJson()], SAMPLE_TEMPLATE_FILE_NAME, {
    type: 'application/json',
  });
}

/**
 * 模板里引用了缺失插件的任务（模板管理页的列表与查看抽屉用它标红）。
 * 与编排页同一份判定：插件缺失不阻塞模板保存/导入，只在查看与运行时提示。
 */
export function findTemplateMissingTasks(template: PipelineTemplate) {
  return listMissingPluginTasks(template);
}
