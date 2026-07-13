export type YamlLineDiffKind = 'unchanged' | 'added' | 'modified';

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
  return yaml.replace(/\r\n/g, '\n').split('\n');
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

function opsToAnnotatedLines(ops: DiffOp[]): YamlLineDiffLine[] {
  const lines: YamlLineDiffLine[] = [];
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
