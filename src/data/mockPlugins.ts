/** 插件运行环境 */
export type PluginRuntime = 'serverless' | 'k8s' | 'host';

/** 插件上线状态：上线后可在流水线编排中选择 */
export type PluginOnlineStatus = 'online' | 'offline';

/** 插件使用权限可见范围 */
export type PluginUsageVisibility = 'enterprise_public' | 'private';

/** @deprecated 使用 PluginUsageVisibility，保留用于列表展示 */
export type PluginPermission = PluginUsageVisibility;

export type PluginPermissionMemberType = 'user' | 'user_group' | 'space';

export interface PluginPermissionMember {
  id: string;
  /** 用户名（账号） */
  name: string;
  /** 昵称，用户类型用于展示 */
  nickname?: string;
  type: PluginPermissionMemberType;
}

export interface PluginUsagePermission {
  visibility: PluginUsageVisibility;
  /** 非公开时的授权成员 */
  members: PluginPermissionMember[];
}

export interface PluginManagePermission {
  /** 拥有管理权限的用户，创建者默认包含 */
  members: PluginPermissionMember[];
}

export interface PluginPermissionConfig {
  usage: PluginUsagePermission;
  manage: PluginManagePermission;
}

/** 预置插件分类 */
export type PluginCategory = 'all' | 'security' | 'test' | 'build' | 'deploy' | 'tool';

export interface PluginCategoryItem {
  key: PluginCategory;
  label: string;
}

export interface PluginItem {
  id: string;
  name: string;
  /** 插件唯一标识，创建后不可修改 */
  identifier: string;
  description: string;
  category: Exclude<PluginCategory, 'all'>;
  permission: PluginPermission;
  permissionConfig?: PluginPermissionConfig;
  status: PluginOnlineStatus;
  iconColor: string;
  iconText: string;
  /** 帮助文档链接 */
  helpDocUrl?: string;
  developer: string;
  createdAt: string;
  updatedAt: string;
  isBuiltIn: boolean;
}

export const PLUGIN_PERMISSION_LABELS: Record<PluginPermission, string> = {
  enterprise_public: '企业内公开',
  private: '非公开',
};

export const PLUGIN_STATUS_LABELS: Record<PluginOnlineStatus, string> = {
  online: '已上线',
  offline: '待上线',
};

export const PLUGIN_CATEGORY_LABELS: Record<Exclude<PluginCategory, 'all'>, string> = {
  security: '安全扫描',
  test: '测试',
  build: '编译构建',
  deploy: '发布部署',
  tool: '工具',
};

/**
 * 分类名的展示兜底：分类字典（系统设置 → 分类与标签）允许运营新增分类，
 * 新增项不在上面的固定枚举里，直接查表会渲染成空白，因此统一走这个函数。
 */
export function getPluginCategoryLabel(code: string): string {
  return PLUGIN_CATEGORY_LABELS[code as Exclude<PluginCategory, 'all'>] ?? code;
}

export const PLUGIN_CATEGORIES: PluginCategoryItem[] = [
  { key: 'all', label: '全部插件' },
  { key: 'security', label: '安全扫描' },
  { key: 'test', label: '测试' },
  { key: 'build', label: '编译构建' },
  { key: 'deploy', label: '发布部署' },
  { key: 'tool', label: '工具' },
];

export const PLUGINS: PluginItem[] = [
  {
    id: 'p1',
    name: 'Maven 构建',
    identifier: 'maven_build',
    description: '基于 Maven 的标准 Java 项目编译打包',
    category: 'build',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#1677ff',
    iconText: 'Mave',
    developer: 'osc-admin',
    createdAt: '2025-08-12',
    updatedAt: '2026-06-10',
    isBuiltIn: true,
  },
  {
    id: 'p2',
    name: 'Docker 镜像构建',
    identifier: 'docker_image_build',
    description: '从 Dockerfile 构建并推送镜像至制品库',
    category: 'build',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#13c2c2',
    iconText: 'Dock',
    developer: 'osc-admin',
    createdAt: '2025-08-12',
    updatedAt: '2026-06-08',
    isBuiltIn: true,
  },
  {
    id: 'p3',
    name: 'SonarQube 扫描',
    identifier: 'sonarqube_scan',
    description: '集成 SonarQube 进行代码质量与漏洞扫描',
    category: 'security',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#722ed1',
    iconText: 'Sona',
    developer: 'osc-admin',
    createdAt: '2025-09-01',
    updatedAt: '2026-06-05',
    isBuiltIn: true,
  },
  {
    id: 'p4',
    name: '单元测试执行',
    identifier: 'unit_test',
    description: '运行 JUnit / pytest 等单元测试并收集覆盖率',
    category: 'test',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#52c41a',
    iconText: '单元测',
    developer: 'osc-admin',
    createdAt: '2025-09-15',
    updatedAt: '2026-05-28',
    isBuiltIn: true,
  },
  {
    id: 'p5',
    name: 'K8s 滚动部署',
    identifier: 'k8s_rollout',
    description: '通过 kubectl 实现 K8s 应用滚动更新与回滚',
    category: 'deploy',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#2f54eb',
    iconText: 'K8s',
    developer: 'osc-admin',
    createdAt: '2025-10-01',
    updatedAt: '2026-06-12',
    isBuiltIn: true,
  },
  {
    id: 'p6',
    name: '漏洞扫描',
    identifier: 'vulnerability_scan',
    description: '对接源盾进行开源组件漏洞扫描',
    category: 'security',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#fa541c',
    iconText: '漏洞扫',
    developer: 'osc-admin',
    createdAt: '2025-10-20',
    updatedAt: '2026-06-01',
    isBuiltIn: true,
  },
  {
    id: 'p7',
    name: '钉钉通知',
    identifier: 'dingtalk_notify',
    description: '流水线执行结果推送至钉钉群',
    category: 'tool',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#1677ff',
    iconText: '钉钉通',
    developer: 'osc-admin',
    createdAt: '2025-11-05',
    updatedAt: '2026-05-20',
    isBuiltIn: true,
  },
  {
    id: 'p8',
    name: 'Shell 脚本执行',
    identifier: 'shell_script',
    description: '在指定主机或容器内执行 Shell 脚本',
    category: 'tool',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#595959',
    iconText: 'Shel',
    developer: 'osc-admin',
    createdAt: '2025-11-05',
    updatedAt: '2026-06-14',
    isBuiltIn: true,
  },
  {
    id: 'p9',
    name: 'Gradle 构建',
    identifier: 'gradle_build',
    description: 'Gradle 项目编译打包，支持 Android 项目',
    category: 'build',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#52c41a',
    iconText: 'Grad',
    developer: 'zhangsan',
    createdAt: '2026-01-10',
    updatedAt: '2026-05-15',
    isBuiltIn: false,
  },
  {
    id: 'p10',
    name: '人工审批',
    identifier: 'manual_approval',
    description: '流水线执行至审批节点时暂停等待确认',
    category: 'tool',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#faad14',
    iconText: '人工审',
    developer: 'osc-admin',
    createdAt: '2025-12-01',
    updatedAt: '2026-04-30',
    isBuiltIn: true,
  },
  {
    id: 'p11',
    name: 'API 回调',
    identifier: 'api_callback',
    description: '调用第三方 HTTP API 并解析响应',
    category: 'tool',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#eb2f96',
    iconText: 'API',
    developer: 'lisi',
    createdAt: '2026-02-18',
    updatedAt: '2026-05-22',
    isBuiltIn: false,
  },
  {
    id: 'p12',
    name: 'NPM 构建',
    identifier: 'npm_build',
    description: 'Node.js 项目依赖安装与构建',
    category: 'build',
    permission: 'private',
    permissionConfig: {
      usage: {
        visibility: 'private',
        members: [
          { id: 'u_wangwu', name: 'wangwu', nickname: '王五', type: 'user' },
          { id: 'g_devops', name: 'DevOps 组', type: 'user_group' },
        ],
      },
      manage: {
        members: [{ id: 'u_wangwu', name: 'wangwu', nickname: '王五', type: 'user' }],
      },
    },
    status: 'offline',
    iconColor: '#cb3837',
    iconText: 'NPM',
    developer: 'wangwu',
    createdAt: '2026-06-01',
    updatedAt: '2026-06-15',
    isBuiltIn: false,
  },
  {
    id: 'p13',
    name: '制品晋级',
    identifier: 'artifact_promotion',
    description: '将测试环境制品晋级至生产制品库',
    category: 'deploy',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#722ed1',
    iconText: '制品晋',
    developer: 'osc-admin',
    createdAt: '2026-03-10',
    updatedAt: '2026-05-10',
    isBuiltIn: true,
  },
  {
    id: 'p14',
    name: 'Python 脚本',
    identifier: 'python_script',
    description: '执行 Python 脚本，支持 pip 依赖安装',
    category: 'tool',
    permission: 'private',
    permissionConfig: {
      usage: {
        visibility: 'private',
        members: [
          { id: 'u_zhaoliu', name: 'zhaoliu', nickname: '赵六', type: 'user' },
          { id: 's_pipe', name: '流水线研发空间', type: 'space' },
        ],
      },
      manage: {
        members: [{ id: 'u_zhaoliu', name: 'zhaoliu', nickname: '赵六', type: 'user' }],
      },
    },
    status: 'offline',
    iconColor: '#3776ab',
    iconText: 'Pyth',
    developer: 'zhaoliu',
    createdAt: '2026-01-20',
    updatedAt: '2026-03-18',
    isBuiltIn: false,
  },
  {
    id: 'p15',
    name: 'Go 编译',
    identifier: 'go_build',
    description: 'Go 项目交叉编译，支持多平台产物输出',
    category: 'build',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#00add8',
    iconText: 'Go 编',
    developer: 'osc-admin',
    createdAt: '2026-04-01',
    updatedAt: '2026-06-11',
    isBuiltIn: true,
  },
  {
    id: 'p16',
    name: '镜像发布审批',
    identifier: 'image_release_approval',
    description: '生产环境发布前的人工卡位审批：审批人从上游产出镜像列表中选择本次要发布的镜像，并指定目标集群与发布窗口',
    category: 'deploy',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#fa541c',
    iconText: '镜像发',
    developer: 'osc-admin',
    createdAt: '2026-09-18',
    updatedAt: '2026-09-18',
    isBuiltIn: false,
  },
  {
    id: 'p17',
    name: '制品晋级卡位',
    identifier: 'artifact_promotion_gate',
    description: '基于人工审批卡位实现制品晋级：流水线跑至本插件时任务挂起，审批人从上游构建产出的镜像列表中勾选通过测试的镜像后晋级到生产制品库',
    category: 'deploy',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#722ed1',
    iconText: '晋级卡',
    developer: 'osc-admin',
    createdAt: '2026-09-22',
    updatedAt: '2026-09-22',
    isBuiltIn: false,
  },
  /**
   * iPipe-16645：触发流水线。
   *
   * 平台内置的工具类插件——父流水线在编排里用它拉起一条或多条子流水线。
   * 「传递分支」不新增字段，而是走这个插件的「触发参数」：
   * 参数值里写 `${CI_COMMIT_BRANCH}`，父流水线本次运行的分支就会传给下游。
   * 结论联动：被触发流水线全部成功，本任务才成功，否则失败。
   */
  {
    id: 'p18',
    name: '触发流水线',
    identifier: 'TRIGGER_PIPELINE',
    description:
      '触发指定流水线执行，并把触发参数传给下游；被触发流水线全部成功时，本任务才成功',
    category: 'tool',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#2f54eb',
    iconText: '触发',
    developer: 'osc-admin',
    createdAt: '2026-11-11',
    updatedAt: '2026-11-11',
    isBuiltIn: true,
  },
  /**
   * Rancher 对接：osc helm 部署。
   *
   * 平台内置的发布部署类插件。编排时选集群（候选按编排人权限实时拉取）
   * 与填命名空间，Chart 从本流水线选定的代码源目录里取；
   * 发起时按所选凭证托管的身份在 Rancher 上执行，部署后可在任务抽屉里看本次 Pod。
   */
  {
    id: 'p19',
    name: 'osc helm 部署',
    identifier: 'RANCHER_HELM_DEPLOY',
    description:
      '对接 Rancher，把代码源目录里的 Helm Chart 部署到所选集群；按所选凭证托管的身份执行，部署后就地查看本次 Pod',
    category: 'deploy',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#2f54eb',
    iconText: 'Helm',
    developer: 'osc-admin',
    createdAt: '2026-12-01',
    updatedAt: '2026-12-01',
    isBuiltIn: true,
  },
  /**
   * Rancher 对接：osc k8s 部署。
   * 与 helm 部署共用集群候选与执行身份口径，差别在于交付物是工作负载而不是 Chart。
   */
  {
    id: 'p20',
    name: 'osc k8s 部署',
    identifier: 'RANCHER_K8S_DEPLOY',
    description:
      '对接 Rancher，新建或更新所选集群里的工作负载；按所选凭证托管的身份执行，等副本全部就绪才算成功',
    category: 'deploy',
    permission: 'enterprise_public',
    status: 'online',
    iconColor: '#13c2c2',
    iconText: 'K8s',
    developer: 'osc-admin',
    createdAt: '2026-12-01',
    updatedAt: '2026-12-01',
    isBuiltIn: true,
  },
];
