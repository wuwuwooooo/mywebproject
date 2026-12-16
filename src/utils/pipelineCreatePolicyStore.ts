import { useSyncExternalStore } from 'react';
import {
  DEFAULT_PIPELINE_CREATE_KINDS,
  normalizePipelineCreateKinds,
  type PipelineCreateKind,
} from '../data/pipelineCreatePolicy';

const STORAGE_KEY = 'pipe-pipeline-create-kinds';

/**
 * 流水线创建策略存储（单企业级配置）
 *
 * 真实实现：策略由服务端下发、创建入口做准入校验；原型用 localStorage 持久化，
 * 并用模块级缓存 + 订阅让「通用配置」的改动即时反映到流水线创建入口上。
 *
 * 缓存只有一份并整体替换，不就地改数组：`useSyncExternalStore` 的 getSnapshot
 * 必须返回稳定引用，每次返回新数组会触发无限重渲染。
 */
type Listener = () => void;

const listeners = new Set<Listener>();
let cached: PipelineCreateKind[] | null = null;

/** 默认值另拷一份：它是导出常量，不能作为快照交给外面（万一被就地改动会污染全局默认值） */
const DEFAULT_SNAPSHOT: PipelineCreateKind[] = [...DEFAULT_PIPELINE_CREATE_KINDS];

function readStorage(): PipelineCreateKind[] {
  if (typeof localStorage === 'undefined') return DEFAULT_SNAPSHOT;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SNAPSHOT;
    return normalizePipelineCreateKinds(JSON.parse(raw));
  } catch {
    /* 隐私模式或数据损坏：回落默认放开全部 */
    return DEFAULT_SNAPSHOT;
  }
}

function getState(): PipelineCreateKind[] {
  if (cached === null) {
    cached = readStorage();
  }
  return cached;
}

export function savePipelineCreateKinds(kinds: PipelineCreateKind[]): void {
  const next = normalizePipelineCreateKinds(kinds);
  cached = next;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    /* 持久化失败不阻塞当前会话生效 */
  }
  listeners.forEach((listener) => listener());
}

export function subscribePipelineCreateKinds(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePipelineCreateKinds(): PipelineCreateKind[] {
  return useSyncExternalStore(
    subscribePipelineCreateKinds,
    getState,
    () => DEFAULT_SNAPSHOT,
  );
}
