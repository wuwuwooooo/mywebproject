import {
  DEFAULT_AI_MODEL_CONNECTION,
  type AiModelConnectionConfig,
} from '../data/mockAiModelConfig';

const STORAGE_KEY = 'pipe-ai-model-connection';

export class AiModelConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiModelConfigError';
  }
}

export function validateAiModelConnection(
  config: Pick<AiModelConnectionConfig, 'apiUrl' | 'apiKey' | 'modelName'>,
): string | null {
  if (!config.apiUrl.trim()) return '请先在「系统设置 → AI 模型配置」中填写 API 地址';
  if (!config.apiKey.trim()) return '请先在「系统设置 → AI 模型配置」中填写 API Key';
  if (!config.modelName.trim()) return '请先在「系统设置 → AI 模型配置」中填写模型名称';
  return null;
}

export function loadAiModelConnection(): AiModelConnectionConfig {
  if (typeof localStorage === 'undefined') {
    return { ...DEFAULT_AI_MODEL_CONNECTION };
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AI_MODEL_CONNECTION };
    const parsed = JSON.parse(raw) as Partial<AiModelConnectionConfig>;
    return {
      ...DEFAULT_AI_MODEL_CONNECTION,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_AI_MODEL_CONNECTION };
  }
}

export function saveAiModelConnection(config: AiModelConnectionConfig): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function ensureAiModelConfigured(): AiModelConnectionConfig {
  const config = loadAiModelConnection();
  const error = validateAiModelConnection(config);
  if (error) {
    throw new AiModelConfigError(error);
  }
  return config;
}

export function isAiModelConfigured(): boolean {
  return validateAiModelConnection(loadAiModelConnection()) === null;
}

export function formatAiModelConfigError(error: unknown): string {
  if (error instanceof AiModelConfigError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'AI 模型调用失败，请检查模型配置或网络连接';
}
