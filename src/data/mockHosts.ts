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
}

/**
 * 系统分组「未分配主机组」：不可重命名、不可删除。
 * 删除任一分组时，组内主机一律回落到这里——主机不能因为分组被删就从列表里消失。
 */
export const UNASSIGNED_GROUP_ID = 'unassigned';

export interface Host {
  id: string;
  name: string;
  online: boolean;
  groupId: string;
  groupName: string;
  environment: HostEnvironment;
  /** agent 上报的操作系统；纳管完成前为空串 */
  os: string;
  poolIds: string[];
  runningTasks: number;
  maxConcurrency: number;
  /** 最近一次心跳 / 状态更新时间 */
  updatedAt: string;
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

export const HOST_GROUPS: HostGroup[] = [
  {
    id: UNASSIGNED_GROUP_ID,
    name: '未分配主机组',
    description: '尚未指定归属的主机默认落在这里；新纳管主机未选分组时也进这里。',
  },
  {
    id: 'cloudIde',
    name: 'cloudIde',
    description: 'CloudIDE 代码空间的执行节点，仅供代码空间相关任务调度。',
  },
  {
    id: 'scan',
    name: 'Scan海关环境主机组',
    description: '代码扫描（Scan）海关环境专用节点，承接扫描类 CPU 密集任务。',
  },
  {
    id: 'proxima',
    name: 'proxima',
    description: 'proxima 项目的构建与测试节点，测试 / 准生产环境共用。',
  },
  {
    id: 'repo',
    name: 'Gitee-Repo',
    description: 'Gitee-Repo 生产与准生产部署节点，承载正式发布任务。',
  },
];

export const HOSTS: Host[] = [
  {
    id: 'b2b3c4d5-e6f7-4890-a123-456789abcdef',
    name: 'repo-48.65',
    online: true,
    groupId: 'repo',
    groupName: 'Gitee-Repo',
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
    online: true,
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
    online: true,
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
    online: false,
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
    online: true,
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
    online: true,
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
    online: true,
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
    online: true,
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
    online: false,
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
    online: true,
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
    online: true,
    groupId: 'proxima',
    groupName: 'proxima',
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
    online: true,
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
    online: true,
    groupId: 'repo',
    groupName: 'Gitee-Repo',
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
    online: false,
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
    online: true,
    groupId: 'proxima',
    groupName: 'proxima',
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
    online: true,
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
    online: true,
    groupId: 'repo',
    groupName: 'Gitee-Repo',
    environment: 'staging',
    os: 'CentOS Linux release 7.9.2009 (Core)',
    poolIds: ['pool-test', 'pool-ci', 'pool-deploy'],
    runningTasks: 0,
    maxConcurrency: 4,
    updatedAt: '2026-11-24 14:12:02',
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
