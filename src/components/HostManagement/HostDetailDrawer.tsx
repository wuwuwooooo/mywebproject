import type { ReactNode } from 'react';
import { Button, Drawer, Tooltip } from 'antd';
import {
  HOST_ENVIRONMENT_LABEL,
  SCHEDULE_STRATEGY_LABEL,
  getPoolById,
  type Host,
  type HostEnvironment,
  type HostResourcePool,
} from '../../data/mockHosts';
import '../../styles/hostManagement.css';

interface HostDetailDrawerProps {
  /** null = 关闭 */
  host: Host | null;
  onClose: () => void;
}

const ENV_TAG_CLASS: Record<HostEnvironment, string> = {
  production: 'host-management__env-tag--production',
  staging: 'host-management__env-tag--staging',
  test: 'host-management__env-tag--test',
};

/** 标签定宽成竖线：值永远从同一条位置开始（与模板详情抽屉同一套排版） */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="host-detail__field">
      <span className="host-detail__field-label">{label}</span>
      <span className="host-detail__field-value">{children}</span>
    </div>
  );
}

/**
 * 主机详情抽屉（宽 680，详情档位）。
 *
 * 定位：列表里点「管理」或主机名进来，**不丢列表的筛选与翻页位置**，看完就关。
 * 只讲三件事：这台节点是什么（基本信息）、现在忙不忙（运行负载）、
 * 参与哪些资源池的调度（资源池 = 任务的派发口径）。
 */
export function HostDetailDrawer({ host, onClose }: HostDetailDrawerProps) {
  const pools: HostResourcePool[] = host
    ? host.poolIds
        .map((id) => getPoolById(id))
        .filter((pool): pool is HostResourcePool => Boolean(pool))
    : [];

  const loadPercent =
    host && host.maxConcurrency > 0
      ? Math.min(100, Math.round((host.runningTasks / host.maxConcurrency) * 100))
      : 0;
  /* 满载不是错误，是需要注意：用警示色而不是红色 */
  const isFull = loadPercent >= 100;

  return (
    <Drawer
      open={host != null}
      onClose={onClose}
      width={680}
      destroyOnHidden
      className="host-detail-drawer"
      title={
        host ? (
          <div className="host-detail__title">
            <span className="host-detail__title-name">{host.name}</span>
            <span className="host-detail__title-state">{host.online ? '在线' : '离线'}</span>
          </div>
        ) : (
          '主机详情'
        )
      }
      footer={
        host ? (
          <div className="host-detail__footer">
            <span className="host-detail__footer-note">
              主机上的任务由资源池调度策略派发；离线节点不参与调度，恢复心跳后自动回到调度池
            </span>
            <div className="host-detail__footer-actions">
              <Button onClick={onClose}>关闭</Button>
            </div>
          </div>
        ) : null
      }
    >
      {host ? (
        <div className="host-detail">
          <section>
            <h3 className="host-detail__section-title">基本信息</h3>
            <div className="host-detail__fields">
              <Field label="主机状态">
                <span
                  className={`host-management__status-tag${
                    host.online
                      ? ' host-management__status-tag--online'
                      : ' host-management__status-tag--offline'
                  }`}
                >
                  <span className="host-management__status-dot" />
                  {host.online ? '在线' : '离线'}
                </span>
              </Field>
              <Field label="主机 ID">
                <span className="host-detail__mono">{host.id}</span>
              </Field>
              <Field label="所属主机组">{host.groupName}</Field>
              <Field label="所属环境">
                <span className={`host-management__env-tag ${ENV_TAG_CLASS[host.environment]}`}>
                  {HOST_ENVIRONMENT_LABEL[host.environment]}
                </span>
              </Field>
              <Field label="操作系统">
                {host.os || <span className="host-detail__muted">—</span>}
              </Field>
              <Field label="最大并发">{host.maxConcurrency}</Field>
              <Field label="最近更新时间">{host.updatedAt}</Field>
            </div>
          </section>

          <section>
            <h3 className="host-detail__section-title">
              运行负载
              <span className="host-detail__section-hint">
                当前运行任务 / 最大并发；满载后新任务排队等空闲节点
              </span>
            </h3>
            <div className="host-detail__load">
              <div className="host-detail__load-track">
                <span
                  className={`host-detail__load-fill${
                    isFull ? ' host-detail__load-fill--full' : ''
                  }`}
                  style={{ width: `${loadPercent}%` }}
                />
              </div>
              <span className="host-detail__load-text">
                <b>{host.runningTasks}</b> / {host.maxConcurrency}
              </span>
            </div>
          </section>

          <section>
            <h3 className="host-detail__section-title">
              所属资源池
              <span className="host-detail__section-hint">
                资源池决定这台主机接哪类任务
              </span>
            </h3>
            {pools.length > 0 ? (
              <div className="host-detail__pools">
                {pools.map((pool) => (
                  <Tooltip
                    key={pool.id}
                    title={`${pool.description}（调度策略：${SCHEDULE_STRATEGY_LABEL[pool.scheduleStrategy]}）`}
                  >
                    <span className="host-detail__pool-tag">{pool.name}</span>
                  </Tooltip>
                ))}
              </div>
            ) : (
              <div className="host-detail__empty">
                尚未加入任何资源池，调度时按主机组的默认策略派发
              </div>
            )}
          </section>
        </div>
      ) : null}
    </Drawer>
  );
}
