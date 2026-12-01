/**
 * 分支选择的「记忆」与 URL 承载（仓库级流水线 · 2026-11-26）
 *
 * 口径：
 *   - **没有「默认分支」这个概念**：打开哪个分支取决于最近访问过的那个；
 *   - 分支写进 URL（`#/repo-pipeline?branch=develop`），可分享、可收藏、刷新不丢；
 *   - 分支是必选维度，**不支持清空**（不存在「全部分支」这种视图）；
 *   - 首次进入没有任何历史时，落到分支列表里的第一个（按名称排序）。
 *
 * 优先级：URL 上的 `?branch=` > 本地记录的最近访问 > 分支列表第一个。
 */
import { REPO_RECENT_BRANCH_LIMIT } from './mockRepoPipelines';

const storageKey = (repoName: string) => `repo-pipeline.recent-branches.${repoName}`;

/** 读取最近访问过的分支（最近的在最前） */
export function readRecentBranches(repoName: string): string[] {
  try {
    const raw = window.localStorage.getItem(storageKey(repoName));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

/** 记住这次访问的分支，返回更新后的最近访问列表 */
export function rememberBranch(repoName: string, branch: string): string[] {
  const next = [
    branch,
    ...readRecentBranches(repoName).filter((item) => item !== branch),
  ].slice(0, REPO_RECENT_BRANCH_LIMIT);
  try {
    window.localStorage.setItem(storageKey(repoName), JSON.stringify(next));
  } catch {
    /* 隐私模式 / 存储被禁用时不影响使用，只是不记忆 */
  }
  return next;
}

/** 解析进入页面时该打开哪个分支 */
export function resolveInitialBranch(
  repoName: string,
  allBranches: string[],
  branchFromUrl?: string | null,
): string {
  if (branchFromUrl && allBranches.includes(branchFromUrl)) return branchFromUrl;
  const remembered = readRecentBranches(repoName).find((branch) => allBranches.includes(branch));
  return remembered ?? allBranches[0] ?? '';
}
