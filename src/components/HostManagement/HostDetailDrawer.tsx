import type { ReactNode } from 'react';
import { Alert, Button, Tooltip } from 'antd';
import { ReloadOutlined, PoweroffOutlined, CodeOutlined, LoginOutlined } from '@ant-design/icons';
import {
  HOST_ENVIRONMENT_LABEL,
  getPoolById,
  type Host,
  type HostEnvironment,
  type HostResourcePool,
} from '../../data/mockHosts';
import { hostDetailOf } from '../../data/mockHostDetail';
import '../../styles/hostManagement.css';
import { PipeDrawer, PipeTitle } from '../Shared/PipeDrawer';

interface HostDetailDrawerProps {
  /** null = 关闭 */
  host: Host | null;
  onClose: () => void;
  /** 顶部管理动作（重连 / 重启 / 关机 / 终端）由页面统一承接，抽屉只负责发出意图 */
  onReconnect: (host: Host) => void;
  onRestart: (host: Host) => void;
  onShutdown: (host: Host) => void;
  onOpenTerminal: (host: Host) => void;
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
 * 查看主机配置（抽屉，detail 档 680）。
 *
 * 定位：从列表「配置」进来，**不丢列表的筛选与翻页位置**，看完就关。
 * 三块按「谁改它」分区，而不是按视觉好看分区：
 *   ① 基础信息 —— 用户填的（名称 / 描述）+ 平台算的（状态、环境、分组）+ agent 上报的（系统、规格、HostName）；
 *   ② Agent 信息 —— 决定这台机器**能不能接任务**的运行时配置；
 *   ③ 网卡配置 —— 排查「为什么任务连不上」的第一现场。
 *
 * 顶部四个管理动作（重连 / 重启 / 关机 / 终端）放在抽屉标题右侧而非底部：
 * 它们是**看着这台机器的状态时才会想起来点**的动作，与「关闭」不同类，混在底部会误点。
 *
 * 只读：本抽屉没有任何可编辑字段。要改名 / 改并发，走「编辑主机」弹窗 ——
 * 「查看」和「修改」两个意图分开，用户才不会在看详情时误改。
 */
export function HostDetailDrawer({
  host,
  onClose,
  onReconnect,
  onRestart,
  onShutdown,
  onOpenTerminal,
}: HostDetailDrawerProps) {
  const pools: HostResourcePool[] = host
    ? host.poolIds
        .map((id) => getPoolById(id))
        .filter((pool): pool is HostResourcePool => Boolean(pool))
    : [];

  const detail = host ? hostDetailOf(host) : null;

  const loadPercent =
    host && host.maxConcurrency > 0
      ? Math.min(100, Math.round((host.runningTasks / host.maxConcurrency) * 100))
      : 0;
  /* 满载不是错误，是需要注意：用警示色而不是红色 */
  const isFull = loadPercent >= 100;

  /* 离线主机的管理动作全是空点：进程都不在了，重连也没得连。只留「重连」并把原因说清 */
  const offline = host ? host.state !== 'online' : false;

  return (
    <PipeDrawer
      open={host != null}
      onClose={onClose}
      tier="detail"
      destroyOnHidden
      className="host-detail-drawer"
      title={
        host && detail ? (
          <PipeTitle
            title={host.name}
            suffix={`${host.state === 'online' ? '在线' : '离线'} · ${host.groupName}`}
          />
        ) : (
          '主机配置'
        )
      }
      extra={
        host ? (
          <div className="host-detail__actions">
            <Tooltip title={offline ? '主机离线，先尝试重连' : '重新建立与 agent 的连接'}>
              <Button size="small" icon={<LoginOutlined />} onClick={() => onReconnect(host)}>
                重连
              </Button>
            </Tooltip>
            <Tooltip title={offline ? '主机离线，无法执行' : '重启后正在跑的任务会中断'}>
              <Button
                size="small"
                icon={<ReloadOutlined />}
                disabled={offline}
                onClick={() => onRestart(host)}
              >
                重启
              </Button>
            </Tooltip>
            <Tooltip title={offline ? '主机离线，无法执行' : '关机后节点从调度池移除'}>
              <Button
                size="small"
                danger
                icon={<PoweroffOutlined />}
                disabled={offline}
                onClick={() => onShutdown(host)}
              >
                关机
              </Button>
            </Tooltip>
            <Tooltip title={offline ? '主机离线，无法建立终端会话' : '打开网页终端'}>
              <Button
                size="small"
                icon={<CodeOutlined />}
                disabled={offline}
                onClick={() => onOpenTerminal(host)}
              >
                终端
              </Button>
            </Tooltip>
          </div>
        ) : null
      }
    >
      {host && detail ? (
        <div className="host-detail">
          {offline ? (
            <Alert
              type="warning"
              showIcon
              message="主机已离线"
              description={`最后一次心跳 ${host.updatedAt}。恢复心跳前不参与调度，也执行不了重启 / 关机 / 终端；可先尝试「重连」。`}
            />
          ) : null}

          <section>
            <h3 className="host-detail__section-title">基础信息</h3>
            <div className="host-detail__fields">
              <Field label="主机名称">{host.name}</Field>
              <Field label="主机状态">
                <span
                  className={`host-management__status-tag${
                    host.state === 'online'
                      ? ' host-management__status-tag--online'
                      : ' host-management__status-tag--offline'
                  }`}
                >
                  <span className="host-management__status-dot" />
                  {host.state === 'online' ? '在线' : '离线'}
                </span>
              </Field>
              <Field label="系统硬盘">
                {detail.systemDisk || <span className="host-detail__muted">—</span>}
              </Field>
              <Field label="HostName">
                <span className="host-detail__mono">{detail.hostName}</span>
              </Field>
              <Field label="主机规格">
                {detail.spec || <span className="host-detail__muted">—</span>}
              </Field>
              <Field label="操作系统">
                {host.os || <span className="host-detail__muted">—</span>}
              </Field>
              <Field label="描述">
                {detail.description || <span className="host-detail__muted">未填写</span>}
              </Field>
              <Field label="所属主机组">{host.groupName}</Field>
              <Field label="所属环境">
                <span className={`host-management__env-tag ${ENV_TAG_CLASS[host.environment]}`}>
                  {HOST_ENVIRONMENT_LABEL[host.environment]}
                </span>
              </Field>
              <Field label="主机 ID">
                <span className="host-detail__mono">{host.id}</span>
              </Field>
            </div>
          </section>

          <section>
            <h3 className="host-detail__section-title">
              Agent 信息
              <span className="host-detail__section-hint">
                决定这台机器能不能接任务；版本过旧时调度会被拦住
              </span>
            </h3>
            <div className="host-detail__fields">
              <Field label="Agent 版本">
                {detail.agent.version ? (
                  <span className="host-detail__mono">{detail.agent.version}</span>
                ) : (
                  <span className="host-detail__muted">未上报</span>
                )}
              </Field>
              <Field label="Agent 安装路径">
                <span className="host-detail__mono">{detail.agent.installPath}</span>
              </Field>
              <Field label="并发限制">
                {host.maxConcurrency}
                <span className="host-detail__field-note">（在「编辑主机」里修改）</span>
              </Field>
              <Field label="运行身份">
                <span className="host-detail__mono">{detail.agent.runAs}</span>
              </Field>
            </div>

            <div className="host-detail__load">
              <span className="host-detail__load-label">当前运行负载</span>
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
              网卡配置
              <span className="host-detail__section-hint">
                任务连不上主机时先看这里：IP 是否落在对应环境的网段
              </span>
            </h3>
            {detail.networkCards.length > 0 ? (
              <div className="host-detail__nics">
                {detail.networkCards.map((card) => (
                  <div key={card.name} className="host-detail__nic">
                    <div className="host-detail__nic-head">
                      <span className="host-detail__nic-name">{card.name}</span>
                      <span className="host-detail__nic-speed">{card.speed}</span>
                    </div>
                    <div className="host-detail__fields host-detail__fields--compact">
                      <Field label="IP 地址">
                        <span className="host-detail__mono">
                          {card.ip}/{card.prefix}
                        </span>
                      </Field>
                      <Field label="MAC 地址">
                        <span className="host-detail__mono">{card.mac}</span>
                      </Field>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="host-detail__empty">agent 尚未上报网卡信息</div>
            )}
          </section>

          <section>
            <h3 className="host-detail__section-title">
              所属资源池
              <span className="host-detail__section-hint">资源池决定这台主机接哪类任务</span>
            </h3>
            {pools.length > 0 ? (
              <div className="host-detail__pools">
                {pools.map((pool) => (
                  <Tooltip key={pool.id} title={pool.description}>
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
    </PipeDrawer>
  );
}
