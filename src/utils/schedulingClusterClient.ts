import {
  SCHEDULING_CLUSTER_AUTH_LABELS,
  validateSchedulingClusterInput,
  type SchedulingClusterInput,
} from '../data/pipelineSchedulingClusters';

/** 集群接入相关错误（校验失败、连通性失败） */
export class SchedulingClusterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SchedulingClusterError';
  }
}

export interface SchedulingClusterTestResult {
  /** 成功摘要，如「连接成功，集群版本 v1.29.3，可调度节点 12 个」 */
  message: string;
  /** 探测到的可调度节点数，随测试结论一并提示 */
  nodes: number;
  load: number;
}

/**
 * 测试调度集群连通性（原型模拟）
 *
 * 真实实现：后端用配置的凭证请求 `{apiServer}/version` 与 `/api/v1/nodes`，
 * 校验凭证有效性、版本兼容性与可调度节点数；此处用确定性 Mock 表示结果，
 * 地址含 invalid / fail 时模拟连接失败，便于演示失败态。
 */
export async function testSchedulingClusterConnection(
  input: SchedulingClusterInput,
  options: { requireSecret: boolean },
): Promise<SchedulingClusterTestResult> {
  const error = validateSchedulingClusterInput(input, { requireSecret: options.requireSecret });
  if (error) throw new SchedulingClusterError(error);

  const apiServer = input.apiServer.trim();
  let host = apiServer;
  try {
    host = new URL(apiServer).host;
  } catch {
    throw new SchedulingClusterError('API Server 地址格式不正确');
  }

  // 模拟网络往返与鉴权
  await new Promise((resolve) => setTimeout(resolve, 700));

  if (/invalid|fail|example\.com/i.test(host)) {
    throw new SchedulingClusterError(
      `无法连接 ${host}：连接超时，请确认 API Server 地址、网络连通性与认证凭证`,
    );
  }

  const nodes = 6 + (host.length % 9);
  const load = 10 + (host.length * 7) % 60;
  return {
    message: `连接成功（${SCHEDULING_CLUSTER_AUTH_LABELS[input.authType]}）：集群版本 v1.29.3，可调度节点 ${nodes} 个，当前负载 ${load}%`,
    nodes,
    load,
  };
}
