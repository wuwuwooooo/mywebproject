import type { PipelineItem } from '../data/mockPipelines';

export type PipelineSelectionResult =
  | { ok: true; pipeline: PipelineItem; matchedBy: 'index' | 'name' }
  | { ok: false; reason: string };

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, '');
}

function parseIndex(input: string): number | null {
  const trimmed = input.trim();
  const direct = trimmed.match(/^(\d+)$/);
  if (direct) return Number(direct[1]);

  const ordinal = trimmed.match(/^第?\s*(\d+)\s*[条个]?$/);
  if (ordinal) return Number(ordinal[1]);

  const labeled = trimmed.match(/(?:序号|编号)\s*[:：]?\s*(\d+)/i);
  if (labeled) return Number(labeled[1]);

  return null;
}

function matchByName(input: string, candidates: PipelineItem[]): PipelineItem | null {
  const kw = normalize(input);
  if (!kw) return null;

  const exact = candidates.find((p) => normalize(p.name) === kw);
  if (exact) return exact;

  const partialMatches = candidates.filter(
    (p) => normalize(p.name).includes(kw) || kw.includes(normalize(p.name)),
  );
  if (partialMatches.length === 1) return partialMatches[0];

  return null;
}

export function parsePipelineSelection(input: string, candidates: PipelineItem[]): PipelineSelectionResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, reason: '请输入序号或流水线名称' };
  }

  if (/^(就)?运行?第一个|选第一个|第一个$/i.test(trimmed) && candidates.length > 0) {
    return { ok: true, pipeline: candidates[0], matchedBy: 'index' };
  }

  const index = parseIndex(trimmed);
  if (index !== null) {
    if (index < 1 || index > candidates.length) {
      return { ok: false, reason: `序号无效，请输入 1 到 ${candidates.length} 之间的数字` };
    }
    return { ok: true, pipeline: candidates[index - 1], matchedBy: 'index' };
  }

  const byName = matchByName(trimmed, candidates);
  if (byName) {
    return { ok: true, pipeline: byName, matchedBy: 'name' };
  }

  const partialCount = candidates.filter(
    (p) => normalize(p.name).includes(normalize(trimmed)) || normalize(trimmed).includes(normalize(p.name)),
  ).length;

  if (partialCount > 1) {
    return { ok: false, reason: '匹配到多条流水线，请输入更完整的名称或改用序号' };
  }

  return { ok: false, reason: '未找到对应流水线，请输入列表中的序号或名称' };
}

export function buildPipelineSelectionExamples(candidates: PipelineItem[]): string[] {
  const examples = candidates.slice(0, 2).map((_, index) => String(index + 1));
  const nameExample = candidates[0]?.name;
  if (nameExample && nameExample.length <= 24) {
    examples.push(nameExample);
  }
  return examples;
}
