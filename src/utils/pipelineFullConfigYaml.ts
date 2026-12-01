import { parse, stringify } from 'yaml';
import type {
  GroupRobotKind,
  NotifyMethod,
  NotifyTargetType,
  PipelineNotifyRule,
} from '../data/mockPipelines';
import { GROUP_ROBOT_KIND_OF_METHOD } from '../data/mockPipelineAdvancedConfig';
import { listPipelineTags } from '../data/mockPipelineTags';
import {
  SECURITY_LEVELS,
  SECURITY_LEVEL_LABELS,
  type SecurityLevel,
} from './securityClassification';

/**
 * 图形化能配的一切，YAML 都必须能写出来。
 *
 * 图形化页签拆成「基础配置 / 参数设计 / 触发与运行 / 通知及高级配置」四块表单，
 * 这些表单里的值原本只活在组件 state 里，YAML 只承载 stages / variables / sources，
 * 于是「用 YAML 维护整条流水线」并不成立 —— 切过去以后还有一半配置没处改。
 *
 * 这里把表单侧剩下三块用平台扩展段写进同一份文件（沿用 `x-pipe-parameters` 的既有约定）：
 * - `x-pipe-meta`    基础信息：分组 / 标签 / 密级 / 保密期限
 * - `x-pipe-trigger` 触发与运行：定时、Webhook、并发数、超时
 * - `x-pipe-notify`  通知：一条流水线可多条，各自场景与对象
 *
 * 段名前缀 `x-pipe-` 明确表示「平台内部使用」，不影响脚本执行；
 * 用户手写时即使删掉这些段也不会让流水线跑不起来，只是回图形化时要重新填。
 */

export const PIPELINE_META_KEY = 'x-pipe-meta';
export const PIPELINE_TRIGGER_KEY = 'x-pipe-trigger';
export const PIPELINE_NOTIFY_KEY = 'x-pipe-notify';

/**
 * 段落书写顺序。
 * YAML 是给人读的，顺序按「这条流水线是什么 → 用什么参数 → 从哪拉代码 →
 * 什么时候跑 → 跑出结果告诉谁 → 跑什么 → 跑完回调谁」排，而不是按内部字段顺序。
 */
const SECTION_ORDER = [
  'pipelineName',
  PIPELINE_META_KEY,
  'variables',
  'x-pipe-parameters',
  'sources',
  PIPELINE_TRIGGER_KEY,
  PIPELINE_NOTIFY_KEY,
  'stages',
  'postCalls',
];

/** 基础信息（`x-pipe-meta` 段） */
export interface PipelineMetaConfig {
  groupName?: string;
  /** 标签 ID 列表；写进 YAML 时转成标签名称，读回时再匹配 ID */
  tags?: string[];
  securityClassification?: SecurityLevel;
  confidentialityPeriod?: number;
}

/** 触发与运行控制（`x-pipe-trigger` 段） */
export interface PipelineRuntimeConfig {
  cron?: string;
  webhookUrl?: string;
  concurrency?: number;
  timeoutMinutes?: number;
}

/** 密级：既认中文（机密）也认标识（jimi），手写时两种写法都不会被当成非法值 */
function parseSecurityLevel(raw: unknown): SecurityLevel | undefined {
  if (typeof raw !== 'string') return undefined;
  const text = raw.trim();
  if (!text) return undefined;
  const byKey = SECURITY_LEVELS.find((level) => level === text);
  if (byKey) return byKey;
  const byLabel = SECURITY_LEVELS.find((level) => SECURITY_LEVEL_LABELS[level] === text);
  return byLabel;
}

function readDoc(yamlText: string): Record<string, unknown> | null {
  try {
    const parsed = parse(yamlText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** 读基础信息段；没有该段时返回 undefined（表示「这份 YAML 没管这件事」） */
export function readMetaFromYaml(yamlText: string): PipelineMetaConfig | undefined {
  const doc = readDoc(yamlText);
  const raw = doc?.[PIPELINE_META_KEY];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const meta = raw as Record<string, unknown>;

  const tagIds: string[] = [];
  if (Array.isArray(meta.tags)) {
    const byName = new Map(listPipelineTags().map((tag) => [tag.name.trim(), tag.id]));
    for (const item of meta.tags) {
      if (typeof item !== 'string') continue;
      // 手写标签时可能直接写 ID，两种都认
      const id = byName.get(item.trim()) ?? item.trim();
      if (id) tagIds.push(id);
    }
  }

  const period =
    typeof meta.confidentialityPeriod === 'number'
      ? meta.confidentialityPeriod
      : typeof meta.confidentialityPeriod === 'string' && meta.confidentialityPeriod.trim()
        ? Number(meta.confidentialityPeriod.trim())
        : undefined;

  return {
    groupName: typeof meta.group === 'string' && meta.group.trim() ? meta.group.trim() : undefined,
    tags: tagIds.length > 0 ? tagIds : undefined,
    securityClassification: parseSecurityLevel(meta.securityClassification),
    confidentialityPeriod: Number.isFinite(period) && period ? period : undefined,
  };
}

/** 读触发与运行控制段 */
export function readRuntimeFromYaml(yamlText: string): PipelineRuntimeConfig | undefined {
  const doc = readDoc(yamlText);
  const raw = doc?.[PIPELINE_TRIGGER_KEY];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const trigger = raw as Record<string, unknown>;

  const toNumber = (value: unknown): number | undefined => {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
    return undefined;
  };

  return {
    cron: typeof trigger.cron === 'string' ? trigger.cron : undefined,
    webhookUrl: typeof trigger.webhookUrl === 'string' ? trigger.webhookUrl : undefined,
    concurrency: toNumber(trigger.concurrency),
    timeoutMinutes: toNumber(trigger.timeoutMinutes),
  };
}

const NOTIFY_TARGET_TYPES: NotifyTargetType[] = ['triggerUser', 'specified', 'groupChat'];

/** 通知方式取值：脚本里存英文常量，界面翻成中文 */
const NOTIFY_METHODS: NotifyMethod[] = ['inApp', 'email', 'feishu', 'wecom', 'webhook'];

/** 读通知段；没有该段时返回 undefined，避免把「脚本里没写通知」误判成「通知全删了」 */
export function readNotifyRulesFromYaml(yamlText: string): PipelineNotifyRule[] | undefined {
  const doc = readDoc(yamlText);
  const raw = doc?.[PIPELINE_NOTIFY_KEY];
  if (!Array.isArray(raw)) return undefined;

  return raw.map((item, index) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    const targetType =
      typeof entry.targetType === 'string' &&
      NOTIFY_TARGET_TYPES.includes(entry.targetType as NotifyTargetType)
        ? (entry.targetType as NotifyTargetType)
        : 'triggerUser';
    const methods: NotifyMethod[] = Array.isArray(entry.methods)
      ? entry.methods.filter(
          (method): method is NotifyMethod =>
            typeof method === 'string' && NOTIFY_METHODS.includes(method as NotifyMethod),
        )
      : ['inApp'];
    /* 群机器人类型由「通知方式」里那个群能力方式决定；脚本里也可以显式写 groupRobotKind */
    const robotKind =
      typeof entry.groupRobotKind === 'string'
        ? (entry.groupRobotKind as GroupRobotKind)
        : GROUP_ROBOT_KIND_OF_METHOD[methods[0]];
    return {
      id: `notify-yaml-${index + 1}`,
      name:
        typeof entry.name === 'string' && entry.name.trim()
          ? entry.name
          : `通知 ${index + 1}`,
      enabled: entry.enabled !== false,
      /* 从脚本读出来的都是这条流水线自己的配置，不是 one 下发的继承项 */
      source: 'custom',
      scenes: Array.isArray(entry.scenes)
        ? entry.scenes.filter((scene): scene is string => typeof scene === 'string')
        : [],
      targetType,
      /* 脚本里没写 methods（历史脚本）时回落站内信：与新建通知的默认值同一口径，
         不让一次「YAML → 图形化」把通知变成没人收得到的空渠道 */
      methods,
      targetIds:
        targetType === 'specified' && Array.isArray(entry.targetIds)
          ? entry.targetIds.filter((id): id is string => typeof id === 'string')
          : [],
      /* 群机器人相关字段只在「通知到群」时有意义，其它对象类型下不带出来 */
      ...(targetType === 'groupChat'
        ? {
            ...(robotKind ? { groupRobotKind: robotKind } : {}),
            ...(typeof entry.groupWebhook === 'string' ? { groupWebhook: entry.groupWebhook } : {}),
            ...(typeof entry.groupWebhookSecret === 'string'
              ? { groupWebhookSecret: entry.groupWebhookSecret }
              : {}),
          }
        : {}),
      content: typeof entry.content === 'string' ? entry.content : '',
    };
  });
}

/** 按阅读顺序重排顶层段，避免 JSON 顺序把扩展段都堆到文件末尾 */
function reorderDoc(doc: Record<string, unknown>): Record<string, unknown> {
  const ordered: Record<string, unknown> = {};
  for (const key of SECTION_ORDER) {
    if (key in doc) ordered[key] = doc[key];
  }
  for (const [key, value] of Object.entries(doc)) {
    if (!(key in ordered)) ordered[key] = value;
  }
  return ordered;
}

export interface FullConfigPayload {
  /** 基础信息；不传则保留 YAML 里已有的 `x-pipe-meta` */
  meta?: PipelineMetaConfig;
  /** 触发与运行；不传则保留已有 `x-pipe-trigger` */
  runtime?: PipelineRuntimeConfig;
  /** 通知；不传则保留已有 `x-pipe-notify` */
  notify?: PipelineNotifyRule[];
}

/** 图形化 → YAML：把表单侧的三块配置写进同一份脚本 */
export function mergeFullConfigIntoYaml(yamlText: string, payload: FullConfigPayload): string {
  const base = readDoc(yamlText) ?? {};
  const next: Record<string, unknown> = { ...base };

  if (payload.meta) {
    const { groupName, tags, securityClassification, confidentialityPeriod } = payload.meta;
    const metaDoc: Record<string, unknown> = {};
    if (groupName?.trim()) metaDoc.group = groupName.trim();
    if (tags && tags.length > 0) {
      const byId = new Map(listPipelineTags().map((tag) => [tag.id, tag.name]));
      metaDoc.tags = tags.map((id) => byId.get(id) ?? id);
    }
    if (securityClassification) {
      metaDoc.securityClassification = SECURITY_LEVEL_LABELS[securityClassification];
    }
    if (confidentialityPeriod) metaDoc.confidentialityPeriod = confidentialityPeriod;
    if (Object.keys(metaDoc).length > 0) {
      next[PIPELINE_META_KEY] = metaDoc;
    } else {
      delete next[PIPELINE_META_KEY];
    }
  }

  if (payload.runtime) {
    const { cron, webhookUrl, concurrency, timeoutMinutes } = payload.runtime;
    const triggerDoc: Record<string, unknown> = {};
    if (cron?.trim()) triggerDoc.cron = cron.trim();
    if (webhookUrl?.trim()) triggerDoc.webhookUrl = webhookUrl.trim();
    if (typeof concurrency === 'number') triggerDoc.concurrency = concurrency;
    if (typeof timeoutMinutes === 'number') triggerDoc.timeoutMinutes = timeoutMinutes;
    if (Object.keys(triggerDoc).length > 0) {
      next[PIPELINE_TRIGGER_KEY] = triggerDoc;
    } else {
      delete next[PIPELINE_TRIGGER_KEY];
    }
  }

  if (payload.notify) {
    const notifyDoc = payload.notify.map((rule) => ({
      name: rule.name,
      enabled: rule.enabled,
      scenes: rule.scenes,
      methods: rule.methods,
      targetType: rule.targetType,
      targetIds: rule.targetIds,
      ...(rule.groupWebhook ? { groupWebhook: rule.groupWebhook } : {}),
      content: rule.content,
    }));
    if (notifyDoc.length > 0) {
      next[PIPELINE_NOTIFY_KEY] = notifyDoc;
    } else {
      delete next[PIPELINE_NOTIFY_KEY];
    }
  }

  return stringify(reorderDoc(next), { indent: 2, lineWidth: 0 });
}

/**
 * YAML 里承载了哪些配置 —— 供页面说明条逐项列给用户看。
 * 与 `SECTION_ORDER` 同源，改段名时两处不会说岔。
 */
export const FULL_CONFIG_SECTIONS: { key: string; label: string }[] = [
  { key: 'pipelineName', label: '流水线名称' },
  { key: PIPELINE_META_KEY, label: '分组 / 标签 / 密级' },
  { key: 'variables', label: '参数' },
  { key: 'sources', label: '代码源与事件触发' },
  { key: PIPELINE_TRIGGER_KEY, label: '定时 / 并发 / 超时' },
  { key: PIPELINE_NOTIFY_KEY, label: '通知' },
  { key: 'stages', label: '阶段与任务' },
  { key: 'postCalls', label: '后置调用' },
];
