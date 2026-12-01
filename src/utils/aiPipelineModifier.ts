import { parse } from 'yaml';
import {
  analyzePipelinePrompt,
  type PipelineScenario,
} from './aiPipelinePromptAnalyzer';
import {
  buildPipelineDocument,
  documentToYaml,
  generatePipelineBlueprint,
} from './aiPipelineGenerator';
import { formatPipelineYaml, type ParsedPipelineYaml } from './pipelineYamlUtils';
import { validatePipelineYaml } from './pipelineYamlValidator';
import {
  buildPipelineVariables,
  mergePipelineVariables,
  setPipelineVariable,
} from './pipelineYamlVariables';
import {
  describeStageOrder,
  mergeStagesOrdered,
  type StageRecord,
} from './pipelineStageOrchestration';

export interface AiPipelineModifyResult {
  ok: boolean;
  error?: string;
  summary: string;
  changes: string[];
  yamlContent: string;
  validationPassed: boolean;
}

const MODIFY_STEPS = [
  '正在理解您的修改意图…',
  '正在分析当前 YAML 流水线配置…',
  '正在按语法规则调整 stages、jobs 与 sources…',
  '正在执行结构校验…',
  '修改完成，请确认变更预览',
];

export const AI_PIPELINE_MODIFY_EXAMPLES = [
  '添加代码扫描阶段，包含 Java 扫描任务',
  '在现有流水线后增加 K8s 部署阶段',
  '将代码源分支改为 develop',
  '开启代码提交自动触发',
  '把 JDK 版本改为 17',
  '添加全局参数 DEPLOY_ENV，值为 test',
];

function normalize(prompt: string): string {
  return prompt.toLowerCase().replace(/\s+/g, ' ');
}

function parseDoc(yamlText: string): ParsedPipelineYaml | null {
  try {
    return parse(yamlText) as ParsedPipelineYaml;
  } catch {
    return null;
  }
}

function stageCount(doc: ParsedPipelineYaml | null): number {
  if (!doc?.stages || typeof doc.stages !== 'object') return 0;
  return Object.keys(doc.stages).length;
}

function hasStage(doc: ParsedPipelineYaml | null, ...keys: string[]): boolean {
  if (!doc?.stages) return false;
  return keys.some((k) => k in doc.stages!);
}

function hasTrigger(doc: ParsedPipelineYaml | null): boolean {
  if (!doc?.sources) return false;
  return Object.values(doc.sources).some(
    (s) => s && typeof s === 'object' && (s as { trigger?: { enable?: boolean } }).trigger?.enable,
  );
}

/** 根据当前 YAML 生成可执行的修改建议 */
export function getAiPipelineModifySuggestions(yamlText: string): string[] {
  const doc = parseDoc(yamlText);
  const suggestions: string[] = [];

  if (stageCount(doc) === 0) {
    suggestions.push('添加 Maven 构建阶段');
  }
  if (!hasStage(doc, 'scan', 'stage_scan')) {
    suggestions.push('添加代码扫描阶段，包含 Java 扫描任务');
  }
  if (hasStage(doc, 'compile', 'build', 'stage1') && !hasStage(doc, 'deploy', 'image')) {
    suggestions.push('在现有流水线后增加 Docker 镜像构建阶段');
    suggestions.push('在现有流水线后增加 K8s 部署阶段');
  }
  if (!hasTrigger(doc)) {
    suggestions.push('开启代码提交自动触发');
  }
  if (!doc?.variables || Object.keys(doc.variables).length === 0) {
    suggestions.push('添加全局参数 DEPLOY_ENV，值为 test');
  }

  const merged = [...suggestions, ...AI_PIPELINE_MODIFY_EXAMPLES];
  return [...new Set(merged)].slice(0, 6);
}

function wantsFullRegenerate(prompt: string): boolean {
  return /重新生成|覆盖|从头|全新|替换整个/.test(normalize(prompt));
}

function wantsAddStage(prompt: string): boolean {
  return /添加|增加|新增|补充|加上/.test(normalize(prompt)) && /阶段|stage/.test(normalize(prompt));
}

function wantsChangeBranch(prompt: string): boolean {
  return /分支|branch/.test(normalize(prompt)) && /改|换|调整|设为|设置为/.test(normalize(prompt));
}

function wantsRename(prompt: string): boolean {
  return /重命名|改名为|名称改|流水线名/.test(normalize(prompt));
}

function wantsEnableTrigger(prompt: string): boolean {
  return /自动触发|webhook|代码提交|push.*触发|开启.*触发/.test(normalize(prompt));
}

function wantsUpdateJdk(prompt: string): boolean {
  return /jdk|java\s*\d/i.test(prompt);
}

function wantsAddVariable(prompt: string): boolean {
  return /全局参数|variables|变量/.test(normalize(prompt)) && /添加|增加|新增/.test(normalize(prompt));
}

function extractVariableFromPrompt(prompt: string): { key: string; value: string | number | boolean } | null {
  const m = prompt.match(/(?:参数|变量)\s*([A-Z_][A-Z0-9_]*)\s*(?:为|是|[:：=])\s*([^\s，,。]+)/i);
  if (m) return { key: m[1], value: m[2] };
  const m2 = prompt.match(/([A-Z_][A-Z0-9_]*)\s*[:：=]\s*([^\s，,。]+)/);
  if (m2) return { key: m2[1], value: m2[2] };
  return null;
}

function updateMavenJdk(doc: ParsedPipelineYaml, jdk: string): string[] {
  const changes: string[] = [`已更新 variables.JDK_VERSION 为 ${jdk}`];
  doc.variables = setPipelineVariable(doc.variables, 'JDK_VERSION', jdk);
  if (!doc.stages) return changes;

  for (const stage of Object.values(doc.stages)) {
    const jobs = stage?.jobs ?? {};
    for (const job of Object.values(jobs)) {
      if (job && typeof job === 'object' && 'jdkVersion' in job) {
        const current = String((job as { jdkVersion: string }).jdkVersion);
        if (!current.includes('${')) {
          (job as { jdkVersion: string }).jdkVersion = jdk;
          changes.push('已同步更新任务中的 jdkVersion 字面量');
        }
      }
    }
  }
  return changes;
}

function applyBranchChange(doc: ParsedPipelineYaml, branch: string): string[] {
  if (!doc.sources) return [];
  for (const source of Object.values(doc.sources)) {
    if (source && typeof source === 'object') {
      (source as { branch: string }).branch = branch;
    }
  }
  return [`已将代码源分支更新为 ${branch}`];
}

function applyTrigger(doc: ParsedPipelineYaml, branch: string): string[] {
  if (!doc.sources) return [];
  for (const source of Object.values(doc.sources)) {
    if (source && typeof source === 'object') {
      const s = source as Record<string, unknown>;
      s.trigger = {
        enable: true,
        branch: [{ pattern: branch.slice(0, 4), match: 'prefix', event: 'push' }],
      };
    }
  }
  return ['已开启代码提交自动触发配置'];
}

function mergeDocumentVariables(
  doc: ParsedPipelineYaml,
  patchDoc: Record<string, unknown>,
  analysis: ReturnType<typeof analyzePipelinePrompt>,
): boolean {
  const patchVars = (patchDoc.variables as Record<string, string | number | boolean> | undefined)
    ?? buildPipelineVariables(analysis);
  const hadVariables = Boolean(doc.variables && Object.keys(doc.variables).length > 0);
  doc.variables = mergePipelineVariables(doc.variables, patchVars);
  return !hadVariables;
}

function inferAddScenario(prompt: string): PipelineScenario {
  return analyzePipelinePrompt(prompt).scenario;
}

export function applyAiPipelineModification(
  prompt: string,
  currentYaml: string,
): AiPipelineModifyResult {
  const trimmed = prompt.trim();
  if (trimmed.length < 4) {
    return {
      ok: false,
      error: '请至少用 4 个字描述需要修改的内容',
      summary: '',
      changes: [],
      yamlContent: currentYaml,
      validationPassed: false,
    };
  }

  if (wantsFullRegenerate(trimmed)) {
    const blueprint = generatePipelineBlueprint(trimmed);
    return {
      ok: true,
      summary: `已根据描述重新生成流水线：${blueprint.summary}`,
      changes: ['已重新生成完整 YAML 配置'],
      yamlContent: blueprint.yamlContent,
      validationPassed: blueprint.validationPassed,
    };
  }

  const doc = parseDoc(currentYaml);
  if (!doc) {
    return {
      ok: false,
      error: '当前 YAML 无法解析，请先修复语法错误',
      summary: '',
      changes: [],
      yamlContent: currentYaml,
      validationPassed: false,
    };
  }

  const changes: string[] = [];
  const analysis = analyzePipelinePrompt(trimmed);

  if (wantsRename(trimmed) && analysis.pipelineName) {
    doc.pipelineName = analysis.pipelineName;
    changes.push(`流水线名称已更新为「${analysis.pipelineName}」`);
  }

  if (wantsChangeBranch(trimmed)) {
    changes.push(...applyBranchChange(doc, analysis.branch));
  }

  if (wantsEnableTrigger(trimmed)) {
    changes.push(...applyTrigger(doc, analysis.branch));
  }

  if (wantsUpdateJdk(trimmed)) {
    changes.push(...updateMavenJdk(doc, analysis.jdkVersion));
  }

  if (wantsAddVariable(trimmed)) {
    const variable = extractVariableFromPrompt(trimmed);
    if (variable) {
      doc.variables = { ...(doc.variables ?? {}), [variable.key]: variable.value };
      changes.push(`已添加全局参数 ${variable.key}`);
    } else {
      doc.variables = mergePipelineVariables(doc.variables, buildPipelineVariables(analysis));
      changes.push('已补充全局参数 variables');
    }
  }

  const shouldAddStage =
    wantsAddStage(trimmed) ||
    (!wantsChangeBranch(trimmed) &&
      !wantsRename(trimmed) &&
      !wantsEnableTrigger(trimmed) &&
      !wantsUpdateJdk(trimmed) &&
      !wantsAddVariable(trimmed) &&
      /添加|增加|新增|补充|加上/.test(normalize(trimmed)));

  if (shouldAddStage) {
    const scenario = inferAddScenario(trimmed);
    const { doc: patchDoc } = buildPipelineDocument({ ...analysis, scenario }, trimmed);
    const patchStages = (patchDoc.stages ?? {}) as Record<string, unknown>;
    if (mergeDocumentVariables(doc, patchDoc, { ...analysis, scenario })) {
      changes.push('已补充全局参数 variables，任务通过 ${{参数名}} 引用');
    }
    doc.stages = mergeStagesOrdered(
      (doc.stages ?? {}) as Record<string, StageRecord>,
      patchStages as Record<string, StageRecord>,
    ) as ParsedPipelineYaml['stages'];
    const stageNames = Object.keys(patchStages).join('、');
    const orderHint = describeStageOrder((doc.stages ?? {}) as Record<string, StageRecord>);
    changes.push(`已插入阶段：${stageNames}（${analysis.summary}），当前顺序：${orderHint}`);
  }

  if (changes.length === 0) {
    const { doc: patchDoc } = buildPipelineDocument(analysis, trimmed);
    const patchStages = (patchDoc.stages ?? {}) as Record<string, unknown>;
    if (stageCount(doc) === 0) {
      doc.pipelineName = doc.pipelineName ?? analysis.pipelineName;
      doc.sources = (doc.sources ?? patchDoc.sources) as ParsedPipelineYaml['sources'];
      doc.stages = patchStages as ParsedPipelineYaml['stages'];
      mergeDocumentVariables(doc, patchDoc, analysis);
      changes.push(
        `已补充流水线基础结构、全局参数与阶段配置，顺序：${describeStageOrder(patchStages as Record<string, StageRecord>)}`,
      );
    } else {
      if (mergeDocumentVariables(doc, patchDoc, analysis)) {
        changes.push('已补充全局参数 variables');
      }
      doc.stages = mergeStagesOrdered(
        (doc.stages ?? {}) as Record<string, StageRecord>,
        patchStages as Record<string, StageRecord>,
      ) as ParsedPipelineYaml['stages'];
      changes.push(
        `已根据描述调整配置：${analysis.summary}，当前顺序：${describeStageOrder((doc.stages ?? {}) as Record<string, StageRecord>)}`,
      );
    }
  }

  let yamlContent = documentToYaml(doc as Record<string, unknown>);
  try {
    yamlContent = formatPipelineYaml(yamlContent);
  } catch {
    /* keep */
  }

  const errors = validatePipelineYaml(yamlContent);
  const validationPassed = errors.length === 0;

  return {
    ok: true,
    summary: `已完成 ${changes.length} 项调整${validationPassed ? '，YAML 结构校验通过' : `，仍有 ${errors.length} 处待手动调整`}`,
    changes,
    yamlContent,
    validationPassed,
  };
}

export async function applyAiPipelineModificationAsync(
  prompt: string,
  currentYaml: string,
  onStep?: (stepIndex: number, message: string) => void,
): Promise<AiPipelineModifyResult> {
  for (let i = 0; i < MODIFY_STEPS.length - 1; i += 1) {
    onStep?.(i, MODIFY_STEPS[i]);
    await new Promise((r) => setTimeout(r, 320 + Math.random() * 200));
  }
  onStep?.(MODIFY_STEPS.length - 1, MODIFY_STEPS[MODIFY_STEPS.length - 1]);
  await new Promise((r) => setTimeout(r, 260));
  return applyAiPipelineModification(prompt, currentYaml);
}
