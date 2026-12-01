import { useSyncExternalStore } from 'react';
import {
  DEFAULT_PLUGIN_AUDIT_POLICY,
  isPluginAuditRequired,
  type PluginAuditPolicy,
} from '../data/pluginAuditPolicy';

const STORAGE_KEY = 'pipe-plugin-audit-policy';

/**
 * 插件审核策略存储（单企业级配置）
 *
 * 真实实现：策略由服务端下发、发布入口做准入校验；原型用 localStorage 持久化，
 * 并用模块级缓存 + 订阅让「通用配置」的修改即时反映到插件中心的版本操作上。
 */
const listeners = new Set<() => void>();
let cached: PluginAuditPolicy | null = null;

function readStorage(): PluginAuditPolicy {
  if (typeof localStorage === 'undefined') return DEFAULT_PLUGIN_AUDIT_POLICY;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'direct-publish' || raw === 'review-required') return raw;
  } catch {
    /* 隐私模式等场景下读取失败，回落默认策略 */
  }
  return DEFAULT_PLUGIN_AUDIT_POLICY;
}

export function getPluginAuditPolicy(): PluginAuditPolicy {
  if (cached === null) {
    cached = readStorage();
  }
  return cached;
}

export function savePluginAuditPolicy(policy: PluginAuditPolicy): void {
  cached = policy;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, policy);
    }
  } catch {
    /* 持久化失败不阻塞当前会话生效 */
  }
  listeners.forEach((listener) => listener());
}

export function subscribePluginAuditPolicy(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 当前策略是否要求审核（供发布入口判断展示「发布」还是「提交审核」） */
export function isPluginAuditEnabled(): boolean {
  return isPluginAuditRequired(getPluginAuditPolicy());
}

export function usePluginAuditPolicy(): PluginAuditPolicy {
  return useSyncExternalStore(
    subscribePluginAuditPolicy,
    getPluginAuditPolicy,
    () => DEFAULT_PLUGIN_AUDIT_POLICY,
  );
}
