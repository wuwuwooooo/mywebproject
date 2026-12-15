/**
 * Rancher 对接：集群候选与部署后 Pod 状态（原型演示数据）
 *
 * 口径（全局唯一权威）：
 * - 公司内只有一套 Rancher 实例，Pipe 与 Rancher 共用一套账号体系；
 *   Pipe 登录即是 Rancher 身份，不需要在 Pipe 里单独为 Rancher 授权。
 * - 编排时可选集群 = 当前编排人在 Rancher 上可见的集群，按人实时拉取；
 *   一个人都看不到时下拉为空，该任务不允许保存。
 * - 任务发起时按**任务所选凭证托管的身份**在 Rancher 上执行部署，与谁触发这次
 *   运行无关；凭证未选、或凭证已删除时，运行前即失败。
 * - 部署后「Pod 详情」只看本次部署涉及的工作负载，不列命名空间下的其他 Pod。
 *
 * 安全口径：Rancher 的访问凭证由平台按登录态换取，前端不持有、不展示。
 * 本文件只放演示数据，真实实现由后端按所选凭证托管的身份调用 Rancher API。
 */

export type RancherClusterState = 'active' | 'updating' | 'unavailable';

/** Rancher 上的一个集群（对应 Rancher 的 Cluster，不是 Pipe 的调度集群） */
export interface RancherCluster {
  id: string;
  /** Rancher 上的集群标识，如 c-9x2f7 */
  rancherId: string;
  name: string;
  /** Rancher 项目（集群内的 project），用于区隔同名集群 */
  project: string;
  /** 环境标签：生产 / 预发 / 测试 */
  environment: '生产' | '预发' | '测试';
  state: RancherClusterState;
  /** Kubernetes 版本 */
  kubernetesVersion: string;
  /** 该账号在集群内可见的命名空间数量 */
  namespaceCount: number;
}

export const RANCHER_CLUSTER_STATE_LABELS: Record<RancherClusterState, string> = {
  active: '运行中',
  updating: '更新中',
  unavailable: '不可用',
};

/** 集群候选：真实实现按编排人身份实时调用 Rancher 返回，这里按人预置几份 */
const RANCHER_CLUSTERS_BY_OPERATOR: Record<string, RancherCluster[]> = {
  'osc-admin': [
    {
      id: 'rc-prod-sh',
      rancherId: 'c-9x2f7',
      name: '生产集群（上海）',
      project: 'osc-prod',
      environment: '生产',
      state: 'active',
      kubernetesVersion: 'v1.28.9',
      namespaceCount: 12,
    },
    {
      id: 'rc-pre-bj',
      rancherId: 'c-4m8kd',
      name: '预发集群（北京）',
      project: 'osc-staging',
      environment: '预发',
      state: 'active',
      kubernetesVersion: 'v1.27.11',
      namespaceCount: 9,
    },
    {
      id: 'rc-test-gz',
      rancherId: 'c-7q3ne',
      name: '测试集群（广州）',
      project: 'osc-test',
      environment: '测试',
      state: 'updating',
      kubernetesVersion: 'v1.26.14',
      namespaceCount: 5,
    },
  ],
  /* 另一个编排人：只在测试集群里有权限，用来演示「不同人看到不同候选」 */
  zhaoliu: [
    {
      id: 'rc-test-gz',
      rancherId: 'c-7q3ne',
      name: '测试集群（广州）',
      project: 'osc-test',
      environment: '测试',
      state: 'updating',
      kubernetesVersion: 'v1.26.14',
      namespaceCount: 5,
    },
  ],
};

/**
 * 取某个编排人可选的集群候选。
 *
 * `simulateEmpty` 给原型留一个可复现的空态入口（URL 带 `rancherEmpty=1`），
 * 用来演示「当前账号一个集群都看不到」时的页面表现，界面上不出演示开关。
 */
export function listRancherClustersForOperator(
  operator: string,
  options: { simulateEmpty?: boolean } = {},
): RancherCluster[] {
  if (options.simulateEmpty) return [];
  return RANCHER_CLUSTERS_BY_OPERATOR[operator] ?? [];
}

/** 集群下拉的展示文案：名称 + 环境 + Rancher 标识，避免同名集群选错 */
export function formatRancherClusterLabel(cluster: RancherCluster): string {
  return `${cluster.name}（${cluster.environment} · ${cluster.rancherId}）`;
}

/* ==========================================================================
   部署后的 Pod 状态
   ========================================================================== */

export type RancherPodPhase =
  | 'Running'
  | 'Pending'
  | 'ContainerCreating'
  | 'CrashLoopBackOff'
  | 'ImagePullBackOff'
  | 'Terminating';

export const RANCHER_POD_PHASE_LABELS: Record<RancherPodPhase, string> = {
  Running: '运行中',
  Pending: '等待调度',
  ContainerCreating: '创建中',
  CrashLoopBackOff: '反复重启',
  ImagePullBackOff: '镜像拉取失败',
  Terminating: '终止中',
};

export interface RancherPod {
  name: string;
  /** Pod 所属的工作负载名（Deployment / StatefulSet 名） */
  workload: string;
  workloadKind: 'Deployment' | 'StatefulSet' | 'DaemonSet';
  namespace: string;
  phase: RancherPodPhase;
  /** 就绪容器数 / 容器总数，如 1/1 */
  ready: string;
  restarts: number;
  node: string;
  /** 存活时长，如 4d12h */
  age: string;
  /** 镜像短名，排查时最先要看的字段 */
  image: string;
}

/** 一次部署任务对应的 Rancher 目标对象 */
export interface RancherDeployTarget {
  jobId: string;
  /** Rancher 集群标识；与集群候选里的 rancherId 同源，日志里用它确认部署到了哪 */
  clusterId: string;
  clusterName: string;
  namespace: string;
  /**
   * 本次部署所用的凭证标识（脱敏展示，只给标识不给内容）。
   * 日志里必须点名是哪一条凭证 —— 换账号排查的第一步就是确认「跑的是谁的账号」。
   */
  credentialRef?: string;
  /** helm 的 release 名；纯 k8s 部署任务为空 */
  releaseName?: string;
  /** 本次部署改动的工作负载（Pod 详情只列这些） */
  workloads: string[];
  /** 部署完成（成功或失败）的时间 */
  finishedAt?: string;
}

export const RANCHER_DEPLOY_TARGETS: Record<string, RancherDeployTarget> = {
  helm_release: {
    jobId: 'helm_release',
    clusterId: 'c-9x2f7',
    clusterName: '生产集群（上海）',
    namespace: 'order-service',
    releaseName: 'order-service',
    workloads: ['order-api', 'order-worker'],
    credentialRef: 'osc_prodDeployKey',
    finishedAt: '2026-12-04 10:41:06',
  },
  k8s_rollout: {
    jobId: 'k8s_rollout',
    clusterId: 'c-9x2f7',
    clusterName: '生产集群（上海）',
    namespace: 'payment-service',
    workloads: ['payment-api'],
    credentialRef: 'osc_prodDeployKey',
    finishedAt: '2026-12-04 10:43:52',
  },
};

/**
 * Pod 列表。按 jobId 挂在具体一次部署任务上 ——
 * 「只看本次部署的工作负载」不能靠在界面里过滤命名空间做到，
 * 必须由平台在部署时记录实际涉及的 Deployment / StatefulSet。
 */
export const RANCHER_PODS: Record<string, RancherPod[]> = {
  helm_release: [
    {
      name: 'order-api-6c9f4b8d7-2xkqp',
      workload: 'order-api',
      workloadKind: 'Deployment',
      namespace: 'order-service',
      phase: 'Running',
      ready: '1/1',
      restarts: 0,
      node: 'node-sh-03',
      age: '4d12h',
      image: 'registry.osc.internal/order-api:2.7.1',
    },
    {
      name: 'order-api-6c9f4b8d7-h9vzn',
      workload: 'order-api',
      workloadKind: 'Deployment',
      namespace: 'order-service',
      phase: 'Running',
      ready: '1/1',
      restarts: 0,
      node: 'node-sh-05',
      age: '4d12h',
      image: 'registry.osc.internal/order-api:2.7.1',
    },
    {
      name: 'order-worker-7d5c8f964-4jtlr',
      workload: 'order-worker',
      workloadKind: 'Deployment',
      namespace: 'order-service',
      phase: 'Running',
      ready: '1/1',
      restarts: 0,
      node: 'node-sh-02',
      age: '8d3h',
      image: 'registry.osc.internal/order-worker:2.7.1',
    },
  ],
  k8s_rollout: [
    {
      name: 'payment-api-84c6d9f7b-5qw8m',
      workload: 'payment-api',
      workloadKind: 'Deployment',
      namespace: 'payment-service',
      phase: 'Running',
      ready: '1/1',
      restarts: 1,
      node: 'node-sh-04',
      age: '18m',
      image: 'registry.osc.internal/payment-api:3.4.0',
    },
    {
      name: 'payment-api-84c6d9f7b-r7nzt',
      workload: 'payment-api',
      workloadKind: 'Deployment',
      namespace: 'payment-service',
      phase: 'CrashLoopBackOff',
      ready: '0/1',
      restarts: 7,
      node: 'node-sh-06',
      age: '18m',
      image: 'registry.osc.internal/payment-api:3.4.0',
    },
    {
      name: 'payment-api-6b8f5d7c4-lx2ph',
      workload: 'payment-api',
      workloadKind: 'Deployment',
      namespace: 'payment-service',
      phase: 'Terminating',
      ready: '0/1',
      restarts: 0,
      node: 'node-sh-01',
      age: '26m',
      image: 'registry.osc.internal/payment-api:3.3.6',
    },
  ],
};

/** 本次部署涉及的 Pod 列表；没有记录时返回 null（界面给「本次未部署」的空态） */
export function getRancherPodsForJob(jobId: string): RancherPod[] | null {
  return RANCHER_PODS[jobId] ?? null;
}

/** Pod 汇总：界面右上角「3 个 Pod · 1 个未就绪」用 */
export function summarizeRancherPods(pods: RancherPod[]): {
  total: number;
  notReady: number;
  restarts: number;
} {
  const notReady = pods.filter((pod) => {
    const [ready, total] = pod.ready.split('/').map(Number);
    return !Number.isNaN(ready) && !Number.isNaN(total) && ready < total;
  }).length;
  return {
    total: pods.length,
    notReady,
    restarts: pods.reduce((sum, pod) => sum + pod.restarts, 0),
  };
}

/**
 * 部署失败时自动拉到的 Pod 事件，追加在任务日志末尾。
 * 失败时只报 Rancher 返回的错误码，排错的人还得自己再点进 Pod 看事件，
 * 所以平台在判定失败的同时拉一次事件并写进日志。
 */
export interface RancherPodEvent {
  time: string;
  type: 'Normal' | 'Warning';
  reason: string;
  workload: string;
  message: string;
}

export const RANCHER_POD_EVENTS: Record<string, RancherPodEvent[]> = {
  k8s_rollout: [
    {
      time: '2026-12-04 10:43:38',
      type: 'Warning',
      reason: 'Unhealthy',
      workload: 'payment-api',
      message: 'Readiness probe failed: Get http://10.42.3.17:8080/healthz: dial tcp 10.42.3.17:8080: connect: connection refused',
    },
    {
      time: '2026-12-04 10:43:41',
      type: 'Warning',
      reason: 'BackOff',
      workload: 'payment-api',
      message: 'Back-off restarting failed container payment-api in pod payment-api-84c6d9f7b-r7nzt',
    },
    {
      time: '2026-12-04 10:43:52',
      type: 'Warning',
      reason: 'ProgressDeadlineExceeded',
      workload: 'payment-api',
      message: 'ReplicaSet "payment-api-84c6d9f7b" has timed out progressing; 1 of 2 replicas available',
    },
  ],
};

export function getRancherPodEventsForJob(jobId: string): RancherPodEvent[] {
  return RANCHER_POD_EVENTS[jobId] ?? [];
}

/* ==========================================================================
   部署任务日志
   ========================================================================== */

/**
 * 部署任务的日志模板。
 *
 * 与普通插件的日志不同，这里必须把三件事写进行：以谁的身份执行、部署到哪、
 * 卡在哪一步没就绪 —— 否则失败后只能看到一句「部署失败」，
 * 排查的人还得回 Pod 详情页自己找原因。
 *
 * 就绪判定写在日志里也是需求口径的一部分：不等就绪就判成功的部署，
 * 等于把「Pod 起没起来」留给用户自己去发现。
 */
export function buildRancherDeployLog(jobId: string, status: 'success' | 'failed'): string {
  const target = RANCHER_DEPLOY_TARGETS[jobId];
  const isHelm = jobId === 'helm_release';
  if (!target) return '';

  const head = [
    target.credentialRef
      ? `[INFO] 使用凭证 ${target.credentialRef} 托管的身份连接 Rancher`
      : '[INFO] 使用所选凭证托管的身份连接 Rancher',
    `[INFO] 目标集群 ${target.clusterName}（${target.clusterId}） · 命名空间 ${target.namespace}`,
  ];

  if (status === 'success') {
    const deploy = isHelm
      ? `[INFO] helm upgrade --install ${target.releaseName} --namespace ${target.namespace} --wait --timeout 10m`
      : `[INFO] rancher kubectl apply --namespace ${target.namespace}（工作负载 ${target.workloads.join('、')}）`;
    const pods = getRancherPodsForJob(jobId) ?? [];
    return [
      ...head,
      isHelm ? `[INFO] 从代码源读取 Chart 仓储：deploy/charts/${target.releaseName}` : '[INFO] 从代码源读取工作负载清单',
      deploy,
      isHelm ? `[INFO] Release "${target.releaseName}" 部署完成` : '[INFO] 工作负载已提交更新',
      `[INFO] 等待工作负载就绪（超时 10m）...`,
      `[INFO] ${target.workloads.join('、')} 全部就绪，共 ${pods.length} 个 Pod 达到就绪状态`,
      '[INFO] Task finished with status: SUCCESS',
    ].join('\n');
  }

  const events = getRancherPodEventsForJob(jobId);
  return [
    ...head,
    isHelm
      ? `[INFO] helm upgrade --install ${target.releaseName} --namespace ${target.namespace} --wait --timeout 10m`
      : `[INFO] rancher kubectl apply --namespace ${target.namespace}（工作负载 ${target.workloads.join('、')}）`,
    `[INFO] 等待工作负载就绪（超时 10m）...`,
    ...(events.length > 0
      ? [
          '[INFO] 未等到全部就绪，自动拉取 Pod 状态与事件...',
          ...events.map(
            (event) =>
              `[${event.time}] [${event.type}] ${event.reason} · ${event.workload}: ${event.message}`,
          ),
        ]
      : []),
    '[ERROR] 工作负载未在超时时间内达到就绪状态，部署失败',
    '[INFO] 可在「Pod 详情」查看本次部署涉及的工作负载',
    '[INFO] Task finished with status: FAILED',
  ].join('\n');
}
