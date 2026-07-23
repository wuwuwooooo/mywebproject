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
  visibility: PluginUsageVisibility = 'private',
): PluginPermissionConfig {
  const ownerMember = findUserMember(developer);

  return {
    usage: {
      visibility,
      // 使用名单仅给「只编排、不管理」的对象；创建者在管理权限中即可隐含使用
      members: [],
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

/**
 * 当前用户是否可在编排侧「正式」使用该插件（不考虑版本状态）。
 * 规则：企业内公开，或命中使用权限授权，或具备管理权限（管理隐含使用）。
 */
export function canUsePlugin(plugin: PluginItem): boolean {
  if (canManagePlugin(plugin)) {
    return true;
  }

  const config = resolvePluginPermissionConfig(plugin);
  if (config.usage.visibility === 'enterprise_public') {
    return true;
  }

  return isCurrentUserInMembers(config.usage.members);
}

/**
 * 版本是否处于「正式可用」态：插件已上线 + 版本已发布。
 * 对齐飞书应用：企业内他人使用 / 上架前须先发布版本。
 */
export function isPluginVersionReleased(
  plugin: PluginItem,
  version: { status: string },
): boolean {
  return plugin.status === 'online' && version.status === 'published';
}

/**
 * 开发者调试态：具备管理权限，且插件未上线或版本未发布。
 * 此时可在编排页调试，插件名称后展示「测试」标签。
 */
export function isPluginVersionTestMode(
  plugin: PluginItem,
  version: { status: string },
): boolean {
  return canManagePlugin(plugin) && !isPluginVersionReleased(plugin, version);
}

/**
 * 编排侧是否可选中该插件版本。
 * - 正式：已上线 + 已发布 + 有使用权；
 * - 调试：开发者（有管理权）可选用未上线插件或未发布版本。
 */
export function canSelectPluginVersion(
  plugin: PluginItem,
  version: { status: string },
): boolean {
  if (isPluginVersionReleased(plugin, version)) {
    return canUsePlugin(plugin);
  }
  return canManagePlugin(plugin);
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
