/**
 * 0904 迭代：流水线源类型与默认工作区标识
 *
 * - code          代码源（code 平台）
 * - gitlab        GitLab 代码源
 * - svn           SVN 代码源
 * - repo          制品源（自建 repo 仓库）
 * - jfrog         JFrog 制品源
 * - pipeline      流水线源（嵌套流水线 / 子流水线）
 * - delivery      集成交付源（产品 / 服务）
 *
 * 工作区标识（`workspaceId`）的默认值规则：
 * 1. 代码源（code / gitlab / svn）默认为代码库的英文名称。
 * 2. 制品源（repo / jfrog）默认为制品库标识。
 * 3. 流水线源默认为当前流水线的 configId。
 * 4. 集成交付源默认为产品 / 服务的 id。
 * 5. 多源场景下，如果默认标识在已存在的工作区中重名，自动在末尾追加 4 位随机字符。
 *
 * 详见：spec/工作区配置-0904迭代.md
 */

/** 源大类 */
export type SourceCategory =
  | 'code' // 代码源（code / gitlab / svn）
  | 'artifact' // 制品源（repo / jfrog）
  | 'pipeline' // 流水线源
  | 'delivery'; // 集成交付源

/** 源具体类型（用于 UI 展示） */
export type PipelineSourceKind =
  | 'code'
  | 'gitlab'
  | 'svn'
  | 'repo'
  | 'jfrog'
  | 'pipeline'
  | 'delivery';

export interface PipelineSourceKindMeta {
  kind: PipelineSourceKind;
  /** 分类（用于生成默认 workspaceId） */
  category: SourceCategory;
  /** UI 展示名 */
  label: string;
  /** 图标字符（生产 UI 用品牌图标，原型用首字母 + 颜色） */
  shortName: string;
  /** 标签背景色 */
  color: string;
}

export const PIPELINE_SOURCE_KIND_META: Record<PipelineSourceKind, PipelineSourceKindMeta> = {
  code: { kind: 'code', category: 'code', label: '代码库', shortName: 'Co', color: '#1677ff' },
  gitlab: { kind: 'gitlab', category: 'code', label: 'GitLab', shortName: 'Gl', color: '#fa8c16' },
  svn: { kind: 'svn', category: 'code', label: 'SVN', shortName: 'Sn', color: '#13c2c2' },
  repo: { kind: 'repo', category: 'artifact', label: 'Repo 制品库', shortName: 'Rp', color: '#722ed1' },
  jfrog: { kind: 'jfrog', category: 'artifact', label: 'JFrog', shortName: 'Jf', color: '#52c41a' },
  pipeline: { kind: 'pipeline', category: 'pipeline', label: '流水线源', shortName: 'Pl', color: '#2f54eb' },
  delivery: { kind: 'delivery', category: 'delivery', label: '集成交付', shortName: 'Dl', color: '#eb2f96' },
};

/** 自动触发配置（代码源） */
export interface SourceTriggerConfig {
  /** 是否启用自动触发 */
  enabled: boolean;
  /** 触发事件勾选 */
  events: {
    codeCommit: boolean;
    createUpdatePR: boolean;
    createTag: boolean;
  };
  /** 分支匹配规则（代码提交） */
  branchMatchRules: string[];
  /** 提交文件/目录匹配规则（代码提交） */
  fileDirMatchRules: string[];
  /** 提交信息匹配规则（代码提交）：每条规则可选正则匹配/正则排除 */
  commitMsgMatchRules: Array<{ mode: 'include' | 'exclude'; pattern: string }>;
  /** 提交文件/目录匹配规则（创建/更新 PR）：支持精确匹配 / 正则匹配 */
  prFileDirMatchRules: Array<{ mode: 'exact' | 'regex'; pattern: string }>;
  /** 目标分支匹配规则（创建/更新 PR） */
  prTargetBranchRules: string[];
  /** 匹配规则（创建标签） */
  tagMatchRules: string[];
}

export function createDefaultTriggerConfig(enabled = false): SourceTriggerConfig {
  return {
    enabled,
    events: { codeCommit: enabled, createUpdatePR: enabled, createTag: enabled },
    branchMatchRules: [],
    fileDirMatchRules: [],
    commitMsgMatchRules: [],
    prFileDirMatchRules: [],
    prTargetBranchRules: [],
    tagMatchRules: [],
  };
}

/** 流水线源（编辑页右侧「源配置」面板使用） */
export interface PipelineSource {
  id: string;
  /** 源在面板中的顺序 */
  order: number;
  kind: PipelineSourceKind;
  /** 源展示名（用于头部卡片） */
  displayName: string;
  /** 所属空间（仅代码 / 制品源使用） */
  space?: string;
  /** 代码库 / 制品库标识，用于生成默认 workspaceId */
  refKey: string;
  /** 默认分支 / 标签（仅代码源使用） */
  defaultBranch?: string;
  /** 自动触发配置 */
  trigger: SourceTriggerConfig;
  /** 工作区标识：用户可编辑，初始按规则生成 */
  workspaceId: string;
  /** 工作目录：代码克隆的相对路径，默认等于代码库名称（refKey） */
  workspaceDir?: string;
}

/** 生成 4 位随机字符（用于多源重名兜底） */
function randomTail(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 4; i++) {
    s += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return s;
}

/**
 * 根据源类型与基础 key 生成默认工作区标识。
 * - code / gitlab / svn：原样返回 refKey（已要求英文）
 * - repo / jfrog：原样返回 refKey
 * - pipeline：refKey 视为流水线的 configId，原样返回
 * - delivery：refKey 视为产品 / 服务 id，原样返回
 */
export function suggestDefaultWorkspaceId(
  _kind: PipelineSourceKind,
  refKey: string,
): string {
  return refKey.trim();
}

/**
 * 处理多源重名：在已存在工作区集合中兜底追加 4 位随机字符。
 * - 第一个源直接使用默认标识
 * - 后续源若与已存在的工作区标识重名，追加 4 位随机字符
 */
export function resolveWorkspaceIds(sources: Array<{ kind: PipelineSourceKind; refKey: string }>): string[] {
  const used = new Set<string>();
  return sources.map((source) => {
    const base = suggestDefaultWorkspaceId(source.kind, source.refKey);
    if (!used.has(base)) {
      used.add(base);
      return base;
    }
    // 重名兜底：base + 4 位随机字符
    let candidate = `${base}_${randomTail()}`;
    while (used.has(candidate)) {
      candidate = `${base}_${randomTail()}`;
    }
    used.add(candidate);
    return candidate;
  });
}

/** 示例源数据（演示用） */
export const DEMO_PIPELINE_SOURCES: PipelineSource[] = [
  {
    id: 'src-1',
    order: 1,
    kind: 'code',
    displayName: 'harmony-linter-demo',
    space: 'osc/osc-admin',
    refKey: 'harmony-linter-demo',
    defaultBranch: 'master',
    trigger: {
      enabled: true,
      events: { codeCommit: true, createUpdatePR: true, createTag: true },
      branchMatchRules: [],
      fileDirMatchRules: [],
    commitMsgMatchRules: [],
    prFileDirMatchRules: [],
    prTargetBranchRules: [],
      tagMatchRules: [],
    },
    workspaceId: 'harmony-linter-demo',
    workspaceDir: 'harmony-linter-demo',
  },
  {
    id: 'src-2',
    order: 2,
    kind: 'code',
    displayName: 'harmony-linter-shared',
    space: 'osc/osc-admin',
    refKey: 'harmony-linter-demo', // 模拟重名：与 src-1 默认值相同
    defaultBranch: 'main',
    trigger: createDefaultTriggerConfig(false),
    workspaceId: 'harmony-linter-demo_a3f2', // 重名后兜底
    workspaceDir: 'harmony-linter-demo',
  },
  {
    id: 'src-3',
    order: 3,
    kind: 'repo',
    displayName: 'release-build',
    refKey: 'release-build',
    trigger: createDefaultTriggerConfig(false),
    workspaceId: 'release-build',
    workspaceDir: 'release-build',
  },
];

/** 工作区标识校验：英文 / 数字 / 下划线 / 中划线 */
export const WORKSPACE_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

export function isValidWorkspaceId(value: string): boolean {
  return WORKSPACE_ID_PATTERN.test(value);
}
