/**
 * 调度集群（产品配置 → 系统设置 → 通用配置 → 调度集群配置）
 *
 * 口径（全局唯一权威）：流水线任务默认调度到「默认调度集群」上执行；单条流水线
 * 可另行指定，未指定时按默认集群执行。集群由客户在通用配置里通过表单接入：
 * 填写 API Server 地址 + 认证方式（服务账号 Token / Kubeconfig），测试连通后保存。
 *
 * 安全口径：Token / Kubeconfig 明文只提交给平台后端加密存储，前端不保存、不回显；
 * 列表里只保留「凭证已配置」标记。真实实现由后端调度器按集群配置派发任务，
 * 本文件为演示数据（集群地址与负载口径与「人工审批 · 目标集群」演示保持一致）。
 */
export type SchedulingClusterStatus = 'connected' | 'unchecked' | 'error';

/** 认证方式：服务账号 Token / 直接粘贴 Kubeconfig */
export type SchedulingClusterAuthType = 'token' | 'kubeconfig';

export interface SchedulingCluster {
  id: string;
  name: string;
  /** API Server 地址，如 https://k8s-prod-a.internal:6443 */
  apiServer: string;
  /** 任务默认派发到的命名空间 */
  namespace: string;
  authType: SchedulingClusterAuthType;
  /** 凭证（Token / Kubeconfig）已配置；明文不落前端 */
  secretConfigured: boolean;
  status: SchedulingClusterStatus;
  /** 当前负载百分比；未校验或连接失败时无数据 */
  load?: number;
  description?: string;
  updatedAt: string;
}

export interface SchedulingClusterInput {
  name: string;
  apiServer: string;
  namespace: string;
  authType: SchedulingClusterAuthType;
  /** 本次新输入的 Token / Kubeconfig；编辑时留空表示沿用已有凭证 */
  secret: string;
  description?: string;
}

export const SCHEDULING_CLUSTER_STATUS_LABELS: Record<SchedulingClusterStatus, string> = {
  connected: '已连接',
  unchecked: '未校验',
  error: '连接失败',
};

export const SCHEDULING_CLUSTER_AUTH_LABELS: Record<SchedulingClusterAuthType, string> = {
  token: '服务账号 Token',
  kubeconfig: 'Kubeconfig',
};

export const DEFAULT_SCHEDULING_NAMESPACE = 'default';
export const DEFAULT_SCHEDULING_CLUSTER_ID = 'cluster-prod-a';

export const SCHEDULING_CLUSTERS: SchedulingCluster[] = [
  {
    id: 'cluster-prod-a',
    name: '生产集群 A',
    apiServer: 'https://k8s-prod-a.internal:6443',
    namespace: 'default',
    authType: 'token',
    secretConfigured: true,
    status: 'connected',
    load: 62,
    description: '生产发布主集群，承载发布与部署类流水线',
    updatedAt: '2026-11-18 09:20:00',
  },
  {
    id: 'cluster-prod-b',
    name: '生产集群 B',
    apiServer: 'https://k8s-prod-b.internal:6443',
    namespace: 'release',
    authType: 'token',
    secretConfigured: true,
    status: 'connected',
    load: 31,
    description: '生产发布备用集群，主集群繁忙时可调度',
    updatedAt: '2026-11-18 09:20:00',
  },
  {
    id: 'cluster-gray',
    name: '灰度集群',
    apiServer: 'https://k8s-gray.internal:6443',
    namespace: 'gray',
    authType: 'kubeconfig',
    secretConfigured: true,
    status: 'connected',
    load: 8,
    description: '灰度验证与预演使用',
    updatedAt: '2026-11-12 15:04:00',
  },
  {
    id: 'cluster-staging',
    name: '预发集群',
    apiServer: 'https://k8s-staging.internal:6443',
    namespace: 'default',
    authType: 'kubeconfig',
    secretConfigured: true,
    status: 'unchecked',
    description: '新接入集群，尚未测试连通性',
    updatedAt: '2026-11-20 11:38:00',
  },
];

/** 按 ID 在给定清单中解析集群；ID 失效（被删除/改名）时回落首个集群 */
export function resolveSchedulingCluster(
  clusters: SchedulingCluster[],
  id: string,
): SchedulingCluster | undefined {
  return clusters.find((cluster) => cluster.id === id) ?? clusters[0];
}

/** 新建集群的表单默认值 */
export function createEmptySchedulingClusterInput(): SchedulingClusterInput {
  return {
    name: '',
    apiServer: '',
    namespace: DEFAULT_SCHEDULING_NAMESPACE,
    authType: 'token',
    secret: '',
    description: '',
  };
}

/** 编辑集群：凭证不回显，留空即沿用 */
export function toSchedulingClusterInput(cluster: SchedulingCluster): SchedulingClusterInput {
  return {
    name: cluster.name,
    apiServer: cluster.apiServer,
    namespace: cluster.namespace,
    authType: cluster.authType,
    secret: '',
    description: cluster.description ?? '',
  };
}

const NAMESPACE_PATTERN = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;

/** 校验集群接入表单；requireSecret=false（编辑态）时允许留空沿用已有凭证 */
export function validateSchedulingClusterInput(
  input: SchedulingClusterInput,
  options: { requireSecret: boolean; existingNames?: string[] },
): string | null {
  const name = input.name.trim();
  if (!name) return '请填写集群名称';
  if (name.length > 30) return '集群名称不超过 30 个字符';
  if (options.existingNames?.some((item) => item === name)) return '集群名称已存在';

  const apiServer = input.apiServer.trim();
  if (!apiServer) return '请填写 API Server 地址';
  if (!/^https?:\/\/\S+$/i.test(apiServer)) {
    return 'API Server 地址需以 http:// 或 https:// 开头';
  }

  const namespace = input.namespace.trim();
  if (namespace && !NAMESPACE_PATTERN.test(namespace)) {
    return '命名空间只支持小写字母、数字与中划线';
  }

  const secret = input.secret.trim();
  if (!secret) {
    if (options.requireSecret) {
      return input.authType === 'kubeconfig' ? '请粘贴 Kubeconfig 内容' : '请填写服务账号 Token';
    }
    return null;
  }
  if (input.authType === 'kubeconfig' && !secret.includes('apiVersion')) {
    return 'Kubeconfig 内容不完整，需包含 apiVersion 字段';
  }
  if (input.authType === 'token' && secret.length < 8) {
    return '服务账号 Token 长度不足，请确认是否粘贴完整';
  }
  return null;
}

/** 生成集群 ID（真实实现由后端返回） */
export function createSchedulingClusterId(): string {
  return `cluster-${Date.now()}`;
}
