import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import type { PluginRuntime } from '../data/mockPlugins';
import type {
  PluginBackendStep,
  PluginDevConfig,
  PluginFormComponent,
  PluginHostRuntimeConfig,
  PluginK8sRuntimeConfig,
  PluginResourceSpec,
  PluginResultTab,
  PluginScriptLanguage,
  PluginStepType,
} from '../data/mockPluginDevConfig';
import { DEFAULT_CANCEL_CALLBACK_CONFIG } from '../data/mockPluginDevConfig';
import type { PluginComponentType } from '../data/pluginComponentLibrary';

/** YAML 文档结构（不含 versionId） */
export interface PluginDevYamlDocument {
  version: string;
  description: string;
  runtime: PluginRuntime;
  environment: {
    k8s?: Omit<PluginK8sRuntimeConfig, 'resourceSpecs'> & {
      resourceSpecs?: Omit<PluginResourceSpec, 'id'>[];
    };
    host?: PluginHostRuntimeConfig;
  };
  form: {
    components: PluginFormComponentYaml[];
  };
  result: {
    tabs: PluginResultTab[];
    components: PluginFormComponentYaml[];
  };
  steps: PluginBackendStepYaml[];
  callback: {
    enabled: boolean;
    script: string;
  };
}

type PluginFormComponentYaml = Omit<PluginFormComponent, 'id'> & { id?: string };

type PluginBackendStepYaml = Omit<PluginBackendStep, 'id'> & { id?: string };

export type YamlParseResult =
  | { ok: true; config: PluginDevConfig }
  | { ok: false; error: string };

const RUNTIMES: PluginRuntime[] = ['k8s', 'host', 'serverless'];
const STEP_TYPES: PluginStepType[] = ['codeClone', 'artifactUpload', 'custom'];
const LANGUAGES: PluginScriptLanguage[] = ['shell', 'groovy'];

function uid(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== '') out[k] = v;
  }
  return out as Partial<T>;
}

function componentToYaml(c: PluginFormComponent): PluginFormComponentYaml {
  return stripUndefined({
    id: c.id,
    label: c.label,
    name: c.name,
    type: c.type,
    required: c.required,
    placeholder: c.placeholder,
    description: c.description,
    defaultValue: c.defaultValue,
    secret: c.secret,
    displayField: c.displayField,
    displayOperator: c.displayOperator,
    displayValue: c.displayValue,
  }) as PluginFormComponentYaml;
}

function stepToYaml(s: PluginBackendStep): PluginBackendStepYaml {
  return stripUndefined({
    id: s.id,
    type: s.type,
    name: s.name,
    description: s.description,
    packageFile: s.packageFile,
    language: s.language,
    command: s.command,
  }) as PluginBackendStepYaml;
}

export function configToYamlDocument(config: PluginDevConfig): PluginDevYamlDocument {
  const version = config.version.startsWith('v') ? config.version : `v${config.version}`;
  return {
    version,
    description: config.description,
    runtime: config.runtime,
    environment: {
      k8s: {
        cluster: config.k8sConfig.cluster,
        baseImage: config.k8sConfig.baseImage,
        architectures: [...config.k8sConfig.architectures],
        workDir: config.k8sConfig.workDir,
        runUser: config.k8sConfig.runUser,
        resourceSpecs: config.k8sConfig.resourceSpecs.map(({ name, cpu, memory }) => ({
          name,
          cpu,
          memory,
        })),
      },
      host: { ...config.hostConfig },
    },
    form: {
      components: config.configComponents.map(componentToYaml),
    },
    result: {
      tabs: config.resultTabs.map((t) => ({ ...t })),
      components: config.resultComponents.map(componentToYaml),
    },
    steps: config.steps.map(stepToYaml),
    callback: {
      enabled: config.callbackEnabled,
      script: config.callbackScript,
    },
  };
}

export function configToYaml(config: PluginDevConfig): string {
  const doc = configToYamlDocument(config);
  return stringifyYaml(doc, {
    lineWidth: 0,
    defaultKeyType: 'PLAIN',
    defaultStringType: 'QUOTE_DOUBLE',
  });
}

function parseComponent(raw: unknown, index: number, section: string): PluginFormComponent {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`${section} 第 ${index + 1} 项格式无效`);
  }
  const o = raw as Record<string, unknown>;
  if (typeof o.name !== 'string' || !o.name.trim()) {
    throw new Error(`${section} 第 ${index + 1} 项缺少 name`);
  }
  if (typeof o.label !== 'string' || !o.label.trim()) {
    throw new Error(`${section} 第 ${index + 1} 项缺少 label`);
  }
  if (typeof o.type !== 'string') {
    throw new Error(`${section} 第 ${index + 1} 项缺少 type`);
  }
  return {
    id: typeof o.id === 'string' && o.id ? o.id : `cmp_${o.name}`,
    label: o.label,
    name: o.name,
    type: o.type as PluginComponentType,
    required: Boolean(o.required),
    placeholder: typeof o.placeholder === 'string' ? o.placeholder : undefined,
    description: typeof o.description === 'string' ? o.description : undefined,
    defaultValue: typeof o.defaultValue === 'string' ? o.defaultValue : undefined,
    secret: o.secret === true ? true : undefined,
    displayField: typeof o.displayField === 'string' ? o.displayField : undefined,
    displayOperator: typeof o.displayOperator === 'string' ? o.displayOperator : undefined,
    displayValue: typeof o.displayValue === 'string' ? o.displayValue : undefined,
  };
}

function parseStep(raw: unknown, index: number): PluginBackendStep {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`steps 第 ${index + 1} 项格式无效`);
  }
  const o = raw as Record<string, unknown>;
  if (typeof o.name !== 'string' || !o.name.trim()) {
    throw new Error(`steps 第 ${index + 1} 项缺少 name`);
  }
  const type = (typeof o.type === 'string' ? o.type : 'custom') as PluginStepType;
  if (!STEP_TYPES.includes(type)) {
    throw new Error(`steps 第 ${index + 1} 项 type 无效`);
  }
  const language = (typeof o.language === 'string' ? o.language : 'groovy') as PluginScriptLanguage;
  if (!LANGUAGES.includes(language)) {
    throw new Error(`steps 第 ${index + 1} 项 language 无效`);
  }
  if (typeof o.command !== 'string') {
    throw new Error(`steps 第 ${index + 1} 项缺少 command`);
  }
  return {
    id: typeof o.id === 'string' && o.id ? o.id : uid('step'),
    type,
    name: o.name,
    description: typeof o.description === 'string' ? o.description : undefined,
    packageFile: typeof o.packageFile === 'string' ? o.packageFile : undefined,
    language,
    command: o.command,
  };
}

function parseResourceSpec(raw: unknown, index: number): PluginResourceSpec {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`resourceSpecs 第 ${index + 1} 项格式无效`);
  }
  const o = raw as Record<string, unknown>;
  return {
    id: typeof o.id === 'string' && o.id ? o.id : uid('spec'),
    name: typeof o.name === 'string' ? o.name : '默认规格',
    cpu: typeof o.cpu === 'number' ? o.cpu : Number(o.cpu) || 0.5,
    memory: typeof o.memory === 'number' ? o.memory : Number(o.memory) || 1024,
  };
}

function parseK8s(raw: unknown): PluginK8sRuntimeConfig {
  const defaults: PluginK8sRuntimeConfig = {
    cluster: '默认集群',
    baseImage: 'docker-hub.gitee.work/gitee-prod/ubuntu:plugin-20',
    architectures: ['amd64', 'arm64'],
    workDir: '/root/workspace',
    runUser: 'root',
    resourceSpecs: [{ id: 'spec_default', name: '默认规格', cpu: 0.5, memory: 1024 }],
  };
  if (!raw || typeof raw !== 'object') return defaults;
  const o = raw as Record<string, unknown>;
  const specs = Array.isArray(o.resourceSpecs)
    ? o.resourceSpecs.map(parseResourceSpec)
    : defaults.resourceSpecs;
  const arch = Array.isArray(o.architectures)
    ? o.architectures.filter((a): a is 'amd64' | 'arm64' => a === 'amd64' || a === 'arm64')
    : defaults.architectures;
  return {
    cluster: typeof o.cluster === 'string' ? o.cluster : defaults.cluster,
    baseImage: typeof o.baseImage === 'string' ? o.baseImage : defaults.baseImage,
    architectures: arch.length ? arch : defaults.architectures,
    workDir: typeof o.workDir === 'string' ? o.workDir : defaults.workDir,
    runUser: typeof o.runUser === 'string' ? o.runUser : defaults.runUser,
    resourceSpecs: specs,
  };
}

function parseHost(raw: unknown): PluginHostRuntimeConfig {
  const defaults: PluginHostRuntimeConfig = { platforms: ['linux'], execMode: 'native' };
  if (!raw || typeof raw !== 'object') return defaults;
  const o = raw as Record<string, unknown>;
  const platforms = Array.isArray(o.platforms)
    ? o.platforms.filter((p): p is 'linux' | 'windows' => p === 'linux' || p === 'windows')
    : defaults.platforms;
  const execMode = o.execMode === 'container' ? 'container' : 'native';
  return {
    platforms: platforms.length ? platforms : defaults.platforms,
    execMode,
    baseImage: typeof o.baseImage === 'string' ? o.baseImage : undefined,
  };
}

export function yamlDocumentToConfig(doc: PluginDevYamlDocument, versionId: string): PluginDevConfig {
  if (!doc.version?.trim()) throw new Error('缺少 version 字段');
  if (!doc.description?.trim()) throw new Error('缺少 description 字段');
  if (!RUNTIMES.includes(doc.runtime)) throw new Error('runtime 必须为 k8s、host 或 serverless');

  const formComponents = (doc.form?.components ?? []).map((c, i) =>
    parseComponent(c, i, 'form.components'),
  );
  const resultComponents = (doc.result?.components ?? []).map((c, i) =>
    parseComponent(c, i, 'result.components'),
  );
  const steps = (doc.steps ?? []).map(parseStep);
  const resultTabs: PluginResultTab[] = Array.isArray(doc.result?.tabs)
    ? doc.result.tabs.map((t) => ({
        id: t.id,
        label: t.label,
        builtin: t.builtin,
      }))
    : [
        { id: 'task_detail', label: '任务详情', builtin: true },
        { id: 'params', label: '参数', builtin: true },
        { id: 'logs', label: '日志', builtin: true },
      ];

  const version = doc.version.replace(/^v/, '');

  return {
    versionId,
    version,
    description: doc.description,
    runtime: doc.runtime,
    configComponents: formComponents,
    resultComponents,
    resultTabs,
    steps,
    k8sConfig: parseK8s(doc.environment?.k8s),
    hostConfig: parseHost(doc.environment?.host),
    callbackEnabled: Boolean(doc.callback?.enabled),
    callbackScript: typeof doc.callback?.script === 'string' ? doc.callback.script : '',
    cancelCallbackEnabled: false,
    cancelCallbackConfig: { ...DEFAULT_CANCEL_CALLBACK_CONFIG },
  };
}

export function parseYamlToConfig(yamlText: string, versionId: string): YamlParseResult {
  try {
    const parsed = parseYaml(yamlText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'YAML 内容为空或格式无效' };
    }
    const config = yamlDocumentToConfig(parsed as PluginDevYamlDocument, versionId);
    return { ok: true, config };
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'YAML 解析失败';
    return { ok: false, error: msg };
  }
}

export function formatYaml(yamlText: string): YamlParseResult & { yaml?: string } {
  const parsed = parseYamlToConfig(yamlText, '_format');
  if (!parsed.ok) return parsed;
  return { ok: true, config: parsed.config, yaml: configToYaml(parsed.config) };
}

export const PLUGIN_DEV_YAML_SAMPLE = `# 插件开发配置 YAML 示例
version: "1.0.0"
description: "插件版本说明"
runtime: k8s  # k8s | host | serverless

environment:
  k8s:
    cluster: 默认集群
    baseImage: docker-hub.gitee.work/gitee-prod/ubuntu:plugin-20
    architectures: [amd64, arm64]
    workDir: /root/workspace
    runUser: root
    resourceSpecs:
      - name: 默认规格
        cpu: 0.5
        memory: 1024
  host:
    platforms: [linux]
    execMode: native

form:
  components:
    - label: 第一个数
      name: first
      type: input
      required: true

result:
  tabs:
    - id: task_detail
      label: 任务详情
      builtin: true
  components:
    - label: 结果
      name: result_title
      type: title

steps:
  - name: 加法计算
    type: custom
    language: groovy
    command: |
      def c = \${first} + \${second}
      param.put("result", c)

callback:
  enabled: false
  script: ""
`;
