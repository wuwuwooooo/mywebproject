import type { PipelineItem } from '../data/mockPipelines';
import type { PipelineRunConfig } from './pipelineRunConfig';
import {
  formatRunConfigSummary,
  getPrimarySourceBranch,
  getPrimarySourceRepo,
} from './pipelineRunConfig';

export interface PipelineRunArtifact {
  name: string;
  url: string;
  type: 'jar' | 'docker' | 'npm' | 'report' | 'log';
  size?: string;
}

export interface PipelineRunReport {
  name: string;
  url: string;
  type: 'test' | 'coverage' | 'scan' | 'build';
}

export type PipelineRunJobStatus = 'pending' | 'running' | 'success' | 'failed' | 'skipped';

export interface PipelineRunProgressItem {
  stageName: string;
  jobName: string;
  status: PipelineRunJobStatus;
}

export interface PipelineRunResult {
  runId: string;
  runNumber: number;
  pipelineId: string;
  pipelineName: string;
  status: 'success' | 'failed' | 'cancelled';
  duration: string;
  triggeredBy: string;
  triggeredAt: string;
  failedStage?: string;
  failedJob?: string;
  logExcerpt?: string;
  artifacts: PipelineRunArtifact[];
  reports: PipelineRunReport[];
  runDetailUrl: string;
  runConfigSummary?: string;
  sourceBranch?: string;
  sourceRepo?: string;
  variables?: Record<string, string>;
  progressItems?: PipelineRunProgressItem[];
}

function nowDatetime(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 演示用：部分流水线固定失败，便于展示智能排错 */
function shouldSimulateFailure(pipeline: PipelineItem): boolean {
  if (pipeline.lastRunStatus === 'failed') return true;
  if (/pipe_java_maven|编译构建-日常/i.test(pipeline.name)) return true;
  return false;
}

export function buildPipelineRunProgressItems(pipeline: PipelineItem): PipelineRunProgressItem[] {
  return pipeline.stages.flatMap((stage) =>
    stage.jobs.map((job) => ({
      stageName: stage.name,
      jobName: job.name,
      status: 'pending' as const,
    })),
  );
}

function buildSuccessResult(
  pipeline: PipelineItem,
  runConfig?: PipelineRunConfig,
  progressItems?: PipelineRunProgressItem[],
): PipelineRunResult {
  const runNumber = (pipeline.lastRunNumber ?? 0) + 1;
  const sourceBranch = runConfig ? getPrimarySourceBranch(runConfig) : pipeline.sourceBranch;
  const sourceRepo = runConfig ? getPrimarySourceRepo(runConfig) : pipeline.sourceRepo;
  const isJava = /java|maven/i.test(pipeline.name) || pipeline.tags.includes('Java');
  const isFrontend = /前端|frontend|npm/i.test(pipeline.name);

  const artifacts: PipelineRunArtifact[] = isJava
    ? [
        {
          name: `${sourceRepo}-${sourceBranch}.jar`,
          url: `https://repo.dev.gitee.work/artifacts/${pipeline.id}/run-${runNumber}/app.jar`,
          type: 'jar',
          size: '18.6 MB',
        },
      ]
    : isFrontend
      ? [
          {
            name: 'dist.tar.gz',
            url: `https://repo.dev.gitee.work/artifacts/${pipeline.id}/run-${runNumber}/dist.tar.gz`,
            type: 'npm',
            size: '4.2 MB',
          },
          {
            name: 'demo/frontend:latest',
            url: `https://repo.dev.gitee.work/docker/${pipeline.id}/frontend:latest`,
            type: 'docker',
          },
        ]
      : [
          {
            name: 'build-output.zip',
            url: `https://repo.dev.gitee.work/artifacts/${pipeline.id}/run-${runNumber}/output.zip`,
            type: 'report',
            size: '2.1 MB',
          },
        ];

  const reports: PipelineRunReport[] = [
    {
      name: '单元测试报告',
      url: `https://pipe.dev.gitee.work/runs/${pipeline.id}/${runNumber}/reports/unit-test`,
      type: 'test',
    },
    {
      name: '代码覆盖率报告',
      url: `https://pipe.dev.gitee.work/runs/${pipeline.id}/${runNumber}/reports/coverage`,
      type: 'coverage',
    },
  ];

  return {
    runId: `run-${pipeline.id}-${Date.now()}`,
    runNumber,
    pipelineId: pipeline.id,
    pipelineName: pipeline.name,
    status: 'success',
    duration: '2m 18s',
    triggeredBy: 'osc-admin（AI 助手）',
    triggeredAt: nowDatetime(),
    artifacts,
    reports,
    runDetailUrl: `https://pipe.dev.gitee.work/pipelines/${pipeline.id}/runs/${runNumber}`,
    runConfigSummary: runConfig ? formatRunConfigSummary(runConfig) : undefined,
    sourceBranch,
    sourceRepo,
    variables: runConfig
      ? Object.fromEntries(runConfig.variables.map((v) => [v.key, v.value]))
      : undefined,
    progressItems: progressItems?.map((item) => ({ ...item, status: 'success' })),
  };
}

function buildFailureResult(
  pipeline: PipelineItem,
  runConfig?: PipelineRunConfig,
  progressItems?: PipelineRunProgressItem[],
): PipelineRunResult {
  const runNumber = (pipeline.lastRunNumber ?? 0) + 1;
  const sourceBranch = runConfig ? getPrimarySourceBranch(runConfig) : pipeline.sourceBranch;
  const sourceRepo = runConfig ? getPrimarySourceRepo(runConfig) : pipeline.sourceRepo;
  const buildStage = pipeline.stages.find((s) => /构建|build/i.test(s.name)) ?? pipeline.stages[0];
  const failedJob = buildStage?.jobs.find((j) => /maven|编译|构建|build/i.test(j.name)) ?? buildStage?.jobs[0];

  const finalProgress = progressItems?.map((item) => {
    if (item.stageName === buildStage?.name && item.jobName === failedJob?.name) {
      return { ...item, status: 'failed' as const };
    }
    const itemIndex = progressItems.indexOf(item);
    const failedIndex = progressItems.findIndex(
      (p) => p.stageName === buildStage?.name && p.jobName === failedJob?.name,
    );
    if (failedIndex >= 0 && itemIndex < failedIndex) return { ...item, status: 'success' as const };
    if (failedIndex >= 0 && itemIndex > failedIndex) return { ...item, status: 'pending' as const };
    return item;
  });

  return {
    runId: `run-${pipeline.id}-${Date.now()}`,
    runNumber,
    pipelineId: pipeline.id,
    pipelineName: pipeline.name,
    status: 'failed',
    duration: '1m 05s',
    triggeredBy: 'osc-admin（AI 助手）',
    triggeredAt: nowDatetime(),
    failedStage: buildStage?.name ?? '构建',
    failedJob: failedJob?.name ?? 'Maven 构建',
    logExcerpt: `[ERROR] Failed to execute goal org.apache.maven.plugins:maven-compiler-plugin:3.11.0:compile
[ERROR] /src/main/java/com/demo/service/UserService.java:[42,17] cannot find symbol
  symbol:   method getProfile()
  location: variable user of type com.demo.model.User
[ERROR] /src/main/java/com/demo/service/UserService.java:[58,9] cannot find symbol
[ERROR] -> [Help 1]
[INFO] BUILD FAILURE`,
    artifacts: [],
    reports: [
      {
        name: '失败阶段日志',
        url: `https://pipe.dev.gitee.work/runs/${pipeline.id}/${runNumber}/logs/build`,
        type: 'build',
      },
    ],
    runDetailUrl: `https://pipe.dev.gitee.work/pipelines/${pipeline.id}/runs/${runNumber}`,
    runConfigSummary: runConfig ? formatRunConfigSummary(runConfig) : undefined,
    sourceBranch,
    sourceRepo,
    variables: runConfig
      ? Object.fromEntries(runConfig.variables.map((v) => [v.key, v.value]))
      : undefined,
    progressItems: finalProgress,
  };
}

/**
 * 演示/修复流程专用：构建一条「必定失败」的运行结果。
 * 日志为 Maven 编译错误，可命中知识库 maven-compile 场景，便于展示智能排错。
 */
export function buildDemoFailureResult(pipeline: PipelineItem): PipelineRunResult {
  return buildFailureResult(pipeline);
}

export async function simulatePipelineRunAsync(
  pipeline: PipelineItem,
  runConfig?: PipelineRunConfig,
  onProgress?: (items: PipelineRunProgressItem[]) => void,
  options?: { forceOutcome?: 'success' | 'failed' },
): Promise<PipelineRunResult> {
  const items = buildPipelineRunProgressItems(pipeline);
  const willFail = options?.forceOutcome
    ? options.forceOutcome === 'failed'
    : shouldSimulateFailure(pipeline);
  const failStage = pipeline.stages.find((s) => /构建|build/i.test(s.name)) ?? pipeline.stages[0];
  const failJob =
    failStage?.jobs.find((j) => /maven|编译|构建|build/i.test(j.name)) ?? failStage?.jobs[0];

  for (let i = 0; i < items.length; i += 1) {
    items[i] = { ...items[i], status: 'running' };
    onProgress?.(items.map((item) => ({ ...item })));

    await new Promise((resolve) => setTimeout(resolve, 480 + i * 120));

    if (willFail && items[i].stageName === failStage?.name && items[i].jobName === failJob?.name) {
      items[i] = { ...items[i], status: 'failed' };
      onProgress?.(items.map((item) => ({ ...item })));
      return buildFailureResult(pipeline, runConfig, items);
    }

    items[i] = { ...items[i], status: 'success' };
    onProgress?.(items.map((item) => ({ ...item })));
  }

  return buildSuccessResult(pipeline, runConfig, items);
}
