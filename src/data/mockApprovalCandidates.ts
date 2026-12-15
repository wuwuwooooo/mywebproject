import type { PersonSecurityLevel } from '../utils/securityClassification';
import { createDefaultOptionConfig } from './optionConfig';
import {
  BUILTIN_APPROVAL_COMMENT_FIELD,
  type ApprovalComponentConfig,
  type PluginFormComponent,
} from './mockPluginDevConfig';

/** 0904迭代：审批候选人（人工卡位 / 本地文件上传插件选人） */
export interface ApprovalCandidate {
  id: string;
  name: string;
  department: string;
  email: string;
  /** 人员密级：核心/重要/一般/内部/非密 */
  securityLevel: PersonSecurityLevel;
  online: boolean;
}

export const MOCK_APPROVAL_CANDIDATES: ApprovalCandidate[] = [
  {
    id: 'user-zhangsan',
    name: '张三',
    department: '研发一部',
    email: 'zhangsan@example.com',
    securityLevel: 'zhongyao',
    online: true,
  },
  {
    id: 'user-lisi',
    name: '李四',
    department: '安全部',
    email: 'lisi@example.com',
    securityLevel: 'hexin',
    online: false,
  },
  {
    id: 'user-wangwu',
    name: '王五',
    department: '研发二部',
    email: 'wangwu@example.com',
    securityLevel: 'yiban',
    online: true,
  },
  {
    id: 'user-zhaoliu',
    name: '赵六',
    department: '运维部',
    email: 'zhaoliu@example.com',
    securityLevel: 'neibu',
    online: false,
  },
  {
    id: 'user-qianqi',
    name: '钱七',
    department: '测试部',
    email: 'qianqi@example.com',
    securityLevel: 'feimi',
    online: true,
  },
];

/* ==========================================================================
   审批弹窗：选择类字段运行时候选值的演示数据
   —— 引用参数由平台解析参数值（见 mockPluginRuntimeParams），
      调用接口获取由插件接口返回（见下方 remote 演示数据）
   ========================================================================== */

/** 审批弹窗候选项（label 为展示标题；hint 为辅助说明；value 为提交值） */
export interface ApprovalOptionItem {
  label: string;
  value: string;
  /** 候选项的辅助说明 */
  hint?: string;
  disabled?: boolean;
}

/**
 * 自定义拉取（调用接口获取）时的演示候选项：真实场景由插件接口/脚本返回。
 *
 * 注意这几个是 **Rancher 上的发布目标集群**（对应 rancherDeploy.ts 的集群），
 * 不是「资源管理 → 调度集群」里的那个调度集群——后者一个企业只有一个，
 * 这里是业务侧可选的多个发布去处，两者不要混为一谈。
 */
export const MOCK_APPROVAL_REMOTE_OPTIONS: ApprovalOptionItem[] = [
  { label: 'osc-prod / 生产集群（上海）', value: 'rc-prod-sh', hint: '由插件接口返回 · 当前负载 62%' },
  { label: 'osc-prod / 预发集群（北京）', value: 'rc-pre-bj', hint: '由插件接口返回 · 当前负载 31%' },
  { label: 'osc-test / 测试集群（广州）', value: 'rc-test-gz', hint: '由插件接口返回 · 当前负载 8%' },
];

/**
 * 原型：任务侧配置的人工卡点提示
 * —— 人工卡点提示由使用者在配置人工卡位任务时填写，不由插件开发者配置；
 * 运行时以只读方式展示在审批弹窗顶部（此处为演示数据）
 */
export const MOCK_TASK_APPROVAL_TIPS: ApprovalOptionItem[] = [
  { label: '变更单号', value: 'CHG-2026-0918-002' },
  { label: '发布窗口', value: '今晚 22:00 - 23:00' },
];

/* ==========================================================================
   流水线执行态演示：执行到人工卡位时「选择发布镜像」
   —— 该审批组件不挂在插件开发平台的任何插件上，仅供执行详情页演示审批弹窗
   ========================================================================== */

const RUN_RELEASE_APPROVAL: ApprovalComponentConfig = {
  examineType: 'any',
  examineUsers: [
    { id: 'user-zhangsan', name: 'zhangsan', nickname: '张三', department: '研发一部' },
    { id: 'user-lisi', name: 'lisi', nickname: '李四', department: '运维部' },
  ],
  fields: [
    { ...BUILTIN_APPROVAL_COMMENT_FIELD },
    {
      id: 'af_target_image',
      label: '选择发布镜像',
      name: 'manualApproval_targetImage',
      type: 'select',
      required: true,
      placeholder: '请从上游产出的镜像列表中选择本次要发布的镜像',
      description: '候选值来自上游任务产出的镜像列表（引用参数 imagelist）',
      optionConfig: createDefaultOptionConfig({
        source: 'param',
        param: { paramName: 'imagelist' },
      }),
    },
    {
      id: 'af_release_window',
      label: '发布窗口',
      name: 'manualApproval_releaseWindow',
      type: 'select',
      required: true,
      description: '由审批人指定本次发布的执行窗口（手动录入）',
      optionConfig: createDefaultOptionConfig({
        options: [
          { label: '立即发布', value: 'now' },
          { label: '今晚 22:00', value: 'tonight' },
          { label: '明早 09:00', value: 'tomorrow' },
        ],
      }),
    },
    {
      id: 'af_target_cluster',
      label: '目标集群',
      name: 'manualApproval_targetCluster',
      type: 'select',
      required: true,
      description: '候选值来自上游任务产出的集群列表（引用参数 deployTargets）',
      optionConfig: createDefaultOptionConfig({
        source: 'param',
        param: { paramName: 'deployTargets' },
      }),
    },
    {
      id: 'af_notify_biz',
      label: '是否通知业务方',
      name: 'manualApproval_notifyBiz',
      type: 'switch',
      required: false,
      description: '开启后发布完成自动通知业务负责人',
    },
  ],
};

/** 演示用：流水线执行到人工卡位时，审批人从上游产出中挑选本次要发布的镜像 */
export function getRunReleaseApprovalComponent(): PluginFormComponent {
  return {
    id: 'cmp_release_approval',
    label: '人工卡位（发布审批）',
    name: 'manualApproval',
    type: 'approval',
    required: false,
    description: '生产环境发布前的人工审批：审批人从上游产出的镜像列表中选择本次要发布的镜像',
    approval: RUN_RELEASE_APPROVAL,
  };
}
