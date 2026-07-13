import type { PluginRuntime } from '../data/mockPlugins';
import type {
  PluginBackendStep,
  PluginDevConfig,
  PluginFormComponent,
} from '../data/mockPluginDevConfig';
import {
  analyzePrompt,
  buildFormComponentsFromPrompt,
  buildResultComponentsFromAnalysis,
  buildStepsFromPrompt,
  extractFieldRulesFromPrompt,
} from './aiPromptAnalyzer';
import {
  blueprintToDevConfig,
  generatePluginBlueprint,
  type AiPluginBlueprint,
} from './aiPluginGenerator';

export interface AiModifyResult {
  ok: boolean;
  error?: string;
  summary: string;
  changes: string[];
  config: PluginDevConfig;
}

const MODIFY_STEPS = [
  '正在理解您的修改意图…',
  '正在分析当前插件配置…',
  '正在调整表单组件与执行步骤…',
  '正在更新结果展示与环境配置…',
  '修改完成，请确认变更预览',
];

export const AI_MODIFY_EXAMPLES = [
  '增加超时时间和访问凭证字段',
  '删除请求体字段',
  '修改执行步骤，改为调用 HTTP 接口',
  '启用回调解析',
  '将运行环境切换为 K8s',
  '在结果页增加执行状态和测试报告展示',
];

const MAX_MODIFY_SUGGESTIONS = 6;

function hasField(names: Set<string>, ...keys: string[]): boolean {
  return keys.some((k) => names.has(k));
}

function hasResultField(components: PluginFormComponent[], ...names: string[]): boolean {
  return components.some((c) => names.includes(c.name));
}

function hasRemovableExtraField(config: PluginDevConfig): boolean {
  return config.configComponents.some(
    (c) => c.name === 'extra_notes' || c.label.includes('附加说明'),
  );
}

/** 根据当前 DevConfig 分析缺口，生成可执行的 AI 修改建议（用作弹窗内置示例） */
export function getAiModifySuggestions(config: PluginDevConfig): string[] {
  const suggestions: string[] = [];
  const fieldNames = new Set(config.configComponents.map((c) => c.name));
  const customSteps = config.steps.filter((s) => s.type === 'custom');
  const stepCmd = customSteps.map((s) => s.command).join('\n');

  const isHttpLike =
    hasField(fieldNames, 'request_url', 'platform_api_url') ||
    /http|api|接口|请求/.test(stepCmd);
  const isTestSuite = hasField(fieldNames, 'test_suite_id', 'test_suite_name');
  const isNotify = hasField(fieldNames, 'webhook_url', 'message_content');
  const isGenericSkeleton =
    hasField(fieldNames, 'input_param') && config.configComponents.length <= 2;

  if (isGenericSkeleton) {
    suggestions.push('增加具体业务表单字段，替换通用输入参数');
  }

  if (isHttpLike) {
    if (!hasField(fieldNames, 'timeout')) {
      suggestions.push('增加超时时间字段');
    }
    if (!hasField(fieldNames, 'api_token')) {
      suggestions.push('增加访问凭证字段');
    }
    if (!/http|HTTP|post|get|请求/.test(stepCmd)) {
      suggestions.push('修改执行步骤，改为调用 HTTP 接口');
    }
  }

  if (isTestSuite || (isHttpLike && hasField(fieldNames, 'platform_api_url'))) {
    if (!hasResultField(config.resultComponents, 'execution_status', 'execution_id', 'test_report')) {
      suggestions.push('在结果页增加执行状态和测试报告展示');
    }
  }

  if (isNotify && !hasField(fieldNames, 'webhook_url')) {
    suggestions.push('增加 Webhook 地址字段');
  }

  if (!config.callbackEnabled && (isTestSuite || isHttpLike)) {
    suggestions.push('启用回调解析');
  }

  if (config.runtime === 'serverless' && (isHttpLike || hasField(fieldNames, 'build_command'))) {
    suggestions.push('将运行环境切换为 K8s');
  }

  if (config.configComponents.length > 3 && hasRemovableExtraField(config)) {
    suggestions.push('删除附加说明字段');
  }

  if (customSteps.some((s) => /TODO|待完善|模拟/.test(s.command))) {
    suggestions.push('完善执行步骤中的接口调用逻辑');
  }

  if (config.configComponents.length === 0) {
    suggestions.push('增加输入参数字段');
  }

  if (config.resultComponents.length <= 2 && config.configComponents.length > 0) {
    suggestions.push('在结果页增加更多结果展示组件');
  }

  // 去重并限制数量
  const unique = [...new Set(suggestions)];
  if (unique.length >= MAX_MODIFY_SUGGESTIONS) {
    return unique.slice(0, MAX_MODIFY_SUGGESTIONS);
  }

  // 不足时用通用示例补齐（排除与已有建议语义重复的）
  for (const example of AI_MODIFY_EXAMPLES) {
    if (unique.length >= MAX_MODIFY_SUGGESTIONS) break;
    const duplicate = unique.some(
      (s) => s.includes(example.slice(0, 6)) || example.includes(s.slice(0, 6)),
    );
    if (!duplicate) unique.push(example);
  }

  return unique.slice(0, MAX_MODIFY_SUGGESTIONS);
}

export function getAiModifySteps(): string[] {
  return [...MODIFY_STEPS];
}

function uid(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function cloneConfig(config: PluginDevConfig): PluginDevConfig {
  return {
    ...config,
    configComponents: config.configComponents.map((c) => ({ ...c })),
    resultComponents: config.resultComponents.map((c) => ({ ...c })),
    resultTabs: config.resultTabs.map((t) => ({ ...t })),
    steps: config.steps.map((s) => ({ ...s })),
    k8sConfig: {
      ...config.k8sConfig,
      architectures: [...config.k8sConfig.architectures],
      resourceSpecs: config.k8sConfig.resourceSpecs.map((s) => ({ ...s })),
    },
    hostConfig: { ...config.hostConfig },
  };
}

function normalize(prompt: string): string {
  return prompt.toLowerCase().replace(/\s+/g, ' ');
}

function inferRuntimeChange(prompt: string): PluginRuntime | null {
  const p = normalize(prompt);
  if (/serverless|函数计算|无服务器/.test(p)) return 'serverless';
  if (/k8s|kubernetes|容器|k8s环境/.test(p)) return 'k8s';
  if (/主机|host|物理机|kubectl/.test(p)) return 'host';
  return null;
}

function wantsFullRegenerate(prompt: string): boolean {
  const p = normalize(prompt);
  return /重新生成|整体改成|全部改成|完全改成|重置配置/.test(p);
}

function wantsStepUpdate(prompt: string): boolean {
  const p = normalize(prompt);
  return /步骤|脚本|groovy|shell|执行逻辑|调用.*接口|改为.*调用/.test(p);
}

function wantsResultUpdate(prompt: string): boolean {
  const p = normalize(prompt);
  return /结果|展示|报告|输出/.test(p) && /添加|增加|新增|展示|更新|修改/.test(p);
}

function wantsRemove(prompt: string): boolean {
  return /删除|去掉|移除|去除/.test(normalize(prompt));
}

function wantsAdd(prompt: string): boolean {
  return /添加|增加|新增|补充|加上/.test(normalize(prompt));
}

function findComponentsToRemove(
  prompt: string,
  components: PluginFormComponent[],
): string[] {
  const names = new Set<string>();
  const p = normalize(prompt);
  if (!wantsRemove(prompt)) return [];

  const explicit = prompt.match(/(?:删除|去掉|移除|去除)\s*([^，,。；;\n]+)/i);
  if (explicit?.[1]) {
    const parts = explicit[1].split(/[、,，和与及\s]+/).map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      for (const comp of components) {
        if (comp.label.includes(part) || part.includes(comp.label) || comp.name.includes(part)) {
          names.add(comp.name);
        }
      }
      const rules = extractFieldRulesFromPrompt(part);
      rules.forEach((r) => names.add(r.name));
    }
  }

  for (const comp of components) {
    if (p.includes(comp.label.toLowerCase()) || p.includes(comp.name.toLowerCase())) {
      names.add(comp.name);
    }
  }

  return [...names];
}

function mergeFormComponents(
  existing: PluginFormComponent[],
  incoming: PluginFormComponent[],
): PluginFormComponent[] {
  const seen = new Set(existing.map((c) => c.name));
  const merged = existing.map((c) => ({ ...c }));
  for (const field of incoming) {
    if (seen.has(field.name)) continue;
    seen.add(field.name);
    merged.push({ ...field, id: uid('cmp') });
  }
  return merged;
}

function mergeResultComponents(
  existing: PluginFormComponent[],
  incoming: PluginFormComponent[],
): PluginFormComponent[] {
  const builtinNames = new Set(existing.filter((c) => c.type === 'title').map((c) => c.name));
  const seen = new Set(existing.map((c) => c.name));
  const merged = existing.map((c) => ({ ...c }));
  for (const item of incoming) {
    if (seen.has(item.name)) continue;
    if (item.type === 'title' && [...builtinNames].some((n) => merged.some((m) => m.name === n))) {
      continue;
    }
    seen.add(item.name);
    merged.push({ ...item, id: uid('cmp') });
  }
  return merged;
}

function replaceCustomSteps(
  existing: PluginBackendStep[],
  newCustomSteps: PluginBackendStep[],
): PluginBackendStep[] {
  const preserved = existing.filter((s) => s.type !== 'custom');
  return [
    ...preserved,
    ...newCustomSteps.map((s) => ({ ...s, id: uid('step') })),
  ];
}

function getK8sPatch(runtime: PluginRuntime, prompt: string, analysis: ReturnType<typeof analyzePrompt>) {
  if (runtime !== 'k8s') return undefined;
  const p = normalize(prompt);
  const isNpm = /npm|node/.test(p);
  const isGradle = /gradle/.test(p);
  const isSonar = analysis.hasScan;
  const baseImage = isSonar
    ? 'sonarsource/sonar-scanner-cli:latest'
    : isNpm
      ? 'node:20-alpine'
      : isGradle
        ? 'gradle:8-jdk17'
        : 'maven:3.9-eclipse-temurin-17';
  const memory = isSonar ? 4096 : 2048;
  return {
    baseImage,
    architectures: ['amd64' as const],
    workDir: '/root/workspace',
    runUser: 'root',
    resourceSpecs: [{ id: uid('spec'), name: '默认规格', cpu: 1, memory }],
  };
}

function mergeBlueprintIntoConfig(config: PluginDevConfig, blueprint: AiPluginBlueprint): PluginDevConfig {
  const fromBlueprint = blueprintToDevConfig(config.versionId, config.version, blueprint);
  return {
    ...fromBlueprint,
    versionId: config.versionId,
    version: config.version,
    description: config.description,
  };
}

/** 基于自然语言在现有配置上增量修改（规则引擎，非 LLM） */
export function applyAiModification(prompt: string, config: PluginDevConfig): AiModifyResult {
  const trimmed = prompt.trim();
  if (trimmed.length < 4) {
    return {
      ok: false,
      error: '请至少用 4 个字描述需要修改的内容',
      summary: '',
      changes: [],
      config,
    };
  }

  const changes: string[] = [];
  let next = cloneConfig(config);

  if (wantsFullRegenerate(trimmed)) {
    const blueprint = generatePluginBlueprint(trimmed);
    next = mergeBlueprintIntoConfig(config, blueprint);
    return {
      ok: true,
      summary: `已根据描述重新生成插件配置：${blueprint.summary}`,
      changes: [
        `表单组件 ${next.configComponents.length} 个`,
        `执行步骤 ${next.steps.length} 个`,
        `运行环境：${next.runtime}`,
      ],
      config: next,
    };
  }

  const analysis = analyzePrompt(trimmed);

  // 运行环境
  const runtimeChange = inferRuntimeChange(trimmed);
  if (runtimeChange && runtimeChange !== next.runtime) {
    next.runtime = runtimeChange;
    changes.push(`运行环境调整为 ${runtimeChange}`);
    const k8sPatch = getK8sPatch(runtimeChange, trimmed, analysis);
    if (k8sPatch) {
      next.k8sConfig = { ...next.k8sConfig, ...k8sPatch };
      changes.push('已同步更新 K8s 环境配置');
    }
  }

  // 回调
  if (/启用.*回调|打开.*回调|开启.*回调/.test(normalize(trimmed))) {
    if (!next.callbackEnabled) {
      next.callbackEnabled = true;
      if (!next.callbackScript.trim()) {
        next.callbackScript = `# 解析回调响应
# response = JSON.parse(callbackBody)
# param.put("status", response.status)`;
      }
      changes.push('已启用回调解析');
    }
  }
  if (/关闭.*回调|禁用.*回调|取消.*回调/.test(normalize(trimmed))) {
    if (next.callbackEnabled) {
      next.callbackEnabled = false;
      changes.push('已关闭回调解析');
    }
  }

  // 删除表单字段
  const removeNames = findComponentsToRemove(trimmed, next.configComponents);
  if (removeNames.length > 0) {
    const before = next.configComponents.length;
    next.configComponents = next.configComponents.filter((c) => !removeNames.includes(c.name));
    const removed = before - next.configComponents.length;
    if (removed > 0) {
      changes.push(`删除 ${removed} 个表单字段（${removeNames.join('、')}）`);
    }
  }

  // 新增表单字段
  if (wantsAdd(trimmed) || extractFieldRulesFromPrompt(trimmed).length > 0) {
    const newFields = buildFormComponentsFromPrompt(trimmed);
    const before = next.configComponents.length;
    next.configComponents = mergeFormComponents(next.configComponents, newFields);
    const added = next.configComponents.length - before;
    if (added > 0) {
      const labels = next.configComponents.slice(-added).map((c) => c.label).join('、');
      changes.push(`新增 ${added} 个表单字段（${labels}）`);
    }
  }

  // 更新步骤
  if (wantsStepUpdate(trimmed) || (changes.some((c) => c.includes('表单字段')) && analysis.promptDriven)) {
    const newSteps = buildStepsFromPrompt(trimmed, analysis, next.configComponents);
    const customCount = next.steps.filter((s) => s.type === 'custom').length;
    next.steps = replaceCustomSteps(next.steps, newSteps);
    if (newSteps.length > 0) {
      changes.push(
        `更新执行步骤为「${newSteps.map((s) => s.name).join('、')}」（替换 ${customCount} 个自定义步骤）`,
      );
    }
  }

  // 更新结果展示
  if (wantsResultUpdate(trimmed)) {
    const newResults = buildResultComponentsFromAnalysis(analysis, next.configComponents);
    const before = next.resultComponents.length;
    next.resultComponents = mergeResultComponents(next.resultComponents, newResults);
    const added = next.resultComponents.length - before;
    if (added > 0) {
      changes.push(`结果展示新增 ${added} 个组件`);
    }
  }

  // 版本描述追加修改记录
  if (changes.length > 0) {
    const note = trimmed.slice(0, 40);
    next.description = next.description
      ? `${next.description}；AI 修改：${note}`
      : `AI 修改：${note}`;
    if (next.description.length > 200) {
      next.description = next.description.slice(0, 200);
    }
  }

  if (changes.length === 0) {
    return {
      ok: false,
      error: '未能识别修改意图，请尝试更具体的描述，例如「增加超时字段」或「修改步骤为 HTTP 调用」',
      summary: '',
      changes: [],
      config,
    };
  }

  const summary = `共应用 ${changes.length} 项修改：${changes.join('；')}。`;

  return {
    ok: true,
    summary,
    changes,
    config: next,
  };
}

export async function applyAiModificationAsync(
  prompt: string,
  config: PluginDevConfig,
  onStep?: (stepIndex: number, message: string) => void,
): Promise<AiModifyResult> {
  const steps = getAiModifySteps();
  for (let i = 0; i < steps.length - 1; i += 1) {
    onStep?.(i, steps[i]);
    await new Promise((r) => setTimeout(r, 350 + Math.random() * 250));
  }
  onStep?.(steps.length - 1, steps[steps.length - 1]);
  await new Promise((r) => setTimeout(r, 250));
  return applyAiModification(prompt, config);
}
