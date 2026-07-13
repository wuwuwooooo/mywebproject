import type { PipelineItem } from '../data/mockPipelines';
import type { PipelineJobRun, PipelineRunDetail } from '../data/mockPipelineRunDetail';
import type { PipelineRunResult } from './aiPipelineRunSimulator';

export function buildRunResultForJob(
  pipeline: PipelineItem,
  runDetail: PipelineRunDetail,
  job: PipelineJobRun,
): PipelineRunResult {
  return {
    runId: `run-${pipeline.id}-${runDetail.runNumber}`,
    runNumber: runDetail.runNumber,
    pipelineId: pipeline.id,
    pipelineName: pipeline.name,
    status: 'failed',
    duration: job.duration ?? runDetail.duration,
    triggeredBy: runDetail.triggeredBy,
    triggeredAt: runDetail.triggeredAt,
    failedStage: job.stageName,
    failedJob: job.name,
    logExcerpt: job.logContent,
    artifacts: [],
    reports: [],
    runDetailUrl: `https://pipe.dev.gitee.work/pipelines/${pipeline.id}/runs/${runDetail.runNumber}`,
  };
}
