/**
 * iPipe-16599 升级提醒 · 原型用 mock 数据
 *
 * 口径（见需求草稿）：
 *  - `level` 由**后端在版本信息里显式标记**，前端不按版本号推断大 / 普通 / 小；
 *  - `changeSections` 的形态与《Pipe Change.log》发布文案一致（分节 + 条目），
 *    保证提醒里看到的「变更说明」与对外发布文案是同一份内容。
 */
export type UpgradeLevel = 'major' | 'minor' | 'patch';

/** 变更说明的一个分节，对应发布文案里的「✨ 新增功能 / ⚡ 功能优化 / 🐛缺陷修复」 */
export interface ChangeSection {
  title: string;
  items: string[];
}

export interface PlatformVersion {
  /** 平台最新版本号 */
  version: string;
  /** 升级级别，由后端显式标记 */
  level: UpgradeLevel;
  /** 本次升级的变更说明 */
  changeSections: ChangeSection[];
}

/**
 * 「我知道了」的已读记录：粒度是 **用户 × 版本**。
 * 原型阶段用 localStorage 模拟；正式方案里存哪由研发确认。
 */
export const ACKNOWLEDGED_VERSION_STORAGE_KEY = 'PIPE_ACKNOWLEDGED_PLATFORM_VERSION';

export const MOCK_PLATFORM_VERSIONS: Record<UpgradeLevel, PlatformVersion> = {
  major: {
    version: '7.0.0',
    level: 'major',
    changeSections: [
      {
        title: '✨ 新增功能',
        items: [
          '流水线编排支持跨空间引用共享模板。',
          '插件开放平台新增运行时上下文调试视图。',
        ],
      },
      {
        title: '⚡ 功能优化',
        items: ['运行详情页整体改版，任务日志改为分栏展示。', '流水线列表默认按最近运行时间排序。'],
      },
      { title: '🐛缺陷修复', items: ['高并发触发时任务排队偶发丢失的问题修复。'] },
    ],
  },
  minor: {
    version: '6.19.0',
    level: 'minor',
    changeSections: [
      {
        title: '✨ 新增功能',
        items: [
          '增加升级提醒，平台升级后按升级级别提示本次更新内容。',
          '插件开放平台主机插件支持配置默认主机组。',
        ],
      },
      { title: '⚡ 功能优化', items: ['分组置顶样式调整，新增「已置顶」一级分组，支持取消置顶。'] },
      { title: '🐛缺陷修复', items: ['分支和标签重名时查询提交列表结果不正确的问题修复。'] },
    ],
  },
  patch: {
    version: '6.19.1',
    level: 'patch',
    changeSections: [],
  },
};
