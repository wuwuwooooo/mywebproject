/**
 * 流水线「通知配置」页签的选项、默认值与演示数据
 *
 * 口径说明：
 * - 一条流水线可配置**多条通知**，每条通知独立开关、独立场景、独立对象与内容；
 *   多条通知之间是「并集」关系——任何一条命中的场景都会各自发出一次通知。
 * - 触发配置：自动触发在「源」上配置（代码提交 / 合并请求 / 标签 / 制品更新 / 上游流水线完成）；
 *   定时触发与接口调用在「触发与运行」页签配置，与源级自动触发并列、各自独立开关。
 * - 通知配置与运行控制为平台侧设置，不写入 YAML 脚本。
 */
import type { PipelineAdvancedConfig, PipelineNotifyRule } from './mockPipelines';

/** 通知场景（用户口径：流水线编辑、流水线成功 / 失败 / 取消） */
export const PIPELINE_NOTIFY_SCENE_OPTIONS = [
  { label: '流水线编辑', value: 'edited' },
  { label: '流水线成功', value: 'success' },
  { label: '流水线失败', value: 'failed' },
  { label: '流水线取消', value: 'cancelled' },
];

/** 通知对象类型 */
export const PIPELINE_NOTIFY_TARGET_TYPE_OPTIONS = [
  { label: '操作人', value: 'triggerUser' },
  { label: '指定用户 / 用户组', value: 'specified' },
];

/**
 * 可选的指定用户与用户组（演示数据，虚构）。
 * 真实实现从空间成员与用户组接口拉取，用户组展开为其成员。
 */
export const PIPELINE_NOTIFY_TARGET_OPTIONS = [
  {
    label: '用户',
    options: [
      { label: '张三（zhangsan）', value: 'member:zhangsan' },
      { label: '李四（lisi）', value: 'member:lisi' },
      { label: '王五（wangwu）', value: 'member:wangwu' },
      { label: '赵六（zhaoliu）', value: 'member:zhaoliu' },
    ],
  },
  {
    label: '用户组',
    options: [
      { label: 'Pipe 研发组', value: 'group:pipe-dev' },
      { label: 'SRE 值班组', value: 'group:sre-oncall' },
      { label: '测试组', value: 'group:qa' },
    ],
  },
];

/** 自定义通知内容可用的变量，供文案提示 */
export const PIPELINE_NOTIFY_CONTENT_VARIABLES =
  '${pipelineName} 流水线名称、${runNumber} 运行编号、${status} 运行结果、${operator} 操作人、${duration} 耗时';

/** 自定义通知内容默认模板 */
export const DEFAULT_NOTIFY_CONTENT =
  '【Gitee Pipe】${pipelineName} #${runNumber} ${status}，操作人 ${operator}，耗时 ${duration}。';

/** 新建一条通知（默认通知失败场景，通知操作人） */
export function createNotifyRule(index = 1): PipelineNotifyRule {
  return {
    id: `notify-${Date.now()}-${index}`,
    /**
     * 名称直接按场景起：收起态这一行就是场景标题（「流水线失败通知」），
     * 起成「通知 1」反而还要点开才知道这条是干什么的。
     */
    name: '流水线失败通知',
    enabled: true,
    scenes: ['failed'],
    targetType: 'triggerUser',
    targetIds: [],
    content: DEFAULT_NOTIFY_CONTENT,
  };
}

/** 高级配置默认值（新建流水线） */
export const DEFAULT_PIPELINE_ADVANCED_CONFIG: PipelineAdvancedConfig = {
  templateAutoSync: false,
  cron: '',
  webhookUrl: '',
  /** 默认给出一条「失败时通知操作人」的通知，覆盖最常用的告警诉求 */
  notifyRules: [createNotifyRule(1)],
  concurrency: 1,
  timeoutMinutes: 60,
};
