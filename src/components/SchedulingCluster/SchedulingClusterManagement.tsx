import { useState } from 'react';
import { Button, Tooltip, message } from 'antd';
import {
  ClusterOutlined,
  EditOutlined,
  InfoCircleOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import {
  SCHEDULING_CLUSTER_AUTH_LABELS,
  SCHEDULING_CLUSTER_STATUS_LABELS,
  toSchedulingClusterInput,
  type SchedulingClusterStatus,
} from '../../data/pipelineSchedulingClusters';
import { saveSchedulingCluster, useSchedulingCluster } from '../../utils/schedulingClusterStore';
import {
  SchedulingClusterError,
  testSchedulingClusterConnection,
} from '../../utils/schedulingClusterClient';
import {
  SchedulingClusterEditModal,
  type SchedulingClusterSubmitPayload,
} from './SchedulingClusterEditModal';
import '../../styles/schedulingCluster.css';

/** 各连通状态的一句话解释，紧跟状态胶囊作为补充说明 */
const STATUS_TIP: Record<SchedulingClusterStatus, string> = {
  connected: '可正常调度，流水线任务会派发到此集群执行',
  unchecked: '配置尚未校验连通性，建议先「测试连接」再运行流水线',
  error: '上次连接测试失败，任务无法派发，请核对地址、网络与凭证后重新测试',
};

/**
 * 调度集群（产品配置 → 资源管理 → 调度集群）
 *
 * 定位：接入**唯一**的 K8s 集群，作为全部流水线任务的执行去处。
 *
 * 页面骨架与「AI 模型配置」同一套：标题（主色图标 + tooltip）+ 一句说明 + 只读概览
 * （蓝条分组标题 + 字段列表）+ 底部说明。这一页刻意不是清单页——
 * 「一个企业只接一个调度集群」是产品口径，所以形态是**只读概览 + 一个修改入口**：
 * 没有表格、没有多行、没有「再接一个」的入口，也没有「默认集群」这个概念
 * （只有一个时，说「默认」等于没说话）。
 *
 * 读与写分开：概览常驻只读，改配置走「修改接入信息」弹窗。这样页面上任何时刻
 * 显示的都是**已生效**的那一份配置，不会看到改了一半的中间态；弹窗也带回了
 * 「取消」语义——页内常驻表单没有可退回的状态，改一半只能靠「重置」。
 *
 * 连通状态与负载不另起一条彩色摘要条，而是并进字段列表：它们是这份接入配置的属性，
 * 和地址、命名空间同一层级，放同一张表里纵向扫一遍就够，不必在页面顶部再加一条横条。
 *
 * 安全口径：Token / Kubeconfig 由平台后端加密存储，前端不回显、不落 localStorage，
 * 只以「凭证已配置」标记体现；测试连接只回传结论与负载。
 */
export function SchedulingClusterManagement() {
  const cluster = useSchedulingCluster();
  const [editOpen, setEditOpen] = useState(false);
  /** 概览区「重新测试」的进行态：与弹窗里的测试互不影响 */
  const [retesting, setRetesting] = useState(false);

  const handleSubmit = ({ input, testResult }: SchedulingClusterSubmitPayload) => {
    saveSchedulingCluster(input, { testResult });
    setEditOpen(false);
    message.success(`调度集群「${input.name}」的接入配置已保存`);
  };

  /**
   * 概览区的「重新测试连通性」：拿**已保存**的配置直接测，不打开弹窗。
   * 用途是排障——集群当时挂了，不该逼用户先点「修改」再点一次测试。
   */
  const handleRetest = async () => {
    const input = toSchedulingClusterInput(cluster);
    setRetesting(true);
    try {
      const result = await testSchedulingClusterConnection(input, {
        requireSecret: !cluster.secretConfigured,
      });
      saveSchedulingCluster(input, { testResult: { ok: true, load: result.load } });
      message.success(result.message);
    } catch (error) {
      saveSchedulingCluster(input, { testResult: { ok: false } });
      message.error(
        error instanceof SchedulingClusterError ? error.message : '连接测试失败，请稍后重试',
      );
    } finally {
      setRetesting(false);
    }
  };

  return (
    <div className="scheduling-cluster">
      <div className="scheduling-cluster__header">
        <h2 className="scheduling-cluster__title">
          <ClusterOutlined className="scheduling-cluster__title-icon" />
          调度集群
          <Tooltip title="一个企业只接入一个调度集群，全部流水线任务都在该集群上执行。集群凭证由平台加密存储，页面不回显明文；改动后建议先「测试连接」再保存。">
            <InfoCircleOutlined className="scheduling-cluster__title-tip" />
          </Tooltip>
        </h2>
      </div>

      <p className="scheduling-cluster__intro">
        全部流水线任务都在这里接入的集群上执行：<b>不按流水线或插件另选集群</b>
        ，换集群就是改这一份接入配置。
      </p>

      <section className="scheduling-cluster__overview">
        {/* 接入信息：分组标题行右侧是「修改接入信息」——动作贴着它作用的整块配置。
            按钮档位与 AI 模型配置页一致，取「蓝色次要按钮」（Secondary-Primary：蓝边蓝字）：
            修改不是本页的主操作（主操作是弹窗里的「保存」），不越级用蓝底白字的 Primary。 */}
        <div className="scheduling-cluster__group">
          <div className="scheduling-cluster__group-head">
            <h4 className="scheduling-cluster__group-title">接入信息</h4>
            <Button
              color="primary"
              variant="outlined"
              size="small"
              icon={<EditOutlined />}
              onClick={() => setEditOpen(true)}
            >
              修改接入信息
            </Button>
          </div>

          <dl className="scheduling-cluster__facts">
            <div className="scheduling-cluster__fact">
              <dt>集群名称</dt>
              <dd>{cluster.name}</dd>
            </div>
            <div className="scheduling-cluster__fact">
              <dt>API Server 地址</dt>
              <dd className="scheduling-cluster__mono" title={cluster.apiServer}>
                {cluster.apiServer}
              </dd>
            </div>
            <div className="scheduling-cluster__fact">
              <dt>命名空间</dt>
              <dd className="scheduling-cluster__mono">{cluster.namespace}</dd>
            </div>
            <div className="scheduling-cluster__fact">
              <dt>认证方式</dt>
              <dd>
                {SCHEDULING_CLUSTER_AUTH_LABELS[cluster.authType]}
                <span
                  className={`scheduling-cluster__secret-tag${
                    cluster.secretConfigured ? '' : ' scheduling-cluster__secret-tag--empty'
                  }`}
                >
                  {cluster.secretConfigured ? '凭证已配置' : '凭证未配置'}
                </span>
              </dd>
            </div>
            <div className="scheduling-cluster__fact">
              <dt>连通状态</dt>
              <dd>
                <span
                  className={`scheduling-cluster__status scheduling-cluster__status--${cluster.status}`}
                >
                  {SCHEDULING_CLUSTER_STATUS_LABELS[cluster.status]}
                </span>
                <span className="scheduling-cluster__status-tip">{STATUS_TIP[cluster.status]}</span>
              </dd>
            </div>
            <div className="scheduling-cluster__fact">
              <dt>当前负载</dt>
              <dd>
                {cluster.load !== undefined ? (
                  `${cluster.load}%`
                ) : (
                  <span className="scheduling-cluster__muted">—</span>
                )}
              </dd>
            </div>
            <div className="scheduling-cluster__fact">
              <dt>更新时间</dt>
              <dd className="scheduling-cluster__muted">{cluster.updatedAt}</dd>
            </div>
            <div className="scheduling-cluster__fact">
              <dt>描述</dt>
              <dd>
                {cluster.description ?? <span className="scheduling-cluster__muted">未填写</span>}
              </dd>
            </div>
          </dl>

          {/* 排障动作跟在字段列表之后，用灰色次要按钮：它比「修改接入信息」低一档 */}
          <div className="scheduling-cluster__overview-actions">
            <Tooltip title="用当前已保存的配置测试，不打开修改弹窗">
              <Button
                size="small"
                icon={<SyncOutlined />}
                loading={retesting}
                onClick={() => void handleRetest()}
              >
                重新测试连通性
              </Button>
            </Tooltip>
          </div>

          <p className="scheduling-cluster__overview-hint">
            <InfoCircleOutlined className="scheduling-cluster__overview-hint-icon" />
            换集群就在「修改接入信息」里改地址与凭证——一个企业只有这一份接入配置，不新增第二个。
          </p>
        </div>
      </section>

      <SchedulingClusterEditModal
        open={editOpen}
        cluster={cluster}
        onSubmit={handleSubmit}
        onCancel={() => setEditOpen(false)}
      />
    </div>
  );
}
