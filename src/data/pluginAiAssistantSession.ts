import type { PluginDevConfig } from '../data/mockPluginDevConfig';
import type { AiModifyDiffReport } from '../utils/aiModifyDiffReport';
import type { AiPluginBlueprint } from '../utils/aiPluginGenerator';

export type AssistantMessage =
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
        | 'create-identifier-confirm'
        | 'create-preview';
      content: string;
      steps?: string[];
      changes?: string[];
      diffReport?: AiModifyDiffReport;
      pendingBlueprint?: AiPluginBlueprint;
      previewBlueprint?: AiPluginBlueprint;
    };

export interface PluginAiAssistantSession {
  messages: AssistantMessage[];
  draft: string;
}

function uid() {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function buildAssistantWelcomeMessage(config: PluginDevConfig): AssistantMessage {
  return {
    id: uid(),
    role: 'assistant',
    kind: 'welcome',
    content: `您好，我是插件 AI 助手。当前版本共有 ${config.configComponents.length} 个表单字段、${config.steps.length} 个执行步骤、${config.resultComponents.length} 个结果组件。请描述您希望调整的内容，我会分析配置并完成修改，修改将直接同步到插件开发页。`,
  };
}

export function createAssistantSessionForCreate(): PluginAiAssistantSession {
  return {
    messages: [
      {
        id: uid(),
        role: 'assistant',
        kind: 'welcome',
        content:
          '您好，我是插件 AI 助手。请用自然语言描述您想创建的插件，例如需要的表单字段、执行步骤与结果展示。生成完成后配置会自动应用到开发页，您也可以继续对话微调。',
      },
    ],
    draft: '',
  };
}

export function createAssistantSession(config: PluginDevConfig): PluginAiAssistantSession {
  return {
    messages: [buildAssistantWelcomeMessage(config)],
    draft: '',
  };
}

export function createMessageId() {
  return uid();
}
