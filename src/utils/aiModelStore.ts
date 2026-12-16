import { useSyncExternalStore } from 'react';
import {
  DEFAULT_AI_MODEL_CONFIG,
  type AiModelConfigState,
  type AiModelConnectionConfig,
} from '../data/mockAiModelConfig';

const STORAGE_KEY = 'pipe-ai-model-config';

/**
 * 会话级密钥缓存：仅存在于内存，绝不写入 localStorage。
 * 模拟"前端不持明文、密钥经 TLS 送后端加密存储"的真实契约。
 * 刷新页面后清空（需重新输入），SPA 内导航保留。
 */
const sessionKeys: { shared: string } = {
  shared: '',
};

/** 将当前输入（尚未落库）的密钥注入会话缓存，供"测试连接"在保存前试用 */
export function setSessionKeys(shared?: string): void {
  if (shared !== undefined) sessionKeys.shared = shared;
}

/* ------------------------------------------------------------------ *
 * 订阅机制：AI 模型配置页已改为「只读概览 + 修改弹窗」，概览需在弹窗保存后
 * 即时刷新。与 schedulingClusterStore 同构：模块级缓存 + 订阅集合。
 * ------------------------------------------------------------------ */

type Listener = () => void;

const listeners = new Set<Listener>();
let cached: AiModelConfigState | null = null;

function readState(): AiModelConfigState {
  const base = cloneState(DEFAULT_AI_MODEL_CONFIG);
  if (typeof localStorage === 'undefined') return base;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<AiModelConfigState>;
    return {
      credential: { ...base.credential, ...parsed.credential },
      chat: { ...base.chat, ...parsed.chat },
      embedding: { ...base.embedding, ...parsed.embedding },
    };
  } catch {
    return base;
  }
}

function getState(): AiModelConfigState {
  if (cached === null) {
    cached = readState();
  }
  return cached;
}

function commit(next: AiModelConfigState): void {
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

export function subscribeAiModelConfig(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 响应式读取当前生效的 AI 模型配置，配置变更后自动刷新 */
export function useAiModelConfig(): AiModelConfigState {
  return useSyncExternalStore(
    subscribeAiModelConfig,
    getState,
    () => cloneState(DEFAULT_AI_MODEL_CONFIG),
  );
}

export class AiModelConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiModelConfigError';
  }
}

function cloneState(state: AiModelConfigState): AiModelConfigState {
  return JSON.parse(JSON.stringify(state)) as AiModelConfigState;
}

/** 拼接基地址与端点路径，如 base + /chat/completions */
function joinEndpoint(base: string, path: string): string {
  const b = base.trim().replace(/\/+$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${b}${p}`;
}

/** 校验解析后的连接（用于测试前与 ensure*） */
export function validateResolvedConnection(config: AiModelConnectionConfig): string | null {
  if (!config.apiUrl.trim()) return '请填写接入点地址';
  if (!config.apiKey.trim()) return '请填写 API Key';
  if (!config.modelName.trim()) return '请填写模型名称';
  return null;
}

/** 解析对话/生成模型连接（共享凭证 + 对话模型参数） */
export function resolveGeneralConnection(state: AiModelConfigState): AiModelConnectionConfig {
  return {
    apiUrl: joinEndpoint(state.credential.baseUrl, '/chat/completions'),
    apiKey: sessionKeys.shared,
    modelName: state.chat.modelName,
    maxTokens: state.chat.maxTokens,
    temperature: state.chat.temperature,
    timeoutSeconds: state.credential.timeoutSeconds,
  };
}

/** 解析嵌入模型连接（与对话模型共用共享凭证） */
export function resolveEmbeddingConnection(state: AiModelConfigState): AiModelConnectionConfig {
  return {
    apiUrl: joinEndpoint(state.credential.baseUrl, '/embeddings'),
    apiKey: sessionKeys.shared,
    modelName: state.embedding.modelName,
    maxTokens: 0,
    temperature: 0,
    timeoutSeconds: state.credential.timeoutSeconds,
  };
}

/** 校验对话/生成模型配置（会话密钥或已配置标记任一满足即可） */
export function validateGeneralModel(state: AiModelConfigState): string | null {
  if (!state.credential.baseUrl.trim()) return '请填写接入点地址';
  if (!state.chat.modelName.trim()) return '请填写模型名称';
  if (!sessionKeys.shared && !state.credential.keyConfigured) return '请填写 API Key';
  return null;
}

/** 校验嵌入模型配置（复用共享凭证） */
export function validateEmbeddingModel(state: AiModelConfigState): string | null {
  if (!state.credential.baseUrl.trim()) return '请填写接入点地址';
  if (!sessionKeys.shared && !state.credential.keyConfigured) return '请填写 API Key';
  if (!state.embedding.modelName.trim()) return '请填写嵌入模型名称';
  return null;
}

export function validateAiModelConfig(state: AiModelConfigState): string | null {
  return validateGeneralModel(state) ?? validateEmbeddingModel(state);
}

export function loadAiModelConfig(): AiModelConfigState {
  return getState();
}

/**
 * 保存配置。仅持久化非密钥字段（密钥不落浏览器明文，由后端加密存储）。
 * sharedKey 非空时写入会话缓存并标记 keyConfigured。
 */
export function saveAiModelConfig(state: AiModelConfigState, sharedKey?: string): void {
  if (sharedKey !== undefined) {
    sessionKeys.shared = sharedKey;
    if (sharedKey) state.credential.keyConfigured = true;
  }

  commit(state);
}

export function ensureGeneralModelConfigured(): AiModelConnectionConfig {
  const state = loadAiModelConfig();
  const conn = resolveGeneralConnection(state);
  const error = validateResolvedConnection(conn);
  if (error) {
    throw new AiModelConfigError(`对话/生成模型未配置：${error}`);
  }
  return conn;
}

export function ensureEmbeddingModelConfigured(): AiModelConnectionConfig {
  const state = loadAiModelConfig();
  const conn = resolveEmbeddingConnection(state);
  const error = validateResolvedConnection(conn);
  if (error) {
    throw new AiModelConfigError(`嵌入模型未配置：${error}`);
  }
  return conn;
}

export function isAiModelConfigured(): boolean {
  const state = loadAiModelConfig();
  return validateGeneralModel(state) === null && validateEmbeddingModel(state) === null;
}

export function formatAiModelConfigError(error: unknown): string {
  if (error instanceof AiModelConfigError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'AI 模型调用失败，请检查模型配置或网络连接';
}

/* ------------------------------------------------------------------ *
 * 以下为兼容旧调用方的别名，新代码请使用上面的 *_ModelConfigured 系列函数
 * （general = 对话/生成模型，embedding = 嵌入模型）
 * ------------------------------------------------------------------ */

/** @deprecated 使用 validateResolvedConnection */
export function validateAiModelConnection(
  config: Pick<AiModelConnectionConfig, 'apiUrl' | 'apiKey' | 'modelName'>,
): string | null {
  return validateResolvedConnection({
    apiUrl: config.apiUrl,
    apiKey: config.apiKey,
    modelName: config.modelName,
    maxTokens: 0,
    temperature: 0,
    timeoutSeconds: 30,
  });
}

/** @deprecated 使用 resolveGeneralConnection(loadAiModelConfig()) */
export function loadAiModelConnection(): AiModelConnectionConfig {
  return resolveGeneralConnection(loadAiModelConfig());
}

/** @deprecated 使用 saveAiModelConfig */
export function saveAiModelConnection(config: AiModelConnectionConfig): void {
  const base = config.apiUrl.replace(/\/(chat\/completions|embeddings)\/?$/, '');
  const state = loadAiModelConfig();
  state.credential.baseUrl = base;
  state.credential.keyConfigured = !!config.apiKey;
  state.chat.modelName = config.modelName;
  state.chat.maxTokens = config.maxTokens;
  state.chat.temperature = config.temperature;
  state.credential.timeoutSeconds = config.timeoutSeconds;
  saveAiModelConfig(state, config.apiKey);
}

/** @deprecated 使用 ensureGeneralModelConfigured（对话/生成模型） */
export function ensureAiModelConfigured(): AiModelConnectionConfig {
  return ensureGeneralModelConfigured();
}
