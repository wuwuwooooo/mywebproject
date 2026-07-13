import type { AiPipelineBlueprint } from '../utils/aiPipelineGenerator';

export type PipelineAssistantMessage =
  | {
      id: string;
      role: 'user';
      content: string;
    }
  | {
      id: string;
      role: 'assistant';
      kind:
        | 'welcome'
        | 'working'
        | 'success'
        | 'error'
        | 'create-preview';
      content: string;
      steps?: string[];
      changes?: string[];
      previewBlueprint?: AiPipelineBlueprint;
      previewYaml?: string;
      baseYaml?: string;
      validationWarnings?: number;
    };

export interface PipelineAiAssistantSession {
  messages: PipelineAssistantMessage[];
  draft: string;
  selectedProjectId?: string;
  selectedProjectBranch?: string;
}

function uid() {
  return `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createPipelineAssistantSessionForCreate(): PipelineAiAssistantSession {
  return {
    messages: [
      {
        id: uid(),
        role: 'assistant',
        kind: 'welcome',
        content:
          '您好，我是流水线 AI 助手。请描述流水线场景（至少 8 个字），也可选择代码库工程与分支（系统将自动识别工程类型）。生成完成后 YAML 将自动应用到编排页，您也可以继续对话微调。',
      },
    ],
    draft: '',
    selectedProjectId: undefined,
  };
}

export function buildPipelineAssistantWelcomeMessage(yamlText: string): PipelineAssistantMessage {
  const stages = yamlText.includes('stages:') ? '已配置' : '待编排';
  return {
    id: uid(),
    role: 'assistant',
    kind: 'welcome',
    content: `您好，我是流水线 AI 助手。当前流水线流程编排${stages}。请描述您希望调整的内容，修改将直接同步到 YAML 编排页。`,
  };
}

export function createPipelineAssistantSession(yamlText: string): PipelineAiAssistantSession {
  return {
    messages: [buildPipelineAssistantWelcomeMessage(yamlText)],
    draft: '',
  };
}

export function createPipelineMessageId() {
  return uid();
}
