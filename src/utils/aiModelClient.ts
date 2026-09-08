import type { AiModelConnectionConfig } from '../data/mockAiModelConfig';
import {
  AiModelConfigError,
  ensureAiModelConfigured,
  loadAiModelConnection,
  validateAiModelConnection,
} from './aiModelStore';

export interface AiChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
}

function buildHeaders(config: AiModelConnectionConfig): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  // 仅支持 OpenAI 兼容协议：统一使用 Bearer 鉴权
  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }

  return headers;
}

function buildRequestBody(
  config: AiModelConnectionConfig,
  messages: AiChatMessage[],
  maxTokens?: number,
): Record<string, unknown> {
  return {
    model: config.modelName.trim(),
    messages,
    max_tokens: maxTokens ?? config.maxTokens,
    temperature: config.temperature,
  };
}

async function requestChatCompletion(
  config: AiModelConnectionConfig,
  messages: AiChatMessage[],
  maxTokens?: number,
): Promise<string> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), config.timeoutSeconds * 1000);

  try {
    const response = await fetch(config.apiUrl.trim(), {
      method: 'POST',
      headers: buildHeaders(config),
      body: JSON.stringify(buildRequestBody(config, messages, maxTokens)),
      signal: controller.signal,
    });

    const payload = (await response.json()) as ChatCompletionResponse;
    if (!response.ok) {
      throw new AiModelConfigError(payload.error?.message ?? `模型请求失败（HTTP ${response.status}）`);
    }

    const content = payload.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new AiModelConfigError('模型未返回有效内容');
    }

    return content;
  } catch (error) {
    if (error instanceof AiModelConfigError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new AiModelConfigError(`模型请求超时（${config.timeoutSeconds} 秒）`);
    }
    throw new AiModelConfigError('无法连接 AI 模型，请检查 API 地址与网络');
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function testAiModelConnection(
  config: AiModelConnectionConfig = loadAiModelConnection(),
): Promise<string> {
  const error = validateAiModelConnection(config);
  if (error) {
    throw new AiModelConfigError(error);
  }

  return requestChatCompletion(
    config,
    [
      {
        role: 'user',
        content: '请回复 OK，表示 Pipe AI 模型连接正常。',
      },
    ],
    16,
  );
}

export async function chatWithAiModel(
  messages: AiChatMessage[],
  options?: { maxTokens?: number; config?: AiModelConnectionConfig },
): Promise<string> {
  const config = options?.config ?? ensureAiModelConfigured();
  return requestChatCompletion(config, messages, options?.maxTokens);
}

interface EmbeddingResponse {
  data?: unknown[];
  error?: {
    message?: string;
  };
}

/** 调用嵌入接口（仅用合成探针文本，绝不发送业务数据） */
async function requestEmbedding(
  config: AiModelConnectionConfig,
  input: string[],
): Promise<void> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), config.timeoutSeconds * 1000);

  try {
    const response = await fetch(config.apiUrl.trim(), {
      method: 'POST',
      headers: buildHeaders(config),
      body: JSON.stringify({ model: config.modelName.trim(), input }),
      signal: controller.signal,
    });

    const payload = (await response.json()) as EmbeddingResponse;
    if (!response.ok) {
      throw new AiModelConfigError(payload.error?.message ?? `嵌入模型请求失败（HTTP ${response.status}）`);
    }
    if (!Array.isArray(payload.data) || payload.data.length === 0) {
      throw new AiModelConfigError('嵌入模型未返回有效向量');
    }
  } catch (error) {
    if (error instanceof AiModelConfigError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new AiModelConfigError(`嵌入模型请求超时（${config.timeoutSeconds} 秒）`);
    }
    throw new AiModelConfigError('无法连接嵌入模型，请检查 API 地址与网络');
  } finally {
    window.clearTimeout(timeout);
  }
}

/** 测试嵌入模型连接（与对话模型测试区分，仅用合成探针） */
export async function testEmbeddingModelConnection(
  config: AiModelConnectionConfig = loadAiModelConnection(),
): Promise<string> {
  const error = validateAiModelConnection(config);
  if (error) {
    throw new AiModelConfigError(error);
  }

  await requestEmbedding(config, ['Pipe AI 嵌入模型连接测试']);
  return '连接测试成功，嵌入模型响应正常';
}

export async function invokePipeAiModel(
  userPrompt: string,
  systemPrompt: string,
  options?: { maxTokens?: number },
): Promise<string> {
  return chatWithAiModel(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    options,
  );
}

export const PIPE_AI_SYSTEM_PROMPT =
  '你是 Gitee Pipe 平台的 DevOps AI 助手，负责流水线编排、插件开发、运行触发与故障排查。回答应简洁、专业，使用中文。';
