import { parse, LineCounter } from 'yaml';
import {
  detectCircularDependency,
  isValidIdentifier,
  type ParsedPipelineYaml,
  type PipelineJobYaml,
} from './pipelineYamlUtils';

export interface YamlValidationError {
  line: number;
  message: string;
  helpLink?: { label: string; url: string };
}

const YAML_HELP_BASE = 'https://help.gitee.com/pipe/yaml-pipeline';

/** 校验 YAML 流水线配置，返回错误列表 */
export function validatePipelineYaml(yamlText: string): YamlValidationError[] {
  const errors: YamlValidationError[] = [];
  const lineCounter = new LineCounter();
  const lines = yamlText.split('\n');

  let doc: ParsedPipelineYaml;
  try {
    doc = parse(yamlText, { lineCounter }) as ParsedPipelineYaml;
  } catch (e) {
    const err = e as { linePos?: { line: number }; message?: string };
    const line = err.linePos?.line ?? 1;
    errors.push({
      line,
      message: err.message ?? 'YAML 语法错误',
    });
    return errors;
  }

  if (!doc.stages) {
    errors.push({
      line: lines.length,
      message: '未声明阶段，请添加 stages',
      helpLink: { label: 'YAML 配置', url: `${YAML_HELP_BASE}#stages` },
    });
    return errors;
  }

  if (typeof doc.stages !== 'object' || Object.keys(doc.stages).length === 0) {
    errors.push({
      line: findKeyLine(lines, 'stages') ?? lines.length,
      message: '未声明阶段，请添加 stages',
      helpLink: { label: 'YAML 配置', url: `${YAML_HELP_BASE}#stages` },
    });
    return errors;
  }

  const stageIds = new Set<string>();
  const jobStageMap = new Map<string, string>();
  for (const [stageId, stage] of Object.entries(doc.stages)) {
    for (const jobId of Object.keys(stage?.jobs ?? {})) {
      jobStageMap.set(jobId, stageId);
    }
  }

  for (const [stageId, stage] of Object.entries(doc.stages)) {
    const stageLine = findKeyLine(lines, stageId) ?? 1;

    if (!isValidIdentifier(stageId)) {
      errors.push({
        line: stageLine,
        message: `阶段标识「${stageId}」不符合规则，需以字母开头，仅含字母、数字、下划线`,
      });
    }
    if (stageIds.has(stageId)) {
      errors.push({ line: stageLine, message: `阶段标识「${stageId}」重复` });
    }
    stageIds.add(stageId);

    if (!stage?.jobs || typeof stage.jobs !== 'object' || Object.keys(stage.jobs).length === 0) {
      errors.push({
        line: stageLine,
        message: '至少添加一个 jobs',
        helpLink: { label: 'jobs 配置', url: `${YAML_HELP_BASE}#jobs` },
      });
      continue;
    }

    const jobIds = new Set<string>();
    const allJobs: Record<string, PipelineJobYaml> = {};

    for (const [jobId, job] of Object.entries(stage.jobs)) {
      const jobLine = findNestedKeyLine(lines, stageId, jobId) ?? stageLine;
      allJobs[jobId] = job;

      if (!isValidIdentifier(jobId)) {
        errors.push({
          line: jobLine,
          message: `任务标识「${jobId}」不符合规则，需以字母开头，仅含字母、数字、下划线`,
        });
      }
      if (jobIds.has(jobId)) {
        errors.push({ line: jobLine, message: `任务标识「${jobId}」重复` });
      }
      jobIds.add(jobId);

      validateJob(job, jobLine, errors);

      if (Array.isArray(job.dependsOn)) {
        for (const dep of job.dependsOn) {
          const depStageId = jobStageMap.get(dep);
          if (!depStageId) {
            errors.push({
              line: jobLine,
              message: `任务「${jobId}」依赖的任务「${dep}」不存在`,
            });
          } else if (depStageId !== stageId) {
            errors.push({
              line: jobLine,
              message: `任务「${jobId}」的 dependsOn 不能引用其他阶段的任务「${dep}」，阶段间按 stages 顺序串行执行`,
            });
          }
        }
      }
    }

    if (detectCircularDependency(allJobs)) {
      errors.push({
        line: stageLine,
        message: '任务间存在循环引用关系，请调整 dependsOn 内容',
      });
    }
  }

  if (doc.sources) {
    for (const [, sourceValue] of Object.entries(doc.sources)) {
      if (!sourceValue || typeof sourceValue !== 'object') continue;
      const source = sourceValue as { repo?: string; endpoint?: string; branch?: string };
      const hasRepo = Boolean(source.repo?.trim());
      const hasEndpoint = Boolean(source.endpoint?.trim());
      if (!hasRepo && !hasEndpoint) {
        errors.push({
          line: findKeyLine(lines, 'sources') ?? 1,
          message: 'sources 缺少必填属性 endpoint 或 repo（代码库地址）',
        });
      }
      if (!source.branch) {
        errors.push({
          line: findKeyLine(lines, 'branch') ?? 1,
          message: 'sources 缺少必填属性 branch（分支）',
        });
      }
    }
  }

  return errors;
}

function validateJob(job: PipelineJobYaml, line: number, errors: YamlValidationError[]) {
  const plugin = job.plugin ?? job.type;
  if (!plugin) {
    errors.push({ line, message: '任务缺少 plugin 或 type 属性' });
    return;
  }

  const pluginId = String(plugin).split('@')[0];
  if (pluginId === 'HOST_SCRIPT') {
    if (!job.language) {
      errors.push({ line, message: 'HOST_SCRIPT 插件缺少必填属性 language' });
    }
    if (!job.os) {
      errors.push({ line, message: 'HOST_SCRIPT 插件缺少必填属性 os' });
    }
    if (!job.command) {
      errors.push({ line, message: 'HOST_SCRIPT 插件缺少必填属性 command' });
    }
    if (!job.resourceId || (Array.isArray(job.resourceId) && job.resourceId.length === 0)) {
      errors.push({ line, message: 'HOST_SCRIPT 插件缺少必填属性 resourceId（执行主机）' });
    }
  }
}

function findKeyLine(lines: string[], key: string): number | undefined {
  const pattern = new RegExp(`^\\s*${key}\\s*:`);
  for (let i = 0; i < lines.length; i++) {
    if (pattern.test(lines[i])) return i + 1;
  }
  return undefined;
}

function findNestedKeyLine(lines: string[], parentKey: string, childKey: string): number | undefined {
  let inParent = false;
  let parentIndent = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(/^(\s*)(\S+)/);
    if (!match) continue;
    const indent = match[1].length;
    const key = match[2].replace(/:$/, '');
    if (key === parentKey) {
      inParent = true;
      parentIndent = indent;
      continue;
    }
    if (inParent && indent <= parentIndent && key !== 'jobs') {
      inParent = false;
    }
    if (inParent && key === childKey && indent > parentIndent) {
      return i + 1;
    }
  }
  return undefined;
}
