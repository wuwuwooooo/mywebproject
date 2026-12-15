import type { PipelineItem, PipelineRunStatus, StageRunStatus } from './mockPipelines';
import { getTriggerEventLabelByValue, getTriggerValue } from './mockPipelineSources';
import { triggerSourceLabel } from './mockPipelineGlobalVariables';
import { buildRancherDeployLog, RANCHER_DEPLOY_TARGETS } from './rancherDeploy';

export type JobRunStatus =
  | 'success'
  | 'failed'
  | 'running'
  | 'pending'
  | 'skipped'
  | 'cancelled'
  /** iPipe-16744：该任务正卡在人工卡位等待审批（运行级状态为 waiting_approval） */
  | 'waiting_approval';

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
  /** iPipe-16744：该任务所用插件含「人工审批」组件（＝人工卡位任务） */
  hasManualGate?: boolean;
}

/** 0904迭代：单次执行尝试（首次执行 / 重试） */
export interface PipelineRunAttempt {
  attemptIndex: number;
  label: string;
  /** jobId -> 该次尝试的日志内容覆盖 */
  logContentOverride?: Record<string, string>;
  status: PipelineRunStatus;
}

/**
 * 触发源类型。
 *
 * `manual` 之外都算「外部事件触发」——运行不是人在平台上点出来的，而是被某件事推起来的。
 * 这类运行光看「谁触发」不够用：出问题时第一个要回答的是「这次到底是谁把代码推进来的」，
 * 所以外部触发必须把事件本身一起留下来。
 *
 * 这个字段**只用于展示**（图标与配色：代码推送和 Gerrit 补丁集不该长一个样）。
 * 判断流程走哪条分支要用 `PipelineTriggerMode`，不要拿 kind 反推 ——
 * kind 里混了「源类型」（push / gerrit）和「非源入口」（schedule / webhook），
 * 直接当方式用会让「上游流水线触发的 mode 是什么」这种问题没有干净答案。
 */
export type RunTriggerSourceKind =
  | 'manual' // 平台内人工点击运行
  | 'push' // 代码库源：代码提交 / 创建标签等
  | 'pr' // 代码库源：创建或更新合并请求
  | 'webhook' // 通用 Webhook：外部系统直接投递事件
  | 'schedule' // 定时任务到点
  | 'gerrit' // Gerrit：某个变更的某个补丁集提交
  | 'upstream'; // 上游流水线（流水线源上的「上游流水线完成」事件）

/**
 * 触发方式：谁把它叫起来的。
 *
 * 只有四类，是列表页触发方式的显示口径（参数取值见 pipeline.trigger.type）。
 * 与 `PipelineRunTrigger.kind` 的区别是**语义层级**：mode 回答入口类别，
 * kind 回答具体是哪条渠道（同为 source，可能是代码推送，也可能是上游流水线）。
 * 流程里要按「定时还是 PR」分支，判断的是 `mode === 'source' && event === '创建/更新PR'`，
 * 两个字段各答一半，不互相猜。
 */
export type PipelineTriggerMode =
  | 'source' // 源级自动触发（事件见 event 字段）
  | 'schedule' // 定时任务
  | 'manual' // 平台内人工运行
  | 'api'; // 外部系统调接口 / Webhook

/**
 * 触发方式 → 界面文案。
 *
 * 文案取自 `PIPELINE_TRIGGER_SOURCE_VALUES`（列表页触发方式的显示口径），
 * 不在这里另写一份 —— 参数文档里叫「接口调用」、运行详情里叫「Webhook 触发」
 * 这种口径分裂，用户会以为是两个不同的东西。
 * 两边的键不同（记录侧用 source，枚举侧用 AUTO），因此显式映射一次。
 */
export const PIPELINE_TRIGGER_MODE_LABELS: Record<PipelineTriggerMode, string> = {
  source: triggerSourceLabel('AUTO'),
  schedule: triggerSourceLabel('TIMER'),
  manual: triggerSourceLabel('MANUAL'),
  api: triggerSourceLabel('WEBHOOK'),
};

/** 触发事件的一条明细（照抄类字段用等宽，便于核对 sha / 编号 / 表达式） */
export interface RunTriggerEventField {
  label: string;
  value: string;
  mono?: boolean;
}

/** 这次运行为什么被跑起来 */
export interface PipelineRunTrigger {
  /** 触发方式：谁把它叫起来的。流程分支一律判断这一条 */
  mode: PipelineTriggerMode;
  /**
   * 触发事件：自动触发内部的具体事件（代码提交 / 创建·更新PR / 上游流水线完成…）。
   * 只有 mode='source' 时有值，其余方式留空 —— 定时没有事件，人工点的也没有。
   */
  event?: string;
  /** 展示用的渠道类型（决定图标与配色），不参与流程判断 */
  kind: RunTriggerSourceKind;
  /** 触发源名称，如「Gitee 代码库」「Gerrit 代码评审」 */
  sourceName: string;
  /** 触发源对象：仓库名 / 上游流水线名；手动触发时为空 */
  sourceRef?: string;
  /** 一句话事件摘要；手动触发时为空 */
  summary?: string;
  /**
   * 事件明细；手动触发时为空 ——
   * 没有外部事件就不该伪造一份出来，页面上也就不该出现「查看事件」这个入口。
   */
  fields?: RunTriggerEventField[];
}

/** 是否外部事件触发：决定要不要在运行页标注触发源并展示事件 */
export function isExternalTrigger(trigger: PipelineRunTrigger): boolean {
  return trigger.mode !== 'manual';
}

/**
 * 历史列表那一列的一句话文案：方式在前、事件在后，中间用中点分隔。
 * 例：`代码提交 · feat/x → master` / `定时触发` / `手动运行 · 张三`。
 * 不写成「Gitee 代码库 · 代码提交」——用户先要判断的是「哪种方式跑起来的」。
 */
export function describeTrigger(trigger: PipelineRunTrigger): string {
  if (trigger.mode === 'source' && trigger.event) {
    // event 存的是 pipeline.trigger.event 的英文取值，界面上要翻回中文再显示
    return `${PIPELINE_TRIGGER_MODE_LABELS.source} · ${getTriggerEventLabelByValue(trigger.event)}`;
  }
  return PIPELINE_TRIGGER_MODE_LABELS[trigger.mode];
}

export interface PipelineRunDetail {
  pipelineId: string;
  runNumber: number;
  status: PipelineRunStatus;
  duration: string;
  triggeredAt: string;
  triggeredBy: string;
  /** 本次运行的触发源与触发事件（手动触发时 kind='manual'，无事件明细） */
  trigger: PipelineRunTrigger;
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
  if (/helm/.test(name)) {
    return { pluginId: 'RANCHER_HELM_DEPLOY@v1.0.0', duration: '42s' };
  }
  if (/k8s|工作负载/.test(name)) {
    return { pluginId: 'RANCHER_K8S_DEPLOY@v1.0.0', duration: '1m 6s' };
  }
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

function resolveJobLog(job: { id: string; name: string }, status: JobRunStatus): string {
  if (status === 'waiting_approval') {
    return `[INFO] Task "${job.name}" started
[INFO] 已生成审批单，等待审批人处理
[INFO] 审批通过后继续执行后续任务；任一审批人驳回则本次运行结束`;
  }
  /*
   * Rancher 部署任务的日志单独一份：它要写清以谁的身份部署、部署到哪、卡在哪一步，
   * 不是一句「Task completed」能回答的。成功与失败两版都由数据层给，
   * 免得运行时按「失败」再去拼一段临时文案、和 Pod 详情里的状态对不上。
   */
  if (RANCHER_DEPLOY_TARGETS[job.id]) {
    return buildRancherDeployLog(job.id, status === 'failed' ? 'failed' : 'success');
  }
  if (status !== 'failed') return successLog(job.name);
  const name = job.name.toLowerCase();
  if (/maven|编译|构建|build|compile|打包/.test(name)) {
    return /json|参数|config/i.test(name) ? JSON_FAIL_LOG : MAVEN_FAIL_LOG;
  }
  if (/shell|脚本|主机|agent|子流水线|trigger/.test(name)) return AGENT_OFFLINE_LOG;
  if (/sonar|扫描|质量|漏洞/.test(name)) return SONAR_FAIL_LOG;
  return `[ERROR] Task "${job.name}" failed with exit code 1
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

/* ------------------------------------------------------------------ *
 * 触发源与触发事件
 * ------------------------------------------------------------------ */

/**
 * 原型不接真实 Git，提交号由「流水线 + 运行序号」派生。
 * 必须是纯函数：同一个运行每次渲染都要得到同一个 sha，否则刷新页面编号会变。
 *
 * 导出给运行历史表共用（仓库级与流水线级同取一份，别各写一个哈希）。
 */
export function deriveShortSha(seed: string): string {
  let h = 2166136261;
  for (const ch of seed) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16).padStart(8, '0').slice(0, 7);
}

const COMMIT_SUBJECTS = [
  '修复登录态过期后重复跳转',
  '补充订单导出接口的参数校验',
  '调整重试次数与超时时间',
  '升级依赖版本并清理无用引用',
];

/** 提交信息同样由种子派生（与 deriveShortSha 同源，导出给运行历史表共用） */
export function pickCommitSubject(seed: string): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COMMIT_SUBJECTS[h % COMMIT_SUBJECTS.length];
}

/**
 * 推导本次运行的触发方式、触发事件与触发源。
 *
 * 三段各答一个问题，互不推导：
 * - mode：谁叫起来的（源级自动 / 定时 / 手动 / 接口）——流程分支只看这一条；
 * - event：自动触发时具体是哪个事件（代码提交 / 创建·更新PR / 上游流水线完成…）；
 * - kind：展示用渠道类型（决定图标配色），不参与判断。
 *
 * 判定顺序有讲究：**先分「是不是外部事件」，再分是哪种外部事件**。
 * 理由是 Gerrit 源同样会收到「代码提交」这种描述，但如果这次是人在平台上点着跑的，
 * 它就不是补丁集事件；反过来先按源类型判 gerrit，就会给手动运行硬编一个变更号出来。
 *
 * 数据来源只取流水线上已有的字段（触发描述 / 源类型 / 源仓库 / 分支 / 高级配置），
 * 不额外引入需要人工维护的 mock 字段 —— 这样 12 条流水线都能自洽地展示，
 * 以后接真实运行记录时，把这里换成后端字段即可，UI 契约不用动。
 */
export function resolveRunTrigger(pipeline: PipelineItem): PipelineRunTrigger {
  const info = pipeline.triggerInfo ?? '';
  const branch = pipeline.sourceBranch || 'master';
  const actor = pipeline.triggerUser || pipeline.creator || '系统';
  /**
   * 自动触发时 triggerUser 常被写成「系统（流水线）」——那是平台侧的记录口径，
   * 拿来当「提交人」会读成「系统提交了代码」。这种时候退回创建者，
   * 保证事件明细里出现的是一个人。
   */
  const submitter = /系统|流水线|调度/.test(actor) ? pipeline.creator || actor : actor;
  const runNumber = pipeline.lastRunNumber ?? 1;
  const seed = `${pipeline.id}#${runNumber}`;
  const sha = deriveShortSha(seed);

  /** 外部事件的关键词：命中才说明这次不是人点的 */
  const isExternal = /代码|推送|提交|Webhook|webhook|定时|Cron|cron|补丁集|变更|上游|API/.test(info);

  if (!isExternal) {
    // 手动触发：没有外部事件，也就不提供事件明细
    return { mode: 'manual', kind: 'manual', sourceName: PIPELINE_TRIGGER_MODE_LABELS.manual };
  }

  // 定时：没有事件、没有提交人，只有「哪个计划到点了」。mode 与 kind 重合，不是源级
  if (/定时|Cron|cron/.test(info)) {
    const cron = pipeline.advancedConfig?.cron || '0 2 * * *';
    return {
      mode: 'schedule',
      kind: 'schedule',
      sourceName: '定时任务',
      summary: `按计划 ${cron} 到点触发`,
      fields: [
        { label: '计划', value: cron, mono: true },
        { label: '触发时间', value: pipeline.lastRunTime },
      ],
    };
  }

  // 上游流水线：属于流水线源上的「上游流水线完成」事件，因此 mode 仍是 source
  if (/上游/.test(info)) {
    return {
      mode: 'source',
      event: getTriggerValue('pipelineSucceeded'),
      kind: 'upstream',
      sourceName: '流水线源',
      sourceRef: 'Pipe_Maven_编译构建-Release',
      summary: '上游流水线运行成功，触发当前流水线',
      fields: [
        { label: '上游流水线', value: 'Pipe_Maven_编译构建-Release' },
        { label: '上游运行', value: `#${Math.max(runNumber - 3, 1)}`, mono: true },
        { label: '事件', value: getTriggerValue('pipelineSucceeded'), mono: true },
      ],
    };
  }

  // 通用 Webhook：外部系统直接投递事件，来源不在本平台内，要标出来
  if (/Webhook|webhook|API/.test(info)) {
    return {
      mode: 'api',
      kind: 'webhook',
      sourceName: PIPELINE_TRIGGER_MODE_LABELS.api,
      sourceRef: pipeline.sourceRepo,
      summary: `外部系统调用接口，${branch} 分支更新`,
      fields: [
        { label: '事件', value: 'push', mono: true },
        { label: '分支', value: branch, mono: true },
        { label: '提交', value: sha, mono: true },
        { label: '来源', value: '外部系统调用' },
      ],
    };
  }

  // Gerrit 的「代码提交」实际是一次补丁集推送，必须带上变更号与补丁集序号
  if (pipeline.sourceKind === 'gerrit') {
    const changeNo = 43000 + runNumber * 13;
    const patchSet = (runNumber % 4) + 1;
    return {
      mode: 'source',
      event: getTriggerValue('patchsetCreated'),
      kind: 'gerrit',
      sourceName: 'Gerrit 代码评审',
      sourceRef: pipeline.sourceRepo,
      summary: `变更 #${changeNo} 的第 ${patchSet} 个补丁集提交，触发验证`,
      fields: [
        { label: '变更', value: `#${changeNo}`, mono: true },
        { label: '补丁集', value: `第 ${patchSet} 个`, mono: true },
        { label: '提交人', value: submitter },
        { label: '目标分支', value: branch, mono: true },
        { label: '提交信息', value: pickCommitSubject(seed) },
      ],
    };
  }

  /**
   * 代码库源的自动触发。
   * 触发描述里带「合并请求 / PR」的按 PR 事件记 —— 这一处区分直接决定
   * pre-merge 流程会不会被走到（PR 有源分支与目标分支，直推只有目标分支）。
   */
  const isPr = /合并请求|PR|pr/.test(info);
  return {
    mode: 'source',
    event: getTriggerValue(isPr ? 'createUpdatePR' : 'codeCommit'),
    kind: isPr ? 'pr' : 'push',
    sourceName: 'Gitee 代码库',
    sourceRef: pipeline.sourceRepo,
    summary: isPr
      ? `${submitter} 提交了合并请求到 ${branch}`
      : `${submitter} 推送提交到 ${branch}`,
    fields: [
      { label: '分支', value: branch, mono: true },
      { label: '提交', value: sha, mono: true },
      { label: '提交人', value: submitter },
      { label: '提交信息', value: pickCommitSubject(seed) },
    ],
  };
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
        logContent: resolveJobLog(job, status),
        hasManualGate: job.hasManualGate,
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
  // Rancher 部署任务跳过：它们的 Pod 详情要求任务状态与 Pod 实际状态一致，
  // 硬改成「运行中」会让「部署已结束但 Pod 还在自动刷新」显得自相矛盾。
  if (failedJobId) {
    const successJobs = jobs.filter(
      (job) => job.status === 'success' && !RANCHER_DEPLOY_TARGETS[job.id],
    );
    if (successJobs[0]) successJobs[0].status = 'running';
    if (successJobs[1]) successJobs[1].status = 'cancelled';
  }

  // iPipe-16744：运行卡在人工卡位时，把卡位任务本身也标成「等待审批」。
  // 运行级状态回答「这条流水线在不在等人」，任务级状态回答「等在哪一步」。
  // 判定依据是「该任务所用插件的组件配置里有没有『人工审批』组件」，不是任务名，
  // 也不是「是不是人工审批插件」——含该组件的业务插件（镜像发布审批、制品晋级等）同样算。
  if (pipeline.lastRunStatus === 'waiting_approval') {
    const gate = jobs.find((job) => job.hasManualGate);
    if (gate) gate.status = 'waiting_approval';
  }

  return {
    pipelineId: pipeline.id,
    runNumber: pipeline.lastRunNumber ?? 1,
    status: pipeline.lastRunStatus,
    duration: pipeline.lastRunDuration ?? '-',
    triggeredAt: pipeline.lastRunTime,
    triggeredBy: pipeline.triggerUser,
    trigger: resolveRunTrigger(pipeline),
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
