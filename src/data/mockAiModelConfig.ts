export type AiModelProvider = 'openai_compatible' | 'azure_openai' | 'local_deploy';

export const AI_MODEL_PROVIDER_OPTIONS: { value: AiModelProvider; label: string }[] = [
  { value: 'openai_compatible', label: 'OpenAI 兼容接口' },
  { value: 'azure_openai', label: 'Azure OpenAI' },
  { value: 'local_deploy', label: '本地部署（Ollama / vLLM）' },
];

export interface AiModelConnectionConfig {
  provider: AiModelProvider;
  apiUrl: string;
  apiKey: string;
  modelName: string;
  maxTokens: number;
  temperature: number;
  timeoutSeconds: number;
}

export const DEFAULT_AI_MODEL_CONNECTION: AiModelConnectionConfig = {
  provider: 'openai_compatible',
  apiUrl: 'https://api.example.com/v1/chat/completions',
  apiKey: '',
  modelName: 'gpt-4o',
  maxTokens: 4096,
  temperature: 0.7,
  timeoutSeconds: 30,
};

/** @deprecated 使用 DEFAULT_AI_MODEL_CONNECTION */
export const DEFAULT_AI_MODEL_CONFIG = {
  connection: DEFAULT_AI_MODEL_CONNECTION,
};

export function cloneAiModelConnection(
  config: AiModelConnectionConfig,
): AiModelConnectionConfig {
  return { ...config };
}
