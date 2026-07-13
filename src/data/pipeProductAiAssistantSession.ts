import type { PipelineItem } from './mockPipelines';
import type { PluginItem } from './mockPlugins';
import type { PipelineRunIntent } from '../utils/aiPipelineRunIntentAnalyzer';
import type { PipelineRunResult } from '../utils/aiPipelineRunSimulator';
import type { AiTroubleshootAnalysis } from '../utils/aiPipelineRunTroubleshooter';
import type { PipelineRunConfig } from '../utils/pipelineRunConfig';
import type { AiPipelineBlueprint } from '../utils/aiPipelineGenerator';
import type { AiPluginBlueprint } from '../utils/aiPluginGenerator';
import { AI_PROMPT_EXAMPLES } from '../utils/aiPluginGenerator';

export type PipeProductAssistantMessage =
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
        | 'error'
        | 'pipeline-candidates'
        | 'run-config'
        | 'config-updated'
        | 'run-progress'
        | 'run-success'
        | 'run-failure'
        | 'pipeline-create-preview'
        | 'pipeline-group-select'
        | 'plugin-identifier-confirm'
        | 'plugin-create-preview';
      content: string;
      welcomeLead?: string;
      welcomeCapabilities?: string[];
      welcomeHint?: string;
      steps?: string[];
      intent?: PipelineRunIntent;
      candidates?: PipelineItem[];
      selectedPipeline?: PipelineItem;
      runConfig?: PipelineRunConfig;
      runResult?: PipelineRunResult;
      troubleshoot?: AiTroubleshootAnalysis;
      configConfirmed?: boolean;
      awaitingPipelineSelection?: boolean;
      awaitingGroupSelection?: boolean;
      pendingCreatePrompt?: string;
      previewBlueprint?: AiPipelineBlueprint | AiPluginBlueprint;
      pendingBlueprint?: AiPluginBlueprint;
      createdPipeline?: PipelineItem;
      createdPlugin?: PluginItem;
      createdPluginVersionId?: string;
    };

export interface PipeProductAiAssistantSession {
  messages: PipeProductAssistantMessage[];
  draft: string;
}

function uid() {
  return `pipe-ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export const PIPE_PRODUCT_AI_PROMPT_EXAMPLES = [
  '在 Pipe项目 分组下创建一条 Java 构建流水线',
  AI_PROMPT_EXAMPLES[0],
  '运行 Pipe 项目的 Java 编译构建流水线',
  '分析一下最近一次构建失败的原因',
];

export function createPipeProductAssistantSession(): PipeProductAiAssistantSession {
  return {
    messages: [
      {
        id: uid(),
        role: 'assistant',
        kind: 'welcome',
        content: 'Pipe AI',
        welcomeLead:
          '我是 Gitee Pipe 全产品智能助手，可在对话中理解你的 DevOps 意图，贯穿流水线创建、插件开发与运行调度等环节。',
        welcomeCapabilities: [
          '流水线创建：根据场景描述生成 YAML 流水线并写入列表',
          '插件创建：根据能力描述生成插件开发配置并写入插件中心',
          '触发运行：检索流水线、确认参数并执行',
          '运行诊断：分析失败日志，给出根因与修复建议',
        ],
        welcomeHint:
          '直接用自然语言说出目标即可，例如「在 Pipe项目 分组下创建一条 Java 构建流水线」或「创建一个 Maven 构建插件」。',
      },
    ],
    draft: '',
  };
}

export function createPipeProductMessageId() {
  return uid();
}
