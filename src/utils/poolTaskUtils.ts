import { POOL_TASKS, type PoolTask, type PoolTaskStatus } from '../data/mockPoolTasks';

export interface PoolTaskStats {
  queued: number;
  running: number;
  completed: number;
}

export function getPoolTasks(poolId: string): PoolTask[] {
  return POOL_TASKS.filter((t) => t.poolId === poolId);
}

export function getPoolTaskStats(poolId: string): PoolTaskStats {
  const tasks = getPoolTasks(poolId);
  return {
    queued: tasks.filter((t) => t.status === 'queued').length,
    running: tasks.filter((t) => t.status === 'running').length,
    completed: tasks.filter((t) => t.status === 'completed').length,
  };
}

export function getAllPoolTaskStats(): PoolTaskStats {
  return {
    queued: POOL_TASKS.filter((t) => t.status === 'queued').length,
    running: POOL_TASKS.filter((t) => t.status === 'running').length,
    completed: POOL_TASKS.filter((t) => t.status === 'completed').length,
  };
}

export function getTasksByStatus(poolId: string, status: PoolTaskStatus): PoolTask[] {
  return getPoolTasks(poolId).filter((t) => t.status === status);
}

export function getAllTasksByStatus(status: PoolTaskStatus): PoolTask[] {
  return POOL_TASKS.filter((t) => t.status === status);
}
