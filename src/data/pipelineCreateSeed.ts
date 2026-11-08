/**
 * 流水线「创建方式」的入参。
 *
 * 三种入口（空白新建 / 从模板创建 / 导入配置）最终都落到同一个编排页，
 * 差别只在**进入时画布上有什么**：
 * - 空白新建：一个空阶段，0 个任务，用户从零拼；
 * - 从模板创建：模板预置的阶段与任务，用户在其上改；
 * - 导入配置：配置文件解析出的编排，且 YAML 原文一并带进来。
 *
 * 因此这里用一份 seed 把三者统一表达，避免编排页里出现三套 if 分支。
 */
import type { OrchestrationStage } from './mockPipelineOrchestration';

export type PipelineCreateKind = 'blank' | 'template' | 'import';

export interface PipelineCreateSeed {
  kind: PipelineCreateKind;
  /** 画布初始阶段 */
  stages: OrchestrationStage[];
  /** 导入方式才有：配置文件原文 */
  yamlContent?: string;
  /** 从模板创建才有：模板 ID 写入流水线高级配置，模板同步配置里据此展示模板名 */
  templateId?: string;
  /** 从模板创建才有：模板名称，进入编排页后作一次性提示 */
  templateName?: string;
}

/** 空白新建：一个空阶段，让画布上有可落任务的位置，但不预置任何任务 */
export function createBlankSeed(): PipelineCreateSeed {
  return {
    kind: 'blank',
    stages: [
      {
        id: 'stage-1',
        name: '阶段 1',
        mode: 'serial',
        tasks: [],
      },
    ],
  };
}
