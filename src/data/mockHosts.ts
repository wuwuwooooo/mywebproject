/**
 * 主机纳管与分组（产品配置 → 资源管理 → 主机管理）
 *
 * 口径（改数据前先读）：
 * 1. `HOSTS` 是主机清单的**唯一权威来源**：分组数量、环境分布、资源池主机数全部由它派生，
 *    不再另存一份计数（旧版把「所有主机 17」写死在 `HOST_GROUPS` 里，加一台主机计数就撒谎）。
 * 2. `updatedAt` = 最近一次心跳 / 状态更新时间：真实实现由 agent 心跳写入，原型给固定值，
 *    保证列表刷新不跳动；离线主机的心跳时间停在掉线那一刻。
 * 3. `poolIds` 外键指向 `HOST_RESOURCE_POOLS`，主机详情按它展示所属资源池；
 *    `os` 由 agent 上报，纳管完成前为空（界面统一显示「—」），不要为原型编造系统版本。
 */

export type ScheduleStrategy = 'lowest_cpu' | 'round_robin' | 'least_tasks';

export type HostEnvironment = 'test' | 'staging' | 'production';

export const HOST_ENVIRONMENT_LABEL: Record<HostEnvironment, string> = {
  test: '测试',
  staging: '准生产',
  production: '生产',
};

export const HOST_ENVIRONMENT_OPTIONS = (
  Object.entries(HOST_ENVIRONMENT_LABEL) as [HostEnvironment, string][]
).map(([value, label]) => ({ value, label }));

export interface HostResourcePool {
  id: string;
  name: string;
  color: string;
  description: string;
  scheduleStrategy: ScheduleStrategy;
  cpuThreshold: number;
  pipelineCount: number;
}

/** @deprecated use HostResourcePool */
export type HostTag = HostResourcePool;

/** 主机分组：只有分组本体与描述，数量一律 `countHostsByGroup(hosts)` 实时派生 */
export interface HostGroup {
  id: string;
  name: string;
  /** 分组描述：只在分组编辑抽屉里维护；列表行 hover 时作为补充说明 */
  description?: string;
  /**
   * 上级分组 id；缺省 = 顶层分组。
   * 层级**不限深度**：「新建子分组」在任意分组上都可再建下一层，
   * 移动分组时要拦住「移到自己的子孙下」这种会把子树连成环的目标。
   */
  parentId?: string;
  /**
   * 分组级别：企业 = 全企业可见，主机由企业管理员维护；
   * 空间 = 仅当前空间可见，主机由空间管理员维护。
   * 企业下可以建子分组（仍是企业级），空间下也可以建子分组。
   * 主机挂在什么分组下，就自动继承该分组的级别 ——
   * 挂在企业分组下 = 企业级主机，挂在空间分组下 = 空间级主机。
   */
  scope: 'enterprise' | 'space';
  /**
   * 本组可使用的**流水线分组**（存 PIPELINE_GROUP_TREE 的分组 id）。
   * 空数组 = 不限，全部流水线分组都可用。
   * 子分组新建时**默认复制父组的这份配置**，之后各自独立维护（不是继承，父组改了不回溯子组）。
   */
  pipelineGroupIds?: string[];
}

export const HOST_GROUP_SCOPE_LABEL: Record<'enterprise' | 'space', string> = {
  enterprise: '企业',
  space: '空间',
};

/**
 * 系统分组「未分配主机组」：不可重命名、不可删除。
 * 删除任一分组时，组内主机一律回落到这里——主机不能因为分组被删就从列表里消失。
 */
export const UNASSIGNED_GROUP_ID = 'unassigned';

/**
 * 主机运行状态 —— 单一 boolean 不够用（2026-12-15 换轨）。
 *
 * 原先只有 `online: boolean`，但它回答不了「为什么离线」：
 *   · `offline`  = 心跳断了（agent 挂了 / 网络断了 / 机器意外重启）→ 用户要做的是**重连**
 *   · `stopped`  = 平台下发的关机已执行（主机断电）→ **平台唤不醒**，只能人工或带外管理开机
 * 这两种在列表里都显示「离线」的话，用户对着已关机的机器点重连，注定失败还不知道为什么。
 *
 * 中间态（`reconnecting` / `restarting` / `shutting_down`）表达「指令已下发、结果未回」：
 * 界面上必须把所有管理动作禁掉，否则用户会连点，下发多条互斥指令。
 *
 * 不变量：`state === 'online'` 等价于「心跳在跳」。中间态一律视为不接任务。
 */
export type HostRuntimeState =
  | 'online'
  | 'offline'
  | 'reconnecting'
  | 'restarting'
  | 'shutting_down'
  | 'stopped';

export const HOST_RUNTIME_LABEL: Record<HostRuntimeState, string> = {
  online: '在线',
  offline: '离线',
  reconnecting: '连接中',
  restarting: '重启中',
  shutting_down: '关机中',
  stopped: '已关机',
};

/**
 * 状态色调：只留三档。
 *   ok   = 正常在池（绿）
 *   busy = 指令执行中（主色 + 呼吸），是**进行中**不是故障，不该用红色
 *   idle = 不可用（灰）；掉线与已关机都归这里 —— 靠文案区分成因，不靠再补两种颜色，
 *          否则列表里几台离线机就会开出半屏色块
 */
export type HostRuntimeTone = 'ok' | 'busy' | 'idle';

export const HOST_RUNTIME_TONE: Record<HostRuntimeState, HostRuntimeTone> = {
  online: 'ok',
  reconnecting: 'busy',
  restarting: 'busy',
  shutting_down: 'busy',
  offline: 'idle',
  stopped: 'idle',
};

/** 心跳在跳 = 真正可用；中间态与离线、已关机一律不算 */
export function isHostOnline(host: Host): boolean {
  return host.state === 'online';
}

/** 指令执行中：此时任何管理动作都要禁掉，避免下发互斥指令 */
export function isHostBusy(host: Host): boolean {
  return (
    host.state === 'reconnecting' || host.state === 'restarting' || host.state === 'shutting_down'
  );
}

/** 平台下发的管理动作类型；终端会话也记一条，因为它是「进到机器里去了」的高危入口 */
export type HostOperationType = 'reconnect' | 'restart' | 'shutdown' | 'terminal';

export const HOST_OPERATION_LABEL: Record<HostOperationType, string> = {
  reconnect: '重连主机',
  restart: '重启主机',
  shutdown: '关机',
  terminal: '打开终端会话',
};

/** 一条管理操作留痕（危险动作必须可追溯：谁在什么时候重启了生产主机） */
export interface HostOperationRecord {
  type: HostOperationType;
  /** 下发时间 */
  at: string;
  /** 操作人（原型取当前登录用户） */
  operator: string;
}

export interface Host {
  id: string;
  /** 平台侧展示名，可在「编辑主机」里改；agent 上报的原始 HostName 在详情里另有一项 */
  name: string;
  /** 运行状态：为什么离线要分得清，见 HostRuntimeState */
  state: HostRuntimeState;
  groupId: string;
  groupName: string;
  environment: HostEnvironment;
  /** agent 上报的操作系统；纳管完成前为空串 */
  os: string;
  /** 备注：说明这台机器专属用途，列表 hover 与详情里都读它；可空 */
  description?: string;
  poolIds: string[];
  runningTasks: number;
  /** 单机并发上限：可在「编辑主机」里改；运行负载条的分母就是它 */
  maxConcurrency: number;
  /** 最近一次心跳 / 状态更新时间 */
  updatedAt: string;
  /**
   * 最近一次管理动作（重连 / 重启 / 关机 / 终端）。
   * 危险动作要能追到人：生产主机被谁在什么时候重启过，是排障时第一个要问的问题。
   * 只留最近一条 —— 原型不做审计流水页，多留几条反而让详情抽屉变成日志墙。
   */
  lastOperation?: HostOperationRecord;
}

export const SCHEDULE_STRATEGY_LABEL: Record<ScheduleStrategy, string> = {
  lowest_cpu: '最低 CPU 优先',
  round_robin: '轮询调度',
  least_tasks: '最少任务优先',
};

export const HOST_RESOURCE_POOLS: HostResourcePool[] = [
  {
    id: 'pool-ci',
    name: 'CI 构建池',
    color: '#FFF7E6',
    description: '用于编译、单元测试等 CI 任务，流水线执行时自动调度 CPU 占用最低的节点',
    scheduleStrategy: 'lowest_cpu',
    cpuThreshold: 70,
    pipelineCount: 12,
  },
  {
    id: 'pool-prod',
    name: '生产部署池',
    color: '#E6F4FF',
    description: '生产环境部署专用资源池，保障发布任务稳定执行',
    scheduleStrategy: 'least_tasks',
    cpuThreshold: 60,
    pipelineCount: 8,
  },
  {
    id: 'pool-test',
    name: '测试验证池',
    color: '#F6FFED',
    description: '测试环境验证任务，支持多流水线并发调度',
    scheduleStrategy: 'lowest_cpu',
    cpuThreshold: 75,
    pipelineCount: 6,
  },
  {
    id: 'pool-deploy',
    name: '环境部署池',
    color: '#F9F0FF',
    description: '多环境部署任务资源池，按任务数均衡分配',
    scheduleStrategy: 'least_tasks',
    cpuThreshold: 65,
    pipelineCount: 5,
  },
  {
    id: 'pool-scan',
    name: '代码扫描池',
    color: '#FFF1F0',
    description: '代码质量扫描专用，CPU 密集型任务集中调度',
    scheduleStrategy: 'lowest_cpu',
    cpuThreshold: 80,
    pipelineCount: 4,
  },
  {
    id: 'pool-gpu',
    name: 'GPU 计算池',
    color: '#E6FFFB',
    description: 'GPU 加速构建与推理任务，资源稀缺优先调度空闲节点',
    scheduleStrategy: 'lowest_cpu',
    cpuThreshold: 50,
    pipelineCount: 3,
  },
];

/** @deprecated use HOST_RESOURCE_POOLS */
export const HOST_TAGS = HOST_RESOURCE_POOLS;

/**
 * 主机分组树（无限层级）。
 *
 * 系统兜底分组「未分配主机组」恒为顶层且不给任何操作入口（不可编辑 / 移动 / 删除）。
 * 其余分组可任意嵌套：父组行的计数是**子树汇总**，与流水线左栏同口径。
 */
export const HOST_GROUPS: HostGroup[] = [
  {
    id: UNASSIGNED_GROUP_ID,
    name: '未分配主机组',
    scope: 'enterprise',
    description: '尚未指定归属的主机默认落在这里；新纳管主机未选分组时也进这里。',
  },
  {
    id: 'cloudIde',
    name: 'cloudIde',
    scope: 'enterprise',
    description: 'CloudIDE 代码空间的执行节点，仅供代码空间相关任务调度。',
  },
  {
    id: 'scan',
    name: 'Scan海关环境主机组',
    scope: 'enterprise',
    description: '代码扫描（Scan）海关环境专用节点，承接扫描类 CPU 密集任务。',
  },
  {
    id: 'proxima',
    name: 'proxima',
    scope: 'enterprise',
    description: 'proxima 项目的构建与测试节点，测试 / 准生产环境共用。',
    pipelineGroupIds: ['grp-pipe', 'grp-yaml'],
  },
  {
    id: 'proxima-build',
    name: 'proxima-构建',
    parentId: 'proxima',
    scope: 'enterprise',
    description: '只承接编译类任务，避免部署任务抢占构建节点。',
    pipelineGroupIds: ['grp-pipe', 'grp-yaml'],
  },
  {
    id: 'proxima-gpu',
    name: 'proxima-GPU',
    parentId: 'proxima',
    scope: 'enterprise',
    description: 'GPU 节点，仅 GPU 构建与推理类流水线可用。',
    pipelineGroupIds: ['grp-pipe'],
  },
  {
    id: 'repo',
    name: 'Gitee-Repo',
    scope: 'enterprise',
    description: 'Gitee-Repo 生产与准生产部署节点，承载正式发布任务。',
    pipelineGroupIds: ['grp-prod-release', 'grp-ops'],
  },
  {
    id: 'repo-prod',
    name: 'Gitee-Repo-生产',
    parentId: 'repo',
    scope: 'enterprise',
    description: '生产环境专属节点，仅放行生产发布流水线。',
    pipelineGroupIds: ['grp-prod-release'],
  },
  /* ───────────────────────── 空间级分组（演示数据） ───────────────────────── */
  {
    id: 'space-frontend',
    name: '前端构建组',
    scope: 'space',
    description: '本空间的前端构建节点，只承接本空间的前端构建任务。',
    pipelineGroupIds: ['grp-dev'],
  },
  {
    id: 'space-backend',
    name: '后端服务组',
    scope: 'space',
    description: '本空间的后端编译与测试节点，仅供本空间流水线使用。',
    pipelineGroupIds: ['grp-pipe'],
  },
];

export const HOSTS: Host[] = [
  {
    id: 'b2b3c4d5-e6f7-4890-a123-456789abcdef',
    name: 'repo-48.65',
    description: '生产发布主力节点，只接生产部署任务',
    state: 'online',
    groupId: 'repo-prod',
    groupName: 'Gitee-Repo-生产',
    environment: 'production',
    os: 'CentOS Linux release 7.9.2009 (Core)',
    poolIds: ['pool-prod', 'pool-deploy'],
    runningTasks: 1,
    maxConcurrency: 3,
    updatedAt: '2026-11-24 14:12:03',
  },
  {
    id: 'c3d4e5f6-a7b8-4901-b234-567890bcdef0',
    name: '192.168.48.49',
    description: 'Repo 环境通用节点，构建与部署共用',
    state: 'online',
    groupId: 'repo',
    groupName: 'Gitee-Repo',
    environment: 'production',
    os: 'CentOS Linux release 7.9.2009 (Core)',
    poolIds: ['pool-prod', 'pool-ci'],
    runningTasks: 0,
    maxConcurrency: 3,
    updatedAt: '2026-11-24 14:12:07',
  },
  {
    id: 'd4e5f6a7-b8c9-4012-c345-678901cdef01',
    name: 'proxima-node-01',
    description: 'proxima 测试主节点，承载冒烟与集成测试',
    state: 'online',
    groupId: 'proxima',
    groupName: 'proxima',
    environment: 'test',
    os: 'Ubuntu 20.04.6 LTS',
    poolIds: ['pool-test', 'pool-ci', 'pool-scan'],
    runningTasks: 2,
    maxConcurrency: 4,
    updatedAt: '2026-11-24 14:11:58',
  },
  {
    id: 'e5f6a7b8-c9d0-4123-d456-789012def012',
    name: 'proxima-node-02',
    state: 'offline',
    groupId: 'proxima',
    groupName: 'proxima',
    environment: 'test',
    os: 'Ubuntu 20.04.6 LTS',
    poolIds: ['pool-test', 'pool-deploy'],
    runningTasks: 0,
    maxConcurrency: 3,
    updatedAt: '2026-11-21 09:03:41',
  },
  {
    id: 'f6a7b8c9-d0e1-4234-e567-890123ef0123',
    name: 'scan-host-01',
    description: '海关环境扫描专用，CPU 密集任务集中在此',
    state: 'online',
    groupId: 'scan',
    groupName: 'Scan海关环境主机组',
    environment: 'test',
    os: 'CentOS Linux release 8.5.2111',
    poolIds: ['pool-scan', 'pool-ci'],
    runningTasks: 3,
    maxConcurrency: 3,
    updatedAt: '2026-11-24 14:12:11',
  },
  {
    id: 'a7b8c9d0-e1f2-4345-f678-901234f01234',
    name: 'scan-host-02',
    state: 'online',
    groupId: 'scan',
    groupName: 'Scan海关环境主机组',
    environment: 'test',
    os: 'CentOS Linux release 8.5.2111',
    poolIds: ['pool-scan'],
    runningTasks: 1,
    maxConcurrency: 2,
    updatedAt: '2026-11-24 14:12:05',
  },
  {
    id: 'b8c9d0e1-f2a3-4456-a789-012345012345',
    name: 'proxima-node-03',
    state: 'online',
    groupId: 'proxima',
    groupName: 'proxima',
    environment: 'staging',
    os: 'Ubuntu 22.04.3 LTS',
    poolIds: ['pool-gpu', 'pool-ci'],
    runningTasks: 1,
    maxConcurrency: 2,
    updatedAt: '2026-11-24 14:11:52',
  },
  {
    id: 'c9d0e1f2-a3b4-4567-b890-123456123456',
    name: 'proxima-node-04',
    state: 'online',
    groupId: 'proxima',
    groupName: 'proxima',
    environment: 'staging',
    os: 'Ubuntu 22.04.3 LTS',
    poolIds: ['pool-test', 'pool-gpu'],
    runningTasks: 0,
    maxConcurrency: 3,
    updatedAt: '2026-11-24 14:12:00',
  },
  {
    id: 'd0e1f2a3-b4c5-4678-c901-234567234567',
    name: 'repo-48.66',
    state: 'offline',
    groupId: 'repo',
    groupName: 'Gitee-Repo',
    environment: 'production',
    os: 'CentOS Linux release 7.9.2009 (Core)',
    poolIds: ['pool-test', 'pool-deploy'],
    runningTasks: 0,
    maxConcurrency: 3,
    updatedAt: '2026-11-20 18:47:12',
  },
  {
    id: 'e1f2a3b4-c5d6-4789-d012-345678345678',
    name: 'repo-48.67',
    state: 'online',
    groupId: 'repo',
    groupName: 'Gitee-Repo',
    environment: 'production',
    os: 'CentOS Linux release 7.9.2009 (Core)',
    poolIds: ['pool-ci'],
    runningTasks: 1,
    maxConcurrency: 4,
    updatedAt: '2026-11-24 14:11:47',
  },
  {
    id: 'f2a3b4c5-d6e7-4890-e123-456789456789',
    name: 'build-agent-01',
    description: '编译专用节点，避免部署任务抢占',
    state: 'online',
    groupId: 'proxima-build',
    groupName: 'proxima-构建',
    environment: 'test',
    os: 'Ubuntu 20.04.6 LTS',
    poolIds: ['pool-ci', 'pool-scan'],
    runningTasks: 3,
    maxConcurrency: 3,
    updatedAt: '2026-11-24 14:12:14',
  },
  {
    id: 'a3b4c5d6-e7f8-4901-f234-567890567890',
    name: 'build-agent-02',
    state: 'online',
    groupId: 'scan',
    groupName: 'Scan海关环境主机组',
    environment: 'test',
    os: 'CentOS Linux release 8.5.2111',
    poolIds: ['pool-ci'],
    runningTasks: 0,
    maxConcurrency: 4,
    updatedAt: '2026-11-24 14:11:55',
  },
  {
    id: 'b4c5d6e7-f8a9-4012-a345-678901678901',
    name: 'deploy-node-01',
    description: '生产发布备用节点，与 repo-48.65 互备',
    state: 'online',
    groupId: 'repo-prod',
    groupName: 'Gitee-Repo-生产',
    environment: 'production',
    os: 'CentOS Linux release 7.9.2009 (Core)',
    poolIds: ['pool-prod', 'pool-deploy', 'pool-ci'],
    runningTasks: 2,
    maxConcurrency: 3,
    updatedAt: '2026-11-24 14:12:09',
  },
  {
    id: 'c5d6e7f8-a9b0-4123-b456-789012789012',
    name: 'deploy-node-02',
    /* 这台刻意是「已关机」而不是「离线」：原型要能演示两者的区别 ——
       掉线可以重连救回来，已关机只能人工开机（平台唤不醒） */
    state: 'stopped',
    groupId: 'proxima',
    groupName: 'proxima',
    environment: 'test',
    os: 'Ubuntu 20.04.6 LTS',
    poolIds: ['pool-deploy'],
    runningTasks: 0,
    maxConcurrency: 2,
    updatedAt: '2026-11-19 22:15:30',
  },
  {
    id: 'd6e7f8a9-b0c1-4234-c567-890123890123',
    name: 'gpu-worker-01',
    description: 'GPU 构建节点，仅 GPU 推理与加速任务可用',
    state: 'online',
    groupId: 'proxima-gpu',
    groupName: 'proxima-GPU',
    environment: 'staging',
    os: 'Ubuntu 22.04.3 LTS',
    poolIds: ['pool-gpu', 'pool-test'],
    runningTasks: 1,
    maxConcurrency: 2,
    updatedAt: '2026-11-24 14:11:44',
  },
  {
    id: 'e7f8a9b0-c1d2-4345-d678-901234901234',
    name: 'gpu-worker-02',
    state: 'online',
    groupId: 'scan',
    groupName: 'Scan海关环境主机组',
    environment: 'test',
    os: 'CentOS Linux release 8.5.2111',
    poolIds: ['pool-gpu', 'pool-scan'],
    runningTasks: 2,
    maxConcurrency: 2,
    updatedAt: '2026-11-24 14:12:16',
  },
  {
    id: 'f8a9b0c1-d2e3-4456-e789-012345012346',
    name: 'staging-node-01',
    state: 'online',
    groupId: 'repo',
    groupName: 'Gitee-Repo',
    environment: 'staging',
    os: 'CentOS Linux release 7.9.2009 (Core)',
    poolIds: ['pool-test', 'pool-ci', 'pool-deploy'],
    runningTasks: 0,
    maxConcurrency: 4,
    updatedAt: '2026-11-24 14:12:02',
  },
  /* ───────────────────────── 空间级主机（演示数据） ───────────────────────── */
  {
    id: 'a1b2c3d4-e5f6-4789-h012-345678sp0001',
    name: 'frontend-build-01',
    description: '本空间前端构建节点，只承接本空间的前端构建任务',
    state: 'online',
    groupId: 'space-frontend',
    groupName: '前端构建组',
    environment: 'test',
    os: 'Ubuntu 22.04.3 LTS',
    poolIds: ['pool-ci'],
    runningTasks: 2,
    maxConcurrency: 3,
    updatedAt: '2026-12-16 10:15:00',
  },
  {
    id: 'b2c3d4e5-f6a7-4890-i123-456789sp0002',
    name: 'backend-build-01',
    description: '本空间后端编译节点，只承接本空间的后端构建任务',
    state: 'online',
    groupId: 'space-backend',
    groupName: '后端服务组',
    environment: 'test',
    os: 'CentOS Linux release 8.5.2111',
    poolIds: ['pool-ci', 'pool-scan'],
    runningTasks: 1,
    maxConcurrency: 4,
    updatedAt: '2026-12-16 10:20:00',
  },
];

/**
 * 各分组主机数：分组清单是配置（`HOST_GROUPS`），数量必须由主机清单实时派生——
 * 新增 / 删除主机、删除分组之后计数自动跟着走，不需要回头改常量。
 * 没有主机的分组不会出现在结果里，取值时统一 `?? 0`。
 */
export function countHostsByGroup(hosts: Host[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const host of hosts) {
    counts[host.groupId] = (counts[host.groupId] ?? 0) + 1;
  }
  return counts;
}

export function getPoolById(id: string): HostResourcePool | undefined {
  return HOST_RESOURCE_POOLS.find((p) => p.id === id);
}

/** @deprecated use getPoolById */
export const getTagById = getPoolById;

export function getPoolHostCount(poolId: string): number {
  return HOSTS.filter((h) => h.poolIds.includes(poolId)).length;
}

/* -------------------------------------------------------------------------- */
/*                            分组树的读写辅助                                  */
/* -------------------------------------------------------------------------- */

/** 直属子分组（按分组清单顺序，不排序） */
export function childGroupsOf(groups: HostGroup[], groupId: string): HostGroup[] {
  return groups.filter((group) => group.parentId === groupId);
}

/** 顶层分组（「未分配主机组」由调用方决定是否排除，这里不替它做主） */
export function rootGroupsOf(groups: HostGroup[]): HostGroup[] {
  return groups.filter((group) => !group.parentId);
}

/**
 * 子树汇总的主机数：分组行上的计数是「自己 + 全部子孙」的和，与流水线左栏同口径。
 * 父组点进去能看到的行数必须等于这个数，否则徽章与列表张口就对不上。
 */
export function aggregateHostCounts(
  groups: HostGroup[],
  hosts: Host[],
): Record<string, number> {
  const direct = countHostsByGroup(hosts);
  const childMap = new Map<string, string[]>();
  for (const group of groups) {
    if (!group.parentId) continue;
    const list = childMap.get(group.parentId) ?? [];
    list.push(group.id);
    childMap.set(group.parentId, list);
  }
  const sumOf = (id: string): number => {
    const self = direct[id] ?? 0;
    const kids = childMap.get(id) ?? [];
    return self + kids.reduce((acc, kid) => acc + sumOf(kid), 0);
  };
  const result: Record<string, number> = {};
  for (const group of groups) result[group.id] = sumOf(group.id);
  return result;
}

/** 某个分组自身 + 全部子孙的 id（用于「按分组筛主机」：父组要能列出子组的主机） */
export function groupSubtreeIds(groups: HostGroup[], groupId: string): string[] {
  const childMap = new Map<string, string[]>();
  for (const group of groups) {
    if (!group.parentId) continue;
    const list = childMap.get(group.parentId) ?? [];
    list.push(group.id);
    childMap.set(group.parentId, list);
  }
  const ids: string[] = [];
  const walk = (id: string) => {
    ids.push(id);
    for (const kid of childMap.get(id) ?? []) walk(kid);
  };
  walk(groupId);
  return ids;
}

/**
 * 能否把 `sourceId` 移到 `targetParentId` 下。
 * 拦住三种情况：① 移到自己身上 ② 移到自己的子孙下（会把子树连成环）③ 系统兜底组不参与移动。
 * 返回 `null` = 允许，返回字符串 = 拒绝原因（直接作为界面提示）。
 */
export function getMoveGroupBlockReason(
  groups: HostGroup[],
  sourceId: string,
  targetParentId: string | null,
): string | null {
  if (sourceId === UNASSIGNED_GROUP_ID) return '「未分配主机组」是系统分组，不能移动';
  if (targetParentId === UNASSIGNED_GROUP_ID) {
    return '「未分配主机组」是系统兜底分组，不能作为上级';
  }
  if (targetParentId === sourceId) return '不能把分组移动到它自己下面';
  if (targetParentId && groupSubtreeIds(groups, sourceId).includes(targetParentId)) {
    return '不能移动到自己的子分组下';
  }
  return null;
}

/** 分组的完整路径（面包屑用，如「proxima / proxima-构建」） */
export function groupPathLabel(groups: HostGroup[], groupId: string): string {
  const byId = new Map(groups.map((group) => [group.id, group]));
  const names: string[] = [];
  const guard = new Set<string>();
  let cursor: string | undefined = groupId;
  while (cursor && !guard.has(cursor)) {
    guard.add(cursor);
    const node = byId.get(cursor);
    if (!node) break;
    names.unshift(node.name);
    cursor = node.parentId;
  }
  return names.join(' / ');
}

/** 分组是否为企业级 */
export function isEnterpriseGroup(group: Pick<HostGroup, 'scope'>): boolean {
  return group.scope === 'enterprise';
}

/** 分组是否为空间级 */
export function isSpaceGroup(group: Pick<HostGroup, 'scope'>): boolean {
  return group.scope === 'space';
}

/**
 * 主机级别由所属分组派生：主机挂在企业分组下 = 企业主机，挂在空间分组下 = 空间主机。
 * 这里查的是分组 scope（原型里 scope 直接挂在分组上，真实实现由后端返回）。
 */
export function hostScope(
  host: Pick<Host, 'groupId'>,
  groups: HostGroup[],
): 'enterprise' | 'space' | undefined {
  const group = groups.find((g) => g.id === host.groupId);
  return group?.scope;
}

/**
 * 空间设置下，企业分组仅当分配给了本空间时才可见。
 * 判断依据：企业分组的 `pipelineGroupIds` 里包含本空间可用的流水线分组。
 * 原型里走简版：pipelineGroupIds 非空即视为「已分配给某空间」。
 * 空间分组一律可见。
 */
export function isGroupVisibleInSpace(
  group: HostGroup,
  _spaceKey: string,
): boolean {
  if (group.scope === 'space') return true;
  /* 企业分组：只有配置了流水线分组授权的才在本空间可见（= 与本空间有关联） */
  if (group.scope === 'enterprise' && group.pipelineGroupIds && group.pipelineGroupIds.length > 0) {
    return true;
  }
  /* 兜底分组「未分配」始终可见 */
  if (group.id === UNASSIGNED_GROUP_ID) return true;
  return false;
}
