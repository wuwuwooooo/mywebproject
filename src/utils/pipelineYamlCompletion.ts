import { HOSTS } from '../data/mockHosts';
import {
  PIPELINE_BUILTIN_VARIABLES,
  type PipelineBuiltinTiming,
} from '../data/mockPipelineGlobalVariables';
import { YAML_PIPELINE_PLUGINS } from '../data/mockPipelines';
import { parse } from 'yaml';
import type { ParsedPipelineYaml } from './pipelineYamlUtils';

export interface CompletionItem {
  label: string;
  insertText: string;
  description?: string;
  kind: 'keyword' | 'plugin' | 'host' | 'variable';
  /**
   * 参数补全专用：产出时机（static / startup / runtime）。
   * 这里只存时机档位，档位对应的文案与配色由展示层决定，
   * 避免补全逻辑和 UI 各写一份文案、改一处忘一处。
   *
   * 刻意不带本次运行的实际取值 —— 编排时这次运行可能还没发生，
   * 显示值会让用户误以为已经取到了。
   */
  timing?: PipelineBuiltinTiming;
  /** 参数补全专用：该参数的来源段，用于列表分组与配色 */
  source?: string;
  /**
   * 仅作提示、不可选中。
   * 用于「当前流水线还没有添加源」这类空态 —— 浮层需要有话说，
   * 但那不是一个可插入的参数，回车选中它只会写进一串空内容。
   */
  disabled?: boolean;
}

const YAML_KEYWORDS: CompletionItem[] = [
  { label: 'pipelineName', insertText: 'pipelineName: ', description: '流水线名称', kind: 'keyword' },
  { label: 'variables', insertText: 'variables:\n  ', description: '全局参数定义', kind: 'keyword' },
  { label: 'sources', insertText: 'sources:\n  code:\n    repo: \n    branch: ', description: '代码源配置', kind: 'keyword' },
  { label: 'stages', insertText: 'stages:\n  stage1:\n    jobs:\n', description: '流水线阶段列表', kind: 'keyword' },
  { label: 'jobs', insertText: 'jobs:\n', description: '阶段内任务列表', kind: 'keyword' },
  { label: 'plugin', insertText: 'plugin: ', description: '任务插件标识', kind: 'keyword' },
  { label: 'name', insertText: 'name: ', description: '任务展示名称', kind: 'keyword' },
  { label: 'dependsOn', insertText: 'dependsOn:\n  - ', description: '任务依赖', kind: 'keyword' },
  { label: 'strategy', insertText: 'strategy:\n  ', description: '执行策略', kind: 'keyword' },
  { label: 'notify', insertText: 'notify:\n  ', description: '通知设置', kind: 'keyword' },
  { label: 'command', insertText: 'command: |\n  ', description: '执行脚本', kind: 'keyword' },
  { label: 'language', insertText: 'language: shell', description: '脚本语言类型', kind: 'keyword' },
  { label: 'os', insertText: 'os: Linux', description: '主机系统', kind: 'keyword' },
  { label: 'resourceId', insertText: 'resourceId:\n  - ', description: '执行主机标识', kind: 'keyword' },
];

const KEYWORD_HINTS: Record<string, string> = {
  pipelineName: '流水线名称，在 YAML 中定义后页面标题处只读展示',
  variables: '全局参数，YAML 模式下在流程编排中定义，支持单行文本类型',
  sources: '代码源配置，当前版本支持 code/gitlab，需配置 repo 和 branch',
  stages: '流水线阶段列表，每个阶段需包含 jobs',
  jobs: '阶段内的任务列表，每个任务需配置 plugin 和 name',
  plugin: '插件唯一标识，如 HOST_SCRIPT、maven_build@v1.0',
  dependsOn: '同阶段任务依赖列表，定义阶段内串行关系（不可跨阶段引用）',
  strategy: '执行策略，如阻塞、跳过、手动/自动流转',
};

export function getKeywordHint(keyword: string): string | undefined {
  return KEYWORD_HINTS[keyword];
}

/** 根据当前输入获取补全建议 */
export function getCompletionItems(
  yamlText: string,
  cursorPos: number,
  word: string,
): CompletionItem[] {
  const textBefore = yamlText.slice(0, cursorPos);
  const lowerWord = word.toLowerCase();

  /*
   * 参数补全：输入 $ 就触发，不要求已经敲了括号。
   * 旧实现只认 $ 与 ${ 两种结尾，用户敲了 ${{ 之后反而拿不到补全，
   * 而这恰恰是最需要提示的时刻。现在统一走参数路径，由 getVariableCompletions
   * 自己按「$ 之后已经打了什么」决定给哪一级。
   */
  if (startsWithDollarParam(textBefore)) {
    return getVariableCompletions(yamlText, textBefore);
  }

  if (lowerWord.startsWith('host') || word === '') {
    const hostItems = getHostCompletions(word);
    if (hostItems.length > 0 && isInJobsContext(textBefore)) {
      return hostItems;
    }
  }

  const pluginItems = YAML_PIPELINE_PLUGINS.filter(
    (p) =>
      !word ||
      p.identifier.toLowerCase().includes(lowerWord) ||
      p.name.toLowerCase().includes(lowerWord),
  ).map((p) => ({
    label: p.identifier,
    insertText: generatePluginSnippet(p.identifier),
    description: p.name,
    kind: 'plugin' as const,
  }));

  const keywordItems = YAML_KEYWORDS.filter(
    (k) => !word || k.label.toLowerCase().startsWith(lowerWord),
  );

  if (isInJobsContext(textBefore) && pluginItems.length > 0) {
    return pluginItems;
  }

  return [...keywordItems, ...pluginItems.filter((p) => !keywordItems.some((k) => k.label === p.label))];
}

function isInJobsContext(textBefore: string): boolean {
  return /jobs:\s*$/m.test(textBefore) || /\n\s+\w+:\s*$/m.test(textBefore.split('jobs:').pop() ?? '');
}

function getHostCompletions(word: string): CompletionItem[] {
  const lower = word.toLowerCase();
  return HOSTS.filter(
    (h) =>
      !word ||
      h.name.toLowerCase().includes(lower) ||
      h.id.toLowerCase().includes(lower),
  ).map((h) => ({
    label: `${h.name} (${h.id})`,
    insertText: `${h.id} # ${h.name}`,
    description: h.os,
    kind: 'host' as const,
  }));
}

function getVariableCompletions(yamlText: string, textBefore: string): CompletionItem[] {
  const frag = readParamFragment(textBefore);
  if (frag === null) return [];

  const ctx = readPipelineContext(yamlText);
  const all = buildParamCandidates(ctx);

  /*
   * 还没打出 {{ 时，用户只是刚敲了个 $，此时给两样东西：
   * 本流水线已定义的自定义参数（裸名），以及系统参数的入口 pipeline.。
   * 不把 26 条全名一次性倒出来 —— 那个时刻用户连「要哪一类」都还没想。
   */
  if (!frag.deep) {
    const custom = all
      .filter((c) => c.source === 'custom' && matches(c.name, frag.keyword))
      .map((c) => toCompletionItem(c.name, c, true));
    if (matches('pipeline', frag.keyword)) {
      custom.push({
        label: 'pipeline',
        insertText: `\${{pipeline.`,
        description: '系统参数入口，按来源再选一层',
        kind: 'variable',
        timing: 'static',
        source: 'info',
      });
    }
    return custom.slice(0, 8);
  }

  /*
   * 源参数先列真实源标识。
   *
   * 用户写的是 pipeline.source.<某一路源的标识>.<字段>，那个标识只有他知道
   * （本流水线里是 pipe_java_maven 这类值）。把 14 条带 <源标识> 占位的模板
   * 一次列出来，等于让他自己去替换尖括号 —— 而这正是补全该替他省掉的一步。
   * 所以打到 pipeline.source. 这一层时，先把本流水线已有的源标识列出来，
   * 选中后自动带点，再列该源的字段。没有源时给一句空态说明。
   */
  if (needsSourceIdent(frag.keyword)) {
    const partial = frag.keyword.split('.').pop() ?? '';
    const matchedSources = ctx.sources.filter((s) => matches(s, partial));
    if (matchedSources.length === 0) {
      return [
        {
          label: ctx.sources.length === 0 ? '当前流水线还没有添加源' : '没有匹配的源标识',
          insertText: '',
          description:
            ctx.sources.length === 0
              ? '先在源配置里添加代码源 / 制品源 / 流水线源'
              : `已有源：${ctx.sources.join('、')}`,
          kind: 'variable',
          timing: 'startup',
          source: 'source',
          disabled: true,
        },
      ];
    }
    return matchedSources
      .slice(0, 8)
      .map((ident) => ({
        label: ident,
        insertText: `\${{pipeline.source.${ident}.`,
        description: '源标识，选中后接着选该源的字段',
        kind: 'variable' as const,
        timing: 'startup' as PipelineBuiltinTiming,
        source: 'source',
      }));
  }

  /* 进了 {{ 之后，按「已输入的段」逐段下钻，一次只到下一层 */
  const resolved = resolveParamLevel(all, frag.keyword);
  return resolved.slice(0, 8);
}

/** 当前光标是否正停在「该选源标识」的位置：pipeline.source. 之后、标识还没写完 */
function needsSourceIdent(keyword: string): boolean {
  const segs = keyword.split('.');
  return segs.length === 3 && segs[0].toLowerCase() === 'pipeline' && segs[1].toLowerCase() === 'source';
}

/** YAML 里读到的、补全要用的事实：已有的源标识与已定义的自定义参数 */
interface PipelineContext {
  sources: string[];
  variables: string[];
}

function readPipelineContext(yamlText: string): PipelineContext {
  try {
    const doc = parse(yamlText) as ParsedPipelineYaml & {
      sources?: Record<string, unknown>;
      variables?: Record<string, unknown>;
    };
    const fromParse = {
      /* sources 的每一项键就是源标识，源标识由用户填，平台不猜 */
      sources: Object.keys(doc?.sources ?? {}),
      variables: Object.keys(doc?.variables ?? {}),
    };
    /*
     * 补全发生的时刻，文档往往还不合法（光标正停在被敲的那一行、括号也没闭）。
     * 解析失败不等于「没有源」，所以解析不出东西时还要退一步做文本扫描，
     * 否则集成到一半的 YAML 一律被报成「还没有添加源」。
     */
    if (fromParse.sources.length > 0 && fromParse.variables.length > 0) return fromParse;
    const scanned = scanTopLevelKeys(yamlText);
    return {
      sources: fromParse.sources.length ? fromParse.sources : scanned.sources,
      variables: fromParse.variables.length ? fromParse.variables : scanned.variables,
    };
  } catch {
    return scanTopLevelKeys(yamlText);
  }
}

/**
 * 不依赖 YAML 合法性的兜底扫描：取 sources / variables 两个顶层段落下的二级键。
 *
 * 只认「顶层段名顶格、其下的键缩进」这一条最常见的写法，不做完整语法分析。
 * 目的是在文档写坏的中间态仍能给出提示，而不是把整份文件当空文档处理。
 */
function scanTopLevelKeys(yamlText: string): PipelineContext {
  const lines = yamlText.split('\n');
  const found: PipelineContext = { sources: [], variables: [] };
  let current: keyof PipelineContext | null = null;
  let childIndent = -1;

  for (const raw of lines) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const indent = raw.length - raw.trimStart().length;
    /* 段名行是「sources:」，冒号不可省 —— 漏了冒号永远匹配不到，兜底就形同虚设 */
    const topKey = /^(sources|variables)\s*:\s*$/.exec(raw);

    if (topKey) {
      current = topKey[1] as keyof PipelineContext;
      childIndent = -1;
      continue;
    }
    /* 回到顶格说明上一个段结束了；但以 $ / “-” 开头的顶格行是用户在写值或列表，
       不是段名（补全就发生在这一行还没写完的时候），不能据此结束上一个段 */
    if (indent === 0) {
      const head = raw.trimStart()[0];
      if (head === '$' || head === '-' || head === '|') continue;
      current = null;
      childIndent = -1;
      continue;
    }
    if (!current) continue;

    const childKey = /^\s*([^\s:#][^:#]*?)\s*(?::|$)/.exec(raw);
    if (!childKey) continue;
    if (childIndent === -1) childIndent = indent;
    if (indent !== childIndent) continue;
    found[current].push(childKey[1]);
  }

  return found;
}

/**
 * 把「已输入的路径」对到参数全名上，只取下一层。
 *
 * 为什么不做子串匹配：输入 ${{pipeline. 时子串匹配会把 26 条全名一起命中，
 * 列表里前 8 条全是 info 段的完整名字，用户看到的是一堆没法选的东西。
 * 逐段下钻的结果是 4 条来源，正好是这一次该做的选择。
 *
 * 尖括号占位段（如 <源标识>、<字段>）按通配处理：
 * 用户写 pipeline.source.CODE_A.ref 时，CODE_A 命中占位段，能继续往下补。
 */
function resolveParamLevel(candidates: ParamCandidate[], query: string): CompletionItem[] {
  const qSegs = query.split('.');
  const partial = qSegs[qSegs.length - 1];
  const completed = qSegs.slice(0, -1);

  const out: CompletionItem[] = [];
  const seen = new Set<string>();

  for (const c of candidates) {
    const resolved = resolveOne(c, completed, partial);
    if (!resolved || seen.has(resolved.label)) continue;
    seen.add(resolved.label);
    out.push(toCompletionItem(resolved.label, c, resolved.leaf));
  }

  return out;
}

function resolveOne(
  c: ParamCandidate,
  completed: string[],
  partial: string,
): { label: string; leaf: boolean } | null {
  const segs = c.name.split('.');
  if (completed.length > segs.length) return null;

  /* 已经写下的每一段都要对得上，否则这条参数不该出现在这一层 */
  for (let i = 0; i < completed.length; i += 1) {
    if (!matchSegment(segs[i], completed[i])) return null;
  }

  const parts = completed.slice();
  let i = completed.length;
  let hitPlaceholder = false;

  /*
   * 占位段换成用户实际使用的东西：
   * - <源标识> 换成本流水线已有的源标识（用户手写的那个，已经在上一步选过了）
   * - <字段> 这类没有现成取值的，原样保留，由用户自己填
   * 继续往后找第一个真字段。
   */
  while (i < segs.length && isPlaceholder(segs[i])) {
    const filled = fillPlaceholder(segs[i], completed);
    if (filled === null) return null;
    parts.push(filled);
    hitPlaceholder = true;
    i += 1;
  }

  if (i >= segs.length) {
    /* 全名以占位段收尾（如 pipeline.output.<字段>），整条给出；否则已写到底，不再提示 */
    return hitPlaceholder ? { label: parts.join('.'), leaf: true } : null;
  }

  const seg = segs[i];
  /* 正打在光标下的那一段，要按已输入的字头过滤 */
  if (i === completed.length && !matchSegment(seg, partial)) return null;

  parts.push(seg);
  return { label: parts.join('.'), leaf: i + 1 >= segs.length };
}

/**
 * 占位段落地成真实取值。
 *
 * <源标识> 只在用户已经写过一段时才需要落地 —— 那一段就是他自己填的标识，
 * 原样带下去即可（不管它在 sources 里存不存在：用户可能正打算新增一个源，
 * 这时不该让后续字段提示消失）。源标识的第一次选择由 getVariableCompletions
 * 单独处理，轮不到这里。
 */
function fillPlaceholder(
  placeholder: string,
  completed: string[],
): string | null {
  if (/源标识/.test(placeholder)) {
    const written = completed[2];
    return written || null;
  }
  /* 其他占位（插件字段名）没有现成取值，保留尖括号由用户替换 */
  return placeholder;
}

/** 名字里带尖括号的就是占位段，如 <源标识>、<字段> */
function isPlaceholder(segment: string): boolean {
  return /^<[^>]*>$/.test(segment);
}

/**
 * 单段匹配。
 * 占位段吃任意非空标识 —— 用户填了 CODE_A 也要能继续命中同一批字段；
 * 真字段按字头匹配，这样打 pipeline.trigger.t 就能收窄到 type。
 */
function matchSegment(segment: string, input: string): boolean {
  if (isPlaceholder(segment)) return true;
  if (!input) return true;
  return segment.toLowerCase().startsWith(input.toLowerCase());
}

/**
 * 参数名匹配用字头，不用「包含」。
 * 用包含时敲一个 p，DEPLOY_NAME 也会被列出来（它中间有个 p），
 * 用户明明想找 pipeline.，列表里却混进两个无关的自定义参数。
 */
function matches(name: string, query: string): boolean {
  return name.toLowerCase().startsWith(query.toLowerCase());
}

function toCompletionItem(
  label: string,
  c: ParamCandidate,
  leaf: boolean,
): CompletionItem {
  return {
    label,
    /*
     * 中间层（pipeline.info、pipeline.trigger）只插到「下一层的点」，
     * 不补右花括号 —— 后面的字段还没选，提前闭合会写出一个不成立的名字。
     * 叶子节点才补完整引用。
     */
    insertText: leaf ? `\${{${label}}}` : `\${{${label}.`,
    description: leaf ? c.description : SOURCE_LEVEL_DESC[label.split('.').pop() ?? ''] ?? c.description,
    kind: 'variable',
    timing: c.timing,
    source: c.source,
  };
}

/**
 * 读出「$ 到光标」之间的内容。
 * 返回 null 表示光标不在一段正在书写的参数引用里（例如已经写完了 }}）。
 */
function readParamFragment(
  textBefore: string,
): { keyword: string; deep: boolean } | null {
  /* 取最后一个 $ 到现在的内容；$ 之后出现过 }} 说明这段引用已闭合，不再补全 */
  const dollarIdx = textBefore.lastIndexOf('$');
  if (dollarIdx < 0) return null;
  const frag = textBefore.slice(dollarIdx + 1);
  if (frag.includes('}}') || frag.includes('\n')) return null;
  /* 允许多打一个左括号（${{ 或 ${），也允许还没打 */
  const keyword = frag.replace(/^\{\{?/, '');
  /* 已经进到框内（打了 {{ ）才算「深层」，这时才放开系统参数 */
  const deep = frag.startsWith('{{') || frag.startsWith('{');
  return { keyword, deep };
}

/** 当前输入的这一段是否属于参数引用（而不是别的 $ 用法） */
function startsWithDollarParam(textBefore: string): boolean {
  return readParamFragment(textBefore) !== null;
}

/** 候选的中间形态：只有参数本身的事实，没有「怎么插入」的结论 */
interface ParamCandidate {
  name: string;
  description: string;
  timing: PipelineBuiltinTiming;
  source: string;
}

/**
 * 中间层的说明文案。
 * 逐段下钻时，用户看到的是「pipeline.trigger」这种半截名字，
 * 它本身不是参数，得有一句话说明这一层是什么，否则列表像一堆无意义的片段。
 */
const SOURCE_LEVEL_DESC: Record<string, string> = {
  pipeline: '系统参数，按来源分四段',
  info: '流水线自身属性，创建时确定',
  trigger: '本次运行的输入信息，触发时填充',
  source: '本次执行消费的物料，按源标识再分一层',
  output: '插件声明的产出，字段由插件元数据声明',
};

/** 合成候选：系统参数（全名）+ 本流水线已定义的自定义参数（裸名） */
function buildParamCandidates(ctx: PipelineContext): ParamCandidate[] {
  const systemItems: ParamCandidate[] = PIPELINE_BUILTIN_VARIABLES.map((item) => ({
    name: item.name,
    description: item.description,
    timing: item.timing,
    source: item.source,
  }));

  const customItems: ParamCandidate[] = ctx.variables.map((key) => ({
    name: key,
    description: `自定义参数 ${key}`,
    timing: 'startup' as PipelineBuiltinTiming,
    source: 'custom',
  }));

  return [...systemItems, ...customItems];
}

function generatePluginSnippet(identifier: string): string {
  const plugin = YAML_PIPELINE_PLUGINS.find((p) => p.identifier === identifier);
  if (!plugin) return `plugin: ${identifier}`;
  const lines = plugin.yamlExample.split('\n');
  const snippet = lines.slice(1).join('\n  ');
  return snippet;
}
