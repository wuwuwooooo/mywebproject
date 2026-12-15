import { PIPELINE_GROUPS, PIPELINE_GROUP_TREE, type PipelineGroupTreeNode } from './mockPipelineGroups';

/* -------------------------------------------------------------------------- */
/*  流水线分组权限 —— 拥有者 + 授权列表（Mock）                                   */
/*                                                                            */
/*  口径（2026-11-26 按 PM 口径重写）：                                          */
/*  1. 授权对象是「角色」与「成员」两类，二者均由【底座 ONE】提供（外部输入），     */
/*     Pipe 只消费、不实现其增删改。角色即 ONE 空间模板上的角色，不固定。          */
/*  2. 授权模式二选一：inherit = 继承上级授权；custom = 自定义授权。              */
/*  3. 继承链的根是【空间成员权限】：空间成员权限 → 空间顶层分组 → 子分组。               */
/*     顶层分组继承的是空间成员权限，不是「无父级可继承」。                           */
/*  4. 继承模式下：继承来的项只读（不可改、不可删），只能在本分组「额外补充」授权。*/
/*  5. 自定义模式 = 切断继承链，本分组权限完全自持，不再跟随父祖变化。            */
/*  6. 每个分组有且只有一个拥有者，恒为管理员，不参与列表增删、不随模式切换变化。  */
/*  真实实现中角色会落到 RBAC 表，这里只做原型演示。                             */
/* -------------------------------------------------------------------------- */

export type PipelineGroupRoleKey = 'admin' | 'editor' | 'runner' | 'viewer';

export type PipelinePermissionKey =
  | 'view'
  | 'run'
  | 'edit'
  | 'managePipeline'
  | 'grant';

export interface PipelinePermissionPoint {
  key: PipelinePermissionKey;
  label: string;
  hint: string;
}

/** 权限点（列头文案与控制台分组权限保持同一套叫法） */
export const PIPELINE_PERMISSION_POINTS: PipelinePermissionPoint[] = [
  { key: 'view', label: '查看', hint: '查看分组内流水线与运行记录' },
  { key: 'run', label: '运行', hint: '触发执行、中止与重试流水线' },
  { key: 'edit', label: '编辑', hint: '修改流水线配置与运行参数' },
  { key: 'managePipeline', label: '增删', hint: '在分组内新建、删除、移动流水线' },
  { key: 'grant', label: '授权', hint: '修改分组设置与授权名单' },
];

export interface PipelineGroupRoleDef {
  key: PipelineGroupRoleKey;
  label: string;
  summary: string;
  points: PipelinePermissionKey[];
}

/**
 * 演示用的角色集合。
 * ⚠️ 角色【不固定】，真实取值来自底座 ONE 的空间模板；ONE 换模板，可选角色随之变化。
 * Pipe 不内置角色枚举，这里只是原型演示数据。
 */
export const PIPELINE_GROUP_ROLES: PipelineGroupRoleDef[] = [
  {
    key: 'admin',
    label: '管理员',
    summary: '管理分组设置与授权，可执行分组内全部流水线操作',
    points: ['view', 'run', 'edit', 'managePipeline', 'grant'],
  },
  {
    key: 'editor',
    label: '编辑者',
    summary: '新建、编辑、删除并运行分组内的流水线',
    points: ['view', 'run', 'edit', 'managePipeline'],
  },
  {
    key: 'runner',
    label: '执行者',
    summary: '仅能运行流水线并查看运行记录',
    points: ['view', 'run'],
  },
  {
    key: 'viewer',
    label: '查看者',
    summary: '只读，不可运行或修改',
    points: ['view'],
  },
];

export const PIPELINE_GROUP_ROLE_LABELS: Record<PipelineGroupRoleKey, string> =
  Object.fromEntries(
    PIPELINE_GROUP_ROLES.map((role) => [role.key, role.label]),
  ) as Record<PipelineGroupRoleKey, string>;

/**
 * 授权对象类型。三类都来自底座 ONE：
 * - `role`       = ONE 空间模板上的角色（授权对象本身是角色，命中即授权）
 * - `user`       = ONE 用户目录里的成员
 * - `user_group` = ONE 用户目录里的用户组
 */
export type PipelineGroupPermissionMemberType = 'role' | 'user' | 'user_group';

export const PIPELINE_GROUP_MEMBER_TYPE_LABELS: Record<
  PipelineGroupPermissionMemberType,
  string
> = {
  role: '角色',
  user: '用户',
  user_group: '用户组',
};

/** 自定义模式下，一条授权项的来源标记 */
export type PipelineGroupPermissionOrigin = 'inherited' | 'manual';

export interface PipelineGroupPermissionMember {
  id: string;
  name: string;
  nickname?: string;
  type: PipelineGroupPermissionMemberType;
  /**
   * 该授权对象的**权限角色**。
   * - `user` / `user_group`（成员）必填：从 ONE 空间模板里挑一个权限角色。
   * - `role`（授权对象本身就是 ONE 的角色）**不填** —— 角色自持权限，它就是它本身，
   *   不再单独指定权限角色，名单里显示为「自持」。
   */
  role?: PipelineGroupRoleKey;
  /**
   * 仅自定义模式消费：inherited = 切到自定义时从继承结果落成的项；
   * manual = 本分组手动定义/补充的项。
   * 「自定义 → 继承 并保留数据」时保留 manual 的项，**以及 roleEdited 的继承项**；
   * 其余 inherited 项会被重新继承回来，不需保留。
   */
  origin?: PipelineGroupPermissionOrigin;
  /**
   * 仅自定义模式下的继承项有意义：用户改过这条继承项的角色。
   * 改过的必须在切回继承时保留下来，否则用户的修改会丢。
   */
  roleEdited?: boolean;
}

export type PipelineGroupPermissionMode = 'inherit' | 'custom';

export interface PipelineGroupPermissionConfig {
  /** inherit = 继承上级授权（继承项只读 + 本分组额外补充）；custom = 本分组完全自定义 */
  mode: PipelineGroupPermissionMode;
  /** 分组拥有者（用户 id），恒为管理员且不可移除 */
  ownerId: string;
  /** 本分组「手动定义 / 额外补充」的授权项：两种模式下都可增删改 */
  manualMembers: PipelineGroupPermissionMember[];
  /**
   * 仅 custom 模式有意义：切到自定义那一刻从继承结果落成的项。
   * 切「继承 → 自定义」选「不移除」时非空，选「移除」时为空。
   * ⚠️ 切回继承时必须清空 —— 否则会残留「脱离标识」（历史缺陷 iPipe-7409）。
   */
  frozenInheritedMembers?: PipelineGroupPermissionMember[];
}

/** 授权来源：空间成员权限（继承链的根）或某个祖先分组的自定义授权 */
export interface PipelineGroupPermissionSource {
  kind: 'space' | 'group';
  /** 展示名：空间 / 父级分组名 */
  label: string;
  groupId?: string;
  members: PipelineGroupPermissionMember[];
}

/* ─────────────────────────── 底座 ONE 输入（演示） ─────────────────────────── */

/**
 * 可作为授权对象的**角色**候选 —— 来自【底座 ONE 的空间模板】。
 * ⚠️ 不固定：ONE 换了空间模板，这里能选的角色随之变化（对应 0904「兼容One更换权限模板」第 1 条）。
 * Pipe 不维护角色清单，只把 ONE 的角色读出来供选择。
 */
export const MOCK_ONE_SPACE_ROLE_CANDIDATES: Omit<
  PipelineGroupPermissionMember,
  'role' | 'origin'
>[] = [
  { id: 'r_pipeline_runner', name: '流水线执行角色', type: 'role' },
  { id: 'r_space_tester', name: '空间测试角色', type: 'role' },
  { id: 'r_release_owner', name: '发版负责角色', type: 'role' },
];

/** 可添加的**成员**候选（用户 / 用户组）—— 真实取值来自底座 ONE 的用户目录 */
export const MOCK_ONE_MEMBER_CANDIDATES: Omit<
  PipelineGroupPermissionMember,
  'role' | 'origin'
>[] = [
  { id: 'u_osc_admin', name: 'osc-admin', nickname: '管理员', type: 'user' },
  { id: 'u_zhangsan', name: 'zhangsan', nickname: '张三', type: 'user' },
  { id: 'u_lisi', name: 'lisi', nickname: '李四', type: 'user' },
  { id: 'u_wangwu', name: 'wangwu', nickname: '王五', type: 'user' },
  { id: 'u_zhaoliu', name: 'zhaoliu', nickname: '赵六', type: 'user' },
  { id: 'u_sunqi', name: 'sunqi', nickname: '孙琦', type: 'user' },
  { id: 'g_devops', name: 'DevOps 组', type: 'user_group' },
  { id: 'g_qa', name: '测试组', type: 'user_group' },
  { id: 'g_frontend', name: '前端组', type: 'user_group' },
];

/** 授权对象的全部候选 = ONE 角色 + ONE 成员（真实实现分两次拉取） */
export const MOCK_GROUP_PERMISSION_CANDIDATES: Omit<
  PipelineGroupPermissionMember,
  'role' | 'origin'
>[] = [...MOCK_ONE_SPACE_ROLE_CANDIDATES, ...MOCK_ONE_MEMBER_CANDIDATES];

/** 拥有者可选项（仅用户）；正式实现里从 ONE 的空间成员中选 */
export const MOCK_GROUP_OWNER_OPTIONS = MOCK_GROUP_PERMISSION_CANDIDATES.filter(
  (c) => c.type === 'user',
).map((c) => ({
  value: c.id,
  label: formatGroupMemberLabel(c),
}));

/**
 * 【空间成员权限】（底座 ONE 上的空间成员权限）—— 继承链的根。
 * 空间顶层分组没有「父级分组」，它继承的就是这份空间成员权限。
 * 对应 V6 文档 0904「兼容One更换权限模板」第 2 条：空间顶层分组上继承的权限需要与空间成员信息保持一致。
 */
export const MOCK_SPACE_PERMISSION_MEMBERS: PipelineGroupPermissionMember[] = [
  { id: 'u_osc_admin', name: 'osc-admin', nickname: '管理员', type: 'user', role: 'admin' },
  { id: 'g_devops', name: 'DevOps 组', type: 'user_group', role: 'editor' },
  { id: 'u_sunqi', name: 'sunqi', nickname: '孙琦', type: 'user', role: 'runner' },
  /* ONE 的角色也能作为授权对象：自持权限，不填 role */
  { id: 'r_pipeline_runner', name: '流水线执行角色', type: 'role' },
];

/** 已配置授权的分组（未出现在这里的分组视为未配置：跟随上级继承 + 无额外补充） */
export const MOCK_PIPELINE_GROUP_PERMISSION_CONFIGS: Record<
  string,
  PipelineGroupPermissionConfig
> = {
  'grp-walkthrough': {
    mode: 'custom',
    ownerId: 'u_osc_admin',
    frozenInheritedMembers: [
      { id: 'g_devops', name: 'DevOps 组', type: 'user_group', role: 'editor', origin: 'inherited' },
    ],
    manualMembers: [
      { id: 'u_zhangsan', name: 'zhangsan', nickname: '张三', type: 'user', role: 'admin', origin: 'manual' },
      { id: 'u_lisi', name: 'lisi', nickname: '李四', type: 'user', role: 'runner', origin: 'manual' },
      { id: 'r_space_tester', name: '空间测试角色', type: 'role', origin: 'manual' },
    ],
  },
  'grp-yaml': {
    mode: 'inherit',
    ownerId: 'u_zhangsan',
    manualMembers: [
      { id: 'g_qa', name: '测试组', type: 'user_group', role: 'viewer', origin: 'manual' },
      { id: 'r_release_owner', name: '发版负责角色', type: 'role', origin: 'manual' },
    ],
  },
};

/* ───────────────────────────── 查询辅助 ───────────────────────────── */

const NODES_BY_ID = new Map<string, PipelineGroupTreeNode>(
  PIPELINE_GROUP_TREE.map((node) => [node.id, node]),
);

export function getGroupNode(groupId: string): PipelineGroupTreeNode | undefined {
  const fromTree = NODES_BY_ID.get(groupId);
  if (fromTree) return fromTree;
  /* 扁平分组（如 Pipe项目 / YAML）不在树上，按无子分组的叶子节点处理 */
  const flat = PIPELINE_GROUPS.find((g) => g.id === groupId);
  return flat ? { ...flat } : undefined;
}

/** 同一条成员只保留一条：手动定义的优先于继承来的 */
function mergeById(
  inherited: PipelineGroupPermissionMember[],
  manual: PipelineGroupPermissionMember[],
): PipelineGroupPermissionMember[] {
  const seen = new Set(manual.map((m) => m.id));
  return [...manual, ...inherited.filter((m) => !seen.has(m.id))];
}

/** 某个分组「当前生效」的授权名单（含它自己的额外补充） */
export function resolveEffectiveMembers(
  groupId: string,
  configs: Record<string, PipelineGroupPermissionConfig>,
): PipelineGroupPermissionMember[] {
  const config = configs[groupId];
  if (config?.mode === 'custom') {
    return mergeById(config.frozenInheritedMembers ?? [], config.manualMembers);
  }
  const inherited = resolveInheritedMembers(groupId, configs);
  return mergeById(inherited, config?.manualMembers ?? []);
}

/** 父链上取 parentId：只有分组树上的节点才有层级，扁平分组视为顶层 */
function parentIdOf(groupId: string): string | undefined {
  return NODES_BY_ID.get(groupId)?.parentId;
}

/** 只取「继承来的」那一部分（不含本分组的手动补充） */
export function resolveInheritedMembers(
  groupId: string,
  configs: Record<string, PipelineGroupPermissionConfig>,
): PipelineGroupPermissionMember[] {
  return findInheritSource(groupId, configs).members;
}

/** 沿父链向上找最近一个「自定义授权」的祖先；找不到就落到【空间成员权限】 */
export function findInheritSource(
  groupId: string,
  configs: Record<string, PipelineGroupPermissionConfig>,
): PipelineGroupPermissionSource {
  let parentId = parentIdOf(groupId);
  const guard = new Set<string>([groupId]);
  while (parentId && !guard.has(parentId)) {
    guard.add(parentId);
    const config = configs[parentId];
    if (config && config.mode === 'custom') {
      const group = NODES_BY_ID.get(parentId);
      return {
        kind: 'group',
        label: group?.name ?? parentId,
        groupId: parentId,
        members: mergeById(config.frozenInheritedMembers ?? [], config.manualMembers),
      };
    }
    parentId = parentIdOf(parentId);
  }
  /* 走到根都没有「自定义」祖先 —— 继承链的根是空间成员权限 */
  return { kind: 'space', label: '空间', members: MOCK_SPACE_PERMISSION_MEMBERS };
}

/** 继承来源的展示文案 */
export function formatInheritSourceLabel(source: PipelineGroupPermissionSource): string {
  return source.kind === 'space' ? '空间成员权限' : `父级分组「${source.label}」`;
}

/** 分组当前生效的授权模式（未配置时默认继承上级） */
export function resolveGroupPermissionMode(
  groupId: string,
  configs: Record<string, PipelineGroupPermissionConfig>,
): PipelineGroupPermissionMode {
  return configs[groupId]?.mode ?? 'inherit';
}

/** 是否为完全自定义授权的分组（用于列表标识） */
export function hasCustomGroupPermission(
  groupId: string,
  configs: Record<string, PipelineGroupPermissionConfig>,
): boolean {
  return configs[groupId]?.mode === 'custom';
}

/** 成员展示：用户为「昵称（用户名）」，用户组为组名 */
export function formatGroupMemberLabel(
  member: Omit<PipelineGroupPermissionMember, 'role' | 'origin'>,
): string {
  if (member.type === 'user' && member.nickname) {
    return `${member.nickname}（${member.name}）`;
  }
  return member.name;
}

/** 继承链面包屑的节点：空间成员权限 › 顶层分组 › … › 本分组 */
export interface PipelineGroupPermissionChainNode {
  label: string;
  groupId?: string;
  /** 是否为当前正在配置的分组 */
  current?: boolean;
}

/**
 * 继承链面包屑。链的根恒为【空间成员权限】——
 * 顶层分组没有父分组，它继承的就是空间成员权限（不是「无父级可继承」）。
 * 扁平分组不在分组树上，按「空间成员权限 › 自己」两段处理。
 */
export function resolveInheritChain(groupId: string): PipelineGroupPermissionChainNode[] {
  const lineage: PipelineGroupPermissionChainNode[] = [];
  const guard = new Set<string>();
  let cursor: string | undefined = groupId;
  while (cursor && !guard.has(cursor)) {
    guard.add(cursor);
    const node = NODES_BY_ID.get(cursor);
    if (!node) break;
    lineage.unshift({ label: node.name, groupId: node.id });
    cursor = node.parentId;
  }
  if (lineage.length === 0) {
    lineage.push({ label: getGroupNode(groupId)?.name ?? groupId, groupId });
  }
  lineage[lineage.length - 1].current = true;
  return [{ label: '空间成员权限' }, ...lineage];
}

/**
 * 流水线的继承链：与分组同一条链，末位换成流水线自己。
 * 流水线的上级是【它所属分组的生效名单】—— 分组是自定义就用分组自持的那份，
 * 否则继续往上跟到空间成员权限。没有分组的流水线（如仓库级）只有「空间成员权限 › 流水线」两段。
 */
export function resolvePipelineInheritChain(
  groupId: string | null | undefined,
  pipelineName: string,
): PipelineGroupPermissionChainNode[] {
  const base = groupId
    ? resolveInheritChain(groupId).map((node) => ({ ...node, current: false }))
    : [{ label: '空间成员权限' }];
  return [...base, { label: pipelineName, current: true }];
}

/** 按 id 找候选成员（用于把拥有者 id 还原成展示对象） */
export function findPermissionCandidate(
  memberId: string,
): Omit<PipelineGroupPermissionMember, 'role' | 'origin'> | undefined {
  return MOCK_GROUP_PERMISSION_CANDIDATES.find((c) => c.id === memberId);
}
