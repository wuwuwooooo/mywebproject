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

/**
 * 通用凭证下的凭据形态。
 * 前五种是平台内置的常见鉴权方式，字段固定；`custom` 是自定义：
 * 字段名与内容都由用户按目标系统的要求自行增删，用于平台还没内置的鉴权方式。
 */
export type CredentialForm =
  | 'ssh_key'
  | 'username_password'
  | 'access_token'
  | 'ak_sk'
  | 'certificate'
  | 'custom';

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
   * 唯一标识：`<命名空间>_<标识>`（如 `osc_giteeCodeToken`），流水线任务里以 `${标识}` 引用。
   * 早期前缀 CREDEN_ 已取消，前缀由引用写法承担。
   * 命名空间段由所属级别决定（个人=用户名、空间=空间标识、企业=企业标识），
   * 创建时由平台拼好、不可编辑——所以不同人 / 不同空间的同名凭证不会互相占名。
   * 创建后不可修改——它是流水线的引用锚点，改了会静默断开已有引用。
   */
  key: string;
  /** 凭证名称，同级别内唯一 */
  name: string;
  type: CredentialType;
  scope: CredentialScope;
  /**
   * 归属空间（仅空间级凭证有值）：
   * 管理页汇总的是「当前用户可见的多个空间」的凭证，所以归属必须落在凭证上，
   * 它同时决定标识的命名空间段，并作为列表的筛选条件。
   */
  spaceKey?: string;
  description: string;
  createdBy: string;
  /** 最近一次维护这条凭证的人（轮换、改授权都算） */
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  /** 已配置的内容字段名。明文不落前端，仅用于展示「已配置」态 */
  secretFields: string[];
  visibility: CredentialVisibility;
  /** visibility=groups 时有值，存流水线分组 id */
  visibleGroups?: string[];
  /**
   * 可使用的空间（仅企业级有意义）：
   * 企业凭证默认对所有空间开放；勾选后只在所选空间内可用。
   */
  visibleSpaces?: string[];
  /**
   * 服务地址（可选）：这条凭证用于访问哪个服务。
   * 填写后，引用该凭证的任务默认按这个地址访问，插件里不必再填一遍；
   * 留空表示不在这里定死地址，由插件自己填写（或按插件内置的默认地址）。
   * 它是配置元信息、不是密钥：不参与加密，列表与详情照常展示。
   */
  serviceUrl?: string;
}

export interface CredentialInput {
  /** 仅新增时使用；编辑时忽略（标识创建后不可改） */
  key: string;
  name: string;
  type: CredentialType;
  scope: CredentialScope;
  /** 仅空间级需要：归属空间，决定命名空间段 */
  spaceKey?: string;
  description: string;
  visibility: CredentialVisibility;
  visibleGroups?: string[];
  /** 仅企业级：可使用的空间；留空表示全部空间 */
  visibleSpaces?: string[];
  /** 本次新输入的内容字段；空值表示沿用已有配置（编辑态） */
  secrets: Record<string, string>;
  /** 本次维护的服务地址；空串表示「不维护」，清空即移除 */
  serviceUrl?: string;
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
    '归属创建人本人：只有本人能改内容。持有「管理所有凭证」权限点的人能在列表里看到他人的个人凭证条目（名称、地址、账号这类元信息），但看不到密钥内容、也不能编辑，只能删除。',
  space:
    '由各空间管理员在各自空间内维护；本页只汇总展示当前用户可见的既有空间凭证，可按所属空间筛选。新建空间凭证需前往目标空间的空间设置 → 凭证管理。',
  enterprise:
    '由企业管理员统一维护，可授权给任意空间的流水线分组使用；适合生产环境、统一制品库等不受空间边界限制的凭证。',
};

/** 各层级的归属展示；空间级不写死某一个空间（多空间汇总），由所选筛选决定文案 */
export const CREDENTIAL_SCOPE_OWNER: Record<CredentialScope, string> = {
  personal: '本人',
  space: '各空间自行维护',
  enterprise: 'osc 企业',
};

/**
 * 列表「归属」列与提示条共用：凭证归属到谁。
 *
 * 个人凭证可能不属于当前登录人——持有「管理所有凭证」权限点的用户能在列表里
 * 看到他人的个人凭证。此时写「本人」是错的，要写实际创建人，
 * 否则管理员会以为这条是自己的、进而去点编辑。
 */
export function credentialOwnerText(
  item: Pick<Credential, 'scope' | 'spaceKey' | 'createdBy'>,
): string {
  if (item.scope === 'personal') {
    return item.createdBy === currentCredentialOwner()
      ? CREDENTIAL_SCOPE_OWNER.personal
      : item.createdBy;
  }
  if (item.scope === 'space') return credentialSpaceName(item.spaceKey);
  return CREDENTIAL_SCOPE_OWNER.enterprise;
}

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
  custom: '自定义',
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
  custom: '自定义',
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
  custom: '通用凭证 · 自定义',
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
  custom: '平台未内置的鉴权方式，按目标系统的要求自行定义字段名与内容',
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
 *  服务地址（可选）                                                            *
 *                                                                             *
 *  凭证解决「用什么身份访问」，服务地址解决「访问谁」。地址属于配置信息、不是     *
 *  密钥，所以不加密，列表与详情照常展示。两条取向：                              *
 *    填了 → 地址挂在这条凭证上，引用它的任务不必再填一遍，也避免同一个服务在      *
 *           多条流水线里被写成不同地址；                                        *
 *    留空 → 不在这里定死地址，由插件自己填写（或按插件内置的默认地址）。          *
 *  凭证与地址是一对一：一条凭证只服务一个地址，换环境请建新凭证，                *
 *  否则同一条凭证会被两类任务按不同预期使用。                                   *
 * ========================================================================== */

/** 服务地址最长位数 */
export const CREDENTIAL_SERVICE_URL_MAX = 255;

/**
 * 服务地址的合法写法：
 *   https://gitlab.example.com:8443/path   协议 + 主机（可带端口与路径）
 *   gitlab.example.com:8080                裸主机（可带端口与路径）
 *   ssh://git@10.0.12.8:22                 非 HTTP 协议照写
 *   git@github.com:osc/demo.git            SCP 式写法（SSH 拉库常见）
 * 只拦「含空格」与「既不像地址也不像主机」的随手输入，不设协议白名单——
 * 自建服务的端口、路径、非 HTTP 协议都要能原样写进来。
 */
export const CREDENTIAL_SERVICE_URL_PATTERN =
  /^(?:[a-zA-Z][a-zA-Z0-9+.-]*:\/\/\S+|[A-Za-z0-9][A-Za-z0-9.-]*(?::\d+)?(?:\/\S*)?|[^\s@/]+@[^\s/:]+(?::\S+)?)$/;

/** 服务地址的取向说明：表单 Tooltip、列表列头、详情共用同一份文案 */
export const CREDENTIAL_SERVICE_URL_HINT =
  '可选。填写后，引用该凭证的任务默认按这个地址访问服务，插件里不必再填一遍；留空则由插件自己填写地址。服务地址不是密钥，不加密，列表与详情照常展示。';

/** 未维护服务地址时的展示文案（列表 / 详情共用） */
export const CREDENTIAL_SERVICE_URL_EMPTY = '由插件填写';

/** 校验服务地址；返回错误文案，留空（不维护）返回 null */
export function validateCredentialServiceUrl(raw: string): string | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;
  if (trimmed.length > CREDENTIAL_SERVICE_URL_MAX) {
    return `服务地址不超过 ${CREDENTIAL_SERVICE_URL_MAX} 个字符`;
  }
  if (/\s/.test(trimmed)) return '服务地址不能包含空格';
  if (!CREDENTIAL_SERVICE_URL_PATTERN.test(trimmed)) {
    return '请填写完整的服务地址，如 https://gitlab.example.com 或 10.0.12.8:22';
  }
  return null;
}

/** 归一化服务地址：去掉首尾空格；空串按「不维护」处理，存 undefined 而不是空字符串 */
export function normalizeCredentialServiceUrl(raw?: string): string | undefined {
  const trimmed = String(raw ?? '').trim();
  return trimmed || undefined;
}

/* ========================================================================== *
 *  唯一标识与命名空间                                                          *
 *                                                                             *
 *  标识格式：<命名空间>_<标识>，任务里写 ${{pipeline.credential.<标识>}} 引用     *
 *  （原型口径，对应重构版本）；需求文档基于现版本写 ${标识} 单花括号。            *
 *  CREDEN_ 前缀已取消——凭证改挂 pipeline. 下，前缀由引用写法承担，          *
 *  标识里再带一层前缀就变成 CREDEN_ 与 pipeline. 两个前缀叠加。                 *
 *  命名空间段由所属级别决定，平台拼好、用户不可编辑：                             *
 *    个人 = 用户名      osc-admin → oscadmin                                   *
 *    空间 = 空间标识    rdspace                                                *
 *    企业 = 企业标识    osc                                                    *
 *  两个片段都只保留字母与数字，其他符号自动剔除。                                *
 *  唯一性：整串标识全局唯一（落库时对 key 建唯一索引）。命名空间已经写进标识里，    *
 *  所以不同人 / 不同空间的同名凭证不会互相占名；这条约束额外挡住的是「旧格式标识    *
 *  恰好与新格式标识字面相同」这种历史数据重叠。                                  *
 *  约束：三个命名空间段必须互不相同（用户名净化后不得等于空间标识或企业标识），     *
 *  否则解析没有唯一解——平台需要在创建用户 / 空间 / 企业时校验。                   *
 * ========================================================================== */

/**
 * 重构版本的引用前缀 `pipeline.credential.`。
 *
 * 原型里凭证引用仍写成 `${{pipeline.credential.<标识>}}`（要演示重构形态），
 * 需求文档基于现版本写成 `${标识}`。解析与生成两头都要认这个前缀。
 */
export const CREDENTIAL_REF_PREFIX = 'pipeline.credential.';

/**
 * 旧标识的 CREDEN_ 前缀，只用于「解析时剥掉」。
 * 新标识不再带它——凭证改挂 pipeline. 下，前缀由引用写法承担；
 * 保留这个常量是为了让旧标识（如 CREDEN_sitRepo）仍能被正确拆解。
 */
export const LEGACY_KEY_PREFIX = 'CREDEN_';

/** 命名空间段与标识段之间的分隔符 */
export const CREDENTIAL_NS_SEPARATOR = '_';

/** 标识段最长位数 */
export const CREDENTIAL_SLUG_MAX = 40;

/** 片段净化：只保留字母与数字，其余符号一律剔除 */
export const CREDENTIAL_PART_STRIP_PATTERN = /[^A-Za-z0-9]/g;

/** 单个片段（命名空间段 / 标识段）的合法形态 */
export const CREDENTIAL_PART_PATTERN = /^[A-Za-z0-9]+$/;

/** 保留字：避免与系统参数、常见写法混淆 */
export const CREDENTIAL_KEY_RESERVED = ['PATH', 'HOME', 'USER', 'PWD', 'SHELL', 'TRUE', 'FALSE'];

/** 剔除片段里的非法字符：只保留字母与数字 */
export function sanitizeCredentialPart(raw: string): string {
  return String(raw ?? '').replace(CREDENTIAL_PART_STRIP_PATTERN, '');
}

/** 命名空间的来源：用户名 / 空间标识 / 企业标识 */
export interface CredentialScopeIdentity {
  scope: CredentialScope;
  /** 原始标识，用于说明「命名空间是从哪来的」 */
  identifier: string;
  /** 命名空间段：原始标识剔除非法字符后的结果 */
  namespace: string;
  /** 来源说明，展示在表单与详情里 */
  source: string;
}

export const CREDENTIAL_SCOPE_IDENTITIES: Record<CredentialScope, CredentialScopeIdentity> = {
  personal: {
    scope: 'personal',
    identifier: 'osc-admin',
    namespace: sanitizeCredentialPart('osc-admin'),
    source: '登录用户名',
  },
  space: {
    scope: 'space',
    identifier: 'rdspace',
    namespace: sanitizeCredentialPart('rdspace'),
    source: '空间标识',
  },
  enterprise: {
    scope: 'enterprise',
    identifier: 'osc',
    namespace: sanitizeCredentialPart('osc'),
    source: '企业标识',
  },
};

export const CREDENTIAL_SCOPE_IDENTITY_LIST = CREDENTIAL_SCOPES.map(
  (scope) => CREDENTIAL_SCOPE_IDENTITIES[scope],
);

/* ========================================================================== *
 *  空间清单（空间级凭证的归属）                                                 *
 *                                                                             *
 *  空间级凭证由各空间管理员各自维护，管理页会把「当前用户可见的多个空间」的凭证    *
 *  汇总在一起看，所以：                                                         *
 *    ① 空间级凭证必须带 spaceKey（归属空间），列表要能看到、能按它筛选；          *
 *    ② 命名空间段取所属空间的标识——不同空间的同名凭证也因此不会互相占名；        *
 *    ③ 提示条里不能再写死某一个空间，只能写「全部空间 / 当前筛选的空间」。        *
 * ========================================================================== */

export interface CredentialSpaceOption {
  /** 空间标识，同时是空间级凭证命名空间的来源 */
  value: string;
  label: string;
}

export const CREDENTIAL_SPACE_OPTIONS: CredentialSpaceOption[] = [
  { value: 'rdspace', label: '研发效能空间' },
  { value: 'pipespace', label: 'Pipe 项目空间' },
  { value: 'walkthrough', label: 'pipe产品走查_备用空间' },
];

/** 空间标识 → 空间名（列表、提示条、权限管理共用） */
export function credentialSpaceName(spaceKey?: string): string {
  if (!spaceKey) return '—';
  return CREDENTIAL_SPACE_OPTIONS.find((item) => item.value === spaceKey)?.label ?? spaceKey;
}

/** 空间标识 → 命名空间段（净化后只保留字母数字） */
export function credentialSpaceNamespace(spaceKey?: string): string {
  const raw = spaceKey ?? CREDENTIAL_SPACE_OPTIONS[0].value;
  return sanitizeCredentialPart(raw);
}

/** 标识格式说明：页面、表单、参数说明共用同一份文案 */
export const CREDENTIAL_KEY_FORMAT_TEXT = '<命名空间>_<标识>';

/**
 * 取某级别的命名空间段。
 * 个人 = 用户名、企业 = 企业标识；空间 = **所属空间**的标识（多空间汇总，必须显式传）。
 */
export function credentialNamespaceOf(scope: CredentialScope, spaceKey?: string): string {
  if (scope === 'space') return credentialSpaceNamespace(spaceKey);
  return CREDENTIAL_SCOPE_IDENTITIES[scope].namespace;
}

/** 命名空间的来源说明：写清这一段是从哪儿来的 */
export function credentialNamespaceSource(scope: CredentialScope, spaceKey?: string): string {
  if (scope === 'space') {
    return `所属空间「${credentialSpaceName(spaceKey)}」的标识 ${credentialSpaceNamespace(spaceKey)}`;
  }
  const identity = CREDENTIAL_SCOPE_IDENTITIES[scope];
  return `${identity.source}「${identity.identifier}」`;
}

export interface ParsedCredentialKey {
  /** 命名空间段；旧格式标识没有命名空间 */
  namespace: string | null;
  /** 由命名空间反查到的级别；旧格式为 null */
  scope: CredentialScope | null;
  /** 空间级标识反查到的归属空间；个人 / 企业 / 旧格式为 undefined */
  spaceKey?: string;
  /** 标识段 */
  slug: string;
  /** 是否旧格式标识（命名空间规则之前创建，仍可正常引用） */
  legacy: boolean;
}

/**
 * 拆解标识：容忍用户粘贴的各种写法
 *   ${{pipeline.credential.osc_giteeCodeToken}} / pipeline.credential.osc_giteeCodeToken
 *   ${osc_giteeCodeToken} / osc_giteeCodeToken
 *   giteeCodeToken（裸标识段）
 *   ${CREDEN_osc_giteeCodeToken} / CREDEN_osc_giteeCodeToken（旧写法，前缀剥掉）
 */
export function parseCredentialKey(key: string): ParsedCredentialKey {
  let trimmed = String(key ?? '')
    .trim()
    .replace(/^\$?\{\{?/, '')
    .replace(/\}\}?$/, '')
    .trim();
  // 新写法带 pipeline.credential. 前缀，先剥一层
  if (trimmed.startsWith(CREDENTIAL_REF_PREFIX)) {
    trimmed = trimmed.slice(CREDENTIAL_REF_PREFIX.length).trim();
  }
  // 旧写法带 CREDEN_ 前缀，也剥一层，剩下的才是命名空间段 + 标识段
  const body = trimmed.startsWith(LEGACY_KEY_PREFIX)
    ? trimmed.slice(LEGACY_KEY_PREFIX.length)
    : trimmed;

  // 命名空间候选：个人 / 企业各一个，空间按空间清单逐个排（空间标识必须互不相同）
  const candidates: { namespace: string; scope: CredentialScope; spaceKey?: string }[] = [
    {
      namespace: CREDENTIAL_SCOPE_IDENTITIES.personal.namespace,
      scope: 'personal',
    },
    ...CREDENTIAL_SPACE_OPTIONS.map((space) => ({
      namespace: credentialSpaceNamespace(space.value),
      scope: 'space' as CredentialScope,
      spaceKey: space.value,
    })),
    {
      namespace: CREDENTIAL_SCOPE_IDENTITIES.enterprise.namespace,
      scope: 'enterprise',
    },
  ];

  for (const candidate of candidates) {
    const head = `${candidate.namespace}${CREDENTIAL_NS_SEPARATOR}`;
    if (body.startsWith(head) && body.length > head.length) {
      return {
        namespace: candidate.namespace,
        scope: candidate.scope,
        spaceKey: candidate.spaceKey,
        slug: body.slice(head.length),
        legacy: false,
      };
    }
  }

  return { namespace: null, scope: null, slug: body, legacy: true };
}

/** 组装完整标识：<命名空间>_<标识>，两个片段都做净化 */
export function composeCredentialKey(
  scope: CredentialScope,
  slug: string,
  spaceKey?: string,
): string {
  const namespace = credentialNamespaceOf(scope, spaceKey);
  return `${namespace}${CREDENTIAL_NS_SEPARATOR}${sanitizeCredentialPart(slug)}`;
}


/**
 * 完整引用写法：重构版本的 `${{pipeline.credential.<标识>}}`。
 *
 * 原型按裁决保留这套写法 —— 它要拿去演示重构后的形态；需求文档基于现版本，
 * 写的是 `${标识}`。两边口径不同是**故意**的，不是没对齐。
 * 解析侧必须认这条串，否则「复制引用写法」贴回任务里会被当成参数引用报错。
 */
export function formatCredentialRef(key: string): string {
  const parsed = parseCredentialKey(key);
  const id = parsed.legacy
    ? parsed.slug
    : `${parsed.namespace}${CREDENTIAL_NS_SEPARATOR}${parsed.slug}`;
  return `\${{${CREDENTIAL_REF_PREFIX}${id}}}`;
}

/**
 * 校验标识段（命名空间之后的字母数字部分），返回错误文案；合法返回 null。
 * 非法符号不报错、由 sanitizeCredentialPart 直接剔除，这里只拦住「剔除后为空」与超长。
 */
export function validateCredentialSlug(raw: string): string | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '请输入唯一标识';
  const cleaned = sanitizeCredentialPart(trimmed);
  if (!cleaned) return '标识只支持字母和数字，请至少输入 1 位';
  if (cleaned.length > CREDENTIAL_SLUG_MAX) {
    return `标识（字母数字）不超过 ${CREDENTIAL_SLUG_MAX} 位，其他符号已自动剔除`;
  }
  if (CREDENTIAL_KEY_RESERVED.includes(cleaned.toUpperCase())) {
    return `「${cleaned}」是保留字，请更换`;
  }
  return null;
}

/** 校验完整标识（含命名空间段）；旧写法带前缀的先剥前缀再判 */
export function validateCredentialKey(key: string): string | null {
  const trimmed = String(key ?? '').trim();
  if (!trimmed) return '请输入唯一标识';
  const parsed = parseCredentialKey(trimmed);
  if (parsed.legacy) {
    return `标识缺少命名空间段，格式为 ${CREDENTIAL_KEY_FORMAT_TEXT}`;
  }
  return validateCredentialSlug(parsed.slug);
}

/**
 * 从「用户可能粘贴的任何写法」里取出标识段：
 * ${CREDEN_osc_giteeCodeToken} / CREDEN_osc_giteeCodeToken / osc_giteeCodeToken / giteeCodeToken
 * 都得到 giteeCodeToken。
 */
export function extractKeySlug(raw: string): string {
  return sanitizeCredentialPart(parseCredentialKey(raw).slug);
}

/**
 * 唯一性校验：整串标识全局唯一，与数据库上 key 的唯一索引同一口径。
 * 命名空间已经写进标识里，所以不同人 / 不同空间的同名凭证不会互相占名；
 * 这条约束额外挡住的是「旧格式标识恰好与新格式标识字面相同」的历史重叠。
 */
export function isCredentialKeyTaken(key: string, excludeId?: string): boolean {
  const trimmed = String(key ?? '').trim();
  return credentialsStore.some((item) => item.key === trimmed && item.id !== excludeId);
}

/** 由名称推导一个建议标识段（不含命名空间），仅在「标识」留空时兜底 */
export function suggestCredentialSlug(
  name: string,
  scope: CredentialScope,
  spaceKey?: string,
): string {
  // 名称里能进标识的只有 ASCII 字母数字；纯中文名推不出内容，退回中性兜底
  const tokens = String(name ?? '').match(/[A-Za-z0-9]+/g) ?? [];
  let candidate = sanitizeCredentialPart(
    tokens
      .map((token) =>
        token === token.toUpperCase() ? token : token[0].toUpperCase() + token.slice(1),
      )
      .join(''),
  );
  if (!candidate || !CREDENTIAL_PART_PATTERN.test(candidate)) candidate = 'cred';
  // 预留加序号的位置，避免超长
  if (candidate.length > CREDENTIAL_SLUG_MAX - 2) {
    candidate = candidate.slice(0, CREDENTIAL_SLUG_MAX - 2);
  }
  // 同一命名空间内撞名就加序号
  let seq = 1;
  let result = candidate;
  while (isCredentialKeyTaken(composeCredentialKey(scope, result, spaceKey))) {
    seq += 1;
    result = `${candidate}${seq}`;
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
  /* 自定义：字段由用户在表单里增删，这里不预置 */
  custom: [],
};

/** 自定义形态的字段名约束：字母开头，可带数字、下划线、中划线、点 */
export const CUSTOM_SECRET_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_.-]*$/;

/** 校验自定义字段名，返回错误文案；合法返回 null */
export function validateCustomSecretKey(raw: string): string | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '请填写字段名';
  if (trimmed.length > 64) return '字段名不超过 64 个字符';
  if (!CUSTOM_SECRET_KEY_PATTERN.test(trimmed)) {
    return '字段名以字母开头，只支持字母、数字、下划线、中划线和点';
  }
  return null;
}

/**
 * 凭证的内容字段清单：
 * 内置形态按类型取固定字段；自定义形态按该凭证已配置的字段名动态生成。
 * 表单与详情抽屉共用，避免两处各写一套判断。
 */
export function credentialFieldDefs(
  item: Pick<Credential, 'type' | 'secretFields'>,
): CredentialFieldDef[] {
  if (item.type === 'custom') {
    return item.secretFields.map((name) => ({ name, label: name }));
  }
  return CREDENTIAL_TYPE_FIELDS[item.type];
}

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
    key: 'osc_giteeCodeToken',
    name: 'Gitee Code 平台令牌',
    type: 'access_token',
    scope: 'enterprise',
    description: '用于读取企业内全部仓库信息、回写 PR 检查结论',
    createdBy: 'osc-admin',
    updatedBy: 'osc-admin',
    createdAt: '2026-06-12 10:20:00',
    updatedAt: '2026-09-28 14:02:00',
    secretFields: ['token'],
    serviceUrl: 'https://gitee.com',
    visibility: 'all',
  },
  {
    id: 'cred-ent-02',
    key: 'osc_jfrogAccount',
    name: 'JFrog 制品库账号',
    type: 'username_password',
    scope: 'enterprise',
    description: '企业统一 Maven / NPM 私服账号，制品拉取与上传共用',
    createdBy: 'osc-admin',
    updatedBy: 'osc-admin',
    createdAt: '2026-05-08 09:34:00',
    updatedAt: '2026-08-19 11:15:00',
    secretFields: ['username', 'password'],
    serviceUrl: 'https://jfrog.osc.example.com',
    // 限定可用空间：只在研发效能空间与 Pipe 项目空间里能被引用
    visibleSpaces: ['rdspace', 'pipespace'],
    visibility: 'all',
  },
  {
    id: 'cred-ent-03',
    key: 'osc_prodDeployKey',
    name: '生产环境部署私钥',
    type: 'ssh_key',
    scope: 'enterprise',
    description: '生产集群免密部署，按安全要求定期轮换',
    createdBy: 'zhaoliu',
    updatedBy: 'zhaoliu',
    createdAt: '2026-01-15 16:40:00',
    updatedAt: '2026-10-30 09:26:00',
    secretFields: ['username', 'privateKey'],
    serviceUrl: 'ssh://deploy@prod-bastion.example.com:22',
    visibleSpaces: ['rdspace'],
    visibility: 'groups',
    visibleGroups: ['grp-ops', 'grp-dev'],
  },
  {
    id: 'cred-ent-04',
    key: 'osc_ossArchiveAk',
    name: '对象存储 AK（归档）',
    type: 'ak_sk',
    scope: 'enterprise',
    description: '构建产物归档到对象存储，key 已停用待替换',
    createdBy: 'wangwu',
    updatedBy: 'wangwu',
    createdAt: '2025-12-04 13:52:00',
    updatedAt: '2026-10-20 00:05:00',
    secretFields: ['accessKeyId', 'secretAccessKey'],
    serviceUrl: 'https://oss-cn-hangzhou.example.com',
    visibility: 'all',
  },

  {
    id: 'cred-ent-05',
    key: 'osc_gerritAccount',
    name: 'Gerrit 评审仓账号',
    type: 'gerrit',
    scope: 'enterprise',
    description: '评审仓代码拉取，历史流水线沿用',
    createdBy: 'osc-admin',
    updatedBy: 'osc-admin',
    createdAt: '2026-02-19 10:12:00',
    updatedAt: '2026-08-06 15:48:00',
    secretFields: ['username', 'httpPassword'],
    // 与流水线源里 Gerrit 的候选地址同一台站点，避免两处各写一个域名
    serviceUrl: 'https://gerrit.example.com:8443',
    visibility: 'all',
  },

  /* ------------------------------ 空间级 ------------------------------ */
  /**
   * 旧格式标识（命名空间规则之前创建）：不带命名空间段，仍可正常引用。
   * 平台保留它只为不打断已有流水线——新建凭证必须带命名空间。
   * 流水线演示、全局变量默认值都引用了它，正是为了覆盖「旧标识照旧可用」这条路径。
   */
  {
    id: 'cred-spc-01',
    key: 'sitRepo',
    name: '测试环境 SSH 密钥',
    type: 'ssh_key',
    scope: 'space',
    spaceKey: 'rdspace',
    description: '测试集群部署与日志拉取',
    createdBy: 'zhangsan',
    updatedBy: 'zhangsan',
    createdAt: '2026-07-02 10:08:00',
    updatedAt: '2026-09-14 15:33:00',
    secretFields: ['username', 'privateKey', 'passphrase'],
    /*
     * 刻意不维护服务地址：同一条测试密钥会被部署、日志拉取等多个任务引用，
     * 各自指向的机器不同，地址交给插件（任务）自己填写——
     * 这条就是「留空即由插件填写」那条路径的样例。
     */
    visibility: 'all',
  },
  {
    id: 'cred-spc-02',
    key: 'rdspace_swrAccount',
    name: '镜像仓库账号（SWR）',
    type: 'username_password',
    scope: 'space',
    spaceKey: 'rdspace',
    description: '镜像构建后推送至空间专属镜像仓',
    createdBy: 'lisi',
    updatedBy: 'zhangsan',
    createdAt: '2026-07-18 14:22:00',
    updatedAt: '2026-10-09 10:11:00',
    secretFields: ['username', 'password'],
    serviceUrl: 'https://swr.rdspace.example.com',
    visibility: 'all',
  },
  {
    id: 'cred-spc-03',
    key: 'rdspace_feishuSignCert',
    name: '飞书机器人签名证书',
    type: 'certificate',
    scope: 'space',
    spaceKey: 'rdspace',
    description: '流水线结果通知推送的签名校验',
    createdBy: 'wangwu',
    updatedBy: 'wangwu',
    createdAt: '2026-08-21 09:15:00',
    updatedAt: '2026-10-28 16:20:00',
    secretFields: ['certContent', 'privateKey'],
    serviceUrl: 'https://open.feishu.cn',
    visibility: 'groups',
    visibleGroups: ['grp-yaml'],
  },
  {
    id: 'cred-spc-04',
    key: 'rdspace_legacyGitlabToken',
    name: '旧版 GitLab 令牌',
    type: 'gitlab',
    scope: 'space',
    spaceKey: 'rdspace',
    description: '历史仓库迁移遗留，待确认后可删除',
    createdBy: 'sunqi',
    updatedBy: 'sunqi',
    createdAt: '2026-03-11 11:02:00',
    updatedAt: '2026-09-30 00:03:00',
    secretFields: ['username', 'privateToken'],
    serviceUrl: 'https://gitlab.example.com',
    visibility: 'all',
  },
  {
    id: 'cred-spc-05',
    key: 'rdspace_svnAccount',
    name: 'SVN 主干检出账号',
    type: 'svn',
    scope: 'space',
    spaceKey: 'rdspace',
    description: '老项目 SVN 仓库代码拉取，仍在日常运行',
    createdBy: 'lisi',
    updatedBy: 'lisi',
    createdAt: '2025-11-26 09:44:00',
    updatedAt: '2026-07-30 14:08:00',
    secretFields: ['username', 'password'],
    serviceUrl: 'https://svn.example.com/repos',
    visibility: 'all',
  },
  /* 自定义形态：字段名由用户自己定，平台只负责加密存储与注入 */
  {
    id: 'cred-spc-06',
    key: 'rdspace_customOssAuth',
    name: '对象存储自定义鉴权',
    type: 'custom',
    scope: 'space',
    spaceKey: 'rdspace',
    description: '对方只给了地址 + bucket + AK/SK：地址填在「服务地址」，其余三项才是内容字段',
    createdBy: 'wangwu',
    updatedBy: 'wangwu',
    createdAt: '2026-11-05 10:22:00',
    updatedAt: '2026-11-18 14:35:00',
    // 地址从自定义内容字段里拿出来单列：它不是密钥，没必要跟着内容一起加密、一起隐藏
    serviceUrl: 'https://oss-rdspace.example.com',
    secretFields: ['bucket', 'accessKeyId', 'secretAccessKey'],
    visibility: 'all',
  },

  {
    id: 'cred-spc-07',
    key: 'pipespace_npmToken',
    name: 'NPM 私服令牌',
    type: 'access_token',
    scope: 'space',
    spaceKey: 'pipespace',
    description: 'Pipe 项目空间私有 npm 源发布令牌，按季度轮换',
    createdBy: 'zhangsan',
    updatedBy: 'zhangsan',
    createdAt: '2026-08-12 10:40:00',
    updatedAt: '2026-11-10 15:22:00',
    secretFields: ['token'],
    serviceUrl: 'https://npm.pipespace.example.com',
    visibility: 'groups',
    visibleGroups: ['grp-pipe', 'grp-yaml'],
  },
  {
    id: 'cred-spc-08',
    key: 'walkthrough_sonarToken',
    name: 'Sonar 扫描令牌',
    type: 'access_token',
    scope: 'space',
    spaceKey: 'walkthrough',
    description: '走查备用空间的代码扫描令牌，只给走查流水线用',
    createdBy: 'lisi',
    updatedBy: 'wangwu',
    createdAt: '2026-09-18 09:20:00',
    updatedAt: '2026-11-21 11:05:00',
    secretFields: ['token'],
    serviceUrl: 'https://sonar.walkthrough.example.com',
    visibility: 'all',
  },
  /* ------------------------------ 个人级 ------------------------------ */
  {
    id: 'cred-per-01',
    key: 'oscadmin_debugKey',
    name: '我的调试密钥',
    type: 'ssh_key',
    scope: 'personal',
    description: '本地联调用，仅个人验证流水线时使用',
    createdBy: 'osc-admin',
    updatedBy: 'osc-admin',
    createdAt: '2026-09-02 17:26:00',
    updatedAt: '2026-10-22 09:40:00',
    secretFields: ['username', 'privateKey'],
    // 调试密钥按次指向不同的联调机器，同样留空、由插件填写
    visibility: 'all',
  },
  {
    id: 'cred-per-02',
    key: 'oscadmin_giteeToken',
    name: '个人 Gitee 令牌',
    type: 'access_token',
    scope: 'personal',
    description: '临时验证私有仓库拉取',
    createdBy: 'osc-admin',
    updatedBy: 'osc-admin',
    createdAt: '2026-10-12 10:30:00',
    updatedAt: '2026-10-12 10:30:00',
    secretFields: ['token'],
    serviceUrl: 'https://gitee.com',
    visibility: 'all',
  },
  {
    id: 'cred-per-03',
    key: 'oscadmin_tempTestAccount',
    name: '临时测试账号',
    type: 'username_password',
    scope: 'personal',
    description: '上游测试环境临时账号，由对方统一维护',
    createdBy: 'osc-admin',
    updatedBy: 'osc-admin',
    createdAt: '2026-11-01 09:08:00',
    updatedAt: '2026-11-01 09:08:00',
    secretFields: ['username', 'password'],
    serviceUrl: 'http://test-upstream.example.com:8080',
    visibility: 'all',
  },
  /**
   * 以下三条是「别人的个人凭证」：本人不是创建人。
   * 存在的意义只有一个——有「管理所有凭证」权限点的用户能看见这些条目
   * （名称、类型、地址、创建人这类元信息），但看不到密钥内容、也不能编辑，
   * 只能删除。没有权限点的用户则一条都看不到。
   */
  {
    id: 'cred-per-04',
    key: 'zhangsan_deployKey',
    name: '张三的测试环境部署密钥',
    type: 'ssh_key',
    scope: 'personal',
    description: '联调环境部署用，本人专用',
    createdBy: 'zhangsan',
    updatedBy: 'zhangsan',
    createdAt: '2026-10-18 14:20:00',
    updatedAt: '2026-11-25 10:05:00',
    secretFields: ['username', 'privateKey'],
    serviceUrl: 'ssh://deploy@test-bastion.example.com:22',
    visibility: 'all',
  },
  {
    id: 'cred-per-05',
    key: 'lisi_swrToken',
    name: '李四的镜像仓令牌',
    type: 'access_token',
    scope: 'personal',
    description: '演练环境镜像推送',
    createdBy: 'lisi',
    updatedBy: 'lisi',
    createdAt: '2026-09-26 16:42:00',
    updatedAt: '2026-11-12 09:33:00',
    secretFields: ['token'],
    serviceUrl: 'https://swr.drill.example.com',
    visibility: 'all',
  },
  {
    id: 'cred-per-06',
    key: 'wangwu_jenkinsAccount',
    name: '王五的旧 Jenkins 账号',
    type: 'username_password',
    scope: 'personal',
    description: '历史流水线迁移过渡用，计划下线',
    createdBy: 'wangwu',
    updatedBy: 'wangwu',
    createdAt: '2026-08-30 11:15:00',
    updatedAt: '2026-10-06 13:58:00',
    secretFields: ['username', 'password'],
    serviceUrl: 'https://jenkins.legacy.example.com',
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

/* ========================================================================== *
 *  权限视角                                                                  *
 *                                                                             *
 *  需求（2.7.2）把「能进页面」与「能管公共凭证」拆成两层：                       *
 *    - 菜单权限「凭证管理」决定左侧有没有入口；                                 *
 *    - 数据权限点「管理所有凭证」决定进页面后能看到哪几级。                      *
 *  本文件只表达第二层的数据可见性；能否进页面由应用外壳控制，原型不模拟菜单层。    *
 *                                                                             *
 *  三级凭证在两种视角下的差别：                                                 *
 *    无权限点  只有「个人」一级：列本人的，看不到空间 / 企业，也看不到他人的个人； *
 *    有权限点  全部 / 个人 / 空间 / 企业四级：个人页签列出所有人的个人凭证，      *
 *             但只能改自己的、看他人的条目与元信息、删他人的。                   *
 * ========================================================================== */

/** 当前登录人是否持有数据权限点「管理所有凭证」 */
export const HAS_CREDENTIAL_MANAGE_PERMISSION = true;

/** 无权限点时可选的级别（只有个人） */
export const CREDENTIAL_SCOPES_WITHOUT_PERMISSION: CredentialScope[] = ['personal'];

/** 按权限点给出可切换的级别 */
export function credentialScopesForPermission(hasManagePermission: boolean): CredentialScope[] {
  return hasManagePermission ? CREDENTIAL_SCOPES : CREDENTIAL_SCOPES_WITHOUT_PERMISSION;
}

/** 是否别人的个人凭证（管理员能看见条目，但不能编辑） */
export function isOthersPersonalCredential(item: Pick<Credential, 'scope' | 'createdBy'>): boolean {
  return item.scope === 'personal' && item.createdBy !== currentCredentialOwner();
}

/**
 * 能否编辑 / 维护这条凭证的内容。
 * 个人凭证只有创建者本人能改——管理员能删，但改内容等于替别人换账号，不允许。
 */
export function canEditCredential(
  item: Pick<Credential, 'scope' | 'createdBy'>,
  hasManagePermission = HAS_CREDENTIAL_MANAGE_PERMISSION,
): boolean {
  if (item.scope !== 'personal') return hasManagePermission;
  return item.createdBy === currentCredentialOwner();
}

/**
 * 能否删除这条凭证。
 * 有权限点的管理员可以删除任何人的个人凭证；个人凭证的本人当然也能删自己的。
 */
export function canDeleteCredential(
  item: Pick<Credential, 'scope' | 'createdBy'>,
  hasManagePermission = HAS_CREDENTIAL_MANAGE_PERMISSION,
): boolean {
  if (item.scope !== 'personal') return hasManagePermission;
  return hasManagePermission || item.createdBy === currentCredentialOwner();
}

/**
 * 当前视角下凭证管理页能看到哪些条目。
 *
 * 无权限点：只有本人的个人凭证（连他人的个人凭证都看不到——没有权限点就没有
 *           「管理所有」的范围，页面上只剩自己的东西）。
 * 有权限点：全部三级都可见，个人一级含他人的条目。
 */
export function listVisibleCredentials(hasManagePermission = HAS_CREDENTIAL_MANAGE_PERMISSION): Credential[] {
  const items = listCredentials();
  if (hasManagePermission) return items;
  const owner = currentCredentialOwner();
  return items.filter((item) => item.scope === 'personal' && item.createdBy === owner);
}

/**
 * 空间设置 → 凭证管理里能看到的条目。
 *
 * 与产品设置那一侧不同，这一页只有两类：
 *   ① 归属于本空间的空间凭证；
 *   ② 可在本空间使用的企业凭证（visibleSpaces 为空表示对企业下所有空间开放）。
 * 个人凭证一条都不出现——个人凭证只在产品设置里维护，不进空间侧清单。
 */
export function listSpaceScopeCredentials(spaceKey: string): Credential[] {
  return listCredentials().filter((item) => {
    if (item.scope === 'space') return item.spaceKey === spaceKey;
    if (item.scope === 'enterprise') {
      const spaces = item.visibleSpaces ?? [];
      return spaces.length === 0 || spaces.includes(spaceKey);
    }
    return false;
  });
}

/* ========================================================================== *
 *  选择场景：编排侧 / 运行侧                                                   *
 *                                                                             *
 *  同一套三级凭证，两处能看到的范围不同：                                      *
 *    编排侧  三级都可选，但个人一级只列编排人自己的 —— 别人的个人凭证不该出现在   *
 *            我的配置页里。按需求（2.2.2 字段表）固定凭证与参数默认值的候选        *
 *            都是「流水线有权限的企业 / 空间凭证 + 当前用户的个人凭证」。          *
 *    运行侧  同样只列本次执行人自己的个人凭证 —— 别人看不到、也用不到你的。        *
 *                                                                             *
 *  两处的差别因此不在候选范围（都是「公共 + 本人个人」），而在用途：              *
 *    编排侧选的个人凭证会被写进配置、随流水线流转，别人跑到这一步用的仍是这条；    *
 *    运行侧的覆盖只作用于本次运行，不回写配置。                                  *
 * ========================================================================== */

/** 选凭证的场景 */
export type CredentialPickScene = 'authoring' | 'runtime';

/** 当前登录人（个人凭证的归属人；与创建凭证时写入的 createdBy 同源） */
export function currentCredentialOwner(): string {
  return CREDENTIAL_SCOPE_IDENTITIES.personal.identifier;
}

/**
 * 该场景下可选的凭证：空间 / 企业全给，个人只给当前登录人自己的。
 *
 * 两个场景的候选范围一致（都是「公共 + 本人个人」），差别在用途而非范围：
 * 编排侧写进配置、随流水线流转；运行侧只覆盖本次运行。
 * `scene` 参数保留着，因为运行侧的候选将来若再收窄（如按执行人可见空间过滤）
 * 只需改这里一处。
 */
export function listSelectableCredentials(scene: CredentialPickScene): Credential[] {
  const owner = currentCredentialOwner();
  void scene;
  return listCredentials().filter(
    (item) => item.scope !== 'personal' || item.createdBy === owner,
  );
}

/**
 * 按标识取一条凭证。
 * 认三种写法：完整标识（osc_giteeCodeToken）、旧标识（CREDEN_sitRepo）、裸标识（sitRepo）。
 */
export function findCredentialByKey(key: string): Credential | undefined {
  const raw = String(key ?? '').trim();
  if (!raw) return undefined;
  const direct = credentialsStore.find((item) => item.key === raw);
  if (direct) return direct;
  const parsed = parseCredentialKey(raw);
  const normalized = parsed.legacy
    ? parsed.slug
    : `${parsed.namespace}${CREDENTIAL_NS_SEPARATOR}${parsed.slug}`;
  return credentialsStore.find((item) => item.key === normalized);
}

/**
 * 判断一段手写内容是不是一条真实存在的凭证标识。
 *
 * 只判存在性，不判「这条凭证你有权用」——按需求口径，编排人手写他人的个人凭证标识
 * 不拦截、不告警（那属于执行期的身份问题，见方案边界）。这里的作用只有一个：
 * 区分「用户写的是凭证」与「用户写的是一个参数引用或写错了」，好决定给哪条提示。
 */
export function credentialExists(key: string): boolean {
  return findCredentialByKey(key) !== undefined;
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

/**
 * 本次提交后的内容字段清单（顺序即展示顺序）。
 *
 * 提交上来的 secrets 里「出现过的字段名」= 本次保留的字段：值非空表示填了新内容，
 * 值为空表示沿用已有内容（编辑态）；没出现在 secrets 里的原字段视为被移除。
 * 自定义形态的增删字段靠的就是这条规则。
 */
function resolveSecretFields(input: CredentialInput, current?: Credential): string[] {
  const previous = new Set(current?.secretFields ?? []);
  return Object.keys(input.secrets).filter(
    (name) => (input.secrets[name] ?? '').trim().length > 0 || previous.has(name),
  );
}

export function addCredential(input: CredentialInput): Credential {
  const name = input.name.trim();
  const key = input.key.trim();

  // 空间级凭证必须有归属空间：命名空间段取的就是它，缺了拼不出标识
  if (input.scope === 'space' && !input.spaceKey) {
    throw new Error('请选择所属空间');
  }

  const keyError = validateCredentialKey(key);
  if (keyError) throw new Error(keyError);
  // 命名空间必须与所属级别（空间级还要与所属空间）一致：串了就会解析到别人的命名空间
  const parsed = parseCredentialKey(key);
  const expectedNamespace = credentialNamespaceOf(input.scope, input.spaceKey);
  if (parsed.namespace !== expectedNamespace) {
    throw new Error(
      `${CREDENTIAL_SCOPE_LABEL[input.scope]}的命名空间是 ${expectedNamespace}${CREDENTIAL_NS_SEPARATOR}，标识不匹配`,
    );
  }
  // 整串唯一：命名空间已在标识里，跨级别不会互相占名；这里挡的是与旧格式标识字面重叠
  if (isCredentialKeyTaken(key)) {
    throw new Error(`唯一标识「${key}」已被占用，请更换`);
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
    spaceKey: input.scope === 'space' ? input.spaceKey : undefined,
    description: input.description.trim(),
    createdBy: CREDENTIAL_SCOPE_IDENTITIES.personal.identifier,
    updatedBy: CREDENTIAL_SCOPE_IDENTITIES.personal.identifier,
    createdAt: nowText(),
    updatedAt: nowText(),
    secretFields: resolveSecretFields(input),
    // 个人凭证恒为「仅本人」，不参与分组授权
    visibility: input.scope === 'personal' ? 'all' : input.visibility,
    visibleGroups:
      input.scope !== 'personal' && input.visibility === 'groups' ? input.visibleGroups : undefined,
    // 只有企业凭证能限定可用空间
    visibleSpaces: input.scope === 'enterprise' ? input.visibleSpaces : undefined,
    // 服务地址可选：为空即「不维护」，由插件自己填写
    serviceUrl: normalizeCredentialServiceUrl(input.serviceUrl),
  };
  credentialsStore = [created, ...credentialsStore];
  return { ...created };
}

export function updateCredential(id: string, input: CredentialInput): Credential {
  const index = credentialsStore.findIndex((item) => item.id === id);
  if (index < 0) throw new Error('凭证不存在');
  const current = credentialsStore[index];
  const name = input.name.trim();
  /*
   * 他人个人凭证不可改：管理员能看见条目、能删，但不能替别人换账号。
   * UI 里那个「编辑」已经置灰，这里再拦一次——绕过界面直接调这个函数的路径
   * 不该比界面更宽松。
   */
  if (!canEditCredential(current)) {
    throw new Error(
      `「${current.name}」是 ${current.createdBy} 的个人凭证，只有创建人本人能编辑`,
    );
  }
  // 标识里已经编码了所属级别的命名空间，跨级别只能新建凭证，不能原地改
  if (input.scope !== current.scope) {
    throw new Error('标识中已包含所属级别（命名空间），创建后不能跨级别迁移，请新建凭证');
  }
  if (current.scope === 'space' && input.spaceKey && input.spaceKey !== current.spaceKey) {
    throw new Error('标识里已包含所属空间，创建后不能跨空间迁移，请新建凭证');
  }
  if (isCredentialNameTaken(current.scope, name, id)) {
    throw new Error(`当前级别下已存在名为「${name}」的凭证`);
  }
  const updated: Credential = {
    ...current,
    // key 与所属空间都不可改：它们是引用锚点与命名空间来源
    name,
    type: input.type,
    description: input.description.trim(),
    updatedBy: CREDENTIAL_SCOPE_IDENTITIES.personal.identifier,
    updatedAt: nowText(),
    // 提交里出现的字段保留（内容留空即沿用原配置），没出现过的字段视为移除
    secretFields: resolveSecretFields(input, current),
    // 个人凭证恒为「仅本人」，不参与分组授权
    visibility: current.scope === 'personal' ? 'all' : input.visibility,
    visibleGroups:
      current.scope !== 'personal' && input.visibility === 'groups' ? input.visibleGroups : undefined,
    // 只有企业凭证能限定可用空间
    visibleSpaces: current.scope === 'enterprise' ? input.visibleSpaces : undefined,
    // 服务地址每次提交都整体覆盖：清空即从「挂在凭证上」退回「由插件填写」
    serviceUrl: normalizeCredentialServiceUrl(input.serviceUrl),
  };
  credentialsStore = [
    ...credentialsStore.slice(0, index),
    updated,
    ...credentialsStore.slice(index + 1),
  ];
  return { ...updated };
}

/**
 * 权限管理（列表「更多 → 权限管理」）：
 * 只改授权范围（可见范围 / 授权分组 / 可用空间），不碰凭证内容，
 * 与「编辑凭证」分开，避免为了加一个分组把整表单翻一遍。
 */
export function updateCredentialPermission(
  id: string,
  patch: Pick<Credential, 'visibility'> & Pick<Credential, 'visibleGroups' | 'visibleSpaces'>,
): Credential {
  const index = credentialsStore.findIndex((item) => item.id === id);
  if (index < 0) throw new Error('凭证不存在');
  const current = credentialsStore[index];
  if (current.scope === 'personal') {
    throw new Error('个人凭证仅创建者本人可用，不支持授权');
  }
  const updated: Credential = {
    ...current,
    visibility: patch.visibility,
    visibleGroups: patch.visibility === 'groups' ? patch.visibleGroups : undefined,
    visibleSpaces: current.scope === 'enterprise' ? patch.visibleSpaces : undefined,
    updatedBy: CREDENTIAL_SCOPE_IDENTITIES.personal.identifier,
    updatedAt: nowText(),
  };
  credentialsStore = [
    ...credentialsStore.slice(0, index),
    updated,
    ...credentialsStore.slice(index + 1),
  ];
  return { ...updated };
}

export function deleteCredential(id: string): boolean {
  const current = credentialsStore.find((item) => item.id === id);
  if (!current) return false;
  /* 与 UI 的按钮可见性同一口径：没权限点的用户连空间/企业凭证都看不到，更不该删得掉 */
  if (!canDeleteCredential(current)) {
    throw new Error('没有删除该凭证的权限');
  }
  credentialsStore = credentialsStore.filter((item) => item.id !== id);
  return true;
}
