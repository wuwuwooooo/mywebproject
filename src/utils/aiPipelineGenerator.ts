import { stringify } from 'yaml';
import type { CodeProject } from '../data/mockCodeProjects';
import { CODE_PROJECT_TYPE_LABELS } from '../data/mockCodeProjects';
import { DEFAULT_SOURCE_ENDPOINT } from '../data/pipelineYamlSyntax';
import { analyzePipelineWithProject } from './codeProjectPipelinePlanner';
import { formatPipelineYaml } from './pipelineYamlUtils';
import { validatePipelineYaml } from './pipelineYamlValidator';
import { invokePipeAiModel, PIPE_AI_SYSTEM_PROMPT } from './aiModelClient';
import { ensureAiModelConfigured, formatAiModelConfigError } from './aiModelStore';
import {
  analyzePipelinePrompt,
  type PipelinePromptAnalysis,
  type PipelineScenario,
} from './aiPipelinePromptAnalyzer';
import { buildPipelineVariables } from './pipelineYamlVariables';
import {
  orderPipelineStages,
  type StageRecord,
} from './pipelineStageOrchestration';
import {
  buildStagesFromTasks,
  planPipelineTasks,
} from './aiPipelineTaskPlanner';

export interface AiPipelineBlueprint {
  pipelineName: string;
  yamlContent: string;
  summary: string;
  suggestions: string[];
  scenario: PipelineScenario;
  validationPassed: boolean;
  fallbackTaskCount?: number;
  codeProjectId?: string;
  codeProjectName?: string;
  codeProjectType?: string;
}

const GENERATION_STEPS_BASE = [
  '正在理解您的流水线需求…',
  '正在匹配 YAML 语法规则与插件能力…',
  '正在生成 sources、variables 与 stages…',
  '正在编排阶段任务与插件参数…',
  '正在执行语法与结构校验…',
  '生成完成，请预览 YAML 配置',
];

const GENERATION_STEP_PROJECT_DETECT = '正在识别所选代码库工程类型…';

export const AI_PIPELINE_PROMPT_EXAMPLES = [
  '创建一条 Java 构建流水线：代码提交后触发，使用 JDK 17 编译打包，运行单元测试，生成 JAR 包并上传到制品库。',
  '创建一条持续部署流水线：当 dev 分支有新的合并时触发，先构建 Docker 镜像并推送到镜像仓库，然后自动部署到 staging 环境，运行冒烟测试通过后，等待人工审批再部署到 production 环境。',
  '创建一条质量门禁流水线：每次代码提交触发，运行项目的全量单元测试，收集覆盖率报告，当行覆盖率低于 80% 或新增代码覆盖率低于 90% 时标记为失败并阻断后续流程。',
  '创建一条制品晋级流水线：手动触发并选择制品版本，将指定的 Docker 镜像或 JAR 包从 snapshot 仓库晋升到 release 仓库，自动更新制品属性。',
  '创建一条集成流水线：先触发上游"构建流水线"，构建成功后并行触发"集成测试流水线"和"安全扫描流水线"，两者都通过后再触发"部署流水线"，任何环节失败则终止并发送通知给当前用户。',
  '创建一条安全扫描流水线：每天凌晨 2 点定时触发，对项目进行 SAST 静态代码扫描和依赖组件 CVE 漏洞检测，发现高危及以上漏洞时发送通知给当前用户告警。',
];

export function getAiPipelineGenerationSteps(hasCodeProject = false): string[] {
  return hasCodeProject
    ? [GENERATION_STEP_PROJECT_DETECT, ...GENERATION_STEPS_BASE]
    : [...GENERATION_STEPS_BASE];
}

function buildSources(analysis: PipelinePromptAnalysis) {
  const source: Record<string, unknown> = {
    type: 'gitee',
    branch: analysis.branch,
    endpoint: analysis.endpoint,
  };
  if (analysis.enableAutoTrigger) {
    source.trigger = {
      enable: true,
      branch: [
        {
          pattern: analysis.branch.slice(0, 4),
          match: 'prefix',
          event: 'push',
        },
      ],
    };
  }
  return { [analysis.sourceId]: source };
}

export function buildPipelineDocument(
  analysis: PipelinePromptAnalysis,
  prompt = '',
): { doc: Record<string, unknown>; fallbackCount: number } {
  const tasks = planPipelineTasks(analysis, prompt);
  const { stages, fallbackCount } = buildStagesFromTasks(tasks, analysis);

  const doc: Record<string, unknown> = {
    pipelineName: analysis.pipelineName,
    variables: buildPipelineVariables(analysis),
    sources: buildSources(analysis),
    stages: orderPipelineStages(stages as Record<string, StageRecord>),
  };

  return { doc, fallbackCount };
}

export function documentToYaml(doc: Record<string, unknown>): string {
  let yamlContent = stringify(doc, { indent: 2, lineWidth: 0 });
  try {
    yamlContent = formatPipelineYaml(yamlContent);
  } catch {
    /* keep raw */
  }
  return yamlContent;
}

function buildSuggestions(
  analysis: PipelinePromptAnalysis,
  valid: boolean,
  fallbackCount: number,
  codeProject?: CodeProject,
): string[] {
  const tips: string[] = [];
  if (codeProject) {
    tips.push(
      `已识别代码库「${codeProject.name}」为 ${CODE_PROJECT_TYPE_LABELS[codeProject.projectType]}：${codeProject.detectHint}`,
    );
  }
  if (!valid) {
    tips.push('生成结果存在校验提示，保存前请在编辑器中调整');
  }
  if (fallbackCount > 0) {
    tips.push(
      `共 ${fallbackCount} 个任务暂无专用插件，已使用主机命令执行（HOST_SCRIPT）编写脚本实现`,
    );
    tips.push('请将 HOST_SCRIPT 任务的 resourceId 替换为实际可用手主机的唯一标识，并按需调整 command');
  }
  tips.push('可在「流程编排」中继续编辑 YAML，或通过插件面板插入任务');
  tips.push('阶段按 扫描 → 构建 → 测试 → 镜像 → 部署 顺序编排；dependsOn 仅用于同阶段内任务串行');
  if (analysis.endpoint === DEFAULT_SOURCE_ENDPOINT && !codeProject) {
    tips.push('请将 sources 中的 endpoint 替换为实际代码仓库地址');
  }
  if (analysis.scenario === 'host_script' || fallbackCount > 0) {
    tips.push('命令执行任务默认使用占位主机，创建后请替换 resourceId');
  }
  if (analysis.scenario === 'java_build') {
    tips.push('请将 variables.ARTIFACT_REPO 替换为实际制品库名称');
  }
  if (
    codeProject &&
    (analysis.scenario === 'full_cicd' ||
      analysis.scenario === 'npm_full_cicd' ||
      analysis.scenario === 'docker_cicd')
  ) {
    tips.push('集成流水线已按工程类型预置构建与部署阶段，可在编排页按需增删任务');
  }
  return tips;
}

export interface GeneratePipelineOptions {
  codeProject?: CodeProject;
  codeProjectBranch?: string;
}

function resolveAnalysis(
  prompt: string,
  codeProject?: CodeProject,
  codeProjectBranch?: string,
): PipelinePromptAnalysis {
  if (codeProject) {
    return analyzePipelineWithProject(prompt, codeProject, codeProjectBranch);
  }
  return analyzePipelinePrompt(prompt);
}

export function generatePipelineBlueprint(
  prompt: string,
  options: GeneratePipelineOptions = {},
): AiPipelineBlueprint {
  const { codeProject, codeProjectBranch } = options;
  const analysis = resolveAnalysis(prompt, codeProject, codeProjectBranch);
  const { doc, fallbackCount } = buildPipelineDocument(analysis, prompt);
  const yamlContent = documentToYaml(doc);

  const errors = validatePipelineYaml(yamlContent);
  const validationPassed = errors.length === 0;

  const stageCount = Object.keys((doc.stages as object) ?? {}).length;
  const variableCount = Object.keys((doc.variables as object) ?? {}).length;
  const projectPrefix = codeProject
    ? `已识别 ${CODE_PROJECT_TYPE_LABELS[codeProject.projectType]}（${codeProject.name}），`
    : '';
  const summary = `${projectPrefix}已根据描述生成「${analysis.pipelineName}」：${analysis.summary}，共 ${stageCount} 个阶段、${variableCount} 个全局参数。${
    validationPassed ? '已通过 YAML 结构校验。' : `存在 ${errors.length} 处待调整项。`
  }${fallbackCount > 0 ? `（${fallbackCount} 个任务使用命令执行实现）` : ''}`;

  return {
    pipelineName: analysis.pipelineName,
    yamlContent,
    summary,
    suggestions: buildSuggestions(analysis, validationPassed, fallbackCount, codeProject),
    scenario: analysis.scenario,
    validationPassed,
    fallbackTaskCount: fallbackCount,
    codeProjectId: codeProject?.id,
    codeProjectName: codeProject?.name,
    codeProjectType: codeProject ? CODE_PROJECT_TYPE_LABELS[codeProject.projectType] : undefined,
  };
}

export async function generatePipelineBlueprintAsync(
  prompt: string,
  onStep?: (stepIndex: number, message: string) => void,
  options: GeneratePipelineOptions = {},
): Promise<AiPipelineBlueprint> {
  ensureAiModelConfigured();
  const steps = getAiPipelineGenerationSteps(Boolean(options.codeProject));
  for (let i = 0; i < steps.length - 1; i += 1) {
    onStep?.(i, steps[i]);
    await new Promise((r) => setTimeout(r, 350 + Math.random() * 250));
  }
  onStep?.(steps.length - 1, steps[steps.length - 1]);
  await new Promise((r) => setTimeout(r, 280));

  const blueprint = generatePipelineBlueprint(prompt, options);

  try {
    const aiSummary = await invokePipeAiModel(
      `用户需求：${prompt.trim()}\n\n请用 1～2 句话概括这条流水线的建设目标，不要输出 YAML。`,
      `${PIPE_AI_SYSTEM_PROMPT}\n你正在协助生成 CI/CD 流水线，请聚焦阶段目标与触发方式。`,
      { maxTokens: 180 },
    );
    return {
      ...blueprint,
      summary: `${aiSummary}\n\n${blueprint.summary}`,
    };
  } catch (error) {
    throw new Error(formatAiModelConfigError(error));
  }
}
