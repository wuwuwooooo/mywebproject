import type { Host } from '../data/mockHosts';

export interface PoolStats {
  total: number;
  online: number;
  offline: number;
  runningTasks: number;
}

export function getPoolStats(hosts: Host[]): PoolStats {
  const onlineHosts = hosts.filter((h) => h.online);

  return {
    total: hosts.length,
    online: onlineHosts.length,
    offline: hosts.length - onlineHosts.length,
    runningTasks: hosts.reduce((sum, h) => sum + h.runningTasks, 0),
  };
}
