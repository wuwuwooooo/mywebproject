import { parse, stringify } from 'yaml';
import type { PipelineStageSummary } from '../data/mockPipelines';

export interface ParsedPipelineYaml {
  pipelineName?: string;
  variables?: Record<string, unknown>;
  sources?: Record<string, unknown>;
  stages?: Record<string, { jobs?: Record<string, PipelineJobYaml> }>;
  strategy?: Record<string, unknown>;
  notify?: Record<string, unknown>;
}

export interface PipelineJobYaml {
  plugin?: string;
  type?: string;
  name?: string;
  dependsOn?: string[];
  [key: string]: unknown;
}

/** 格式化 YAML 文本 */
export function formatPipelineYaml(text: string): string {
  const doc = parse(text);
  return stringify(doc, { indent: 2, lineWidth: 0 });
}

/** 从 YAML 解析流水线名称 */
export function parsePipelineName(yamlText: string): string | undefined {
  try {
    const doc = parse(yamlText) as ParsedPipelineYaml;
    return typeof doc.pipelineName === 'string' ? doc.pipelineName : undefined;
  } catch {
    return undefined;
  }
}

/** 从 YAML 解析阶段与任务（用于列表展示） */
export function parseStagesFromYaml(yamlText: string): PipelineStageSummary[] {
  try {
    const doc = parse(yamlText) as ParsedPipelineYaml;
    if (!doc.stages || typeof doc.stages !== 'object') return [];

    return Object.entries(doc.stages).map(([stageId, stage]) => {
      const stageRecord = stage as { name?: string; jobs?: Record<string, PipelineJobYaml> };
      const jobs = stageRecord?.jobs ?? {};
      const stageName =
        typeof stageRecord?.name === 'string' && stageRecord.name.trim()
          ? stageRecord.name.trim()
          : stageId;
      return {
        id: stageId,
        name: stageName,
        jobs: Object.entries(jobs).map(([jobId, job]) => ({
          id: jobId,
          name: typeof job?.name === 'string' ? job.name : jobId,
          plugin: job?.plugin ? String(job.plugin) : job?.type ? String(job.type) : undefined,
          dependsOn: Array.isArray(job?.dependsOn) ? job.dependsOn.map(String) : undefined,
        })),
      };
    });
  } catch {
    return [];
  }
}

/** 从 YAML 解析源信息摘要 */
export function parseSourceInfoFromYaml(yamlText: string): string {
  try {
    const doc = parse(yamlText) as ParsedPipelineYaml;
    if (!doc.sources || typeof doc.sources !== 'object') return '-';

    for (const source of Object.values(doc.sources)) {
      const s = source as { repo?: string; endpoint?: string; branch?: string };
      const repo = s.repo ?? s.endpoint;
      if (repo) {
        const repoShort = repo
          .replace(/^https?:\/\/[^/]+\//, '')
          .replace(/\.git$/, '');
        return `${repoShort} · ${s.branch ?? 'master'}`;
      }
    }
    return '-';
  } catch {
    return '-';
  }
}

/** 将流水线名称写入 YAML 的 pipelineName 字段 */
export function applyPipelineNameToYaml(yaml: string, name: string): string {
  const trimmed = name.trim();
  if (/^pipelineName:/m.test(yaml)) {
    return yaml.replace(/^pipelineName:\s*.+$/m, `pipelineName: ${trimmed}`);
  }
  return `pipelineName: ${trimmed}\n\n${yaml}`;
}

/** 标识符规则：字母开头，字母数字下划线 */
export function isValidIdentifier(id: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9_]*$/.test(id);
}

/** 检测任务依赖是否存在循环引用 */
export function detectCircularDependency(
  jobs: Record<string, { dependsOn?: string[] }>,
): boolean {
  const visiting = new Set<string>();
  const visited = new Set<string>();

  function dfs(jobId: string): boolean {
    if (visiting.has(jobId)) return true;
    if (visited.has(jobId)) return false;
    visiting.add(jobId);
    const deps = jobs[jobId]?.dependsOn ?? [];
    for (const dep of deps) {
      if (dfs(dep)) return true;
    }
    visiting.delete(jobId);
    visited.add(jobId);
    return false;
  }

  return Object.keys(jobs).some((id) => dfs(id));
}
