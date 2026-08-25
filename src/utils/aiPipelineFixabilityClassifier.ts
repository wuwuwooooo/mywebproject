import type { PipelineItem } from '../data/mockPipelines';
import type { PipelineRunResult } from './aiPipelineRunSimulator';
import type { AiTroubleshootAnalysis } from './aiPipelineRunTroubleshooter';

export type PipelineFixCategory =
  | 'dependency_version'
  | 'compile_command'
  | 'artifact_path'
  | 'parameter_definition';

export type PipelineUnfixableCategory =
  | 'code_error'
  | 'credential_expired'
  | 'host_agent_failure'
  | 'plugin_issue';

export type PipelineFixabilityResult =
  | {
      fixable: true;
      fixCategory: PipelineFixCategory;
      summary: string;
    }
  | {
      fixable: false;
      unfixableCategory: PipelineUnfixableCategory;
      hint?: string;
    };

function logText(runResult: PipelineRunResult, troubleshoot: AiTroubleshootAnalysis): string {
  return [
    runResult.logExcerpt ?? '',
    ...troubleshoot.evidenceLogs.map((item) => item.content),
    troubleshoot.oneLineDiagnosis,
    troubleshoot.rootCause,
  ].join('\n');
}

/** 判定失败是否属于流水线配置可自动修复范畴（对齐 fix-pipeline Skill M2） */
export function classifyPipelineFixability(
  _pipeline: PipelineItem,
  runResult: PipelineRunResult,
  troubleshoot: AiTroubleshootAnalysis,
): PipelineFixabilityResult {
  const text = logText(runResult, troubleshoot);

  if (troubleshoot.scenario === 'agent-offline' || /Agent离线|Agent offline|sa register error/i.test(text)) {
    return {
      fixable: false,
      unfixableCategory: 'host_agent_failure',
      hint: '构建/部署目标主机或 Agent 异常，请检查主机状态与环境。',
    };
  }

  if (
    troubleshoot.scenario === 'artifact-upload' &&
    /401|403|认证|Unauthorized|Forbidden/i.test(text)
  ) {
    return {
      fixable: false,
      unfixableCategory: 'credential_expired',
      hint: '凭证失效需在「凭证管理」中更新，流水线配置无需修改。',
    };
  }

  if (/Unsupported class file major version|java\.version|JDK_VERSION/i.test(text)) {
    return {
      fixable: true,
      fixCategory: 'dependency_version',
      summary: '检测到 JDK/依赖版本与项目要求不一致，可通过调整流水线全局参数修复。',
    };
  }

  if (/Unknown lifecycle phase|MAVEN_GOALS|mvn: command|lifecycle phase/i.test(text)) {
    return {
      fixable: true,
      fixCategory: 'compile_command',
      summary: '检测到编译命令或 Maven Goals 配置有误，可修正构建命令后重试。',
    };
  }

  if (
    /No such file|not found.*artifact|制品.*不存在|glob.*0 match/i.test(text) &&
    troubleshoot.scenario === 'artifact-upload'
  ) {
    return {
      fixable: true,
      fixCategory: 'artifact_path',
      summary: '制品上传路径与上游构建产物不一致，可修正上传步骤中的构建物地址。',
    };
  }

  if (/\$\{[A-Z0-9_]+\}|参数未定义|variable.*not defined|类型错误/i.test(text)) {
    return {
      fixable: true,
      fixCategory: 'parameter_definition',
      summary: '运行参数未定义或类型不匹配，可补充/修正流水线全局参数。',
    };
  }

  if (
    troubleshoot.scenario === 'maven-compile' &&
    /cannot find symbol|Compilation failure/i.test(text)
  ) {
    return {
      fixable: false,
      unfixableCategory: 'code_error',
      hint: '本次失败属于代码或依赖源码问题，请修改源码或 pom 依赖后重新提交再运行。',
    };
  }

  if (troubleshoot.scenario === 'maven-test' || /surefire|assertion|test failure/i.test(text)) {
    return {
      fixable: false,
      unfixableCategory: 'code_error',
      hint: '本次失败属于测试逻辑问题，请修改测试或业务代码后重新运行。',
    };
  }

  if (troubleshoot.scenario === 'generic') {
    return { fixable: false, unfixableCategory: 'plugin_issue' };
  }

  return { fixable: false, unfixableCategory: 'plugin_issue' };
}

export const FIX_CATEGORY_LABELS: Record<PipelineFixCategory, string> = {
  dependency_version: '依赖版本错误',
  compile_command: '编译命令错误',
  artifact_path: '构建物地址错误',
  parameter_definition: '参数定义问题',
};
