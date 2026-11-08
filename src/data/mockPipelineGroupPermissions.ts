import { PIPELINE_GROUPS, PIPELINE_GROUP_TREE, type PipelineGroupTreeNode } from './mockPipelineGroups';

/* -------------------------------------------------------------------------- */
/*  流水线分组权限 —— 拥有者 + 权限列表（Mock）                                  */
/*                                                                            */
/*  口径：                                                                      */
/*  1. 每个分组有且只有一个拥有者，拥有者恒定持有管理员角色，不可移除、不可降级。 */
/*  2. 权限列表默认继承父级分组的授权；一旦在本分组内改动（改角色 / 移除 / 添加），*/
/*     自动切换为「自定义授权」，此后不再跟随父级变化。                          */
/*  3. 授权对子分组向下生效：子分组未自定义时，按最近一个自定义授权的祖先生效。    */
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

export type PipelineGroupPermissionMemberType = 'user' | 'user_group';

export const PIPELINE_GROUP_MEMBER_TYPE_LABELS: Record<
  PipelineGroupPermissionMemberType,
  string
> = {
  user: '用户',
  user_group: '用户组',
};

export interface PipelineGroupPermissionMember {
  id: string;
  name: string;
  nickname?: string;
  type: PipelineGroupPermissionMemberType;
  role: PipelineGroupRoleKey;
}

export type PipelineGroupPermissionMode = 'inherit' | 'custom';

export interface PipelineGroupPermissionConfig {
  /** inherit = 权限列表继承父级授权；custom = 本分组独立授权 */
  mode: PipelineGroupPermissionMode;
  /** 分组拥有者（用户 id），恒为管理员且不可移除 */
  ownerId: string;
  members: PipelineGroupPermissionMember[];
}

/** 可添加的成员候选（用户 / 用户组） */
export const MOCK_GROUP_PERMISSION_CANDIDATES: Omit<
  PipelineGroupPermissionMember,
  'role'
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

/** 拥有者可选项（仅用户）；正式实现里从空间成员中选 */
export const MOCK_GROUP_OWNER_OPTIONS = MOCK_GROUP_PERMISSION_CANDIDATES.filter(
  (c) => c.type === 'user',
).map((c) => ({
  value: c.id,
  label: formatGroupMemberLabel(c),
}));

/** 已配置授权的分组（未出现在这里的分组视为未授权：无拥有者、列表继承父级） */
export const MOCK_PIPELINE_GROUP_PERMISSION_CONFIGS: Record<
  string,
  PipelineGroupPermissionConfig
> = {
  'grp-root-walkthrough': {
    mode: 'custom',
    ownerId: 'u_osc_admin',
    members: [
      { id: 'u_zhangsan', name: 'zhangsan', nickname: '张三', type: 'user', role: 'admin' },
      { id: 'g_devops', name: 'DevOps 组', type: 'user_group', role: 'editor' },
      { id: 'u_lisi', name: 'lisi', nickname: '李四', type: 'user', role: 'runner' },
    ],
  },
  'grp-yaml': {
    mode: 'custom',
    ownerId: 'u_zhangsan',
    members: [{ id: 'g_qa', name: '测试组', type: 'user_group', role: 'viewer' }],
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

/** 沿父链向上找最近一个「自定义授权」的祖先，返回继承来源 */
export function findInheritSource(
  groupId: string,
  configs: Record<string, PipelineGroupPermissionConfig>,
): { group: PipelineGroupTreeNode; config: PipelineGroupPermissionConfig } | null {
  let parentId = NODES_BY_ID.get(groupId)?.parentId;
  while (parentId) {
    const config = configs[parentId];
    if (config && config.mode === 'custom') {
      const group = NODES_BY_ID.get(parentId);
      if (group) return { group, config };
    }
    parentId = NODES_BY_ID.get(parentId)?.parentId;
  }
  return null;
}

/** 分组当前生效的授权模式（未配置时：有可继承来源即继承，否则自定义） */
export function resolveGroupPermissionMode(
  groupId: string,
  configs: Record<string, PipelineGroupPermissionConfig>,
): PipelineGroupPermissionMode {
  const saved = configs[groupId];
  if (saved) return saved.mode;
  return findInheritSource(groupId, configs) ? 'inherit' : 'custom';
}

/** 是否为独立授权的分组（用于列表标识） */
export function hasCustomGroupPermission(
  groupId: string,
  configs: Record<string, PipelineGroupPermissionConfig>,
): boolean {
  return configs[groupId]?.mode === 'custom';
}

/** 成员展示：用户为「昵称（用户名）」，用户组为组名 */
export function formatGroupMemberLabel(
  member: Omit<PipelineGroupPermissionMember, 'role'>,
): string {
  if (member.type === 'user' && member.nickname) {
    return `${member.nickname}（${member.name}）`;
  }
  return member.name;
}

/** 按 id 找候选成员（用于把拥有者 id 还原成展示对象） */
export function findPermissionCandidate(
  memberId: string,
): Omit<PipelineGroupPermissionMember, 'role'> | undefined {
  return MOCK_GROUP_PERMISSION_CANDIDATES.find((c) => c.id === memberId);
}
