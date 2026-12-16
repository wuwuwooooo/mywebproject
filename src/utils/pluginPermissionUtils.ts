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

/* ==========================================================================
   插件操作能力矩阵
   —— 把「这个插件允许做什么」收成一张表，页面只读表，不再各自写条件判断。

   两种插件来源：
   - 系统预置（`isBuiltIn`）：插件与版本随平台版本提供，企业侧只负责启用，
     因此基础信息、版本内容、高级配置、删除、管理权限一律不可动；
     但看、上下线、复制、使用权限、版本发布/取消发布是允许的。
   - 企业自建：能力挂在管理权限上——有管理权限则全部放开，没有就什么都做不了。
   ========================================================================== */

export interface PluginCapabilities {
  /** 可进入插件详情页（只读或可编辑） */
  canOpenDetail: boolean;
  canEditBasicInfo: boolean;
  /** 修改插件版本内的任何信息（环境/步骤/表单/结果卡/回调） */
  canEditVersion: boolean;
  canCreateVersion: boolean;
  canDeleteVersion: boolean;
  /** 复制版本（复制插件本身是另一项 canCopyPlugin） */
  canCopyVersion: boolean;
  /** 发布 / 取消发布某插件版本 */
  canPublishVersion: boolean;
  /** 提交审核 / 撤回审核：企业侧的发版准入动作，系统预置不走审核 */
  canSubmitReview: boolean;
  canEditAdvancedConfig: boolean;
  canDeletePlugin: boolean;
  /**
   * 管理权限名单可否调整。
   * 使用权限不单列：能进详情页就必然有管理权，能用就必然可配，无需再判一次。
   */
  canEditManagePermission: boolean;
  /** 整体上线 / 下线 */
  canToggleStatus: boolean;
  canCopyPlugin: boolean;
}

const NO_CAPABILITIES: PluginCapabilities = {
  canOpenDetail: false,
  canEditBasicInfo: false,
  canEditVersion: false,
  canCreateVersion: false,
  canDeleteVersion: false,
  canCopyVersion: false,
  canPublishVersion: false,
  canSubmitReview: false,
  canEditAdvancedConfig: false,
  canDeletePlugin: false,
  canEditManagePermission: false,
  canToggleStatus: false,
  canCopyPlugin: false,
};

/** 企业自建插件 + 有管理权限：除「不能越权改拥有者」外全部放开 */
const ENTERPRISE_CAPABILITIES: PluginCapabilities = {
  canOpenDetail: true,
  canEditBasicInfo: true,
  canEditVersion: true,
  canCreateVersion: true,
  canDeleteVersion: true,
  canCopyVersion: true,
  canPublishVersion: true,
  canSubmitReview: true,
  canEditAdvancedConfig: true,
  canDeletePlugin: true,
  canEditManagePermission: true,
  canToggleStatus: true,
  canCopyPlugin: true,
};

/**
 * 系统预置插件：只开放「企业侧运维动作」。
 * 版本发布 / 取消发布对企业来说等于「启用 / 停用某个平台版本」，
 * 因此不受企业插件审核策略约束，也不出现「提交审核」。
 */
const SYSTEM_PRESET_CAPABILITIES: PluginCapabilities = {
  ...NO_CAPABILITIES,
  canOpenDetail: true,
  canPublishVersion: true,
  canToggleStatus: true,
  canCopyPlugin: true,
};

export function resolvePluginCapabilities(plugin: PluginItem): PluginCapabilities {
  /* 先过管理权限这道门：系统预置插件也不是谁都能进，
     企业侧仍由「谁能管这个插件」决定，只是进去以后能动的范围更小。
     真实实现里系统预置插件的管理权由平台侧持有、随版本下发，
     不进企业侧「管理权限」名单，因此企业在插件详情页里也改不了这份名单。 */
  if (!canManagePlugin(plugin)) return NO_CAPABILITIES;
  return plugin.isBuiltIn ? SYSTEM_PRESET_CAPABILITIES : ENTERPRISE_CAPABILITIES;
}

/** 是否可进入插件详情页（列表卡片点击、直链进入都走这一条） */
export function canOpenPluginDetail(plugin: PluginItem): boolean {
  return resolvePluginCapabilities(plugin).canOpenDetail;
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
