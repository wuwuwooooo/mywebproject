/**
 * 分类字典（系统设置 → 分类与标签）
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
import { PIPELINE_TEMPLATES } from './mockPipelineTemplates';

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
   * 上级分类 id —— 只有「主机分类」用得上：主机分组是树，分类页也要按层级展示，
   * 否则同一个分组在主机页有两层、在分类页却是一排平的。
   */
  parentId?: string;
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
  /** 这个字典决定什么 */
  purpose: string;
  /** 某模块可「就地新建」的说明 */
  moduleHint: string;
  /** 编码填写说明 */
  codeHint: string;
}

export const DICTIONARY_META: Record<DictionaryKind, DictionaryMeta> = {
  pluginCategory: {
    kind: 'pluginCategory',
    label: '插件分类',
    singular: '插件分类',
    entity: '插件',
    owner: '平台运营',
    purpose:
      '决定插件市场与流水线插件面板的分组与筛选项。停用后新建插件不可选，已归入该分类的插件展示与行为不变。',
    moduleHint: '插件创建与插件导入处可「新建分类」，新建项会回写本页，不会出现第二份分类数据。',
    codeHint: '如 build、test、security；流水线 YAML 与插件元数据里存的是编码。',
  },
  hostCategory: {
    kind: 'hostCategory',
    label: '主机分类',
    singular: '主机分类',
    entity: '主机',
    owner: '平台 / 运维管理员',
    purpose:
      '决定主机资源视图的分组层级，以及流水线任务在主机选择时的可选范围。分类是树，可任意层级嵌套；父分类的引用数与删除范围都含其子分类。删除分类时组内主机回落到「未分配」。',
    moduleHint: '主机管理页可「新建分组」，与这里是同一份数据；两处改任一处，另一处即时同步。',
    codeHint: '编码由系统自动生成，创建后固定，无需手填。',
  },
  templateCategory: {
    kind: 'templateCategory',
    label: '模板分类',
    singular: '模板分类',
    entity: '模板',
    owner: '平台运营',
    purpose:
      '决定模板库的筛选分组与「从模板创建」时的推荐顺序。停用后新建模板不可选，已归类的模板仍可正常应用。',
    moduleHint: '模板导入时可「新建分类」，新建项会回写本页。',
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
      /* 层级与流水线分组授权跟着一起来：分类页与主机页必须是同一种结构 */
      ...(group.parentId ? { parentId: group.parentId } : {}),
      ...(group.pipelineGroupIds !== undefined
        ? { pipelineGroupIds: group.pipelineGroupIds }
        : {}),
    })),
  ],
  templateCategory: [
    {
      id: 'tc-build',
      name: '编译构建',
      code: 'build',
      description: '产出制品为主的模板，如 Maven、Node 构建',
      sort: 10,
      enabled: true,
      updatedAt: '2026-10-28 14:12:00',
      updatedBy: 'osc-admin',
    },
    {
      id: 'tc-quality',
      name: '质量与安全',
      code: 'quality',
      description: '门禁校验、代码扫描、单元测试为主的模板',
      sort: 20,
      enabled: true,
      updatedAt: '2026-10-28 14:14:00',
      updatedBy: 'osc-admin',
    },
    {
      id: 'tc-deploy',
      name: '部署发布',
      code: 'deploy',
      description: '镜像推送、环境发布、归档回写为主的模板',
      sort: 30,
      enabled: true,
      updatedAt: '2026-10-28 14:16:00',
      updatedBy: 'osc-admin',
    },
    {
      id: 'tc-tool',
      name: '通用工具',
      code: 'tool',
      description: '通知、参数校验等通用编排模板',
      sort: 40,
      enabled: false,
      updatedAt: '2026-11-18 17:22:00',
      updatedBy: 'osc-admin',
    },
  ],
};

/** 模板与分类的归属关系（演示数据，真实实现存在模板元数据里） */
let TEMPLATE_CATEGORY_ASSIGN: Record<string, string> = {
  'tpl-java-maven': 'build',
  'tpl-pr-gate': 'quality',
  'tpl-frontend-node': 'build',
  'tpl-docker-image': 'deploy',
  'tpl-release-archive': 'deploy',
  'tpl-host-compile': 'tool',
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

/** 供模板管理列表与筛选条读取：启用中的模板分类 */
export function listTemplateCategoryOptions(): { value: string; label: string }[] {
  return listEnabledDictionary('templateCategory').map((item) => ({
    value: item.code,
    label: item.name,
  }));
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
  return PIPELINE_TEMPLATES.filter(
    (template) => TEMPLATE_CATEGORY_ASSIGN[template.id] === item.code,
  ).map((template) => template.name);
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
  }));
}

/** 主机分类字典的写入口，供主机管理页复用（新建 / 改名 / 删除都不另存副本） */
export const hostCategoryApi = {
  create(
    name: string,
    description: string,
    options?: { parentId?: string; pipelineGroupIds?: string[] },
  ) {
    return addDictionaryItem('hostCategory', {
      name,
      /* 分组 id 沿用生成值，主机表里的 groupId 直接存它 */
      code: `host_grp_${Date.now().toString(36)}`,
      description,
      sort: 999,
      parentId: options?.parentId,
      pipelineGroupIds: options?.pipelineGroupIds,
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
