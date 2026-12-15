import { useSyncExternalStore } from 'react';
import {
  DEFAULT_SCHEDULING_NAMESPACE,
  SCHEDULING_CLUSTER_SEED,
  type SchedulingCluster,
  type SchedulingClusterInput,
} from '../data/pipelineSchedulingClusters';

const STORAGE_KEY = 'pipe-pipeline-scheduling-cluster';

/**
 * 调度集群存储（企业级单点配置）
 *
 * 口径：**一个企业只接入一个调度集群**，因此这里存的是「那一份配置」，不是清单。
 * 不存在默认项、不存在多选、不存在删除——换集群就是改这一份。
 *
 * 真实实现：接入信息由服务端维护、凭证加密存储；原型用 localStorage 持久化，
 * 并用模块级缓存 + 订阅让「资源管理 → 调度集群」的改动即时反映到插件开发等引用点。
 * 凭证明文不进 localStorage（与后端加密存储的契约一致）。
 */
type Listener = () => void;

const listeners = new Set<Listener>();
let cached: SchedulingCluster | null = null;

function seedFromStorage(): SchedulingCluster {
  return { ...SCHEDULING_CLUSTER_SEED };
}

function readStorage(): SchedulingCluster {
  const fallback = seedFromStorage();
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SchedulingCluster>;
    /* 名称与地址是这条配置的骨架：任一缺失就当作没接入过，回落到种子 */
    if (!parsed || !parsed.name || !parsed.apiServer) return fallback;
    return {
      name: String(parsed.name),
      apiServer: String(parsed.apiServer),
      namespace: String(parsed.namespace ?? fallback.namespace),
      authType: parsed.authType === 'kubeconfig' ? 'kubeconfig' : 'token',
      secretConfigured: Boolean(parsed.secretConfigured),
      status:
        parsed.status === 'connected' || parsed.status === 'error' ? parsed.status : 'unchecked',
      load: typeof parsed.load === 'number' ? parsed.load : undefined,
      description: parsed.description ? String(parsed.description) : undefined,
      updatedAt: String(parsed.updatedAt ?? fallback.updatedAt),
    };
  } catch {
    return fallback;
  }
}

function getState(): SchedulingCluster {
  if (cached === null) {
    cached = readStorage();
  }
  return cached;
}

function commit(next: SchedulingCluster): void {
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

export function subscribeSchedulingCluster(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function nowText(): string {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

/* ───────────────────────────── 读取 ───────────────────────────── */

export function getSchedulingCluster(): SchedulingCluster {
  return getState();
}

export function useSchedulingCluster(): SchedulingCluster {
  return useSyncExternalStore(
    subscribeSchedulingCluster,
    getSchedulingCluster,
    () => SCHEDULING_CLUSTER_SEED,
  );
}

/* ───────────────────────────── 写入 ───────────────────────────── */

export interface SchedulingClusterSaveOptions {
  /**
   * 本次保存前测过连接的结果：
   * - `{ ok: true, load }` → 已连接 + 负载；
   * - `{ ok: false }` → 连接失败（不能把上一次的旧结论留在页面上）；
   * - 不传 → 交给本函数自己判（地址 / 认证方式变了就回「未校验」）。
   */
  testResult?: { ok: true; load?: number } | { ok: false };
}

/**
 * 保存接入配置（首次接入与后续更换走同一条路径，不存在「新增」与「编辑」的差别）。
 *
 * 只提交一次：状态、负载与配置字段一起写。分成「先保存再写状态」两次提交，
 * 中间会出现一帧「已连接 → 未校验」的闪变，且第二次写入如果失败就会丢掉测通结论。
 */
export function saveSchedulingCluster(
  input: SchedulingClusterInput,
  options: SchedulingClusterSaveOptions = {},
): SchedulingCluster {
  const previous = getState();
  const authTypeChanged = input.authType !== previous.authType;
  const apiServerChanged = input.apiServer.trim() !== previous.apiServer;

  /**
   * 连通结论的取值顺序：本次测试结论 > 旧的结论（仅当接入信息没变时可用）> 未校验。
   */
  const testResult = options.testResult;
  let status: SchedulingCluster['status'];
  let load: number | undefined;
  if (testResult?.ok) {
    status = 'connected';
    load = testResult.load ?? (apiServerChanged || authTypeChanged ? undefined : previous.load);
  } else if (testResult && !testResult.ok) {
    status = 'error';
    load = undefined;
  } else {
    status = apiServerChanged || authTypeChanged ? 'unchecked' : previous.status;
    load = apiServerChanged || authTypeChanged ? undefined : previous.load;
  }

  const next: SchedulingCluster = {
    name: input.name.trim(),
    apiServer: input.apiServer.trim(),
    namespace: input.namespace.trim() || DEFAULT_SCHEDULING_NAMESPACE,
    authType: input.authType,
    /* 本次填了凭证 = 已配置；没填则沿用（认证方式切换后不沿用，旧凭证对新方式无效） */
    secretConfigured: input.secret.trim() ? true : !authTypeChanged && previous.secretConfigured,
    status,
    load,
    description: input.description?.trim() || undefined,
    updatedAt: nowText(),
  };
  commit(next);
  return next;
}
