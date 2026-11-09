import { parse } from 'yaml';
import {
  PIPELINE_SOURCE_KIND_META,
  createDefaultTriggerConfig,
  createDefaultVoteConfig,
  getTriggerEvents,
  isCodeKind,
  isGerritKind,
  type PipelineSource,
  type PipelineSourceKind,
  type TriggerRuleValue,
} from '../data/mockPipelineSources';

/**
 * 画布源 ⇄ YAML 的 sources 段互转。
 *
 * 画布、YAML、源配置抽屉三处必须同源，否则会出现
 * 「画布上 3 张源卡、YAML 里只有 1 个 sources」这种自相矛盾的界面，
 * 所以图形化保存时也要把源写回 YAML，而不是只读不改。
 *
 * 段结构（一处定义，两处消费）：
 *   sources:
 *     <唯一标识>:
 *       type: code|gitlab|svn|repo|jfrog|pipeline|delivery
 *       aliasName: 展示名
 *       repo: 仓库 / 制品库 / 子流水线标识
 *       branch: 默认分支（仅代码类源）
 *       workspace:
 *         dir: ./            # 仅代码类源
 *       trigger:
 *         enabled: true
 *         events: [codeCommit, createUpdatePR]
 *         rules:
 *           branchMatchRules:
 *             - { mode: include, pattern: master }
 *         followRepoPermission: true   # 仅代码库源：忽略流水线触发权限
 */

const SOURCE_TYPES = new Set<string>(Object.keys(PIPELINE_SOURCE_KIND_META));

export function buildSourcesDoc(sources: PipelineSource[]): Record<string, unknown> {
  const doc: Record<string, unknown> = {};
  for (const source of sources) {
    // 唯一标识是这段的 key：没填的源不写入，避免生成一个空壳条目
    const key = source.workspaceId.trim();
    if (!key) continue;

    const entry: Record<string, unknown> = {
      type: source.kind,
      aliasName: source.displayName || source.refKey || key,
      repo: source.refKey,
    };
    if (isCodeKind(source.kind) && source.defaultBranch) entry.branch = source.defaultBranch;

    // Gerrit 额外记录服务地址与投票回写配置：合入判定依赖这张票，不能只留在界面状态里
    if (isGerritKind(source.kind)) {
      if (source.gerritEndpoint) entry.endpoint = source.gerritEndpoint;
      if (source.vote?.enabled) {
        entry.vote = {
          account: source.vote.account,
          label: source.vote.label,
          withComment: source.vote.withComment,
          voteNegativeOnFail: source.vote.voteNegativeOnFail,
        };
      }
    }

    if (isCodeKind(source.kind) && source.workspaceDir) {
      entry.workspace = { dir: source.workspaceDir };
    }

    // 触发配置：未启用时只写 enabled: false，不写一堆空规则
    const trigger: Record<string, unknown> = { enabled: source.trigger.enabled };
    if (source.trigger.enabled) {
      const events = getTriggerEvents(source.kind)
        .filter((e) => source.trigger.events[e.key])
        .map((e) => e.key);
      trigger.events = events;
      const rules: Record<string, TriggerRuleValue[]> = {};
      for (const [ruleKey, values] of Object.entries(source.trigger.rules)) {
        const filled = values.filter((v) => v.pattern.trim());
        if (filled.length > 0) rules[ruleKey] = filled;
      }
      if (Object.keys(rules).length > 0) trigger.rules = rules;
      // 跟随代码库权限：只在代码库源 + 开启时写入（其他源没这个概念，写了会被误读为支持）
      if (source.kind === 'code' && source.trigger.followRepoPermission) {
        trigger.followRepoPermission = true;
      }
    }
    entry.trigger = trigger;

    doc[key] = entry;
  }
  return doc;
}

interface RawSourceEntry {
  type?: string;
  aliasName?: string;
  repo?: string;
  endpoint?: string;
  branch?: string;
  workspace?: { dir?: string };
  vote?: {
    account?: string;
    label?: string;
    withComment?: boolean;
    voteNegativeOnFail?: boolean;
  };
  trigger?: {
    enabled?: boolean;
    events?: string[];
    followRepoPermission?: boolean;
    rules?: Record<string, Array<{ mode?: string; pattern?: string; matchValue?: string }>>;
  };
}

/** YAML 的 sources 段 → 画布源（缺字段一律按代码源兜底，保证画布不空） */
export function parseSourcesFromYaml(yamlText: string): PipelineSource[] {
  let doc: { sources?: Record<string, RawSourceEntry> } | null = null;
  try {
    doc = parse(yamlText) as { sources?: Record<string, RawSourceEntry> } | null;
  } catch {
    return [];
  }
  const raw = doc?.sources;
  if (!raw || typeof raw !== 'object') return [];

  return Object.entries(raw).map(([key, entry], index) => {
    const kind: PipelineSourceKind =
      typeof entry?.type === 'string' && SOURCE_TYPES.has(entry.type)
        ? (entry.type as PipelineSourceKind)
        : 'code';
    const refKey = entry?.repo ?? entry?.endpoint ?? key;

    const trigger = createDefaultTriggerConfig(entry?.trigger?.enabled === true);
    // 跟随代码库权限只对 Gitee Code 源成立（与抽屉里的可见性判定同一口径：
    // isCodeKind 表示「有分支」，还包含 GitLab / SVN / Gerrit，这里不能用它）
    trigger.followRepoPermission =
      kind === 'code' && entry?.trigger?.followRepoPermission === true;
    if (Array.isArray(entry?.trigger?.events)) {
      const events = trigger.events as Record<string, boolean>;
      for (const eventKey of entry.trigger.events) {
        if (typeof eventKey === 'string') events[eventKey] = true;
      }
    }
    if (entry?.trigger?.rules && typeof entry.trigger.rules === 'object') {
      for (const [ruleKey, values] of Object.entries(entry.trigger.rules)) {
        if (!Array.isArray(values)) continue;
        trigger.rules[ruleKey] = values.map((v) => ({
          mode: v?.mode,
          pattern: v?.pattern ?? v?.matchValue ?? '',
        }));
      }
    }

    const vote = isGerritKind(kind)
      ? {
          ...createDefaultVoteConfig(Boolean(entry?.vote)),
          account: entry?.vote?.account ?? '',
          label: entry?.vote?.label ?? 'Verified',
          withComment: entry?.vote?.withComment ?? true,
          voteNegativeOnFail: entry?.vote?.voteNegativeOnFail ?? true,
        }
      : undefined;

    return {
      id: `source-yaml-${index + 1}`,
      order: index + 1,
      kind,
      displayName: entry?.aliasName ?? refKey,
      refKey,
      defaultBranch: isCodeKind(kind) ? (entry?.branch ?? 'master') : undefined,
      trigger,
      workspaceId: key,
      workspaceDir: isCodeKind(kind) ? (entry?.workspace?.dir ?? './') : undefined,
      gerritEndpoint: isGerritKind(kind) ? entry?.endpoint : undefined,
      vote,
    };
  });
}
