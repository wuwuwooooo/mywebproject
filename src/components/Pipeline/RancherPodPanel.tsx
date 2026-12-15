import { useEffect, useMemo, useState } from 'react';
import { Button, Empty, Table, Tag, Tooltip } from 'antd';
import { InfoCircleOutlined, ReloadOutlined, WarningFilled } from '@ant-design/icons';
import type { PipelineJobRun } from '../../data/mockPipelineRunDetail';
import {
  getRancherPodsForJob,
  RANCHER_DEPLOY_TARGETS,
  RANCHER_POD_PHASE_LABELS,
  summarizeRancherPods,
  type RancherPod,
  type RancherPodPhase,
} from '../../data/rancherDeploy';

/**
 * 任务抽屉里的「Pod 详情」Tab。
 *
 * 只回答一个问题：这次部署到的那几个工作负载，现在在集群里是什么样。
 * 因此刻意不列命名空间下的其他 Pod —— 那些不是这次部署产生的，
 * 混进来会让「Pod 起没起来」和「这次改的东西起没起来」分不清。
 *
 * 刷新策略：任务还在跑时按固定间隔自动刷（部署进行中要能看到 Pod 逐步就绪）；
 * 任务结束后停止自动刷，只留手动刷新，避免一个已结束的页面还在后台持续请求。
 */

const REFRESH_INTERVAL_SECONDS = 10;

/** Pod 状态 → Tag 配色。异常态一律红/橙，正常态一律绿，不按阶段做彩虹 */
function phaseTagColor(phase: RancherPodPhase): string {
  if (phase === 'Running') return 'success';
  if (phase === 'Pending' || phase === 'ContainerCreating' || phase === 'Terminating') {
    return 'default';
  }
  return 'error';
}

/** 就绪数是否达标；用来给整行标红，而不只是那一列 */
function isPodReady(pod: RancherPod): boolean {
  const [ready, total] = pod.ready.split('/').map(Number);
  if (Number.isNaN(ready) || Number.isNaN(total)) return false;
  return ready >= total;
}

interface RancherPodPanelProps {
  job: PipelineJobRun;
  /** 任务是否仍在执行；决定要不要自动刷新 */
  autoRefresh: boolean;
}

export function RancherPodPanel({ job, autoRefresh }: RancherPodPanelProps) {
  const target = RANCHER_DEPLOY_TARGETS[job.id];
  const pods = getRancherPodsForJob(job.id);
  /** 最近一次刷新时间；手动刷新与自动刷新都更新它，让人知道看到的是什么时候的数据 */
  const [refreshedAt, setRefreshedAt] = useState(() => new Date());
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      setRefreshedAt(new Date());
      setTick((value) => value + 1);
    }, REFRESH_INTERVAL_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [autoRefresh]);

  const summary = useMemo(() => (pods ? summarizeRancherPods(pods) : null), [pods]);

  const refresh = () => {
    setRefreshedAt(new Date());
    setTick((value) => value + 1);
  };

  if (!target || !pods) {
    return (
      <div className="rancher-pod__empty">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="本次运行没有部署过工作负载，没有可展示的 Pod"
        />
      </div>
    );
  }

  return (
    <div className="rancher-pod">
      {/*
        顶部一行把「部署到哪」写清：集群 + 命名空间 + release。
        排查问题时第一个要确认的就是看错集群了没有，这三个字段必须同屏可见。
      */}
      <div className="rancher-pod__meta">
        <div className="rancher-pod__meta-item">
          <span className="rancher-pod__meta-label">集群</span>
          <span className="rancher-pod__meta-value">{target.clusterName}</span>
        </div>
        <div className="rancher-pod__meta-item">
          <span className="rancher-pod__meta-label">命名空间</span>
          <span className="rancher-pod__meta-value rancher-pod__meta-value--mono">
            {target.namespace}
          </span>
        </div>
        {target.releaseName && (
          <div className="rancher-pod__meta-item">
            <span className="rancher-pod__meta-label">Release</span>
            <span className="rancher-pod__meta-value rancher-pod__meta-value--mono">
              {target.releaseName}
            </span>
          </div>
        )}
        <div className="rancher-pod__meta-item">
          <span className="rancher-pod__meta-label">工作负载</span>
          <span className="rancher-pod__meta-value">{target.workloads.join('、')}</span>
        </div>
      </div>

      <div className="rancher-pod__toolbar">
        <span className="rancher-pod__summary">
          共 {summary?.total ?? 0} 个 Pod
          {(summary?.notReady ?? 0) > 0 && (
            <span className="rancher-pod__summary-bad"> · {summary?.notReady} 个未就绪</span>
          )}
          {(summary?.restarts ?? 0) > 0 && (
            <span className="rancher-pod__summary-warn"> · 累计重启 {summary?.restarts} 次</span>
          )}
        </span>
        <span className="rancher-pod__refresh-hint">
          {autoRefresh ? (
            <Tooltip title="任务仍在执行，每 10 秒自动刷新一次">
              <span>
                <InfoCircleOutlined /> 自动刷新 · {refreshedAt.toLocaleTimeString('zh-CN')}
              </span>
            </Tooltip>
          ) : (
            <span>更新于 {refreshedAt.toLocaleTimeString('zh-CN')}</span>
          )}
        </span>
        <Button size="small" type="text" icon={<ReloadOutlined />} onClick={refresh}>
          刷新
        </Button>
      </div>

      {(summary?.notReady ?? 0) > 0 && (
        <div className="rancher-pod__warning">
          <WarningFilled />
          <span>
            有 {summary?.notReady} 个 Pod 未就绪，部署不会判定为成功。展开下方行看 Pod 状态，
            失败原因可参考任务日志末尾的事件。
          </span>
        </div>
      )}

      <Table<RancherPod>
        key={tick}
        size="small"
        rowKey="name"
        className="rancher-pod__table"
        pagination={false}
        dataSource={pods}
        /* 未就绪的整行标红：扫一眼就知道是哪几个 Pod 出问题，不用逐个读状态列 */
        rowClassName={(record) => (isPodReady(record) ? '' : 'rancher-pod__row--bad')}
        /*
         * 列宽合计压在抽屉可用宽度内（约 790px），不让这里出现横向滚动：
         * 一张 8 列的表格横向滚动后，「镜像在不在这一列」要来回拖才能确认，
         * 而镜像恰恰是排查 Pod 起不来的第一眼要看的东西。
         * 镜像列不给宽度，吃剩余空间并截断显示，完整值挂在 title 上。
         */
        columns={[
          {
            title: 'Pod 名称',
            dataIndex: 'name',
            width: 200,
            render: (value: string) => <span className="rancher-pod__mono">{value}</span>,
          },
          {
            title: '工作负载',
            dataIndex: 'workload',
            width: 112,
            render: (value: string, record) => (
              <span>
                {value}
                <span className="rancher-pod__kind">{record.workloadKind}</span>
              </span>
            ),
          },
          {
            title: '状态',
            dataIndex: 'phase',
            width: 96,
            render: (phase: RancherPodPhase) => (
              <Tag color={phaseTagColor(phase)} className="rancher-pod__phase">
                {RANCHER_POD_PHASE_LABELS[phase]}
              </Tag>
            ),
          },
          { title: '就绪', dataIndex: 'ready', width: 56 },
          {
            title: '重启',
            dataIndex: 'restarts',
            width: 60,
            render: (value: number) =>
              value > 0 ? <span className="rancher-pod__summary-warn">{value} 次</span> : value,
          },
          { title: '节点', dataIndex: 'node', width: 92 },
          { title: '存活', dataIndex: 'age', width: 64 },
          {
            title: '镜像',
            dataIndex: 'image',
            ellipsis: true,
            render: (value: string) => (
              <span className="rancher-pod__mono rancher-pod__image" title={value}>
                {value}
              </span>
            ),
          },
        ]}
      />

      <p className="rancher-pod__foot">
        只列出本次部署涉及的工作负载的 Pod；同一命名空间下其他 Pod 不在此列。
      </p>
    </div>
  );
}
