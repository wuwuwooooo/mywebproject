import type { PipelineItem, PipelineRunStatus, StageRunStatus } from './mockPipelines';

export type JobRunStatus = 'success' | 'failed' | 'running' | 'pending' | 'skipped' | 'cancelled';

export interface PipelineJobRun {
  id: string;
  stageId: string;
  stageName: string;
  name: string;
  plugin?: string;
  pluginId?: string;
  agentId?: string;
  status: JobRunStatus;
  duration?: string;
  logContent: string;
}

/** 0904迭代：单次执行尝试（首次执行 / 重试） */
export interface PipelineRunAttempt {
  attemptIndex: number;
  label: string;
  /** jobId -> 该次尝试的日志内容覆盖 */
  logContentOverride?: Record<string, string>;
  status: PipelineRunStatus;
}

export interface PipelineRunDetail {
  pipelineId: string;
  runNumber: number;
  status: PipelineRunStatus;
  duration: string;
  triggeredAt: string;
  triggeredBy: string;
  jobs: PipelineJobRun[];
  failedJobId?: string;
  /** 0904迭代：执行尝试列表（含重试） */
  attempts?: PipelineRunAttempt[];
}

const MAVEN_FAIL_LOG = `[INFO] Scanning for projects...
[INFO] Building demo-service 1.0.0
[INFO] --- maven-compiler-plugin:3.11.0:compile (default-compile) @ demo-service ---
[ERROR] Failed to execute goal org.apache.maven.plugins:maven-compiler-plugin:3.11.0:compile
[ERROR] /src/main/java/com/demo/service/UserService.java:[42,17] cannot find symbol
  symbol:   method getProfile()
  location: variable user of type com.demo.model.User
[ERROR] -> [Help 1]
[INFO] BUILD FAILURE`;

const JSON_FAIL_LOG = `[INFO] Executing Maven build...
[ERROR] com.alibaba.fastjson.JSONException: illegal identifier : \`pos 12, line 1, column 13
    at com.alibaba.fastjson.parser.DefaultJSONParser.parse(DefaultJSONParser.java:1487)
    at com.demo.config.ConfigLoader.load(ConfigLoader.java:33)
[ERROR] Failed to parse pipeline parameter JSON
[INFO] BUILD FAILURE`;

const AGENT_OFFLINE_LOG = `[2026-07-03 16:22:44] [INFO] Starting shell script on host build-agent-02
[2026-07-03 16:22:44] [INFO] Registering service agent with engine...
[2026-07-03 16:22:45] [ERROR] Request sa register error, detail: {"code":912,"msg":"Agent离线","data":null}
[2026-07-03 16:22:45] [ERROR] Task execution aborted: host agent is offline
[2026-07-03 16:22:45] [INFO] Task finished with status: FAILED`;

const SONAR_FAIL_LOG = `[INFO] SonarQube analysis started
[ERROR] QUALITY GATE STATUS: FAILED - Coverage on New Code 62.1% (required ≥ 80%)
[ERROR] Failed to pass quality gate on project pipe_java_maven
[INFO] ANALYSIS FAILED`;

function successLog(jobName: string): string {
  return `[INFO] Task "${jobName}" started
[INFO] Executing plugin steps...
[INFO] Task "${jobName}" completed successfully
[INFO] Duration: 6s`;
}

function resolveJobMeta(jobName: string): { pluginId: string; agentId?: string; duration: string } {
  const name = jobName.toLowerCase();
  if (/shell|脚本/.test(name)) {
    return { pluginId: 'HOST_SCRIPT@v1.0.0', agentId: 'ag-8f2a1c3b', duration: '8s' };
  }
  if (/maven|unittest|单元/.test(name)) {
    return { pluginId: 'MAVEN_UNIT_TEST@v1.0.0', duration: '12s' };
  }
  if (/sonar|扫描/.test(name)) {
    return { pluginId: 'SONARQUBE@v1.0.0', duration: '6s' };
  }
  return { pluginId: 'JAVA_MAVEN_BUILD@v1.0.0', duration: '6s' };
}

function resolveJobLog(jobName: string, status: JobRunStatus): string {
  if (status !== 'failed') return successLog(jobName);
  const name = jobName.toLowerCase();
  if (/maven|编译|构建|build|compile|打包/.test(name)) {
    return /json|参数|config/i.test(name) ? JSON_FAIL_LOG : MAVEN_FAIL_LOG;
  }
  if (/shell|脚本|主机|agent|子流水线|trigger/.test(name)) return AGENT_OFFLINE_LOG;
  if (/sonar|扫描|质量|漏洞/.test(name)) return SONAR_FAIL_LOG;
  return `[ERROR] Task "${jobName}" failed with exit code 1
[ERROR] See full log for details`;
}

function mapStageStatusToJobs(
  stageStatus: StageRunStatus,
  stage: PipelineItem['stages'][number],
): JobRunStatus[] {
  if (stageStatus === 'success') return stage.jobs.map(() => 'success' as const);
  if (stageStatus === 'skipped') return stage.jobs.map(() => 'skipped' as const);
  if (stageStatus === 'pending') return stage.jobs.map(() => 'pending' as const);
  if (stageStatus === 'failed') {
    return stage.jobs.map((_, index) => (index === stage.jobs.length - 1 ? 'failed' : 'success'));
  }
  return stage.jobs.map(() => 'pending' as const);
}

export function buildPipelineRunDetail(pipeline: PipelineItem): PipelineRunDetail {
  const jobs: PipelineJobRun[] = [];
  let failedJobId: string | undefined;

  pipeline.stages.forEach((stage, stageIndex) => {
    const stageStatus = pipeline.stageRunStatuses[stageIndex] ?? 'pending';
    const jobStatuses = mapStageStatusToJobs(stageStatus, stage);

    stage.jobs.forEach((job, jobIndex) => {
      const status = jobStatuses[jobIndex] ?? 'pending';
      const meta = resolveJobMeta(job.name);
      if (status === 'failed') failedJobId = job.id;
      jobs.push({
        id: job.id,
        stageId: stage.id,
        stageName: stage.name,
        name: job.name,
        plugin: job.plugin,
        pluginId: job.plugin ?? meta.pluginId,
        agentId: meta.agentId,
        status,
        duration: status === 'pending' ? undefined : status === 'failed' ? meta.duration : meta.duration,
        logContent: resolveJobLog(job.name, status),
      });
    });
  });

  // 0904迭代：生成执行尝试列表（首次 + 重试）
  const attempts: PipelineRunAttempt[] = [
    { attemptIndex: 0, label: '首次执行', status: 'failed' },
    { attemptIndex: 1, label: '第 1 次重试', status: 'failed' },
    { attemptIndex: 2, label: '第 2 次重试', status: pipeline.lastRunStatus },
  ];

  // 为失败job生成不同尝试的日志覆盖
  if (failedJobId) {
    attempts[0].logContentOverride = {
      [failedJobId]: `[INFO] Task started\n[ERROR] Initial execution failed with exit code 1\n[ERROR] Connection timeout to build server\n[INFO] BUILD FAILURE`,
    };
    attempts[1].logContentOverride = {
      [failedJobId]: `[INFO] Retry #1 started\n[INFO] Reconnecting to build server...\n[ERROR] Build server still unavailable\n[INFO] BUILD FAILURE`,
    };
    // 最后一次重试使用原始日志（已是最新状态）
  }

  // 原型演示：失败详情页补充一个「运行中」与一个「已取消」任务，
  // 以覆盖底部操作按钮组的全部状态（运行中=取消/跳过，已取消=重试/日志）。
  if (failedJobId) {
    const successJobs = jobs.filter((job) => job.status === 'success');
    if (successJobs[0]) successJobs[0].status = 'running';
    if (successJobs[1]) successJobs[1].status = 'cancelled';
  }

  return {
    pipelineId: pipeline.id,
    runNumber: pipeline.lastRunNumber ?? 1,
    status: pipeline.lastRunStatus,
    duration: pipeline.lastRunDuration ?? '-',
    triggeredAt: pipeline.lastRunTime,
    triggeredBy: pipeline.triggerUser,
    jobs,
    failedJobId,
    attempts,
  };
}

export function findJobRun(detail: PipelineRunDetail, jobId: string): PipelineJobRun | undefined {
  return detail.jobs.find((job) => job.id === jobId);
}

export function getFailedJobs(detail: PipelineRunDetail): PipelineJobRun[] {
  return detail.jobs.filter((job) => job.status === 'failed');
}
