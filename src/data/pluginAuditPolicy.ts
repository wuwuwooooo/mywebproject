/**
 * 插件审核策略（产品配置 → 系统设置 → 通用配置 → 插件审核策略）
 *
 * 口径（全局唯一权威）：本策略决定**新建的插件版本**在对外发布前是否需要
 * 经插件管理员审核，作用于企业内所有插件的版本发布流程。
 *
 * - `direct-publish`：免审核，可直接发布。版本配置完成后拥有者即可发布，
 *   发布后编排侧立即可以选用（适合内部/可信团队快速迭代）。
 * - `review-required`：发布前需要审核。版本须先「提交审核」，由插件管理员在
 *   「插件审核管理」通过后才可发布；审核中版本只读、可撤回（默认策略）。
 *
 * 真实实现：企业级配置项，由具备系统设置权限的管理员维护，服务端下发并在
 * 版本发布入口做准入校验；原型用 localStorage 模拟「单企业即时生效」。
 */
export type PluginAuditPolicy = 'direct-publish' | 'review-required';

export interface PluginAuditPolicyOption {
  value: PluginAuditPolicy;
  label: string;
  /** 选中该项后展示的一句话说明 */
  summary: string;
}

export const DEFAULT_PLUGIN_AUDIT_POLICY: PluginAuditPolicy = 'review-required';

export const PLUGIN_AUDIT_POLICY_OPTIONS: PluginAuditPolicyOption[] = [
  {
    value: 'direct-publish',
    label: '免审核，可直接发布',
    summary: '新建版本配置完成后即可直接发布，无需审核环节。',
  },
  {
    value: 'review-required',
    label: '发布前需要审核',
    summary: '新建版本须先提交审核，插件管理员通过后方可发布。',
  },
];

export const PLUGIN_AUDIT_POLICY_LABELS: Record<PluginAuditPolicy, string> = {
  'direct-publish': '免审核，可直接发布',
  'review-required': '发布前需要审核',
};

/** 是否需要审核（等价于「企业是否开启插件审核」） */
export function isPluginAuditRequired(policy: PluginAuditPolicy): boolean {
  return policy === 'review-required';
}
