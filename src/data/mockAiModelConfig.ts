/**
 * AI 模型配置数据模型
 *
 * 设计背景：面向银行/证券等私有化部署客户，部署后由客户自行配置模型与密钥。
 * 协议约束：仅支持 OpenAI 兼容协议族——对话/生成模型走 /v1/chat/completions，
 * 嵌入模型走 /v1/embeddings。不暴露"接口提供商"下拉。
 * 凭证策略：一套共享接入凭证（地址 + Key），对话模型与嵌入模型共同使用，不可拆分。
 * 安全约束：API Key 不在浏览器落明文，由平台后端加密存储；前端只持会话级密钥与"已配置"标记。
 */

/** 解析后的连接配置（供 aiModelClient 与 ensure* 调用方使用，apiUrl 为完整端点） */
export interface AiModelConnectionConfig {
  apiUrl: string;
  apiKey: string;
  modelName: string;
  maxTokens: number;
  temperature: number;
  timeoutSeconds: number;
}

/** 共享接入凭证（不含密钥明文，keyConfigured 为"后端已加密存储"的模拟标记） */
export interface AiModelCredentialState {
  baseUrl: string;
  keyConfigured: boolean;
  timeoutSeconds: number;
}

/** 对话/生成模型配置 */
export interface ChatModelState {
  modelName: string;
  maxTokens: number;
  temperature: number;
}

/** 嵌入模型配置（与对话模型共用共享接入凭证，仅保留模型名称） */
export interface EmbeddingModelState {
  modelName: string;
}

/** 完整 AI 模型配置状态 */
export interface AiModelConfigState {
  credential: AiModelCredentialState;
  chat: ChatModelState;
  embedding: EmbeddingModelState;
}

export const DEFAULT_AI_MODEL_CONFIG: AiModelConfigState = {
  credential: {
    baseUrl: '',
    keyConfigured: false,
    timeoutSeconds: 30,
  },
  chat: {
    modelName: 'gpt-4o',
    maxTokens: 4096,
    temperature: 0.3,
  },
  embedding: {
    modelName: 'text-embedding-3-small',
  },
};

export function cloneAiModelConfig(config: AiModelConfigState): AiModelConfigState {
  return JSON.parse(JSON.stringify(config)) as AiModelConfigState;
}
