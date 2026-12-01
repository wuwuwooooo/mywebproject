/**
 * 当前代码库的分支清单（需求原型 · 2026-11-26）
 *
 * 为什么要单独有一份分支清单：分支下拉**必须能选到还没有流水线的分支** ——
 * 否则某个新分支上永远建不了第一条流水线（新建的流水线盯的就是当前选中的分支）。
 *
 * 活跃度口径：**分支最近一次提交时间**（对标代码库页的「最近更新」）。
 * 下拉按它倒序，最活跃的在最上面。
 *
 * 原型里 mock 一百多个分支，就是为了让「几百个分支时靠搜索找」这条路径可点。
 */
export interface RepoBranch {
  name: string;
  /** 最近一次提交时间：分支活跃度的唯一依据 */
  lastCommitAt: string;
  /** 最近一次提交的标题，下拉里不展示，留给后续扩展（如 hover 提示） */
  lastCommitTitle?: string;
}

/** 手写的首批分支，覆盖 develop / master / release / hotfix 这些常见形态 */
const BASE_BRANCHES: RepoBranch[] = [
  { name: 'feature/oauth', lastCommitAt: '2026-11-25 14:05:00', lastCommitTitle: 'feat: 令牌刷新接口' },
  { name: 'develop', lastCommitAt: '2026-11-25 10:04:00', lastCommitTitle: 'fix: 修正订单超时时间单位' },
  { name: 'master', lastCommitAt: '2026-11-22 18:15:00', lastCommitTitle: 'release: v2.4.0' },
  { name: 'release/2.4', lastCommitAt: '2026-11-20 11:30:00', lastCommitTitle: 'chore: 发布分支收口' },
  { name: 'hotfix/login-timeout', lastCommitAt: '2026-11-18 09:20:00', lastCommitTitle: 'hotfix: 登录超时' },
  { name: 'feature/payment', lastCommitAt: '2026-11-15 16:41:00', lastCommitTitle: 'feat: 支付回调重试' },
  { name: 'feature/order-split', lastCommitAt: '2026-11-10 10:05:00', lastCommitTitle: 'refactor: 拆订单服务' },
  { name: 'release/2.3', lastCommitAt: '2026-10-28 17:22:00', lastCommitTitle: 'release: v2.3.1' },
  { name: 'feature/cache-tuning', lastCommitAt: '2026-10-20 14:00:00', lastCommitTitle: 'perf: 缓存策略调整' },
  { name: 'feature/observability', lastCommitAt: '2026-10-11 11:11:00', lastCommitTitle: 'feat: 接入链路追踪' },
  { name: 'hotfix/registry-auth', lastCommitAt: '2026-09-30 08:45:00', lastCommitTitle: 'hotfix: 镜像仓库鉴权' },
  { name: 'feature/i18n', lastCommitAt: '2026-09-18 15:36:00', lastCommitTitle: 'feat: 多语言支持' },
];

/**
 * 迭代分支：项目迭代久了会有几百个分支，这里按迭代号生成一批，
 * 时间越早的迭代越靠后，直观体现「最活跃的在最上面」。
 */
const ITERATION_BRANCHES: RepoBranch[] = Array.from({ length: 96 }, (_, index) => {
  const month = 9 - Math.floor(index / 8);
  const day = 28 - (index % 8) * 3;
  const safeMonth = Math.max(month, 1);
  const safeDay = Math.max(day, 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    name: `feature/iter-${String(index + 1).padStart(3, '0')}`,
    lastCommitAt: `2025-${pad(safeMonth)}-${pad(safeDay)} 10:00:00`,
    lastCommitTitle: `chore: 迭代 ${index + 1} 收尾`,
  };
});

export const REPO_BRANCHES: RepoBranch[] = [...BASE_BRANCHES, ...ITERATION_BRANCHES];
