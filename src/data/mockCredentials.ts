/** 凭证管理 Mock 数据：三级凭证（个人 / 空间 / 企业） */

/* ========================================================================== *
 *  类型定义                                                                   *
 * ========================================================================== */

/** 凭证级别：决定归属、可见范围与管理权限 */
export type CredentialScope = 'personal' | 'space' | 'enterprise';

/**
 * 凭证大类：
 * - 代码托管业务凭证（gitlab / svn / gerrit）：历史原因保留，凭证内容与平台强绑定，
 *   老流水线不改配置也能继续跑。
 * - 通用凭证（generic）：与具体平台无关，再按「凭据形态」细分。
 */
export type CredentialCategory = 'gitlab' | 'svn' | 'gerrit' | 'generic';

/** 通用凭证下的凭据形态 */
export type CredentialForm = 'ssh_key' | 'username_password' | 'access_token' | 'ak_sk' | 'certificate';

/** 凭证类型：决定需要填写的凭证内容字段。业务凭证直接取大类，通用凭证取形态 */
export type CredentialType = 'gitlab' | 'svn' | 'gerrit' | CredentialForm;

/** 业务凭证：代码托管平台的专有凭证类型（兼容历史流水线） */
export const LEGACY_CREDENTIAL_CATEGORIES: CredentialCategory[] = ['gitlab', 'svn', 'gerrit'];

export function isLegacyCredentialType(type: CredentialType): boolean {
  return type === 'gitlab' || type === 'svn' || type === 'gerrit';
}

/** 由具体类型反推大类 */
export function categoryOfType(type: CredentialType): CredentialCategory {
  return isLegacyCredentialType(type) ? (type as CredentialCategory) : 'generic';
}

/** 由大类 + 形态拼出具体类型（业务凭证忽略形态） */
export function composeCredentialType(
  category: CredentialCategory,
  form?: CredentialForm,
): CredentialType {
  return category === 'generic' ? (form ?? 'ssh_key') : category;
}

/** 可见范围：所有流水线 / 指定分组。仅空间级、企业级有意义（个人凭证恒为仅本人） */
export type CredentialVisibility = 'all' | 'groups';

export interface Credential {
  id: string;
  /**
   * 唯一标识：流水线任务里以 `${CREDEN_<key>}` 引用。
   * 引用写法不带级别信息，因此 key 必须**全局唯一**（不能像名称那样只同级唯一）。
   * 创建后不可修改——它是流水线的引用锚点，改了会静默断开已有引用。
   */
  key: string;
  /** 凭证名称，同级别内唯一 */
  name: string;
  type: CredentialType;
  scope: CredentialScope;
  description: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  /** 已配置的内容字段名。明文不落前端，仅用于展示「已配置」态 */
  secretFields: string[];
  visibility: CredentialVisibility;
  /** visibility=groups 时有值，存流水线分组 id */
  visibleGroups?: string[];
}

export interface CredentialInput {
  /** 仅新增时使用；编辑时忽略（标识创建后不可改） */
  key: string;
  name: string;
  type: CredentialType;
  scope: CredentialScope;
  description: string;
  visibility: CredentialVisibility;
  visibleGroups?: string[];
  /** 本次新输入的内容字段；空值表示沿用已有配置（编辑态） */
  secrets: Record<string, string>;
}

/* ========================================================================== *
 *  常量                                                                       *
 * ========================================================================== */

export const CREDENTIAL_SCOPES: CredentialScope[] = ['personal', 'space', 'enterprise'];

export const CREDENTIAL_SCOPE_LABEL: Record<CredentialScope, string> = {
  personal: '个人凭证',
  space: '空间凭证',
  enterprise: '企业凭证',
};

/** 各层级的定位与权限说明（用于页面说明条与表单提示） */
export const CREDENTIAL_SCOPE_DESC: Record<CredentialScope, string> = {
  personal:
    '仅你本人可见与引用，可在你有权访问的任意流水线中使用；任何人（包括空间管理员）都无法查看其内容。',
  space:
    '由空间管理员统一维护，可授权给本空间的流水线分组使用；适合测试环境账号、团队共用的部署密钥。',
  enterprise:
    '由企业管理员统一维护，可授权给任意空间的流水线分组使用；适合生产环境、统一制品库等不受空间边界限制的凭证。',
};

export const CREDENTIAL_SCOPE_OWNER: Record<CredentialScope, string> = {
  personal: '本人',
  space: '研发效能空间',
  enterprise: 'osc 企业',
};

/** 大类标签 */
export const CREDENTIAL_CATEGORY_LABEL: Record<CredentialCategory, string> = {
  gitlab: 'GitLab 凭证',
  svn: 'SVN 凭证',
  gerrit: 'Gerrit 凭证',
  generic: '通用凭证',
};

/** 通用凭证形态标签 */
export const CREDENTIAL_FORM_LABEL: Record<CredentialForm, string> = {
  ssh_key: 'SSH 私钥',
  username_password: '用户名密码',
  access_token: '访问令牌',
  ak_sk: 'AK/SK',
  certificate: '证书',
};

/** 两种凭证大类的说明（表单里选中后展示） */
export const CREDENTIAL_CATEGORY_USAGE: Record<CredentialCategory, string> = {
  gitlab: '拉取 GitLab 仓库代码、调用 GitLab OpenAPI 回写提交状态',
  svn: '拉取 SVN 仓库代码，支持按分支 / 标签检出',
  gerrit: '拉取 Gerrit 仓库代码、评审通过后触发流水线',
  generic: '与具体平台无关，按凭据形态填写，适用于任意第三方系统接入',
};

/** 表格 / 详情里展示的具体类型标签（短标签，避免把列撑破） */
export const CREDENTIAL_TYPE_LABEL: Record<CredentialType, string> = {
  gitlab: 'GitLab 凭证',
  svn: 'SVN 凭证',
  gerrit: 'Gerrit 凭证',
  ssh_key: 'SSH 私钥',
  username_password: '用户名密码',
  access_token: '访问令牌',
  ak_sk: 'AK/SK',
  certificate: '证书',
};

/** 带大类前缀的完整标签（详情页用） */
export const CREDENTIAL_TYPE_FULL_LABEL: Record<CredentialType, string> = {
  gitlab: 'GitLab 凭证',
  svn: 'SVN 凭证',
  gerrit: 'Gerrit 凭证',
  ssh_key: '通用凭证 · SSH 私钥',
  username_password: '通用凭证 · 用户名密码',
  access_token: '通用凭证 · 访问令牌',
  ak_sk: '通用凭证 · AK/SK',
  certificate: '通用凭证 · 证书',
};

/** 类型说明：说明该类型凭证会被用到哪些场景 */
export const CREDENTIAL_TYPE_USAGE: Record<CredentialType, string> = {
  gitlab: '拉取 GitLab 仓库代码、调用 GitLab OpenAPI 回写提交状态',
  svn: '拉取 SVN 仓库代码，支持按分支 / 标签检出',
  gerrit: '拉取 Gerrit 仓库代码、评审通过后触发流水线',
  ssh_key: '通过 SSH 拉取代码、登录主机执行部署脚本',
  username_password: '制品库、镜像仓库等账号密码认证',
  access_token: '调用代码托管平台 OpenAPI、Webhook 鉴权',
  ak_sk: '云厂商对象存储与云资源的密钥对',
  certificate: 'HTTPS 双向认证、Webhook 签名校验',
};

/** 一级下拉：凭证大类 */
export const CREDENTIAL_CATEGORY_OPTIONS = (
  ['gitlab', 'svn', 'gerrit', 'generic'] as CredentialCategory[]
).map((value) => ({ value, label: CREDENTIAL_CATEGORY_LABEL[value] }));

/** 二级下拉：通用凭证的凭据形态 */
export const CREDENTIAL_FORM_OPTIONS = (
  Object.entries(CREDENTIAL_FORM_LABEL) as [CredentialForm, string][]
).map(([value, label]) => ({ value, label }));

/** 平铺选项（列表筛选用，带分组） */
export const CREDENTIAL_TYPE_FILTER_GROUPS = [
  {
    label: '代码托管业务凭证',
    options: (['gitlab', 'svn', 'gerrit'] as CredentialType[]).map((value) => ({
      value,
      label: CREDENTIAL_CATEGORY_LABEL[value as CredentialCategory],
    })),
  },
  {
    label: '通用凭证',
    options: (Object.keys(CREDENTIAL_FORM_LABEL) as CredentialForm[]).map((value) => ({
      value,
      label: CREDENTIAL_FORM_LABEL[value],
    })),
  },
];

export const CREDENTIAL_VISIBILITY_LABEL: Record<CredentialVisibility, string> = {
  all: '所有流水线',
  groups: '指定分组',
};

/* ========================================================================== *
 *  唯一标识与引用写法                                                          *
 * ========================================================================== */

/**
 * 标识前缀：标识本身强制携带，即 key = `CREDEN_sitRepo`，
 * 任务里再包一层写成 `${CREDEN_sitRepo}`。
 */
export const CREDENTIAL_KEY_PREFIX = 'CREDEN_';

/** 标识本体（去掉前缀后的部分）：字母、数字、下划线，不能以数字开头 */
export const CREDENTIAL_KEY_BODY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,57}$/;

/** 保留字：避免与系统参数、常见写法混淆 */
export const CREDENTIAL_KEY_RESERVED = ['PATH', 'HOME', 'USER', 'PWD', 'SHELL', 'TRUE', 'FALSE'];

/** 容忍用户连前缀一起粘贴：剥掉前缀取本体 */
export function extractKeyBody(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.startsWith(CREDENTIAL_KEY_PREFIX)
    ? trimmed.slice(CREDENTIAL_KEY_PREFIX.length)
    : trimmed;
}

/** 组装完整标识：强制加上 CREDEN_ 前缀 */
export function composeCredentialKey(body: string): string {
  return `${CREDENTIAL_KEY_PREFIX}${body.trim()}`;
}

/** 完整引用写法：标识已含前缀，这里只包 ${} */
export function formatCredentialRef(key: string): string {
  return `\${${key}}`;
}

/** 校验标识本体（不含前缀），返回错误文案；合法返回 null */
export function validateKeyBody(body: string): string | null {
  const trimmed = body.trim();
  if (!trimmed) return '请输入唯一标识';
  if (!CREDENTIAL_KEY_BODY_PATTERN.test(trimmed)) {
    return `前缀后的部分仅支持字母、数字、下划线，且不能以数字开头，最长 58 位`;
  }
  if (CREDENTIAL_KEY_RESERVED.includes(trimmed.toUpperCase())) {
    return `「${trimmed}」是系统保留字，请更换`;
  }
  return null;
}

/** 校验完整标识（含前缀） */
export function validateCredentialKey(key: string): string | null {
  const trimmed = key.trim();
  if (!trimmed) return '请输入唯一标识';
  if (!trimmed.startsWith(CREDENTIAL_KEY_PREFIX)) {
    return `唯一标识必须以 ${CREDENTIAL_KEY_PREFIX} 开头`;
  }
  return validateKeyBody(trimmed.slice(CREDENTIAL_KEY_PREFIX.length));
}

/** 全局唯一校验：跨级别，因为引用写法里不带级别 */
export function isCredentialKeyTaken(key: string, excludeId?: string): boolean {
  const trimmed = key.trim();
  return credentialsStore.some((item) => item.key === trimmed && item.id !== excludeId);
}

/** 由名称推导一个建议标识（含前缀），仅在「标识」留空时兜底 */
export function suggestCredentialKey(name: string, scope: CredentialScope): string {
  const scopePrefix = scope === 'personal' ? 'my' : scope === 'space' ? 'spc' : 'ent';
  const ascii = name
    .replace(/[^\w\s]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const body = ascii.length > 0 ? ascii.map((w) => w[0].toUpperCase() + w.slice(1)).join('') : '';
  const base = body ? `${scopePrefix}${body}` : `${scopePrefix}Cred`;
  // 保证首字母小写、只留合法字符
  const normalized = base.replace(/[^A-Za-z0-9_]/g, '');
  let candidate = normalized.charAt(0).toLowerCase() + normalized.slice(1);
  if (!CREDENTIAL_KEY_BODY_PATTERN.test(candidate)) candidate = `${scopePrefix}Cred`;
  // 撞了就加序号
  let seq = 1;
  let result = composeCredentialKey(candidate);
  while (isCredentialKeyTaken(result)) {
    result = composeCredentialKey(`${candidate}${++seq}`);
  }
  return result;
}

/* ========================================================================== *
 *  内容字段定义（按类型动态渲染表单）                                          *
 * ========================================================================== */

export interface CredentialFieldDef {
  name: string;
  label: string;
  required?: boolean;
  placeholder?: string;
  multiline?: boolean;
  tooltip?: string;
}

export const CREDENTIAL_TYPE_FIELDS: Record<CredentialType, CredentialFieldDef[]> = {
  /* ---------------------- 代码托管业务凭证（兼容历史） ---------------------- */
  gitlab: [
    {
      name: 'username',
      label: '用户名',
      required: true,
      placeholder: 'GitLab 账号名',
      tooltip: '部分自建 GitLab 的令牌校验仍需要账号名配合，建议一并填写',
    },
    {
      name: 'privateToken',
      label: 'Private Token',
      required: true,
      placeholder: '请输入 GitLab Private Token',
      tooltip: '在 GitLab「偏好设置 → 访问令牌」中生成，需具备 read_repository 权限',
    },
  ],
  svn: [
    { name: 'username', label: '用户名', required: true, placeholder: 'SVN 账号名' },
    { name: 'password', label: '密码', required: true, placeholder: '请输入 SVN 密码' },
  ],
  gerrit: [
    { name: 'username', label: '用户名', required: true, placeholder: 'Gerrit 账号名' },
    {
      name: 'httpPassword',
      label: 'HTTP 密码',
      required: true,
      placeholder: '请输入 Gerrit HTTP 密码',
      tooltip: '在 Gerrit「Settings → HTTP Credentials」中生成，不要使用登录密码',
    },
  ],

  /* ------------------------------ 通用凭证 ------------------------------ */
  ssh_key: [
    { name: 'username', label: '登录用户名', required: true, placeholder: '如 root' },
    {
      name: 'privateKey',
      label: 'SSH 私钥',
      required: true,
      multiline: true,
      placeholder: '-----BEGIN OPENSSH PRIVATE KEY-----',
      tooltip: '粘贴完整私钥内容，平台会加密存储',
    },
    { name: 'passphrase', label: '私钥口令', placeholder: '私钥无口令时留空' },
  ],
  username_password: [
    { name: 'username', label: '用户名', required: true, placeholder: '请输入用户名' },
    { name: 'password', label: '密码', required: true, placeholder: '请输入密码' },
  ],
  access_token: [
    {
      name: 'token',
      label: '访问令牌',
      required: true,
      multiline: true,
      placeholder: '请输入 Access Token',
      tooltip: '请在代码托管平台「个人设置 → 私人令牌」中生成，建议仅勾选必要权限',
    },
  ],
  ak_sk: [
    { name: 'accessKeyId', label: 'AccessKey ID', required: true, placeholder: '请输入 AK' },
    { name: 'secretAccessKey', label: 'SecretAccessKey', required: true, placeholder: '请输入 SK' },
  ],
  certificate: [
    {
      name: 'certContent',
      label: '证书内容',
      required: true,
      multiline: true,
      placeholder: '-----BEGIN CERTIFICATE-----',
    },
    {
      name: 'privateKey',
      label: '证书私钥',
      multiline: true,
      placeholder: '-----BEGIN PRIVATE KEY-----',
    },
  ],
};

/**
 * 「指定分组」的候选流水线分组。
 * 与流水线分组管理页（PIPELINE_GROUPS）保持同名，原型内取一份扁平清单即可。
 */
export const CREDENTIAL_GROUP_OPTIONS = [
  { value: 'grp-pipe', label: 'Pipe项目' },
  { value: 'grp-walkthrough', label: 'pipe产品走查_备用空间' },
  { value: 'grp-osc', label: 'osc全局_共享' },
  { value: 'grp-yaml', label: 'YAML' },
  { value: 'grp-dev', label: '研发一组' },
  { value: 'grp-ops', label: '运维组' },
];

/** 分组 id → 名称，用于列表与详情回显 */
export function groupNameOf(id: string): string {
  return CREDENTIAL_GROUP_OPTIONS.find((item) => item.value === id)?.label ?? id;
}

/* ========================================================================== *
 *  Mock 数据                                                                  *
 * ========================================================================== */

const INITIAL_CREDENTIALS: Credential[] = [
  /* ------------------------------ 企业级 ------------------------------ */
  {
    id: 'cred-ent-01',
    key: 'CREDEN_enterpriseGiteeToken',
    name: 'Gitee Code 平台令牌',
    type: 'access_token',
    scope: 'enterprise',
    description: '用于读取企业内全部仓库信息、回写 PR 检查结论',
    createdBy: 'osc-admin',
    createdAt: '2026-06-12 10:20:00',
    updatedAt: '2026-09-28 14:02:00',
    secretFields: ['token'],
    visibility: 'all',
  },
  {
    id: 'cred-ent-02',
    key: 'CREDEN_enterpriseJfrogAccount',
    name: 'JFrog 制品库账号',
    type: 'username_password',
    scope: 'enterprise',
    description: '企业统一 Maven / NPM 私服账号，制品拉取与上传共用',
    createdBy: 'osc-admin',
    createdAt: '2026-05-08 09:34:00',
    updatedAt: '2026-08-19 11:15:00',
    secretFields: ['username', 'password'],
    visibility: 'all',
  },
  {
    id: 'cred-ent-03',
    key: 'CREDEN_enterpriseProdDeployKey',
    name: '生产环境部署私钥',
    type: 'ssh_key',
    scope: 'enterprise',
    description: '生产集群免密部署，按安全要求定期轮换',
    createdBy: 'zhaoliu',
    createdAt: '2026-01-15 16:40:00',
    updatedAt: '2026-10-30 09:26:00',
    secretFields: ['username', 'privateKey'],
    visibility: 'groups',
    visibleGroups: ['grp-ops', 'grp-dev'],
  },
  {
    id: 'cred-ent-04',
    key: 'CREDEN_enterpriseOssArchiveAk',
    name: '对象存储 AK（归档）',
    type: 'ak_sk',
    scope: 'enterprise',
    description: '构建产物归档到对象存储，key 已停用待替换',
    createdBy: 'wangwu',
    createdAt: '2025-12-04 13:52:00',
    updatedAt: '2026-10-20 00:05:00',
    secretFields: ['accessKeyId', 'secretAccessKey'],
    visibility: 'all',
  },

  {
    id: 'cred-ent-05',
    key: 'CREDEN_enterpriseGerritAccount',
    name: 'Gerrit 评审仓账号',
    type: 'gerrit',
    scope: 'enterprise',
    description: '评审仓代码拉取，历史流水线沿用',
    createdBy: 'osc-admin',
    createdAt: '2026-02-19 10:12:00',
    updatedAt: '2026-08-06 15:48:00',
    secretFields: ['username', 'httpPassword'],
    visibility: 'all',
  },

  /* ------------------------------ 空间级 ------------------------------ */
  {
    id: 'cred-spc-01',
    key: 'CREDEN_sitRepo',
    name: '测试环境 SSH 密钥',
    type: 'ssh_key',
    scope: 'space',
    description: '测试集群部署与日志拉取',
    createdBy: 'zhangsan',
    createdAt: '2026-07-02 10:08:00',
    updatedAt: '2026-09-14 15:33:00',
    secretFields: ['username', 'privateKey', 'passphrase'],
    visibility: 'all',
  },
  {
    id: 'cred-spc-02',
    key: 'CREDEN_spaceSwrAccount',
    name: '镜像仓库账号（SWR）',
    type: 'username_password',
    scope: 'space',
    description: '镜像构建后推送至空间专属镜像仓',
    createdBy: 'lisi',
    createdAt: '2026-07-18 14:22:00',
    updatedAt: '2026-10-09 10:11:00',
    secretFields: ['username', 'password'],
    visibility: 'all',
  },
  {
    id: 'cred-spc-03',
    key: 'CREDEN_spaceFeishuSignCert',
    name: '飞书机器人签名证书',
    type: 'certificate',
    scope: 'space',
    description: '流水线结果通知推送的签名校验',
    createdBy: 'wangwu',
    createdAt: '2026-08-21 09:15:00',
    updatedAt: '2026-10-28 16:20:00',
    secretFields: ['certContent', 'privateKey'],
    visibility: 'groups',
    visibleGroups: ['grp-yaml'],
  },
  {
    id: 'cred-spc-04',
    key: 'CREDEN_spaceLegacyGitlabToken',
    name: '旧版 GitLab 令牌',
    type: 'gitlab',
    scope: 'space',
    description: '历史仓库迁移遗留，待确认后可删除',
    createdBy: 'sunqi',
    createdAt: '2026-03-11 11:02:00',
    updatedAt: '2026-09-30 00:03:00',
    secretFields: ['username', 'privateToken'],
    visibility: 'all',
  },
  {
    id: 'cred-spc-05',
    key: 'CREDEN_spaceSvnAccount',
    name: 'SVN 主干检出账号',
    type: 'svn',
    scope: 'space',
    description: '老项目 SVN 仓库代码拉取，仍在日常运行',
    createdBy: 'lisi',
    createdAt: '2025-11-26 09:44:00',
    updatedAt: '2026-07-30 14:08:00',
    secretFields: ['username', 'password'],
    visibility: 'all',
  },

  /* ------------------------------ 个人级 ------------------------------ */
  {
    id: 'cred-per-01',
    key: 'CREDEN_myDebugKey',
    name: '我的调试密钥',
    type: 'ssh_key',
    scope: 'personal',
    description: '本地联调用，仅个人验证流水线时使用',
    createdBy: 'osc-admin',
    createdAt: '2026-09-02 17:26:00',
    updatedAt: '2026-10-22 09:40:00',
    secretFields: ['username', 'privateKey'],
    visibility: 'all',
  },
  {
    id: 'cred-per-02',
    key: 'CREDEN_myGiteeToken',
    name: '个人 Gitee 令牌',
    type: 'access_token',
    scope: 'personal',
    description: '临时验证私有仓库拉取',
    createdBy: 'osc-admin',
    createdAt: '2026-10-12 10:30:00',
    updatedAt: '2026-10-12 10:30:00',
    secretFields: ['token'],
    visibility: 'all',
  },
  {
    id: 'cred-per-03',
    key: 'CREDEN_myTempTestAccount',
    name: '临时测试账号',
    type: 'username_password',
    scope: 'personal',
    description: '上游测试环境临时账号，由对方统一维护',
    createdBy: 'osc-admin',
    createdAt: '2026-11-01 09:08:00',
    updatedAt: '2026-11-01 09:08:00',
    secretFields: ['username', 'password'],
    visibility: 'all',
  },
];

/* ========================================================================== *
 *  Store                                                                      *
 * ========================================================================== */

let credentialsStore: Credential[] = INITIAL_CREDENTIALS.map((item) => ({ ...item }));
let idSeq = INITIAL_CREDENTIALS.length + 1;

function nowText(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function listCredentials(): Credential[] {
  return credentialsStore.map((item) => ({ ...item }));
}

export function countCredentialsByScope(): Record<CredentialScope, number> {
  return CREDENTIAL_SCOPES.reduce(
    (acc, scope) => ({ ...acc, [scope]: credentialsStore.filter((c) => c.scope === scope).length }),
    {} as Record<CredentialScope, number>,
  );
}

/** 同名校验：只在同一级别内校验，跨级别允许重名 */
export function isCredentialNameTaken(scope: CredentialScope, name: string, excludeId?: string) {
  const trimmed = name.trim();
  return credentialsStore.some(
    (item) => item.scope === scope && item.name === trimmed && item.id !== excludeId,
  );
}

function collectSecretFields(input: CredentialInput): string[] {
  return Object.entries(input.secrets)
    .filter(([, value]) => value.trim().length > 0)
    .map(([key]) => key);
}

export function addCredential(input: CredentialInput): Credential {
  const name = input.name.trim();
  const key = input.key.trim();

  const keyError = validateCredentialKey(key);
  if (keyError) throw new Error(keyError);
  // 标识全局唯一：引用写法里不带级别，无法靠级别消歧
  if (isCredentialKeyTaken(key)) {
    throw new Error(`唯一标识「${key}」已被占用，请更换（需全局唯一）`);
  }
  if (isCredentialNameTaken(input.scope, name)) {
    throw new Error(`当前级别下已存在名为「${name}」的凭证`);
  }

  const created: Credential = {
    id: `cred-${idSeq++}`,
    key,
    name,
    type: input.type,
    scope: input.scope,
    description: input.description.trim(),
    createdBy: 'osc-admin',
    createdAt: nowText(),
    updatedAt: nowText(),
    secretFields: collectSecretFields(input),
    // 个人凭证恒为「仅本人」，不参与分组授权
    visibility: input.scope === 'personal' ? 'all' : input.visibility,
    visibleGroups:
      input.scope !== 'personal' && input.visibility === 'groups' ? input.visibleGroups : undefined,
  };
  credentialsStore = [created, ...credentialsStore];
  return { ...created };
}

export function updateCredential(id: string, input: CredentialInput): Credential {
  const index = credentialsStore.findIndex((item) => item.id === id);
  if (index < 0) throw new Error('凭证不存在');
  const current = credentialsStore[index];
  const name = input.name.trim();
  if (isCredentialNameTaken(current.scope, name, id)) {
    throw new Error(`当前级别下已存在名为「${name}」的凭证`);
  }
  const nextSecrets = collectSecretFields(input);
  const updated: Credential = {
    ...current,
    // key 不可改：它是流水线里的引用锚点，改了会静默断开已有引用
    name,
    scope: input.scope,
    description: input.description.trim(),
    updatedAt: nowText(),
    // 内容留空表示沿用原配置
    secretFields: nextSecrets.length > 0 ? nextSecrets : current.secretFields,
    // 个人凭证恒为「仅本人」，不参与分组授权
    visibility: input.scope === 'personal' ? 'all' : input.visibility,
    visibleGroups:
      input.scope !== 'personal' && input.visibility === 'groups' ? input.visibleGroups : undefined,
  };
  credentialsStore = [
    ...credentialsStore.slice(0, index),
    updated,
    ...credentialsStore.slice(index + 1),
  ];
  return { ...updated };
}

export function deleteCredential(id: string): boolean {
  const next = credentialsStore.filter((item) => item.id !== id);
  if (next.length === credentialsStore.length) return false;
  credentialsStore = next;
  return true;
}
