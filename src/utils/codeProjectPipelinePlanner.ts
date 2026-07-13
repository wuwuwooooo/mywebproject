import type { CodeProject, CodeProjectType } from '../data/mockCodeProjects';
import { CODE_PROJECT_TYPE_LABELS } from '../data/mockCodeProjects';
import type { PipelinePromptAnalysis, PipelineScenario } from './aiPipelinePromptAnalyzer';
import { analyzePipelinePrompt } from './aiPipelinePromptAnalyzer';

/** 工程类型默认可生成的集成流水线场景 */
export function inferScenarioFromProject(project: CodeProject): PipelineScenario {
  switch (project.projectType) {
    case 'maven':
    case 'gradle':
      return 'full_cicd';
    case 'npm':
      return 'npm_full_cicd';
    case 'docker':
      return 'docker_cicd';
    case 'go':
    case 'python':
      return 'docker_cicd';
    default:
      return 'generic';
  }
}

export function getIntegratedPipelineSummary(project: CodeProject): string {
  const typeLabel = CODE_PROJECT_TYPE_LABELS[project.projectType];
  switch (project.projectType) {
    case 'maven':
    case 'gradle':
      return `${typeLabel}：Maven/Gradle 构建 → 镜像构建 → K8s 部署`;
    case 'npm':
      return `${typeLabel}：NPM 构建 → 镜像构建 → K8s 部署`;
    case 'docker':
      return `${typeLabel}：镜像构建 → K8s 部署`;
    case 'go':
      return `${typeLabel}：Go 编译构建 → 镜像构建 → K8s 部署`;
    case 'python':
      return `${typeLabel}：Python 打包 → 镜像构建 → K8s 部署`;
    default:
      return `${typeLabel}：基础构建与部署骨架`;
  }
}

export function buildDefaultPromptFromProject(project: CodeProject): string {
  const typeLabel = CODE_PROJECT_TYPE_LABELS[project.projectType];
  return `为代码库「${project.name}」创建一条${typeLabel}集成流水线：代码提交后自动触发，完成构建并部署到 ${project.defaultBranch === 'main' || project.defaultBranch === 'master' ? '测试' : '对应'}环境。`;
}

function slugSourceId(repoPath: string): string {
  const slug = repoPath.split('/').pop() ?? 'code-source';
  return slug.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 32) || 'code-source';
}

function defaultPipelineName(project: CodeProject): string {
  return `${project.name} 集成流水线`;
}

/** 将代码库工程上下文合并进 Prompt 分析结果 */
export function mergeProjectIntoAnalysis(
  analysis: PipelinePromptAnalysis,
  project: CodeProject,
  prompt: string,
  branch?: string,
): PipelinePromptAnalysis {
  const trimmedPrompt = prompt.trim();
  const projectScenario = inferScenarioFromProject(project);
  const scenario = trimmedPrompt ? analysis.scenario : projectScenario;

  const imageName =
    project.imageName ??
    `demo/${project.name.replace(/[^a-zA-Z0-9-]/g, '-').toLowerCase()}:latest`;

  return {
    ...analysis,
    scenario,
    pipelineName:
      trimmedPrompt && analysis.pipelineName !== 'YAML 流水线' && !/集成流水线$/.test(analysis.pipelineName)
        ? analysis.pipelineName
        : defaultPipelineName(project),
    sourceId: slugSourceId(project.repoPath),
    branch: branch?.trim() || project.defaultBranch,
    endpoint: project.endpoint,
    jdkVersion: project.jdkVersion ?? analysis.jdkVersion,
    mavenVersion: project.mavenVersion ?? analysis.mavenVersion,
    nodeVersion: project.nodeVersion ?? analysis.nodeVersion,
    imageName,
    enableAutoTrigger: trimmedPrompt ? analysis.enableAutoTrigger : true,
    summary: trimmedPrompt ? analysis.summary : getIntegratedPipelineSummary(project),
    codeProjectType: project.projectType,
    codeProjectName: project.name,
    stages:
      scenario === 'full_cicd' || scenario === 'npm_full_cicd' || scenario === 'docker_cicd'
        ? scenario === 'docker_cicd'
          ? ['image', 'deploy']
          : ['compile', 'image', 'deploy']
        : analysis.stages,
  };
}

export function analyzePipelineWithProject(
  prompt: string,
  project: CodeProject,
  branch?: string,
): PipelinePromptAnalysis {
  const base = analyzePipelinePrompt(prompt.trim() || buildDefaultPromptFromProject(project));
  return mergeProjectIntoAnalysis(base, project, prompt, branch);
}

export function getProjectTypeLabel(type: CodeProjectType): string {
  return CODE_PROJECT_TYPE_LABELS[type];
}
