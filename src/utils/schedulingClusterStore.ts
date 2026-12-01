import { useSyncExternalStore } from 'react';
import {
  DEFAULT_SCHEDULING_CLUSTER_ID,
  SCHEDULING_CLUSTERS,
  createSchedulingClusterId,
  resolveSchedulingCluster,
  type SchedulingCluster,
  type SchedulingClusterInput,
} from '../data/pipelineSchedulingClusters';

const STORAGE_KEY = 'pipe-pipeline-scheduling-clusters';

export interface SchedulingClusterState {
  clusters: SchedulingCluster[];
  defaultId: string;
}

/**
 * 调度集群存储（单企业级配置）
 *
 * 真实实现：集群接入信息与默认集群由服务端维护，凭证加密存储；原型用 localStorage
 * 持久化列表与默认集群，并用模块级缓存 + 订阅让「通用配置」的改动即时反映到
 * 流水线运行入口。凭证明文不进 localStorage（与后端加密存储的契约一致）。
 */
const listeners = new Set<() => void>();
let cached: SchedulingClusterState | null = null;

function seedState(): SchedulingClusterState {
  return {
    clusters: SCHEDULING_CLUSTERS.map((cluster) => ({ ...cluster })),
    defaultId: DEFAULT_SCHEDULING_CLUSTER_ID,
  };
}

function readStorage(): SchedulingClusterState {
  const fallback = seedState();
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SchedulingClusterState>;
    if (!Array.isArray(parsed.clusters)) return fallback;
    const clusters = parsed.clusters.filter(
      (item): item is SchedulingCluster => Boolean(item && item.id && item.name && item.apiServer),
    );
    if (clusters.length === 0) return fallback;
    // 默认集群可能已被删除，读取时回落首个可用集群
    const defaultId = clusters.some((item) => item.id === parsed.defaultId)
      ? (parsed.defaultId as string)
      : clusters[0].id;
    return { clusters, defaultId };
  } catch {
    return fallback;
  }
}

function getState(): SchedulingClusterState {
  if (cached === null) {
    cached = readStorage();
  }
  return cached;
}

function commit(next: SchedulingClusterState): void {
  cached = next;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    /* 持久化失败不阻塞当前会话生效 */
  }
  listeners.forEach((listener) => listener());
}

export function subscribeSchedulingClusters(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/* ───────────────────────────── 读取 ───────────────────────────── */

export function getSchedulingClusters(): SchedulingCluster[] {
  return getState().clusters;
}

export function getDefaultSchedulingClusterId(): string {
  return getState().defaultId;
}

/** 当前生效的默认调度集群（默认集群被删除时回落首个可用集群） */
export function getDefaultSchedulingCluster(): SchedulingCluster {
  const state = getState();
  return resolveSchedulingCluster(state.clusters, state.defaultId) ?? SCHEDULING_CLUSTERS[0];
}

export function useSchedulingClusters(): SchedulingCluster[] {
  return useSyncExternalStore(
    subscribeSchedulingClusters,
    getSchedulingClusters,
    () => SCHEDULING_CLUSTERS,
  );
}

export function useDefaultSchedulingClusterId(): string {
  return useSyncExternalStore(
    subscribeSchedulingClusters,
    getDefaultSchedulingClusterId,
    () => DEFAULT_SCHEDULING_CLUSTER_ID,
  );
}

export function useDefaultSchedulingCluster(): SchedulingCluster {
  return useSyncExternalStore(
    subscribeSchedulingClusters,
    getDefaultSchedulingCluster,
    () => SCHEDULING_CLUSTERS[0],
  );
}

/* ───────────────────────────── 写入 ───────────────────────────── */

/** 新增集群：凭证明文仅以「已配置」标记落库，与后端加密存储口径一致 */
export function addSchedulingCluster(input: SchedulingClusterInput): SchedulingCluster {
  const state = getState();
  const cluster: SchedulingCluster = {
    id: createSchedulingClusterId(),
    name: input.name.trim(),
    apiServer: input.apiServer.trim(),
    namespace: input.namespace.trim() || 'default',
    authType: input.authType,
    secretConfigured: Boolean(input.secret.trim()),
    status: 'unchecked',
    description: input.description?.trim() || undefined,
    updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
  };
  commit({ ...state, clusters: [...state.clusters, cluster] });
  return cluster;
}

export function updateSchedulingCluster(
  id: string,
  input: SchedulingClusterInput,
): SchedulingCluster | undefined {
  const state = getState();
  const target = state.clusters.find((cluster) => cluster.id === id);
  if (!target) return undefined;
  const next: SchedulingCluster = {
    ...target,
    name: input.name.trim(),
    apiServer: input.apiServer.trim(),
    namespace: input.namespace.trim() || 'default',
    authType: input.authType,
    // 编辑时留空表示沿用已有凭证；认证方式切换则视为需重新配置
    secretConfigured: input.secret.trim()
      ? true
      : input.authType === target.authType && target.secretConfigured,
    // 地址或认证方式变化后原连通结论失效，需重新测试
    status:
      input.apiServer.trim() === target.apiServer && input.authType === target.authType
        ? target.status
        : 'unchecked',
    description: input.description?.trim() || undefined,
    updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
  };
  commit({
    ...state,
    clusters: state.clusters.map((cluster) => (cluster.id === id ? next : cluster)),
  });
  return next;
}

/** 记录一次连通性测试结论（由「测试连接」成功后写回） */
export function markSchedulingClusterChecked(
  id: string,
  status: SchedulingCluster['status'],
  load?: number,
): void {
  const state = getState();
  if (!state.clusters.some((cluster) => cluster.id === id)) return;
  commit({
    ...state,
    clusters: state.clusters.map((cluster) =>
      cluster.id === id
        ? {
            ...cluster,
            status,
            load: status === 'connected' ? (load ?? cluster.load) : undefined,
            updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
          }
        : cluster,
    ),
  });
}

/** 删除集群；默认集群被删除时自动回落到首个剩余集群。返回新的默认集群 */
export function removeSchedulingCluster(id: string): SchedulingCluster | undefined {
  const state = getState();
  const clusters = state.clusters.filter((cluster) => cluster.id !== id);
  if (clusters.length === state.clusters.length) return resolveSchedulingCluster(clusters, state.defaultId);
  const defaultId = state.defaultId === id ? clusters[0]?.id ?? '' : state.defaultId;
  commit({ clusters, defaultId });
  return resolveSchedulingCluster(clusters, defaultId);
}

export function setDefaultSchedulingCluster(id: string): void {
  const state = getState();
  if (state.defaultId === id) return;
  if (!state.clusters.some((cluster) => cluster.id === id)) return;
  commit({ ...state, defaultId: id });
}
