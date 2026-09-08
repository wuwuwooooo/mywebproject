import type { PipelineItem } from './mockPipelines';
import type { PluginItem } from './mockPlugins';
import type { PipelineRunIntent } from '../utils/aiPipelineRunIntentAnalyzer';
import type { PipelineRunProgressItem, PipelineRunResult } from '../utils/aiPipelineRunSimulator';
import type { AiTroubleshootAnalysis } from '../utils/aiPipelineRunTroubleshooter';
import type { AiFixPlan } from '../utils/aiFixBridge';
import type { PipelineRunConfig } from '../utils/pipelineRunConfig';
import type { AiPipelineBlueprint } from '../utils/aiPipelineGenerator';
import type { AiPluginBlueprint } from '../utils/aiPluginGenerator';
import { AI_PROMPT_EXAMPLES } from '../utils/aiPluginGenerator';
import type {
  PipeAiCollectedSlots,
  PipelineCreateDraft,
  SlotQuestion,
} from '../utils/pipeAiFollowUpEngine';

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
        | 'diagnosis-enter'
        | 'fix-offer'
        | 'fix-diagnosis'
        | 'rerun-offer'
        | 'pipeline-create-preview'
        | 'pipeline-modify-preview'
        | 'pipeline-group-select'
        | 'slot-follow-up'
        | 'intent-clarify'
        | 'plugin-identifier-confirm'
        | 'plugin-create-preview'
        /** 确认/应用保存成功后的位置告知气泡 */
        | 'create-saved';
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
      runProgressItems?: PipelineRunProgressItem[];
      runDetailUrl?: string;
      runNumberPreview?: number;
      troubleshoot?: AiTroubleshootAnalysis;
      /** 结构化修复方案（fix-offer / fix-diagnosis 消息携带，用于渲染可操作修复卡片） */
      fixPlan?: AiFixPlan;
      configConfirmed?: boolean;
      awaitingFixOffer?: boolean;
      awaitingRerunOffer?: boolean;
      awaitingPipelineSelection?: boolean;
      awaitingGroupSelection?: boolean;
      awaitingIntentClarify?: boolean;
      awaitingSlotFollowUp?: boolean;
      /** 创建草稿：确认后才真实保存 */
      awaitingCreateConfirm?: boolean;
      /** 修改已有流水线：应用后才保存为新版本 */
      awaitingApplyConfirm?: boolean;
      pendingCreatePrompt?: string;
      pendingGroupId?: string;
      pendingGroupName?: string;
      basePipelineId?: string;
      basePipelineVersion?: string;
      nextPipelineVersion?: string;
      modifyChanges?: string[];
      /** 修改前 YAML，用于预览高亮 */
      baseYaml?: string;
      createDraft?: PipelineCreateDraft;
      followUpQuestions?: SlotQuestion[];
      followUpKind?: 'pipeline' | 'plugin';
      collectedSlots?: PipeAiCollectedSlots;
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
        content: 'Gitee Pipe 智能助手',
        welcomeLead:
          '你好，我是 Gitee Pipe 智能助手，可以用自然语言帮你完成 CI/CD 相关操作。能推断的我尽量不问，缺的信息会用选择题轻轻确认一下。',
        welcomeCapabilities: [
          '创建流水线：构建、部署、质量、发布场景',
          '创建插件：根据能力描述生成插件配置',
          '触发运行：检索流水线、确认参数并执行',
          '智能排错：分析失败日志，给出根因与修复建议',
        ],
        welcomeHint:
          '直接说出目标即可，例如「在 Pipe项目 分组下创建一条 Java 构建流水线」或「创建一个 Maven 构建插件」。',
      },
    ],
    draft: '',
  };
}

export function createPipeProductMessageId() {
  return uid();
}
