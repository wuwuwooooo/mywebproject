export type YamlLineDiffKind = 'unchanged' | 'added' | 'modified';

/** 完整 diff（含被删除行）的行类型 */
export type YamlFullDiffKind = YamlLineDiffKind | 'removed';

/** 完整 diff 中的一行：新版本行与删除行都会出现在同一序列里 */
export interface YamlFullDiffLine {
  kind: YamlFullDiffKind;
  content: string;
  /** 旧 YAML 中的行号（新增行为空） */
  oldLineNumber?: number;
  /** 新 YAML 中的行号（删除行为空） */
  newLineNumber?: number;
  /** 该删除行是否与下一行的修改成对（成对时算「修改」而非「删除」） */
  paired?: boolean;
}

export interface YamlFullDiffResult {
  lines: YamlFullDiffLine[];
  stats: {
    added: number;
    modified: number;
    removed: number;
    unchanged: number;
  };
}

export interface YamlLineDiffLine {
  /** 新 YAML 中的行号（从 1 开始） */
  lineNumber: number;
  content: string;
  kind: YamlLineDiffKind;
}

export interface YamlLineDiffResult {
  lines: YamlLineDiffLine[];
  stats: {
    added: number;
    modified: number;
    unchanged: number;
  };
}

type DiffOp =
  | { type: 'equal'; value: string }
  | { type: 'delete'; value: string }
  | { type: 'insert'; value: string };

function splitYamlLines(yaml: string): string[] {
  const lines = yaml.replace(/\r\n/g, '\n').split('\n');
  /** 末尾换行产生的空行不算一行，避免凭空多出一条「未改动」上下文；空串直接视为 0 行 */
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

function buildLineDiffOps(oldLines: string[], newLines: string[]): DiffOp[] {
  const n = oldLines.length;
  const m = newLines.length;
  const dp = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));

  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;

  while (i < n && j < m) {
    if (oldLines[i] === newLines[j]) {
      ops.push({ type: 'equal', value: oldLines[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'delete', value: oldLines[i] });
      i += 1;
    } else {
      ops.push({ type: 'insert', value: newLines[j] });
      j += 1;
    }
  }

  while (i < n) {
    ops.push({ type: 'delete', value: oldLines[i] });
    i += 1;
  }
  while (j < m) {
    ops.push({ type: 'insert', value: newLines[j] });
    j += 1;
  }

  return ops;
}

function opsToAnnotatedLines(ops: DiffOp[]): YamlLineDiffLine[] {  const lines: YamlLineDiffLine[] = [];
  let newLineNumber = 0;
  let index = 0;

  while (index < ops.length) {
    const op = ops[index];
    if (op.type === 'equal') {
      newLineNumber += 1;
      lines.push({ lineNumber: newLineNumber, content: op.value, kind: 'unchanged' });
      index += 1;
      continue;
    }

    const deletes: string[] = [];
    const inserts: string[] = [];

    while (index < ops.length && ops[index].type === 'delete') {
      deletes.push(ops[index].value);
      index += 1;
    }
    while (index < ops.length && ops[index].type === 'insert') {
      inserts.push(ops[index].value);
      index += 1;
    }

    if (deletes.length > 0 && inserts.length > 0) {
      const modifiedCount = Math.min(deletes.length, inserts.length);
      inserts.forEach((content, offset) => {
        newLineNumber += 1;
        lines.push({
          lineNumber: newLineNumber,
          content,
          kind: offset < modifiedCount ? 'modified' : 'added',
        });
      });
    } else {
      inserts.forEach((content) => {
        newLineNumber += 1;
        lines.push({ lineNumber: newLineNumber, content, kind: 'added' });
      });
    }
  }

  return lines;
}

/** 对比新旧 YAML，标注新版本中每行的变更类型 */
export function computeYamlLineDiff(baseYaml: string, nextYaml: string): YamlLineDiffResult {
  const oldLines = splitYamlLines(baseYaml);
  const newLines = splitYamlLines(nextYaml);
  const ops = buildLineDiffOps(oldLines, newLines);
  const lines = opsToAnnotatedLines(ops);

  const stats = { added: 0, modified: 0, unchanged: 0 };
  for (const line of lines) {
    stats[line.kind] += 1;
  }

  return { lines, stats };
}

export function getYamlLineDiffKindMap(baseYaml: string, nextYaml: string): Map<number, YamlLineDiffKind> {
  const { lines } = computeYamlLineDiff(baseYaml, nextYaml);
  return new Map(lines.map((line) => [line.lineNumber, line.kind]));
}

/**
 * 判断「旧行 → 新行」是不是同一行被改写（而非删一条加一条）。
 * 缩进不同（跨层级）一律视为不同行；同一层再看 key 是否一致。
 */
function isSameKeyLine(oldLine: string, newLine: string): boolean {
  const indentOf = (line: string) => line.match(/^(\s*)/)?.[1].length ?? 0;
  if (indentOf(oldLine) !== indentOf(newLine)) return false;

  const keyOf = (line: string) => line.trim().match(/^([\w.-]+)\s*:/)?.[1];
  const oldKey = keyOf(oldLine);
  const newKey = keyOf(newLine);
  if (oldKey && newKey) return oldKey === newKey;

  // 非 key: value 形式的行（如数组项 "- xxx"）按「同结构即改写」处理
  return oldLine.trimStart().startsWith('- ') === newLine.trimStart().startsWith('- ');
}

/**
 * 完整行级 diff：新旧行合并成一条序列，删除行也会保留（kind 为 removed）。
 * 版本记录的「修改内容」用这个能力，才能体现「删掉了一段配置」。
 */
export function computeYamlFullDiff(baseYaml: string, nextYaml: string): YamlFullDiffResult {
  const oldLines = splitYamlLines(baseYaml);
  const newLines = splitYamlLines(nextYaml);
  const ops = buildLineDiffOps(oldLines, newLines);

  const lines: YamlFullDiffLine[] = [];
  const stats = { added: 0, modified: 0, removed: 0, unchanged: 0 };
  let oldLineNumber = 0;
  let newLineNumber = 0;
  let index = 0;

  const push = (line: YamlFullDiffLine) => {
    lines.push(line);
    stats[line.kind] += 1;
  };

  while (index < ops.length) {
    const op = ops[index];

    if (op.type === 'equal') {
      oldLineNumber += 1;
      newLineNumber += 1;
      push({ kind: 'unchanged', content: op.value, oldLineNumber, newLineNumber });
      index += 1;
      continue;
    }

    const deletes: string[] = [];
    const inserts: string[] = [];

    while (index < ops.length && ops[index].type === 'delete') {
      deletes.push(ops[index].value);
      index += 1;
    }
    while (index < ops.length && ops[index].type === 'insert') {
      inserts.push(ops[index].value);
      index += 1;
    }

    const pairedCount = Math.min(deletes.length, inserts.length);

    // 先成对展示「旧行 → 新行」，视觉上更像逐行改写。
    // 成对的删除行只做视觉呈现，不计入「删除行数」——它其实是同一行的改写。
    for (let i = 0; i < pairedCount; i += 1) {
      oldLineNumber += 1;
      newLineNumber += 1;
      if (deletes[i] !== inserts[i] && isSameKeyLine(deletes[i], inserts[i])) {
        lines.push({ kind: 'removed', content: deletes[i], oldLineNumber, paired: true });
        push({ kind: 'modified', content: inserts[i], newLineNumber });
      } else {
        // 不是同一行的改写（如「删掉一个参数、同时加一个新参数」），
        // 按真实语义拆成一删一增，不做视觉配对
        push({ kind: 'removed', content: deletes[i], oldLineNumber });
        push({ kind: 'added', content: inserts[i], newLineNumber });
      }
    }
    for (let i = pairedCount; i < deletes.length; i += 1) {
      oldLineNumber += 1;
      push({ kind: 'removed', content: deletes[i], oldLineNumber });
    }
    for (let i = pairedCount; i < inserts.length; i += 1) {
      newLineNumber += 1;
      push({ kind: 'added', content: inserts[i], newLineNumber });
    }
  }

  return { lines, stats };
}
