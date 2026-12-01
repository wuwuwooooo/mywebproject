import { parse, stringify } from 'yaml';
import type { PipelineGlobalVariable } from '../data/mockPipelineGlobalVariables';
import {
  DEFAULT_PIPELINE_GLOBAL_VARIABLES,
  ENCRYPTED_VALUE_MASK,
  createDefaultApiOptionsConfig,
  createPipelineGlobalVariable,
} from '../data/mockPipelineGlobalVariables';

/**
 * 参数（variables）与 YAML 的双向同步。
 *
 * 设计口径：
 * - YAML 里 `variables` 段是**扁平键值**（`KEY: value`），面向脚本使用者；
 * - 图形化表单里的参数带类型、必填、加密、选项来源等元信息，YAML 表达不了。
 * - 因此约定：YAML 只承载「默认值」，元信息保留在表单侧；加密参数的默认值
 *   **永远不写进 YAML**，只写 `$(secret)` 引用，避免密钥落进配置文件。
 *
 * 没写进 YAML 的元信息不能丢：图形化 → YAML 时把表单里的完整参数记到
 * `x-pipe-parameters` 扩展段（非标准段，仅平台内部用），切回图形化时优先从
 * 这里还原类型与选项；用户手写的新参数则按文本类型兜底。
 */

/** 平台私有扩展段：保存参数的元信息（类型、必填、加密、选项），不属于 Gitee Pipe YAML 规范 */
export const PARAMETERS_META_KEY = 'x-pipe-parameters';

/** 加密参数在 YAML 中的引用写法：`$(secret:参数名)` */
export const SECRET_REF_PATTERN = /^\$\(secret:([A-Za-z0-9_]+)\)$/;

/**
 * 凭证参数在 YAML 中的引用写法：`$(credential:标识)`。
 *
 * 为什么不直接写凭证标识字符串：那样脚本里拿到的就是一个裸标识，
 * 既不像引用也没法在执行时展开成鉴权信息；也不可能写凭证内容本身——
 * 那是必须留在凭证中心的东西。用与 secret 同一套 `$(...)` 语法，
 * 让「这一格不是普通字符串」在 YAML 里就能看出来。
 */
export const CREDENTIAL_REF_PATTERN = /^\$\(credential:([A-Za-z0-9_]+)\)$/;

/**
 * YAML 里「直接把标识写上去」的裸值。两种都认：
 *   新格式  命名空间段_标识段（osc_giteeCodeToken / sitRepo）
 *   旧格式  带 CREDEN_ 前缀（CREDEN_sitRepo）
 * 都是在字母数字与下划线之间，所以一条正则足以覆盖。
 */
export const CREDENTIAL_BARE_ID_PATTERN = /^[A-Za-z0-9_]+$/;

export function buildSecretRef(name: string): string {
  return `$(secret:${name})`;
}

export function buildCredentialRef(credentialKey: string): string {
  return `$(credential:${credentialKey})`;
}

/** YAML 中一条无法在图形化表单中表达的配置 */
export interface YamlParameterIssue {
  /** 参数名 */
  name: string;
  /** 问题类型 */
  kind: 'missing-in-form' | 'type-mismatch';
  /** 给用户看的说明 */
  message: string;
}

function readVariablesDoc(yamlText: string): Record<string, unknown> | null {
  try {
    const doc = parse(yamlText) as Record<string, unknown> | null;
    if (!doc || typeof doc !== 'object') return null;
    const raw = doc.variables;
    return raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function readParametersMeta(yamlText: string): PipelineGlobalVariable[] {
  try {
    const doc = parse(yamlText) as Record<string, unknown> | null;
    const raw = doc?.[PARAMETERS_META_KEY];
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item) => {
        const entry = (item ?? {}) as Record<string, unknown>;
        if (typeof entry.name !== 'string' || !entry.name) return null;
        return createPipelineGlobalVariable({
          id: typeof entry.id === 'string' ? entry.id : `var-yaml-${entry.name}`,
          name: entry.name,
          type:
            entry.type === 'credential' ||
            entry.type === 'textarea' ||
            entry.type === 'select' ||
            entry.type === 'multiSelect' ||
            entry.type === 'text'
              ? entry.type
              : 'text',
          required: entry.required === true,
          runtimeParam: entry.runtimeParam === true,
          description: typeof entry.description === 'string' ? entry.description : '',
          encrypted: entry.encrypted === true,
          optionSource: entry.optionSource === 'api' ? 'api' : 'manual',
          options: Array.isArray(entry.options)
            ? (entry.options as { label?: unknown; value?: unknown }[]).map((opt) => ({
                label: String(opt?.label ?? ''),
                value: String(opt?.value ?? ''),
              }))
            : undefined,
          apiOptions:
            entry.apiOptions && typeof entry.apiOptions === 'object'
              ? createDefaultApiOptionsConfig(entry.apiOptions as Record<string, unknown>)
              : undefined,
        });
      })
      .filter((item): item is PipelineGlobalVariable => item !== null);
  } catch {
    return [];
  }
}

/**
 * 生成写入 YAML 的 variables 段。
 * 加密参数只写 `$(secret:NAME)` 引用，绝不写明文——
 * 即使表单里那一格是掩码或用户刚输入的原文，也一律替换成引用。
 * 凭证参数同理，写 `$(credential:xxx)`，让 YAML 里能看出这是引用而非普通字符串。
 */
function buildVariablesDoc(variables: PipelineGlobalVariable[]): Record<string, string> {
  const doc: Record<string, string> = {};
  for (const variable of variables) {
    const name = variable.name.trim();
    if (!name) continue;
    if (variable.type === 'credential') {
      const credentialKey = variable.defaultValue.trim();
      /* 未配置凭证时留空，不写一个空的 $(credential:)——那会让执行期解析报错 */
      doc[name] = credentialKey ? buildCredentialRef(credentialKey) : '';
      continue;
    }
    doc[name] = variable.encrypted ? buildSecretRef(name) : variable.defaultValue;
  }
  return doc;
}

/** 生成参数元信息段（不含加密参数的值） */
function buildParametersMeta(variables: PipelineGlobalVariable[]): Record<string, unknown>[] {
  return variables
    .filter((variable) => variable.name.trim())
    .map((variable) => ({
      id: variable.id,
      name: variable.name.trim(),
      type: variable.type,
      required: variable.required,
      runtimeParam: !!variable.runtimeParam,
      description: variable.description,
      encrypted: !!variable.encrypted,
      ...(variable.type === 'select' || variable.type === 'multiSelect'
        ? {
            optionSource: variable.optionSource ?? 'manual',
            ...(variable.options ? { options: variable.options } : {}),
            ...(variable.apiOptions ? { apiOptions: variable.apiOptions } : {}),
          }
        : {}),
    }));
}
/**
 * 图形化 → YAML：写入 variables 与元信息段。
 * `variables` 为空时连段名一起摘掉，避免留下空段。
 */
export function writeVariablesToYaml(
  yamlText: string,
  variables: PipelineGlobalVariable[],
): string {
  let base: Record<string, unknown> = {};
  try {
    const parsed = parse(yamlText);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      base = parsed as Record<string, unknown>;
    }
  } catch {
    base = {};
  }

  const next: Record<string, unknown> = { ...base };
  const variablesDoc = buildVariablesDoc(variables);
  if (Object.keys(variablesDoc).length > 0) {
    next.variables = variablesDoc;
  } else {
    delete next.variables;
  }

  const meta = buildParametersMeta(variables);
  if (meta.length > 0) {
    next[PARAMETERS_META_KEY] = meta;
  } else {
    delete next[PARAMETERS_META_KEY];
  }

  return stringify(next, { indent: 2, lineWidth: 0 });
}

/**
 * YAML → 图形化：读回参数。
 * 优先用 `x-pipe-parameters` 里的元信息还原类型；没有元信息的参数按文本类型兜底。
 *
 * 加密参数的处理是这里的关键：
 * - YAML 里写的是 `$(secret:NAME)` 引用，真实值在凭证中心，脚本里没有、也不该有明文；
 * - 表单侧仍要知道「这个参数已经配过值了」，否则来回切一次就变成「未设置」，
 *   用户会以为密钥丢了。因此遇到引用写法时，默认值填回占位掩码表示「已设置」，
 *   而不是清空成空字符串。
 * - 若 YAML 里被写成明文（不合规），不采信该明文，也按「未设置」处理并提示重填。
 */
export function readVariablesFromYaml(yamlText: string): PipelineGlobalVariable[] {
  const metaList = readParametersMeta(yamlText);
  const varsDoc = readVariablesDoc(yamlText);

  if (!varsDoc && metaList.length === 0) return [];

  const metaByName = new Map(metaList.map((item) => [item.name, item]));
  const names = new Set<string>([...metaList.map((i) => i.name), ...Object.keys(varsDoc ?? {})]);

  return Array.from(names).map((name) => {
    const meta = metaByName.get(name);
    const rawValue = varsDoc?.[name];
    const textValue = rawValue === undefined || rawValue === null ? '' : String(rawValue);
    const isSecretRef = SECRET_REF_PATTERN.test(textValue);
    /* 凭证参数的值是 $(credential:xxx)，要把标识还原进表单 */
    const credentialMatch = textValue.match(CREDENTIAL_REF_PATTERN);

    if (meta) {
      if (meta.type === 'credential') {
        return {
          ...meta,
          /*
           * 认引用写法也认裸标识：用户手写 YAML 时很可能直接把标识写上去，
           * 这种情况不能判成「未配置」，否则一切回图形化凭证就丢了。
           */
          defaultValue: credentialMatch
            ? credentialMatch[1]
            : CREDENTIAL_BARE_ID_PATTERN.test(textValue.trim())
              ? textValue.trim()
              : '',
        };
      }
      return {
        ...meta,
        defaultValue: meta.encrypted
          ? // 引用写法 = 已配过；明文/空值 = 视为未设置，需用户重填
            isSecretRef
            ? ENCRYPTED_VALUE_MASK
            : ''
          : textValue,
      };
    }

    /* 没有元信息时按值猜：带 credential 引用的按凭证参数还原，比一律当文本更贴近原意 */
    if (credentialMatch) {
      return createPipelineGlobalVariable({
        id: `var-yaml-${name}`,
        name,
        type: 'credential',
        defaultValue: credentialMatch[1],
        description: '',
      });
    }

    return createPipelineGlobalVariable({
      id: `var-yaml-${name}`,
      name,
      type: 'text',
      defaultValue: isSecretRef ? ENCRYPTED_VALUE_MASK : textValue,
      encrypted: isSecretRef,
      description: '',
    });
  });
}

/**
 * 校验 YAML 里的参数能否完整落到图形化表单。
 *
 * 只报这两类真问题：
 * - 加密参数写成了明文（明文不可信，回填时会丢）；
 * - 凭证参数写的既不是 `$(credential:...)` 引用也不是裸标识（说明写成了别的东西）。
 * 裸标识刻意不报：用户手写 YAML 时很可能就直接写标识，这是合理写法，按已配置处理。
 */
export function detectParameterIssues(
  yamlText: string,
  formVariables: PipelineGlobalVariable[],
): YamlParameterIssue[] {
  const issues: YamlParameterIssue[] = [];
  const varsDoc = readVariablesDoc(yamlText);
  if (!varsDoc) return issues;

  const encryptedNames = new Set(
    formVariables.filter((v) => v.encrypted).map((v) => v.name.trim()),
  );
  const credentialNames = new Set(
    formVariables.filter((v) => v.type === 'credential').map((v) => v.name.trim()),
  );

  for (const [name, rawValue] of Object.entries(varsDoc)) {
    const textValue = rawValue === undefined || rawValue === null ? '' : String(rawValue);
    if (textValue === '') continue;

    const looksSecret = SECRET_REF_PATTERN.test(textValue);
    const looksCredential =
      CREDENTIAL_REF_PATTERN.test(textValue) || CREDENTIAL_BARE_ID_PATTERN.test(textValue.trim());

    if (encryptedNames.has(name) && !looksSecret) {
      issues.push({
        name,
        kind: 'type-mismatch',
        message: `参数 ${name} 在图形化中为加密参数，YAML 里却是明文；转为图形化后将忽略该值，需重新填写`,
      });
      continue;
    }

    if (credentialNames.has(name) && !looksCredential) {
      issues.push({
        name,
        kind: 'type-mismatch',
        message: `参数 ${name} 在图形化中为凭证参数，YAML 里写的不是凭证引用；转为图形化后将视为未配置，需重新选择凭证`,
      });
    }
  }
  return issues;
}

/** 列表页/详情展示用：加密参数回填时的占位展示值 */
export function maskEncryptedValue(variable: PipelineGlobalVariable): string {
  return variable.encrypted ? ENCRYPTED_VALUE_MASK : variable.defaultValue;
}

/** 判断某条流水线是否有可同步的参数（用于切换提示的文案） */
export function hasVariables(variables: PipelineGlobalVariable[] | undefined): boolean {
  return (variables ?? DEFAULT_PIPELINE_GLOBAL_VARIABLES).some((v) => v.name.trim());
}
