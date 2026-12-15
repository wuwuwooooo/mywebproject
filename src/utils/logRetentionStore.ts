import { useSyncExternalStore } from 'react';

/** 流水线任务日志保存时长（天），企业级通用配置 */
export const LOG_RETENTION_MIN_DAYS = 7;
export const LOG_RETENTION_MAX_DAYS = 90;
export const DEFAULT_LOG_RETENTION_DAYS = 15;

const STORAGE_KEY = 'pipe-task-log-retention-days';

/**
 * 任务日志保存时长存储（单企业级配置）。
 *
 * 真实实现：时长由服务端下发，超过保存时长的任务日志会被后台清理。
 * 原型用 localStorage 持久化，运行详情抽屉据此判断是否显示「日志过期已清理」。
 */
const listeners = new Set<() => void>();
let cached: number | null = null;

function clamp(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_LOG_RETENTION_DAYS;
  return Math.min(LOG_RETENTION_MAX_DAYS, Math.max(LOG_RETENTION_MIN_DAYS, Math.round(value)));
}

function readStorage(): number {
  if (typeof localStorage === 'undefined') return DEFAULT_LOG_RETENTION_DAYS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return DEFAULT_LOG_RETENTION_DAYS;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clamp(parsed) : DEFAULT_LOG_RETENTION_DAYS;
  } catch {
    return DEFAULT_LOG_RETENTION_DAYS;
  }
}

export function getLogRetentionDays(): number {
  if (cached === null) cached = readStorage();
  return cached;
}

export function saveLogRetentionDays(days: number): void {
  cached = clamp(days);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, String(cached));
    }
  } catch {
    /* 持久化失败不阻塞当前会话生效 */
  }
  listeners.forEach((listener) => listener());
}

export function subscribeLogRetention(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLogRetentionDays(): number {
  return useSyncExternalStore(
    subscribeLogRetention,
    getLogRetentionDays,
    () => DEFAULT_LOG_RETENTION_DAYS,
  );
}

/**
 * 判断某次运行的任务日志是否已过保存时长。
 * `runTime` 为 `YYYY-MM-DD HH:mm:ss` 字符串；解析失败时视为未过期（不误伤正常日志）。
 */
export function isTaskLogExpired(runTime: string, retentionDays: number): boolean {
  const parsed = new Date(runTime.replace(' ', 'T'));
  if (Number.isNaN(parsed.getTime())) return false;
  const expiredAt = parsed.getTime() + retentionDays * 24 * 60 * 60 * 1000;
  return Date.now() >= expiredAt;
}
