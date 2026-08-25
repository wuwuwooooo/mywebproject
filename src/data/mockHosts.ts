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

export interface HostGroup {
  id: string;
  name: string;
  count: number;
}

export interface Host {
  id: string;
  name: string;
  online: boolean;
  groupId: string;
  groupName: string;
  environment: HostEnvironment;
  os: string;
  poolIds: string[];
  runningTasks: number;
  maxConcurrency: number;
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
  { id: 'all', name: '所有主机', count: 17 },
  { id: 'unassigned', name: '未分配主机组', count: 0 },
  { id: 'cloudIde', name: 'cloudIde', count: 0 },
  { id: 'scan', name: 'Scan海关环境主机组', count: 2 },
  { id: 'proxima', name: 'proxima', count: 4 },
  { id: 'repo', name: 'Gitee-Repo', count: 4 },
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
  },
];

export function getPoolById(id: string): HostResourcePool | undefined {
  return HOST_RESOURCE_POOLS.find((p) => p.id === id);
}

/** @deprecated use getPoolById */
export const getTagById = getPoolById;

export function getPoolHostCount(poolId: string): number {
  return HOSTS.filter((h) => h.poolIds.includes(poolId)).length;
}
