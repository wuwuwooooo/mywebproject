import type { ReactNode } from 'react';
import { Button, Tooltip } from 'antd';
import {
  InfoCircleOutlined,
  LoginOutlined,
  PoweroffOutlined,
  CodeOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  HOST_ENVIRONMENT_LABEL,
  HOST_OPERATION_LABEL,
  HOST_RUNTIME_LABEL,
  HOST_RUNTIME_TONE,
  getPoolById,
  isHostBusy,
  isHostOnline,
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
  /** 只读（空间设置等场景）：隐藏顶部管理动作（重连 / 重启 / 关机 / 终端） */
  readOnly?: boolean;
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

/** 标签定宽成竖线：值永远从同一条位置开始（与 AI 模型配置概览同一套排版） */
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
 *
 * 版式口径（2026-12-16 改，对齐「AI 模型配置」概览页）：
 *   原来四段之间只靠 20px 留白分隔，段内 10 个字段一口气排下来，整页像一面没有层次的文字墙。
 *   现在每段用**1px 虚线**分割（线型与 aiModelConfig.css 的 `__group` 完全一致：
 *   `1px dashed var(--pipe-border)`），段内再按「谁改它」拆子组；
 *   字段密度收紧到 13px —— 区块之间由线承担切分，不再需要靠加大留白去暗示关系。
 *
 * 分节依据是**谁改它**，不是视觉对称（这一条从第一版就定了，改版式时不要动）：
 *   ① 基础信息 —— 子组「身份与规格」：用户填的（名称 / 描述）+ agent 上报的（系统、规格、HostName）
 *                 子组「归属与标签」：平台算的（分组、环境、资源池）
 *   ② Agent 信息 —— 决定这台机器**能不能接任务**的运行时配置（含负载条）
 *   ③ 网络与接入 —— 排查「为什么任务连不上」的第一现场
 *   ④ 操作记录 —— 最近一次管理动作；危险动作要追得到人，有条件才渲染
 *
 * 主机 ID 是 36 位 UUID：排障时要复制给后端，但没人靠眼睛读它。
 * 因此沉到段尾一行静默等宽字，不与业务字段平铺争视线 —— 它占一整行位置，
 * 却因为字号与色阶退到背景里，不再把上面的字段切断。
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
  readOnly = false,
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

  /* 非在线态：重启 / 关机 / 终端都是空点，进程都不在了。只留「重连」并把原因说清 */
  const offline = host ? !isHostOnline(host) : false;
  /* 指令执行中（连接中 / 重启中 / 关机中）：全部动作禁掉，否则会连点下发互斥指令 */
  const busy = host ? isHostBusy(host) : false;

  /**
   * 为什么点不动：一句话讲清成因，别让用户对着灰按钮猜。
   *
   * 文案口径（单行展示，stateHint 与加粗的状态名之间自动有 6px 间距，**不要再写句号**）：
   *   状态名由 `HOST_RUNTIME_LABEL` 出，这里只写「它意味着什么 + 该怎么办」。
   *   写完整句子会把单行撑成两行，反而回到原来 Alert 的观感。
   */
  const stateHint = (() => {
    if (!host) return '';
    switch (host.state) {
      case 'offline':
        return '心跳中断，不参与调度；可先尝试「重连」唤起 agent';
      case 'stopped':
        return '平台已关机断电，无法远程唤醒，需人工或带外管理开机';
      case 'reconnecting':
        return '正在重建与 agent 的握手，完成后自动回到调度池';
      case 'restarting':
        return '重启指令已下发，恢复心跳后自动回到调度池';
      case 'shutting_down':
        return '关机指令已下发，节点正在退出调度池';
      default:
        return '';
    }
  })();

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
            suffix={`${HOST_RUNTIME_LABEL[host.state]} · ${host.groupName}`}
          />
        ) : (
          '主机配置'
        )
      }
      extra={
        host && !readOnly ? (
          <div className="host-detail__actions">
            <Tooltip
              title={
                busy ? '上一个指令还在执行' : offline ? '尝试重新唤起 agent' : '重新建立与 agent 的连接'
              }
            >
              <Button
                size="small"
                icon={<LoginOutlined />}
                disabled={busy}
                onClick={() => onReconnect(host)}
              >
                重连
              </Button>
            </Tooltip>
            <Tooltip title={offline || busy ? '主机当前不可执行重启' : '重启后正在跑的任务会中断'}>
              <Button
                size="small"
                icon={<ReloadOutlined />}
                disabled={offline || busy}
                onClick={() => onRestart(host)}
              >
                重启
              </Button>
            </Tooltip>
            <Tooltip title={offline || busy ? '主机当前不可执行关机' : '关机后节点从调度池移除'}>
              <Button
                size="small"
                danger
                icon={<PoweroffOutlined />}
                disabled={offline || busy}
                onClick={() => onShutdown(host)}
              >
                关机
              </Button>
            </Tooltip>
            <Tooltip title={offline || busy ? '主机当前不可建立终端会话' : '打开网页终端'}>
              <Button
                size="small"
                icon={<CodeOutlined />}
                disabled={offline || busy}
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
          {/*
            非在线态的一句说明。
            为什么不用 antd Alert（2026-12-16 改）：
              · Alert 带 message + description 是**bug 级**规格 —— 两行标题 + 描述、大色块、粗图标，
                放在抽屉顶部会把「基础信息」整段压下去，读起来像这台机器出了故障；
                而这里只是「为什么按钮点不动」，属于提示不属于告警。
              · Alert 的标题属性在 antd v6 起统一为 `title`（`message` 已标废弃），
                全项目已迁移完毕（见 visual-specs.md「四、antd v6 现状」）。
            改用项目自己的轻量提示形态（与 credentialManagement.css 的 `__scope-hint` 同一套）：
            单行、淡底、12px 图标、13px 字、无边框，占一行高度。
          */}
          {offline ? (
            <div
              className={`host-detail__state-hint${
                host.state === 'stopped' ? ' host-detail__state-hint--stopped' : ''
              }`}
            >
              <InfoCircleOutlined className="host-detail__state-hint-icon" />
              <span className="host-detail__state-hint-text">
                <b>{HOST_RUNTIME_LABEL[host.state]}</b>
                {stateHint}
                <span className="host-detail__state-hint-time">
                  最后心跳 {host.updatedAt}
                </span>
              </span>
            </div>
          ) : null}

          <section className="host-detail__group">
            <h3 className="host-detail__group-title">基础信息</h3>

            {/* 子组一：身份与规格 —— 这台机器是什么 */}
            <div className="host-detail__subsection">
              <h4 className="host-detail__subsection-title">身份与规格</h4>
              <div className="host-detail__fields">
                <Field label="主机名称">{host.name}</Field>
                <Field label="运行状态">
                  <span
                    className={`host-management__status-tag host-management__status-tag--${HOST_RUNTIME_TONE[host.state]}`}
                  >
                    <span className="host-management__status-dot" />
                    {HOST_RUNTIME_LABEL[host.state]}
                  </span>
                </Field>
                <Field label="HostName">
                  <span className="host-detail__mono">{detail.hostName}</span>
                </Field>
                <Field label="操作系统">
                  {host.os || <span className="host-detail__muted">—</span>}
                </Field>
                <Field label="主机规格">
                  {detail.spec || <span className="host-detail__muted">—</span>}
                </Field>
                <Field label="系统硬盘">
                  {detail.systemDisk || <span className="host-detail__muted">—</span>}
                </Field>
                <Field label="描述">
                  {detail.description || <span className="host-detail__muted">未填写</span>}
                </Field>
              </div>
            </div>

            {/* 子组二：归属与标签 —— 这台机器归哪、算谁的范围 */}
            <div className="host-detail__subsection">
              <h4 className="host-detail__subsection-title">归属与标签</h4>
              <div className="host-detail__fields">
                <Field label="所属主机组">{host.groupName}</Field>
                <Field label="所属环境">
                  <span className={`host-management__env-tag ${ENV_TAG_CLASS[host.environment]}`}>
                    {HOST_ENVIRONMENT_LABEL[host.environment]}
                  </span>
                </Field>
                <Field label="所属资源池">
                  {pools.length > 0 ? (
                    <span className="host-detail__pools host-detail__pools--inline">
                      {pools.map((pool) => (
                        <Tooltip key={pool.id} title={pool.description}>
                          <span className="host-detail__pool-tag">{pool.name}</span>
                        </Tooltip>
                      ))}
                    </span>
                  ) : (
                    <span className="host-detail__muted">未加入资源池，按默认策略派发</span>
                  )}
                </Field>
              </div>
            </div>

            {/* 主机 ID 沉到段尾：要复制给后端，但没人靠眼睛读 36 位 UUID */}
            <div className="host-detail__technical">
              <span className="host-detail__technical-label">主机 ID</span>
              <span className="host-detail__technical-value">{host.id}</span>
            </div>
          </section>

          <section className="host-detail__group">
            <h3 className="host-detail__group-title">
              Agent 信息
              <span className="host-detail__group-hint">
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
              <Field label="安装路径">
                <span className="host-detail__mono">{detail.agent.installPath}</span>
              </Field>
              <Field label="运行身份">
                <span className="host-detail__mono">{detail.agent.runAs}</span>
              </Field>
              <Field label="并发限制">
                {host.maxConcurrency}
                <span className="host-detail__field-note">（在「编辑主机」里修改）</span>
              </Field>
            </div>

            {/* 负载条：上限与已占用放同一行，两个数不再各说各的 */}
            <div className="host-detail__load">
              <span className="host-detail__load-label">运行负载</span>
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

          <section className="host-detail__group">
            <h3 className="host-detail__group-title">
              网络与接入
              <span className="host-detail__group-hint">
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

          {host.lastOperation ? (
            <section className="host-detail__group host-detail__group--last">
              <h3 className="host-detail__group-title">
                操作记录
                <span className="host-detail__group-hint">
                  危险动作留痕，排障时第一个要问的问题
                </span>
              </h3>
              <div className="host-detail__fields">
                <Field label="最近操作">{HOST_OPERATION_LABEL[host.lastOperation.type]}</Field>
                <Field label="操作人">{host.lastOperation.operator}</Field>
                <Field label="操作时间">
                  <span className="host-detail__time">{host.lastOperation.at}</span>
                </Field>
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
    </PipeDrawer>
  );
}
