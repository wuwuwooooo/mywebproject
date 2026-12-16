/**
 * 标签库（产品配置 → 流水线标签）
 *
 * 标签是流水线的自由分类维度，统一在「产品配置 / 流水线标签」维护，
 * 流水线基础信息只能从这里选用，不允许在流水线里随手新建（否则标签库会退化成自由文本，
 * 筛选、统计、权限继承全部失效）。
 *
 * 级别：
 * - enterprise：企业级，全企业所有空间均可引用，由企业管理员维护；
 * - space：空间级，仅当前空间内的流水线可引用，由空间管理员维护。
 *
 * ★ 流水线只存标签 ID（`PipelineItem.tags`），不存名称 —— 这样重命名标签不会断开引用。
 */

import { PIPELINES } from './mockPipelines';

export type PipelineTagScope = 'enterprise' | 'space';

export const PIPELINE_TAG_SCOPES: PipelineTagScope[] = ['enterprise', 'space'];

export const PIPELINE_TAG_SCOPE_LABEL: Record<PipelineTagScope, string> = {
  enterprise: '企业',
  space: '空间',
};

export const PIPELINE_TAG_SCOPE_DESC: Record<PipelineTagScope, string> = {
  enterprise:
    '企业标签在全企业所有空间内均可引用，由企业管理员统一维护；重命名或调整只影响展示，已引用它的流水线不会断开关联。',
  space:
    '空间标签仅在当前空间内可引用，用于本空间的团队分工与场景划分，不会出现在其他空间的标签下拉里。',
};

export const PIPELINE_TAG_SCOPE_OWNER: Record<PipelineTagScope, string> = {
  enterprise: '企业管理员',
  space: '本空间管理员',
};

/**
 * 标签配色：浅底 + 深字，保证列表里成片出现时不抢状态列与源列的主色。
 * v7.0 换轨：紫档底色由旧家族紫底改为私有化紫底 #eeebff，与密级、图标色板同源。
 */
export interface PipelineTagColor {
  key: string;
  label: string;
  bg: string;
  text: string;
}

export const PIPELINE_TAG_COLORS: PipelineTagColor[] = [
  { key: 'gray', label: '灰', bg: '#f2f3f7', text: '#4d545e' },
  { key: 'purple', label: '紫', bg: '#eeebff', text: '#4a35c4' },
  { key: 'blue', label: '蓝', bg: '#e8f1ff', text: '#1f5fd6' },
  { key: 'cyan', label: '青', bg: '#e3f6f8', text: '#0e7490' },
  { key: 'green', label: '绿', bg: '#e2ffee', text: '#00875a' },
  { key: 'gold', label: '金', bg: '#fff8e6', text: '#b65c00' },
  { key: 'red', label: '红', bg: '#ffebe5', text: '#de350d' },
];

export const DEFAULT_PIPELINE_TAG_COLOR = 'gray';

export function getPipelineTagColor(key: string | undefined): PipelineTagColor {
  return (
    PIPELINE_TAG_COLORS.find((color) => color.key === key) ??
    PIPELINE_TAG_COLORS.find((color) => color.key === DEFAULT_PIPELINE_TAG_COLOR)!
  );
}

export interface PipelineTag {
  id: string;
  name: string;
  scope: PipelineTagScope;
  /** 取值为 PIPELINE_TAG_COLORS 的 key */
  color: string;
  /** 用途说明：这个标签该贴在哪类流水线上 */
  description: string;
  /**
   * 启用状态。
   *
   * 停用只影响**新建时不再可选**：已引用它的流水线展示与行为完全不变。
   * 这是「有引用时不可删除」的配套能力 —— 标签一旦被流水线引用就不能删
   * （删了会让引用断成空值），但运营仍需要「让这条别再被选」的手段，
   * 因此有引用时只允许停用。
   */
  enabled: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PipelineTagInput {
  name: string;
  scope: PipelineTagScope;
  color: string;
  description: string;
}

/* ========================================================================== *
 *  Store（原型：内存态，模块级单例 + 订阅，供列表页与筛选器同步）             *
 * ========================================================================== */

const INITIAL_TAGS: PipelineTag[] = [
  /* ------------------------------ 企业级 ------------------------------ */
  {
    id: 'tag-ent-java',
    name: 'Java',
    scope: 'enterprise',
    color: 'purple',
    description: '主要开发语言为 Java 的流水线，跨空间统一口径',
    createdBy: 'osc-admin',
    createdAt: '2026-06-12 10:20:00',
    updatedAt: '2026-09-28 14:02:00',
    enabled: true,
  },
  {
    id: 'tag-ent-frontend',
    name: '前端',
    scope: 'enterprise',
    color: 'blue',
    description: '前端工程构建与前端资源发布类流水线',
    createdBy: 'osc-admin',
    createdAt: '2026-06-12 10:22:00',
    updatedAt: '2026-07-04 09:41:00',
    enabled: true,
  },
  {
    id: 'tag-ent-cicd',
    name: 'CI/CD',
    scope: 'enterprise',
    color: 'cyan',
    description: '覆盖编译、制品、部署全链路的流水线',
    createdBy: 'osc-admin',
    createdAt: '2026-06-15 15:08:00',
    updatedAt: '2026-08-19 11:15:00',
    enabled: true,
  },
  {
    id: 'tag-ent-security',
    name: '安全',
    scope: 'enterprise',
    color: 'red',
    description: '含漏洞扫描、代码质量门禁的流水线，失败需安全同学复核',
    createdBy: 'osc-admin',
    createdAt: '2026-06-20 09:05:00',
    updatedAt: '2026-10-09 16:30:00',
    enabled: true,
  },
  {
    id: 'tag-ent-ops',
    name: '运维',
    scope: 'enterprise',
    color: 'gold',
    description: '面向主机、中间件、环境巡检的运维类流水线',
    createdBy: 'osc-admin',
    createdAt: '2026-06-20 09:12:00',
    updatedAt: '2026-11-20 16:18:00',
    /* 演示「有引用时只能停用」：这条仍被 1 条流水线引用，已停用但引用照旧 */
    enabled: false,
  },

  /* ------------------------------ 空间级 ------------------------------ */
  {
    id: 'tag-sp-build',
    name: '编译构建',
    scope: 'space',
    color: 'gray',
    description: '只做编译与制品产出，不涉及部署的本空间流水线',
    createdBy: 'osc-admin',
    createdAt: '2026-07-02 14:26:00',
    updatedAt: '2026-07-02 14:26:00',
    enabled: true,
  },
  {
    id: 'tag-sp-yaml',
    name: 'YAML',
    scope: 'space',
    color: 'gray',
    description: '配置方式为 YAML 的流水线，便于批量维护时筛选',
    createdBy: 'osc-admin',
    createdAt: '2026-07-02 14:30:00',
    updatedAt: '2026-09-02 09:18:00',
    enabled: true,
  },
  {
    id: 'tag-sp-release',
    name: '发布',
    scope: 'space',
    color: 'green',
    description: '会真实变更环境版本的发版流水线，执行前需审批',
    createdBy: 'osc-admin',
    createdAt: '2026-07-08 10:15:00',
    updatedAt: '2026-07-08 10:15:00',
    enabled: true,
  },
  {
    id: 'tag-sp-nightly',
    name: '夜间构建',
    scope: 'space',
    color: 'cyan',
    description: '由定时任务触发的巡检与冒烟构建',
    createdBy: 'osc-admin',
    createdAt: '2026-08-11 17:40:00',
    updatedAt: '2026-08-11 17:40:00',
    enabled: true,
  },
];

let tagsStore: PipelineTag[] = INITIAL_TAGS.map((tag) => ({ ...tag }));

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

/** 订阅标签库变更（流水线列表的标签列与筛选项需要跟着刷新） */
export function subscribePipelineTags(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function listPipelineTags(): PipelineTag[] {
  return tagsStore.map((tag) => ({ ...tag }));
}

export function getPipelineTag(id: string | undefined): PipelineTag | undefined {
  if (!id) return undefined;
  const tag = tagsStore.find((item) => item.id === id);
  return tag ? { ...tag } : undefined;
}

/** 名称在同一级别内唯一；跨级别重名同样拦截，避免下拉里出现两条同名项 */
export function isPipelineTagNameTaken(name: string, excludeId?: string): boolean {
  const normalized = name.trim().toLowerCase();
  return tagsStore.some(
    (tag) => tag.id !== excludeId && tag.name.trim().toLowerCase() === normalized,
  );
}

export function addPipelineTag(input: PipelineTagInput): PipelineTag {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const tag: PipelineTag = {
    id: `tag-${Date.now()}`,
    name: input.name.trim(),
    scope: input.scope,
    color: input.color,
    description: input.description.trim(),
    /* 新建默认启用：刚建的标签就是要拿去用的，让用户建完再开一次没有意义 */
    enabled: true,
    createdBy: 'osc-admin',
    createdAt: now,
    updatedAt: now,
  };
  tagsStore = [tag, ...tagsStore];
  emit();
  return tag;
}

export function updatePipelineTag(id: string, input: PipelineTagInput): PipelineTag | undefined {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  tagsStore = tagsStore.map((tag) =>
    tag.id === id
      ? {
          ...tag,
          name: input.name.trim(),
          // 级别一旦建立引用关系就不再允许改动，这里只接受同名回传
          scope: tag.scope,
          color: input.color,
          description: input.description.trim(),
          updatedAt: now,
        }
      : tag,
  );
  emit();
  return getPipelineTag(id);
}

/**
 * 删除标签。**有引用时拒绝删除**，返回 false 由调用方提示「只能停用」。
 *
 * 拦截放在数据层而不是只放按钮：引用数是派生出来的，任何入口（脚本、批量操作）
 * 都不该有机会把一条被引用的标签删掉，否则那些流水线的 tags 数组里会留下空 ID。
 */
export function deletePipelineTag(id: string): boolean {
  if (countPipelineTagUsage(id) > 0) return false;
  tagsStore = tagsStore.filter((tag) => tag.id !== id);
  emit();
  return true;
}

/**
 * 启用 / 停用标签。
 *
 * 口径与分类管理一致：**停用不影响已引用它的流水线**（展示与行为都不变），
 * 只是新建 / 编辑流水线时不再出现在标签下拉里。启用则立刻回到下拉中。
 */
export function setPipelineTagEnabled(id: string, enabled: boolean): void {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  tagsStore = tagsStore.map((tag) =>
    tag.id === id ? { ...tag, enabled, updatedAt: now } : tag,
  );
  emit();
}

/**
 * 引用流水线数：直接按流水线数据算，不落冗余字段。
 * 引用数不为 0 时标签**只能停用、不能删除**（见 `deletePipelineTag`）。
 */
export function countPipelineTagUsage(tagId: string): number {
  return PIPELINES.filter((pipeline) => pipeline.tags.includes(tagId)).length;
}

/** 引用该标签的流水线名称（拦截说明里展示前几条，让人知道停用会影响到谁） */
export function listPipelineTagReferences(tagId: string): string[] {
  return PIPELINES.filter((pipeline) => pipeline.tags.includes(tagId)).map(
    (pipeline) => pipeline.name,
  );
}

/** 下拉项：按级别分组 */
export interface PipelineTagSelectGroup {
  label: string;
  options: { label: string; value: string }[];
}

function groupByScope(
  tags: PipelineTag[],
  decorate?: (tag: PipelineTag) => string,
): PipelineTagSelectGroup[] {
  return PIPELINE_TAG_SCOPES.map((scope) => ({
    label: `${PIPELINE_TAG_SCOPE_LABEL[scope]}标签`,
    options: tags
      .filter((tag) => tag.scope === scope)
      .map((tag) => ({
        label: decorate ? decorate(tag) : tag.name,
        value: tag.id,
      })),
  })).filter((group) => group.options.length > 0);
}

/**
 * 列表页「标签」筛选用：**包含停用标签**，停用项在 label 上标注状态。
 *
 * 停用只是「新建时别再被选」，已被引用的流水线还在列表里，
 * 筛选下拉里就必须还能选中它，否则这些流水线筛不出来。
 */
export function buildPipelineTagSelectGroups(): PipelineTagSelectGroup[] {
  return groupByScope(tagsStore, (tag) => (tag.enabled ? tag.name : `${tag.name}（已停用）`));
}

/**
 * 流水线基础信息「标签」选用（TagSelect）用：**只含启用标签**。
 *
 * 停用标签在这里不再可选 —— 这就是停用要达到的效果。
 * `keepIds` 是例外：**当前已被选中的**停用标签要补回列表并标注「已停用」。
 * 否则它从下拉里凭空消失，用户看到胶囊还在、列表里却找不到它，会以为数据出了问题。
 */
export function buildPipelineTagPickerGroups(keepIds: string[] = []): PipelineTagSelectGroup[] {
  const keep = new Set(keepIds);
  return groupByScope(
    tagsStore.filter((tag) => tag.enabled || keep.has(tag.id)),
    (tag) => (tag.enabled ? tag.name : `${tag.name}（已停用）`),
  );
}
