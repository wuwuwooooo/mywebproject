/**
 * 分类字典（系统设置 → 分类管理）
 *
 * 口径：
 * - 插件分类 / 主机分类 / 模板分类 是**受控字典**，只有在这里维护的项才能在各模块的选用处出现；
 * - 各模块（插件创建、主机纳管、模板导入）可以「就地新建」，但新建项一律回写本页，不产生第二份数据；
 * - 名称在同一字典内唯一；编码创建后不可修改（引用方存的是编码，改编码等于断开引用）；
 * - 有引用时不可删除，只能停用：停用后新建时不可选，已引用它的存量对象展示与行为不变。
 *
 * 原型里引用关系直接由各模块的演示数据派生（不落冗余计数字段），
 * 真实实现由后端返回引用数 + 引用清单。
 */
import { HOST_GROUPS, HOSTS } from './mockHosts';
import { PIPELINE_GROUP_TREE } from './mockPipelineGroups';
import { PLUGINS } from './mockPlugins';
import { listPipelineTemplates } from './mockPipelineTemplates';

export type DictionaryKind = 'pluginCategory' | 'hostCategory' | 'templateCategory';

export interface DictionaryItem {
  id: string;
  name: string;
  /** 引用方实际存储的值，创建后不可修改 */
  code: string;
  description: string;
  /** 排序值，越小越靠前 */
  sort: number;
  enabled: boolean;
  updatedAt: string;
  updatedBy: string;
  /**
   * 上级分类 id —— 主机分类与模板分类用得上：
   * 主机分组是树，模板分类固定两级（第一级系统固定，第二级可自定义）。
   */
  parentId?: string;
  /**
   * 系统固定项：模板分类的第一级（语言模板 / 场景模板）由系统预置，
   * 不可改名、不可停用、不可删除；第二级由用户自定义。
   */
  fixed?: boolean;
  /**
   * 分组级别（仅主机分类）：企业 = 全企业，空间 = 仅当前空间。
   * 新建子分组继承父组的级别。
   */
  scope?: 'enterprise' | 'space';
  /**
   * 本分类可使用的流水线分组 id —— 同样只有主机分类使用。
   * 空数组 / 缺省 = 不限。子分组新建时默认复制上级的这份配置。
   */
  pipelineGroupIds?: string[];
}

export interface DictionaryMeta {
  kind: DictionaryKind;
  /** 标签页名 */
  label: string;
  /** 单个对象的称呼，用在按钮与提示里 */
  singular: string;
  /** 被引用对象的中文名 */
  entity: string;
  /** 维护人 */
  owner: string;
  /** 编码填写说明（仅表单里的 tooltip 使用） */
  codeHint: string;
}

export const DICTIONARY_META: Record<DictionaryKind, DictionaryMeta> = {
  pluginCategory: {
    kind: 'pluginCategory',
    label: '插件分类',
    singular: '插件分类',
    entity: '插件',
    owner: '平台运营',
    codeHint: '如 build、test、security；流水线 YAML 与插件元数据里存的是编码。',
  },
  hostCategory: {
    kind: 'hostCategory',
    label: '主机分类',
    singular: '主机分类',
    entity: '主机',
    owner: '平台 / 运维管理员',
    codeHint: '编码由系统自动生成，创建后固定，无需手填。',
  },
  templateCategory: {
    kind: 'templateCategory',
    label: '模板分类',
    singular: '模板分类',
    entity: '模板',
    owner: '平台运营',
    codeHint: '如 build、deploy、quality；导出模板时不携带分类，导入后按目标环境重新归类。',
  },
};

const INITIAL: Record<DictionaryKind, DictionaryItem[]> = {
  pluginCategory: [
    {
      id: 'pc-build',
      name: '编译构建',
      code: 'build',
      description: '编译、打包、依赖解析类插件',
      sort: 10,
      enabled: true,
      updatedAt: '2026-09-02 15:40:00',
      updatedBy: 'osc-admin',
    },
    {
      id: 'pc-test',
      name: '测试',
      code: 'test',
      description: '单元测试、接口测试、覆盖率统计类插件',
      sort: 20,
      enabled: true,
      updatedAt: '2026-09-02 15:42:00',
      updatedBy: 'osc-admin',
    },
    {
      id: 'pc-security',
      name: '安全扫描',
      code: 'security',
      description: '代码扫描、依赖漏洞、密钥泄露检测类插件',
      sort: 30,
      enabled: true,
      updatedAt: '2026-10-11 11:26:00',
      updatedBy: 'osc-admin',
    },
    {
      id: 'pc-deploy',
      name: '发布部署',
      code: 'deploy',
      description: '制品发布、容器推送、主机部署类插件',
      sort: 40,
      enabled: true,
      updatedAt: '2026-09-20 09:15:00',
      updatedBy: 'osc-admin',
    },
    {
      id: 'pc-tool',
      name: '工具',
      code: 'tool',
      description: '通知、审批、脚本执行等辅助类插件',
      sort: 50,
      enabled: true,
      updatedAt: '2026-09-20 09:18:00',
      updatedBy: 'osc-admin',
    },
  ],
  hostCategory: [
    /* 与 `HOST_GROUPS` 逐条对齐：系统分组「未分配」不在此列，它是兜底不是分类 */
    ...HOST_GROUPS.filter((group) => group.id !== 'unassigned').map((group, index) => ({
      id: group.id,
      name: group.name,
      code: group.id,
      description: group.description ?? '',
      sort: (index + 1) * 10,
      enabled: true,
      updatedAt: '2026-11-06 10:30:00',
      updatedBy: 'osc-admin',
      /* 层级、流水线分组授权、分组级别跟着一起来：分类页与主机页必须是同一种结构 */
      ...(group.parentId ? { parentId: group.parentId } : {}),
      ...(group.pipelineGroupIds !== undefined
        ? { pipelineGroupIds: group.pipelineGroupIds }
        : {}),
      scope: group.scope,
    })),
  ],
  /*
   * 模板分类固定两级：
   * - 第一级由系统固定（语言模板 / 场景模板），决定「使用模板创建流水线」弹窗里的两个大类；
   * - 第二级可自定义，如语言模板下预置 Java、Node.js。
   * 第一级带 `fixed: true`：不可改名、不可停用、不可删除。
   */
  templateCategory: [
    {
      id: 'tcat-lang',
      name: '语言模板',
      code: 'lang',
      description: '按开发语言划分的工程骨架模板',
      sort: 10,
      enabled: true,
      updatedAt: '2026-12-16 09:40:00',
      updatedBy: 'system',
      fixed: true,
    },
    {
      id: 'tcat-lang-java',
      name: 'Java',
      code: 'java',
      description: 'Maven / Gradle 工程的标准构建编排',
      sort: 10,
      enabled: true,
      updatedAt: '2026-12-16 09:40:00',
      updatedBy: 'system',
      parentId: 'tcat-lang',
    },
    {
      id: 'tcat-lang-node',
      name: 'Node.js',
      code: 'nodejs',
      description: '前端与 Node 服务工程的构建编排',
      sort: 20,
      enabled: true,
      updatedAt: '2026-12-16 09:42:00',
      updatedBy: 'osc-admin',
      parentId: 'tcat-lang',
    },
    {
      id: 'tcat-scene',
      name: '场景模板',
      code: 'scene',
      description: '按交付场景划分的编排模板',
      sort: 20,
      enabled: true,
      updatedAt: '2026-12-16 09:40:00',
      updatedBy: 'system',
      fixed: true,
    },
    {
      id: 'tcat-scene-pr',
      name: 'PR 门禁',
      code: 'pr-gate',
      description: '合并前的增量扫描与门禁校验',
      sort: 10,
      enabled: true,
      updatedAt: '2026-12-16 09:44:00',
      updatedBy: 'osc-admin',
      parentId: 'tcat-scene',
    },
    {
      id: 'tcat-scene-release',
      name: '发布部署',
      code: 'release',
      description: '镜像推送、环境发布与归档回写',
      sort: 20,
      enabled: true,
      updatedAt: '2026-12-16 09:46:00',
      updatedBy: 'osc-admin',
      parentId: 'tcat-scene',
    },
    {
      id: 'tcat-scene-container',
      name: '容器镜像',
      code: 'container',
      description: '镜像构建与推送为主的编排',
      sort: 30,
      enabled: false,
      updatedAt: '2026-12-16 09:48:00',
      updatedBy: 'osc-admin',
      parentId: 'tcat-scene',
    },
  ],
};

/** 模板与分类的归属关系（演示数据，真实实现存在模板元数据里） */
let TEMPLATE_CATEGORY_ASSIGN: Record<string, string> = {
  'tpl-java-maven': 'java',
  'tpl-pr-gate': 'pr-gate',
  'tpl-frontend-node': 'nodejs',
  'tpl-docker-image': 'container',
  'tpl-release-archive': 'release',
  'tpl-host-compile': 'java',
};

/** 模板改归分类：分类页的引用数随之变化，删掉模板本身时归属也不会残留 */
export function setTemplateCategory(templateId: string, code: string | undefined): void {
  if (code) TEMPLATE_CATEGORY_ASSIGN = { ...TEMPLATE_CATEGORY_ASSIGN, [templateId]: code };
  else {
    const next = { ...TEMPLATE_CATEGORY_ASSIGN };
    delete next[templateId];
    TEMPLATE_CATEGORY_ASSIGN = next;
  }
  emit();
}

/** 模板归属分类的编码；模板管理列表与分类字典的引用数都读它 */
export function getTemplateCategoryCode(templateId: string): string | undefined {
  return TEMPLATE_CATEGORY_ASSIGN[templateId];
}

/** 模板分类名：分类字典里查，查不到说明该分类已被删除，回退成「未分类」 */
export function getTemplateCategoryName(templateId: string): string {
  const code = TEMPLATE_CATEGORY_ASSIGN[templateId];
  if (!code) return '未分类';
  const hit = store.templateCategory.find((item) => item.code === code);
  return hit ? hit.name : '未分类';
}

/**
 * 模板分类的完整路径，如「语言模板 / Java」。
 * 模板管理列表只有一列，二级单独展示会看不出它属于哪个大类，
 * 所以列表与详情统一显示路径；没有父级时只显示自己。
 */
export function getTemplateCategoryPath(templateId: string): string {
  const code = TEMPLATE_CATEGORY_ASSIGN[templateId];
  if (!code) return '未分类';
  const hit = store.templateCategory.find((item) => item.code === code);
  if (!hit) return '未分类';
  const parent = hit.parentId
    ? store.templateCategory.find((item) => item.id === hit.parentId)
    : undefined;
  return parent ? `${parent.name} / ${hit.name}` : hit.name;
}

/**
 * 「使用模板创建流水线」弹窗的分类导航：第一级固定分组，第二级是各自直属子分类。
 *
 * 只返回**有启用二级分类**的大类 —— 一个空壳分组点进去什么都没有，
 * 不如不展示。二级停用则不进导航，但其下模板仍在「全部」里可选。
 */
export function buildTemplateCategoryNav(): {
  id: string;
  name: string;
  children: { code: string; name: string }[];
}[] {
  const items = store.templateCategory;
  return items
    .filter((item) => !item.parentId)
    .sort((a, b) => a.sort - b.sort)
    .map((root) => ({
      id: root.id,
      name: root.name,
      children: items
        .filter((item) => item.parentId === root.id && item.enabled)
        .sort((a, b) => a.sort - b.sort)
        .map((item) => ({ code: item.code, name: item.name })),
    }))
    .filter((group) => group.children.length > 0);
}

/** 供模板编辑弹窗读取：启用中的模板分类（含二级，未过滤层级，调用方按 parentId 分组） */
export function listTemplateCategoryDetails(): DictionaryItem[] {
  return listEnabledDictionary('templateCategory');
}

/** 模板分类的一级（系统固定的语言模板 / 场景模板） */
export function listTemplateCategoryRoots(): DictionaryItem[] {
  return listDictionary('templateCategory')
    .filter((item) => !item.parentId)
    .map((item) => ({ ...item }));
}

/** 模板所属一级分类的名称，供编辑弹窗把「已停用的二级」塞回正确分组 */
export function getTemplateCategoryParentName(templateId: string): string {
  const code = TEMPLATE_CATEGORY_ASSIGN[templateId];
  if (!code) return '未分类';
  const hit = store.templateCategory.find((item) => item.code === code);
  if (!hit?.parentId) return hit?.name ?? '未分类';
  const parent = store.templateCategory.find((item) => item.id === hit.parentId);
  return parent ? parent.name : (hit.name ?? '未分类');
}

/**
 * 模板分类列表的展示行：**只列二级分类**，一级分类降为该行的标签。
 *
 * 一级（语言模板 / 场景模板）是系统固定的骨架，本身不承载模板，
 * 单占一行只会让列表一半是「不能改的空壳」；把它收成标签后，
 * 每一行都是用户真正能维护、模板真正归属的那个二级分类。
 */
export interface TemplateCategoryRow {
  item: DictionaryItem;
  /** 所属一级分类名称，如「语言模板」 */
  parentName: string;
}

export function listTemplateCategoryRows(): TemplateCategoryRow[] {
  const items = store.templateCategory;
  const byId = new Map(items.map((item) => [item.id, item]));
  const roots = items
    .filter((item) => !item.parentId)
    .sort((a, b) => a.sort - b.sort);
  const ordered: TemplateCategoryRow[] = [];
  for (const root of roots) {
    const children = items.filter((item) => item.parentId === root.id).sort((a, b) => a.sort - b.sort);
    for (const child of children) {
      ordered.push({ item: { ...child }, parentName: root.name });
    }
  }
  /* 兜底：找不到上级的孤儿项也要露面，否则它永远无法被停用或删除 */
  for (const item of items) {
    if (!item.parentId) continue;
    if (byId.has(item.parentId)) continue;
    ordered.push({ item: { ...item }, parentName: '未归属' });
  }
  return ordered;
}

let store: Record<DictionaryKind, DictionaryItem[]> = {
  pluginCategory: INITIAL.pluginCategory.map((item) => ({ ...item })),
  hostCategory: INITIAL.hostCategory.map((item) => ({ ...item })),
  templateCategory: INITIAL.templateCategory.map((item) => ({ ...item })),
};

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeDictionaries(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function listDictionary(kind: DictionaryKind): DictionaryItem[] {
  return store[kind].map((item) => ({ ...item })).sort((a, b) => a.sort - b.sort);
}

/** 分类页展示用的一行：项本身 + 它在这棵树里的位置 */
export interface DictionaryTreeRow {
  item: DictionaryItem;
  /** 层级，顶层 = 0。表格按它做缩进，不靠字体变小表示层级 */
  depth: number;
  /** 有没有下级 —— 决定行首要不要留出展开位的对齐空间 */
  hasChildren: boolean;
}

/**
 * 把字典拍平成「树序」的行（深度优先，同级仍按 sort 排）。
 *
 * 只有主机分类真的会有层级，其余字典全是顶层；统一走这一个函数，
 * 分类页就不必为某个 kind 单独分叉渲染。
 * 找不到上级的孤儿项按顶层展示 —— 宁可层级错了也要让它可见，藏起来最难排查。
 *
 * 接收清单而不是 kind：调用方手上已有一份快照（增删改后要立即重排），
 * 让它再回读全局 store 会出现两处不同步。
 */
export function buildDictionaryTree(items: DictionaryItem[]): DictionaryTreeRow[] {
  const sorted = [...items].sort((a, b) => a.sort - b.sort);
  const byId = new Map(sorted.map((item) => [item.id, item]));
  const roots = sorted.filter((item) => !item.parentId || !byId.has(item.parentId));

  const rows: DictionaryTreeRow[] = [];
  const seen = new Set<string>();
  const walk = (item: DictionaryItem, depth: number) => {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    const children = sorted.filter((child) => child.parentId === item.id);
    rows.push({ item, depth, hasChildren: children.length > 0 });
    for (const child of children) walk(child, depth + 1);
  };
  for (const root of roots) walk(root, 0);
  /* 兜底：成环的脏数据（A 的上级是 B、B 的上级是 A）两个都进不了 roots，这里补成顶层 */
  for (const item of sorted) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      rows.push({ item, depth: 0, hasChildren: false });
    }
  }
  return rows;
}

/**
 * 某个分类的全部子孙 id（不含自己）。
 * 删除确认只说数量，移动 / 选上级时要排除整棵子树（否则能把树连成环）。
 */
export function dictionaryDescendantIds(items: DictionaryItem[], id: string): string[] {
  const byParent = new Map<string, string[]>();
  for (const item of items) {
    if (!item.parentId) continue;
    const list = byParent.get(item.parentId) ?? [];
    list.push(item.id);
    byParent.set(item.parentId, list);
  }
  const ids: string[] = [];
  const walk = (nodeId: string, guard: Set<string>) => {
    for (const kid of byParent.get(nodeId) ?? []) {
      if (guard.has(kid)) continue;
      guard.add(kid);
      ids.push(kid);
      walk(kid, guard);
    }
  };
  walk(id, new Set([id]));
  return ids;
}

/** 子孙数量（不含自己）；删除确认里「连同 N 个子分类一起删除」取它 */
export function countDictionaryDescendants(items: DictionaryItem[], id: string): number {
  return dictionaryDescendantIds(items, id).length;
}

/**
 * 某主机分类自身 + 全部子孙分类的 id。
 *
 * 主机分类是树（见 `parentId`），父分类上的引用数必须连子分类一起算：
 * 只按直属主机算的话，父分类会显示「未引用」并允许删除，实际却删掉一整棵子树、
 * 连带一堆仍有主机归属的子分类 —— 引用数和删除口径必须是同一个范围。
 */
function hostSubtreeIds(id: string): string[] {
  const childMap = new Map<string, string[]>();
  for (const item of store.hostCategory) {
    if (!item.parentId) continue;
    const list = childMap.get(item.parentId) ?? [];
    list.push(item.id);
    childMap.set(item.parentId, list);
  }
  const ids: string[] = [];
  const walk = (nodeId: string) => {
    if (ids.includes(nodeId)) return;
    ids.push(nodeId);
    for (const kid of childMap.get(nodeId) ?? []) walk(kid);
  };
  walk(id);
  return ids;
}

/**
 * 引用该分类的对象名称：插件 / 主机 / 模板，直接按各模块数据派生。
 * 主机分类取**子树汇总**（父分类包含子分类下的主机），与删除拦截同一口径。
 */
export function listDictionaryRefs(kind: DictionaryKind, item: DictionaryItem): string[] {
  if (kind === 'pluginCategory') {
    return PLUGINS.filter((plugin) => plugin.category === item.code).map((plugin) => plugin.name);
  }
  if (kind === 'hostCategory') {
    const scope = hostSubtreeIds(item.id);
    return HOSTS.filter((host) => scope.includes(host.groupId)).map((host) => host.name);
  }
  /* 模板分类是两级：一级分类不含直属模板，引用必须算上它下面二级的，
     否则「语言模板」永远显示未引用、还能被删掉一整棵子树 */
  const codes = templateSubtreeCodes(item);
  /* 读模板库而不是初始常量：新建的模板也要计入引用数，否则新建带分类的模板后
     分类页显示的引用数不会变 */
  return listPipelineTemplates()
    .filter((template) => codes.includes(TEMPLATE_CATEGORY_ASSIGN[template.id] ?? ''))
    .map((template) => template.name);
}

/** 某模板分类自身 + 全部子孙分类的编码（模板引用与删除拦截都按这个范围算） */
function templateSubtreeCodes(item: DictionaryItem): string[] {
  const items = store.templateCategory;
  const codes = [item.code];
  const walk = (parentId: string) => {
    for (const child of items) {
      if (child.parentId !== parentId || codes.includes(child.code)) continue;
      codes.push(child.code);
      walk(child.id);
    }
  };
  walk(item.id);
  return codes;
}

export function countDictionaryRefs(kind: DictionaryKind, item: DictionaryItem): number {
  return listDictionaryRefs(kind, item).length;
}

/**
 * 主机分类可用的流水线分组名称清单，供分类页在行内展示授权范围。
 * 空数组 = 不限（沿用主机权限「不选即不限」的口径，不额外造一句文案）。
 */
export function pipelineGroupNamesOf(ids: string[] | undefined): string[] {
  if (!ids || ids.length === 0) return [];
  const byId = new Map(PIPELINE_GROUP_TREE.map((node) => [node.id, node.name]));
  return ids.map((id) => byId.get(id) ?? id);
}

/** 名称在同一字典内唯一，跨字典不拦（插件分类与模板分类允许同名） */
export function isDictionaryNameTaken(
  kind: DictionaryKind,
  name: string,
  excludeId?: string,
): boolean {
  const normalized = name.trim().toLowerCase();
  return store[kind].some(
    (item) => item.id !== excludeId && item.name.trim().toLowerCase() === normalized,
  );
}

/** 编码在字典内唯一，用于阻止两个项落到同一个引用值 */
export function isDictionaryCodeTaken(
  kind: DictionaryKind,
  code: string,
  excludeId?: string,
): boolean {
  const normalized = code.trim().toLowerCase();
  return store[kind].some(
    (item) => item.id !== excludeId && item.code.trim().toLowerCase() === normalized,
  );
}

export interface DictionaryInput {
  name: string;
  code: string;
  description: string;
  sort: number;
  /** 仅主机分类使用：上级分类 id */
  parentId?: string;
  /** 仅主机分类使用：分组级别（企业 / 空间），新建子分组继承父组级别 */
  scope?: 'enterprise' | 'space';
  /** 仅主机分类使用：可用的流水线分组 id 清单（空 = 不限） */
  pipelineGroupIds?: string[];
  /**
   * 仅主机分类使用：是否要**覆盖** `parentId`（包括把它清成顶层）。
   *
   * 需要它是因为「不传」与「传 undefined」在 JS 里无法区分：分类页把上级清空时
   * 传的就是 `undefined`，而普通的改名 / 停用不该把层级抹掉。显式开这个开关，
   * 才让 `parentId: undefined` 真正生效。
   */
  parentIdOverride?: boolean;
}

export function addDictionaryItem(kind: DictionaryKind, input: DictionaryInput): DictionaryItem {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const item: DictionaryItem = {
    id: `${kind}-${Date.now()}`,
    name: input.name.trim(),
    code: input.code.trim(),
    description: input.description.trim(),
    sort: input.sort,
    enabled: true,
    updatedAt: now,
    updatedBy: 'osc-admin',
    ...(input.parentId ? { parentId: input.parentId } : {}),
    ...(input.pipelineGroupIds ? { pipelineGroupIds: input.pipelineGroupIds } : {}),
    ...(input.scope ? { scope: input.scope } : {}),
  };
  store = { ...store, [kind]: [...store[kind], item] };
  emit();
  return item;
}

export function updateDictionaryItem(
  kind: DictionaryKind,
  id: string,
  input: DictionaryInput,
): DictionaryItem | undefined {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  store = {
    ...store,
    [kind]: store[kind].map((item) =>
      item.id === id
        ? {
            ...item,
            name: input.name.trim(),
            // 编码创建后不可修改，这里只接受原值回传
            description: input.description.trim(),
            sort: input.sort,
            /* 层级与授权只有传入时才写：不带这两个字段的调用（分类页的普通改名）
               不能把原有的层级与授权抹掉。`parentIdOverride` 才让「清成顶层」生效 */
            ...(input.parentIdOverride || input.parentId !== undefined
              ? { parentId: input.parentId }
              : {}),
            ...(input.pipelineGroupIds !== undefined
              ? { pipelineGroupIds: input.pipelineGroupIds }
              : {}),
            ...(input.scope !== undefined
              ? { scope: input.scope }
              : {}),
            updatedAt: now,
            updatedBy: 'osc-admin',
          }
        : item,
    ),
  };
  emit();
  return listDictionary(kind).find((item) => item.id === id);
}

export function setDictionaryItemEnabled(
  kind: DictionaryKind,
  id: string,
  enabled: boolean,
): void {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  store = {
    ...store,
    [kind]: store[kind].map((item) =>
      item.id === id ? { ...item, enabled, updatedAt: now, updatedBy: 'osc-admin' } : item,
    ),
  };
  emit();
}

export function deleteDictionaryItem(kind: DictionaryKind, id: string): void {
  /* 主机分类是树：只删父项会留下挂着已删 parentId 的孤儿（左栏与分类页都渲染不出来），
     因此这里同步删整棵子树，与主机页「删除分组」同一口径 */
  const ids = kind === 'hostCategory' ? hostSubtreeIds(id) : [id];
  store = { ...store, [kind]: store[kind].filter((item) => !ids.includes(item.id)) };
  emit();
}

/** 供各模块选用处读取「可选分类」：只返回启用项 */
export function listEnabledDictionary(kind: DictionaryKind): DictionaryItem[] {
  return listDictionary(kind).filter((item) => item.enabled);
}

/**
 * 主机分组视图：主机管理页左栏读这一份，与「主机分类」字典同源。
 * 「未分配主机组」是系统兜底分组，不在字典里维护，固定排在最前。
 * 层级字段一并透出：主机分组是树，分类页那边也要按同样的层级展示。
 */
export function hostGroupsFromDictionary(): {
  id: string;
  name: string;
  description: string;
  parentId?: string;
  scope: 'enterprise' | 'space';
  pipelineGroupIds?: string[];
}[] {
  return listDictionary('hostCategory').map((item) => ({
    id: item.id,
    name: item.name,
    description: item.description,
    ...(item.parentId ? { parentId: item.parentId } : {}),
    ...(item.pipelineGroupIds !== undefined
      ? { pipelineGroupIds: item.pipelineGroupIds }
      : {}),
    scope: item.scope ?? 'enterprise',
  }));
}

/** 主机分类字典的写入口，供主机管理页复用（新建 / 改名 / 删除都不另存副本） */
export const hostCategoryApi = {
  create(
    name: string,
    description: string,
    options?: { parentId?: string; pipelineGroupIds?: string[]; scope?: 'enterprise' | 'space' },
  ) {
    return addDictionaryItem('hostCategory', {
      name,
      /* 分组 id 沿用生成值，主机表里的 groupId 直接存它 */
      code: `host_grp_${Date.now().toString(36)}`,
      description,
      sort: 999,
      parentId: options?.parentId,
      pipelineGroupIds: options?.pipelineGroupIds,
      ...(options?.scope ? { scope: options.scope } : {}),
    });
  },
  rename(id: string, name: string, description: string) {
    const current = store.hostCategory.find((item) => item.id === id);
    if (!current) return undefined;
    return updateDictionaryItem('hostCategory', id, {
      name,
      code: current.code,
      description,
      sort: current.sort,
      /* 原样回传层级与授权：改名不该顺手把它们清掉 */
      parentId: current.parentId,
      pipelineGroupIds: current.pipelineGroupIds,
    });
  },
  /** 移动分组：只改上级。传 undefined = 升为顶层 */
  move(id: string, parentId: string | undefined) {
    const current = store.hostCategory.find((item) => item.id === id);
    if (!current) return undefined;
    /* 要显式清掉 parentId，不能靠「不传」——updateDictionaryItem 对 undefined 是跳过 */
    store = {
      ...store,
      hostCategory: store.hostCategory.map((item) =>
        item.id === id
          ? { ...item, parentId, updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' ') }
          : item,
      ),
    };
    emit();
    return listDictionary('hostCategory').find((item) => item.id === id);
  },
  /** 权限管理：设置本组可使用的流水线分组（空数组 = 不限） */
  setPipelineGroups(id: string, pipelineGroupIds: string[]) {
    const current = store.hostCategory.find((item) => item.id === id);
    if (!current) return undefined;
    store = {
      ...store,
      hostCategory: store.hostCategory.map((item) =>
        item.id === id
          ? {
              ...item,
              pipelineGroupIds,
              updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
            }
          : item,
      ),
    };
    emit();
    return listDictionary('hostCategory').find((item) => item.id === id);
  },
  remove(id: string) {
    deleteDictionaryItem('hostCategory', id);
  },
  /** 删除整棵子树：只删父组会留下挂着已删 parentId 的孤儿，左栏根本渲染不出来 */
  removeSubtree(id: string) {
    const childMap = new Map<string, string[]>();
    for (const item of store.hostCategory) {
      if (!item.parentId) continue;
      const list = childMap.get(item.parentId) ?? [];
      list.push(item.id);
      childMap.set(item.parentId, list);
    }
    const ids: string[] = [];
    const walk = (nodeId: string) => {
      ids.push(nodeId);
      for (const kid of childMap.get(nodeId) ?? []) walk(kid);
    };
    walk(id);
    store = {
      ...store,
      hostCategory: store.hostCategory.filter((item) => !ids.includes(item.id)),
    };
    emit();
    return ids;
  },
  /** 某分类的全部子孙 id（主机侧过滤与删除确认都用它） */
  subtreeIds(id: string): string[] {
    const childMap = new Map<string, string[]>();
    for (const item of store.hostCategory) {
      if (!item.parentId) continue;
      const list = childMap.get(item.parentId) ?? [];
      list.push(item.id);
      childMap.set(item.parentId, list);
    }
    const ids: string[] = [];
    const walk = (nodeId: string) => {
      ids.push(nodeId);
      for (const kid of childMap.get(nodeId) ?? []) walk(kid);
    };
    walk(id);
    return ids;
  },
  setEnabled(id: string, enabled: boolean) {
    setDictionaryItemEnabled('hostCategory', id, enabled);
  },
};
