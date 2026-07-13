import { CURRENT_USER } from '../data/mockCurrentUser';
import type {
  PluginItem,
  PluginPermission,
  PluginPermissionConfig,
  PluginPermissionMember,
  PluginManagePermission,
  PluginUsageVisibility,
} from '../data/mockPlugins';
import { MOCK_PERMISSION_CANDIDATES } from '../data/mockPluginPermissionCandidates';

export const PLUGIN_PERMISSION_MEMBER_TYPE_LABELS: Record<
  PluginPermissionMember['type'],
  string
> = {
  user: '用户',
  user_group: '用户组',
  space: '协作空间',
};

/** 成员展示：用户为「昵称（用户名）」，其他类型为名称 */
export function formatPermissionMemberLabel(member: PluginPermissionMember): string {
  if (member.type === 'user' && member.nickname) {
    return `${member.nickname}（${member.name}）`;
  }
  return member.name;
}

/** 根据用户名获取展示文案 */
export function formatUsernameLabel(username: string): string {
  const candidate = MOCK_PERMISSION_CANDIDATES.find(
    (c) => c.type === 'user' && c.name === username,
  );
  if (candidate?.nickname) {
    return `${candidate.nickname}（${candidate.name}）`;
  }
  return username;
}

export function matchesPermissionMemberKeyword(
  member: PluginPermissionMember,
  keyword: string,
): boolean {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return true;
  if (member.name.toLowerCase().includes(kw)) return true;
  if (member.nickname?.toLowerCase().includes(kw)) return true;
  return formatPermissionMemberLabel(member).toLowerCase().includes(kw);
}

export function createDefaultPermissionConfig(
  developer: string,
  visibility: PluginUsageVisibility = 'enterprise_public',
): PluginPermissionConfig {
  const ownerMember = findUserMember(developer);

  return {
    usage: {
      visibility,
      members: visibility === 'private' ? [ownerMember] : [],
    },
    manage: {
      members: [ownerMember],
    },
  };
}

export function resolvePluginPermissionConfig(plugin: PluginItem): PluginPermissionConfig {
  const config =
    plugin.permissionConfig ??
    createDefaultPermissionConfig(plugin.developer, plugin.permission);
  return {
    ...config,
    manage: normalizeManageMembers(config.manage.members),
  };
}

function isCurrentUserInMembers(members: PluginPermissionMember[]): boolean {
  return members.some(
    (m) =>
      (m.type === 'user' && m.name === CURRENT_USER.name) ||
      (m.type === 'user' && m.id === CURRENT_USER.id),
  );
}

/** 当前用户是否拥有插件管理权限（可进入详情页进行增删改查） */
export function canManagePlugin(plugin: PluginItem): boolean {
  if (plugin.developer === CURRENT_USER.name) {
    return true;
  }

  const config = resolvePluginPermissionConfig(plugin);
  return isCurrentUserInMembers(config.manage.members);
}

/** 将权限配置同步到 PluginItem 的 permission 展示字段 */
export function syncPluginPermissionField(
  plugin: PluginItem,
  config: PluginPermissionConfig,
): PluginItem {
  return {
    ...plugin,
    permissionConfig: config,
    permission: config.usage.visibility,
  };
}

export function getUsagePermissionLabel(permission: PluginPermission): string {
  return permission === 'enterprise_public' ? '企业内公开' : '非公开';
}

export function findUserMember(name: string): PluginPermissionMember {
  const candidate = MOCK_PERMISSION_CANDIDATES.find((c) => c.type === 'user' && c.name === name);
  return (
    candidate ?? {
      id: `owner_${name}`,
      name,
      type: 'user',
    }
  );
}

/** 管理权限仅支持用户，过滤掉用户组等非用户成员 */
export function normalizeManageMembers(
  members: PluginPermissionMember[],
): PluginManagePermission {
  return { members: members.filter((m) => m.type === 'user') };
}
export function ensureOwnerInManageMembers(
  members: PluginPermissionMember[],
  ownerName: string,
): PluginManagePermission {
  const usersOnly = members.filter((m) => m.type === 'user');
  if (usersOnly.some((m) => m.name === ownerName)) {
    return { members: usersOnly };
  }
  return { members: [findUserMember(ownerName), ...usersOnly] };
}

/** 保存管理权限时同步更新插件所有者 */
export function applyManagePermissionSave(
  plugin: PluginItem,
  ownerName: string,
  manage: PluginManagePermission,
  usage: PluginPermissionConfig['usage'],
): PluginItem {
  const manageWithOwner = ensureOwnerInManageMembers(manage.members, ownerName);
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  return syncPluginPermissionField(
    {
      ...plugin,
      developer: ownerName,
      updatedAt: now,
    },
    {
      usage,
      manage: manageWithOwner,
    },
  );
}
