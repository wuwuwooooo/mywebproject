import type { PipelineJobYaml } from './pipelineYamlUtils';

export type StageCategory = 'scan' | 'build' | 'test' | 'artifact' | 'image' | 'deploy' | 'host' | 'other';

/** 阶段类别执行顺序：扫描 → 构建 → 测试 → 制品 → 镜像 → 部署 */
const CATEGORY_ORDER: Record<StageCategory, number> = {
  scan: 10,
  build: 20,
  test: 30,
  artifact: 35,
  other: 36,
  image: 40,
  deploy: 50,
  host: 55,
};

export type StageRecord = Record<string, unknown>;

function stageJobs(stage: StageRecord): Record<string, PipelineJobYaml> {
  return ((stage.jobs as Record<string, PipelineJobYaml> | undefined) ?? {});
}

function jobSignals(job: PipelineJobYaml, jobId: string): string {
  const plugin = String(job.plugin ?? '').toLowerCase();
  const name = String(job.name ?? jobId).toLowerCase();
  return `${plugin} ${name} ${jobId.toLowerCase()}`;
}

/** 根据阶段标识与任务插件推断编排类别 */
export function classifyStageCategory(stageId: string, stage: StageRecord): StageCategory {
  const id = stageId.toLowerCase();
  const displayName = String((stage as { name?: string }).name ?? '').toLowerCase();

  if (/scan|质量|规范|漏洞|扫描/.test(`${id} ${displayName}`)) return 'scan';
  if (/test|单测|单元测试/.test(`${id} ${displayName}`)) return 'test';
  if (/publish|artifact|制品|上传|promote|晋级/.test(`${id} ${displayName}`)) return 'artifact';
  if (/quality|gate|门禁|coverage|覆盖率/.test(`${id} ${displayName}`)) return 'test';
  if (/security|sast|cve|漏洞/.test(`${id} ${displayName}`)) return 'scan';
  if (/smoke|冒烟/.test(`${id} ${displayName}`)) return 'test';
  if (/approval|审批/.test(`${id} ${displayName}`)) return 'deploy';
  if (/notify|通知|告警/.test(`${id} ${displayName}`)) return 'other';
  if (/orchestration|编排|trigger|触发.*流水线/.test(`${id} ${displayName}`)) return 'other';
  if (/compile|build|maven|npm|编译|构建|打包/.test(`${id} ${displayName}`)) return 'build';
  if (/image|docker|镜像/.test(`${id} ${displayName}`)) return 'image';
  if (/deploy|k8s|发布|部署/.test(`${id} ${displayName}`)) return 'deploy';
  if (/host|主机/.test(`${id} ${displayName}`)) return 'host';

  let category: StageCategory = 'other';
  for (const [jobId, job] of Object.entries(stageJobs(stage))) {
    const signal = jobSignals(job, jobId);
    if (/bug_bye|sonar|扫描|scan/.test(signal)) category = 'scan';
    else if (/unit_test|maven.*test|单测|单元测试/.test(signal)) category = pickEarlier(category, 'test');
    else if (/artifact_upload|制品上传|artifact.*upload/.test(signal)) category = pickEarlier(category, 'artifact');
    else if (/java_maven|npm_build|maven|编译|构建|package/.test(signal)) category = pickEarlier(category, 'build');
    else if (/image-build|image_build|docker_image|镜像/.test(signal)) category = pickEarlier(category, 'image');
    else if (/k8s|deploy|部署|rollout/.test(signal)) category = pickEarlier(category, 'deploy');
    else if (/host_script|host_compilation|主机/.test(signal)) category = pickEarlier(category, 'host');
  }
  return category;
}

function pickEarlier(current: StageCategory, next: StageCategory): StageCategory {
  return CATEGORY_ORDER[next] < CATEGORY_ORDER[current] ? next : current;
}

function uniqueStageKey(base: string, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let suffix = 1;
  while (used.has(`${base}_${suffix}`)) suffix += 1;
  const key = `${base}_${suffix}`;
  used.add(key);
  return key;
}

function mergeStageJobs(
  target: StageRecord,
  incoming: StageRecord,
): void {
  const targetJobs = stageJobs(target);
  const incomingJobs = stageJobs(incoming);
  (target as { jobs: Record<string, PipelineJobYaml> }).jobs = {
    ...targetJobs,
    ...incomingJobs,
  };
  if (!((target as { name?: string }).name) && (incoming as { name?: string }).name) {
    (target as { name?: string }).name = (incoming as { name?: string }).name;
  }
}

/** 按 scan → build → test → image → deploy 重排 stages */
export function orderPipelineStages(
  stages: Record<string, StageRecord>,
): Record<string, StageRecord> {
  const entries = Object.entries(stages);
  entries.sort((a, b) => {
    const orderA = CATEGORY_ORDER[classifyStageCategory(a[0], a[1])];
    const orderB = CATEGORY_ORDER[classifyStageCategory(b[0], b[1])];
    if (orderA !== orderB) return orderA - orderB;
    return 0;
  });
  return Object.fromEntries(entries);
}

/**
 * 合并阶段：同类合并任务；新阶段按编排顺序插入（非追加到末尾）。
 * 阶段间串行由 stages 顺序保证，dependsOn 仅用于同阶段内任务编排。
 */
export function mergeStagesOrdered(
  existing: Record<string, StageRecord>,
  incoming: Record<string, StageRecord>,
): Record<string, StageRecord> {
  const merged: Record<string, StageRecord> = Object.fromEntries(
    Object.entries(existing).map(([key, stage]) => [key, { ...stage, jobs: { ...stageJobs(stage) } }]),
  );

  for (const [inKey, inStage] of Object.entries(incoming)) {
    const inCategory = classifyStageCategory(inKey, inStage);
    const existingKey = Object.entries(merged).find(
      ([key, stage]) => classifyStageCategory(key, stage) === inCategory && inCategory !== 'other',
    )?.[0];

    if (existingKey) {
      mergeStageJobs(merged[existingKey], inStage);
      continue;
    }

    const used = new Set(Object.keys(merged));
    const stageKey = uniqueStageKey(inKey, used);
    merged[stageKey] = {
      ...inStage,
      jobs: { ...stageJobs(inStage) },
    };
  }

  const ordered = orderPipelineStages(merged);
  return ordered;
}

export function describeStageOrder(stages: Record<string, StageRecord>): string {
  return Object.keys(stages)
    .map((key) => {
      const category = classifyStageCategory(key, stages[key]);
      const labels: Record<StageCategory, string> = {
        scan: '扫描',
        build: '构建',
        test: '测试',
        artifact: '制品',
        image: '镜像',
        deploy: '部署',
        host: '主机',
        other: key,
      };
      return labels[category];
    })
    .join(' → ');
}
