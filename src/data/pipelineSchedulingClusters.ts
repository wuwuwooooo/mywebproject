/**
 * 调度集群（产品配置 → 资源管理 → 调度集群）
 *
 * 口径（全局唯一权威）：**一个企业只接入一个调度集群**。流水线任务全部调度到该集群执行，
 * 单条流水线、单个插件都不另选集群——只有一个集群时让人去「选」，等于给一道没有分支的选择题。
 *
 * 集群由客户在「调度集群」页通过表单接入：填写 API Server 地址 + 认证方式
 * （服务账号 Token / Kubeconfig），测试连通后保存。换集群 = 改这一份配置，不新增第二个。
 *
 * 安全口径：Token / Kubeconfig 明文只提交给平台后端加密存储，前端不保存、不回显；
 * 页面上只保留「凭证已配置」标记。真实实现由后端调度器按该集群配置派发任务，
 * 本文件为演示数据。
 */
export type SchedulingClusterStatus = 'connected' | 'unchecked' | 'error';

/** 认证方式：服务账号 Token / 直接粘贴 Kubeconfig */
export type SchedulingClusterAuthType = 'token' | 'kubeconfig';

export interface SchedulingCluster {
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

/**
 * 演示用初始集群。
 * 只保留这一个：调度集群是企业级单点配置，不存在「清单」与「默认项」。
 */
export const SCHEDULING_CLUSTER_SEED: SchedulingCluster = {
  name: '生产集群 A',
  apiServer: 'https://k8s-prod-a.internal:6443',
  namespace: 'default',
  authType: 'token',
  secretConfigured: true,
  status: 'connected',
  load: 62,
  description: '生产发布主集群，承载全部流水线任务执行',
  updatedAt: '2026-11-18 09:20:00',
};

/** 把已存配置转成表单值：凭证不回显，secret 恒为空串（留空即沿用） */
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

/** 校验集群接入表单；requireSecret=false 表示已有凭证、本次不必重填 */
export function validateSchedulingClusterInput(
  input: SchedulingClusterInput,
  options: { requireSecret: boolean },
): string | null {
  const name = input.name.trim();
  if (!name) return '请填写集群名称';
  if (name.length > 30) return '集群名称不超过 30 个字符';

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
