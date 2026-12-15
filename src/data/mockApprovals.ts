/**
 * iPipe-16744：流水线人工卡位「审批单」（演示数据）
 *
 * ★ 口径来源 = 产品既有「审批待办」（《Pipe 功能清单》5.4.7 / 2024-07-25）：
 *     - 视角：全部 / 我发起 / 待我审核 / 已审核
 *     - 动作：审批通过 / 审批驳回 / 填写审批意见 / 审批人控制（+ 5.5.0 批量审批）
 *   本需求的接口**不另起一套模型**，领域对象就是这里的「审批单」——
 *   一个审批单挂在某次运行的某个「人工卡位」任务上，而不是挂在运行上。
 *
 * ★ 与运行状态的关系：审批单处于 `pending` 时，它所属的那次运行状态为
 *   `waiting_approval`（等待审批）。两者是同一件事的两个面：
 *   运行状态回答「这条流水线在不在等人」，审批单回答「等的是谁、审批人要点什么」。
 *
 * ★ 真实实现是什么：审批单由平台在卡位任务开始等待时生成，审批人来自
 *   插件「人工审批」组件的审批人配置（会签 all / 或签 any），
 *   待填字段来自该组件的「审批弹窗」配置。本文件只做演示数据。
 */

/** 审批单状态：待审批 / 已通过 / 已驳回 */
export type ApprovalTicketStatus = 'pending' | 'approved' | 'rejected';

/** 审批待办页的四个视角（与产品既有页面一致，接口沿用同一组维度） */
export type ApprovalViewKey = 'all' | 'created' | 'pending' | 'reviewed';

/** 会签 all（全部通过才放行）/ 或签 any（任一人通过即放行） */
export type ApprovalExamineType = 'all' | 'any';

/** 单个审批人在本条审批单上的结论。会签按提交顺序排列。 */
export interface ApprovalStep {
  userId: string;
  nickname: string;
  department: string;
  conclusion: 'pending' | 'pass' | 'fail';
  /** 审批完成时间，未审为空 */
  decidedAt?: string;
  /** 审批意见 */
  comment?: string;
}

/**
 * 审批弹窗待填字段。
 *
 * 接口必须把「这次卡位要求审批人填什么」一并返回，否则集成方无法在自有系统里
 * 完成审批——这也是「支持调用接口进行人工审批」与「只转发一个通过/驳回」的区别。
 */
export interface ApprovalFieldSpec {
  /** 使用参数名：`<人工审批组件标识>_<字段标识>` */
  name: string;
  label: string;
  /** 控件形态：多行文本 / 单选 / 开关 */
  control: 'textarea' | 'select' | 'switch';
  required: boolean;
  multiple?: boolean;
  placeholder?: string;
  description?: string;
  /** 选择类字段的候选值（来自手动录入 / 引用参数 / 调用接口） */
  options?: { label: string; value: string }[];
}

export interface ApprovalTicket {
  /** 审批单号 */
  id: string;
  pipelineId: string;
  pipelineName: string;
  groupName: string;
  /** 卡位所在的运行号 */
  runNumber: number;
  /** 卡位任务名 */
  gateTask: string;
  /** 审批单生成时间 */
  createdAt: string;
  /** 运行发起人：用于「我发起」视角 */
  triggerUser: string;
  status: ApprovalTicketStatus;
  examineType: ApprovalExamineType;
  /** 审批进度（会签按提交顺序） */
  steps: ApprovalStep[];
  /** 本次卡位要求审批人填写的字段 */
  fields: ApprovalFieldSpec[];
  /** 已提交的字段值（审批完成后回填） */
  values?: Record<string, string>;
  /** 审批结论写入运行环境的参数名 */
  resultParam: string;
}

/** 演示用的「我」：审批待办里的待我审核 / 我发起 / 已审核都相对这个人成立 */
export const CURRENT_APPROVER = {
  userId: 'user-wangwu',
  nickname: '王五',
  department: '研发二部',
};

/**
 * 发布审批卡位的弹窗字段。
 * 与插件开发平台「人工审批」组件的审批弹窗配置同构：
 * 一个内置的审批意见，加若干由插件开发者配置的业务字段。
 */
const RELEASE_APPROVAL_FIELDS: ApprovalFieldSpec[] = [
  {
    name: 'manualApproval_comment',
    label: '审批意见',
    control: 'textarea',
    required: false,
    placeholder: '填写审批意见（选填）',
  },
  {
    name: 'manualApproval_targetImage',
    label: '选择发布镜像',
    control: 'select',
    required: true,
    placeholder: '请从上游产出的镜像列表中选择本次要发布的镜像',
    description: '候选值来自上游任务产出的镜像列表（引用参数 imagelist）',
    options: [
      { label: 'backend-api:1.8.2-20261203.1', value: 'backend-api:1.8.2-20261203.1' },
      { label: 'backend-api:1.8.2-20261202.3', value: 'backend-api:1.8.2-20261202.3' },
      { label: 'backend-api:1.8.1', value: 'backend-api:1.8.1' },
    ],
  },
  {
    name: 'manualApproval_releaseWindow',
    label: '发布窗口',
    control: 'select',
    required: true,
    placeholder: '请选择本次发布的执行窗口',
    options: [
      { label: '立即发布', value: 'now' },
      { label: '今晚 22:00', value: 'tonight' },
      { label: '明早 09:00', value: 'tomorrow' },
    ],
  },
  {
    name: 'manualApproval_targetCluster',
    label: '目标集群',
    control: 'select',
    required: true,
    placeholder: '请选择本次发布的目标集群',
    /* 候选是 Rancher 上的发布目标集群，不是 Pipe 的调度集群（后者一企业只有一个） */
    options: [
      { label: 'osc-prod / 生产集群（上海）', value: 'rc-prod-sh' },
      { label: 'osc-prod / 预发集群（北京）', value: 'rc-pre-bj' },
      { label: 'osc-test / 测试集群（广州）', value: 'rc-test-gz' },
    ],
  },
  {
    name: 'manualApproval_notifyBiz',
    label: '是否通知业务方',
    control: 'switch',
    required: false,
    description: '开启后发布完成自动通知业务负责人',
  },
];

const ME = CURRENT_APPROVER.nickname;

export const MOCK_APPROVAL_TICKETS: ApprovalTicket[] = [
  /* ── 待我审核：会签中，张三已通过、我还未审 ───────────────────────── */
  {
    id: 'AP-20261203-0001',
    pipelineId: 'pl-approval-gate',
    pipelineName: '生产发布流水线（含人工卡位）',
    groupName: 'pipe产品走查_备用空间',
    runNumber: 128,
    gateTask: '人工卡位（发布审批）',
    createdAt: '2026-12-03 10:02:16',
    triggerUser: 'osc-admin',
    status: 'pending',
    examineType: 'all',
    steps: [
      {
        userId: 'user-zhangsan',
        nickname: '张三',
        department: '研发一部',
        conclusion: 'pass',
        decidedAt: '2026-12-03 10:15:02',
        comment: '构建产物与上一个版本一致，同意发布。',
      },
      {
        userId: 'user-wangwu',
        nickname: ME,
        department: '研发二部',
        conclusion: 'pending',
      },
    ],
    fields: RELEASE_APPROVAL_FIELDS,
    resultParam: 'APPROVAL_FINAL_RESULT',
  },

  /* ── 已审核：或签，我已通过，整单已结束 ───────────────────────────── */
  {
    id: 'AP-20261203-0002',
    pipelineId: 'pl-pipe-001',
    pipelineName: '订单服务发布流水线',
    groupName: '生产流水线',
    runNumber: 87,
    gateTask: '人工卡位（发布审批）',
    createdAt: '2026-12-03 09:20:41',
    triggerUser: 'lisi',
    status: 'approved',
    examineType: 'any',
    steps: [
      {
        userId: 'user-wangwu',
        nickname: ME,
        department: '研发二部',
        conclusion: 'pass',
        decidedAt: '2026-12-03 09:24:18',
        comment: '回归通过，同意发布。',
      },
      {
        userId: 'user-lisi',
        nickname: '李四',
        department: '运维部',
        conclusion: 'pending',
      },
    ],
    fields: RELEASE_APPROVAL_FIELDS,
    values: {
      manualApproval_comment: '回归通过，同意发布。',
      manualApproval_targetImage: 'backend-api:1.8.1',
      manualApproval_releaseWindow: 'now',
      manualApproval_targetCluster: 'rc-prod-sh',
    },
    resultParam: 'APPROVAL_FINAL_RESULT',
  },

  /* ── 我发起：我提的运行，审批人是别人，我无权审批（权限不足态） ───── */
  {
    id: 'AP-20261202-0003',
    pipelineId: 'pl-approval-gate',
    pipelineName: '生产发布流水线（含人工卡位）',
    groupName: 'pipe产品走查_备用空间',
    runNumber: 127,
    gateTask: '人工卡位（发布审批）',
    createdAt: '2026-12-02 20:41:07',
    triggerUser: ME,
    status: 'pending',
    examineType: 'all',
    steps: [
      { userId: 'user-zhangsan', nickname: '张三', department: '研发一部', conclusion: 'pending' },
      { userId: 'user-lisi', nickname: '李四', department: '运维部', conclusion: 'pending' },
    ],
    fields: RELEASE_APPROVAL_FIELDS,
    resultParam: 'APPROVAL_FINAL_RESULT',
  },

  /* ── 已审核：我驳回 ─────────────────────────────────────────────── */
  {
    id: 'AP-20261202-0004',
    pipelineId: 'pl-pipe-002',
    pipelineName: '前端构建部署流水线',
    groupName: '生产流水线',
    runNumber: 64,
    gateTask: '人工卡位（发布审批）',
    createdAt: '2026-12-02 16:05:33',
    triggerUser: 'zhaoliu',
    status: 'rejected',
    examineType: 'all',
    steps: [
      {
        userId: 'user-wangwu',
        nickname: ME,
        department: '研发二部',
        conclusion: 'fail',
        decidedAt: '2026-12-02 16:12:50',
        comment: '本次镜像未包含安全扫描报告，驳回。',
      },
      { userId: 'user-lisi', nickname: '李四', department: '运维部', conclusion: 'pending' },
    ],
    fields: RELEASE_APPROVAL_FIELDS,
    values: { manualApproval_comment: '本次镜像未包含安全扫描报告，驳回。' },
    resultParam: 'APPROVAL_FINAL_RESULT',
  },

  /* ── 待我审核：李四已通过，等我 ─────────────────────────────────── */
  {
    id: 'AP-20261201-0005',
    pipelineId: 'pl-pipe-003',
    pipelineName: '制品晋级流水线',
    groupName: '生产流水线',
    runNumber: 33,
    gateTask: '人工卡位（制品晋级）',
    createdAt: '2026-12-01 14:22:09',
    triggerUser: 'zhangsan',
    status: 'pending',
    examineType: 'all',
    steps: [
      {
        userId: 'user-lisi',
        nickname: '李四',
        department: '运维部',
        conclusion: 'pass',
        decidedAt: '2026-12-01 14:40:11',
        comment: '制品校验通过。',
      },
      { userId: 'user-wangwu', nickname: ME, department: '研发二部', conclusion: 'pending' },
    ],
    fields: [
      {
        name: 'manualApproval_comment',
        label: '审批意见',
        control: 'textarea',
        required: false,
        placeholder: '填写审批意见（选填）',
      },
      {
        name: 'manualApproval_promoteTarget',
        label: '晋级目标仓库',
        control: 'select',
        required: true,
        placeholder: '请选择本次晋级到哪个制品库',
        options: [
          { label: 'release-repo / 生产制品库', value: 'release-repo' },
          { label: 'gray-repo / 灰度制品库', value: 'gray-repo' },
        ],
      },
    ],
    resultParam: 'APPROVAL_FINAL_RESULT',
  },

  /* ── 已审核：我通过（会签全部完成） ─────────────────────────────── */
  {
    id: 'AP-20261201-0006',
    pipelineId: 'pl-approval-gate',
    pipelineName: '生产发布流水线（含人工卡位）',
    groupName: 'pipe产品走查_备用空间',
    runNumber: 126,
    gateTask: '人工卡位（发布审批）',
    createdAt: '2026-12-01 11:03:58',
    triggerUser: 'osc-admin',
    status: 'approved',
    examineType: 'all',
    steps: [
      {
        userId: 'user-zhangsan',
        nickname: '张三',
        department: '研发一部',
        conclusion: 'pass',
        decidedAt: '2026-12-01 11:20:31',
        comment: '同意。',
      },
      {
        userId: 'user-wangwu',
        nickname: ME,
        department: '研发二部',
        conclusion: 'pass',
        decidedAt: '2026-12-01 11:31:47',
        comment: '同意发布。',
      },
    ],
    fields: RELEASE_APPROVAL_FIELDS,
    values: {
      manualApproval_comment: '同意发布。',
      manualApproval_targetImage: 'backend-api:1.8.1',
      manualApproval_releaseWindow: 'tonight',
      manualApproval_targetCluster: 'rc-pre-bj',
    },
    resultParam: 'APPROVAL_FINAL_RESULT',
  },
];

/** 我是不是这条审批单的审批人（接口鉴权口径：审批人身份来自审批单的审批人列表） */
export function isMyApproval(ticket: ApprovalTicket): boolean {
  return ticket.steps.some((step) => step.userId === CURRENT_APPROVER.userId);
}

/** 我在这条审批单上是否还有未提交的结论 */
export function isMyTurn(ticket: ApprovalTicket): boolean {
  return ticket.steps.some(
    (step) => step.userId === CURRENT_APPROVER.userId && step.conclusion === 'pending',
  );
}

/** 我是否已就这条审批单给出过结论 */
export function haveIReviewed(ticket: ApprovalTicket): boolean {
  return ticket.steps.some(
    (step) => step.userId === CURRENT_APPROVER.userId && step.conclusion !== 'pending',
  );
}

/** 四个视角的口径 —— 与产品既有「审批待办」页面一致 */
export function filterByView(tickets: ApprovalTicket[], view: ApprovalViewKey): ApprovalTicket[] {
  switch (view) {
    case 'created':
      return tickets.filter((ticket) => ticket.triggerUser === CURRENT_APPROVER.nickname);
    case 'pending':
      return tickets.filter((ticket) => ticket.status === 'pending' && isMyTurn(ticket));
    case 'reviewed':
      return tickets.filter(haveIReviewed);
    case 'all':
    default:
      return tickets;
  }
}

/** 运行详情页用：按「流水线 + 运行号」找回这次运行的审批单 */
export function getTicketByRun(
  pipelineId: string,
  runNumber: number,
): ApprovalTicket | undefined {
  return MOCK_APPROVAL_TICKETS.find(
    (ticket) => ticket.pipelineId === pipelineId && ticket.runNumber === runNumber,
  );
}

/** 展示用：会签 / 或签 */
export function examineTypeLabel(type: ApprovalExamineType): string {
  return type === 'all' ? '会签（全部通过）' : '或签（任一人通过）';
}
