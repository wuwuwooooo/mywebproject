import type { PipelineVersionJob, PipelineVersionStage } from './pipelineVersionYaml';

/**
 * 版本记录 · 阶段内的「链路」归组
 *
 * 一个阶段里的任务是若干条独立的执行链：链内靠 `dependsOn` 前后相接，
 * 链与链之间互不等待。版本记录的编排区要让人一眼看出「哪几个任务是同一条链」，
 * 因此按依赖关系把任务聚成若干组，每组一种底色。
 *
 * 口径：**弱连通即同一条链** —— 两个任务之间只要存在 dependsOn 关联（哪怕隔几跳），
 * 就属于同一条链。
 */

/** 一条链：组内任务保持阶段内的原顺序 */
export interface VersionJobChain {
  /** 稳定 key，用作 React 列表键；配色也按它的序号轮换 */
  key: string;
  jobs: PipelineVersionJob[];
}

/** dependsOn 里写的可能是任务 id，也可能是任务名，两种都要认得 */
function indexJobs(jobs: PipelineVersionJob[]): Map<string, number> {
  const index = new Map<string, number>();
  jobs.forEach((job, position) => {
    // 先写先得：同名任务只认第一个，避免后面的把前面的覆盖掉
    if (!index.has(job.id)) index.set(job.id, position);
    if (job.name && !index.has(job.name)) index.set(job.name, position);
  });
  return index;
}

/** 并查集：入参都是任务在阶段内的下标 */
function createUnionFinder(size: number) {
  const parents = Array.from({ length: size }, (_item, index) => index);

  const find = (value: number): number => {
    let root = value;
    while (parents[root] !== root) root = parents[root];
    // 路径压缩：链很长时避免每次都走到根
    let cursor = value;
    while (parents[cursor] !== root) {
      const next = parents[cursor];
      parents[cursor] = root;
      cursor = next;
    }
    return root;
  };

  return {
    find,
    union: (a: number, b: number) => {
      const rootA = find(a);
      const rootB = find(b);
      if (rootA !== rootB) parents[rootB] = rootA;
    },
  };
}

/**
 * 把阶段内任务按依赖关系聚成链。
 * 无任务时返回空数组；任务之间毫无依赖时每个任务自成一条链。
 * 组的先后按「组内第一个任务在阶段内的位置」排，与画面自上而下的阅读顺序一致。
 *
 * 串行阶段直接算一条链，不再看 dependsOn：
 * 平台口径是「串行时把前一任务的标识写进后一任务的 dependsOn」，
 * 但手写 YAML、早期数据里常见「声明 executionMode: serial 却没写 dependsOn」——
 * 照 dependsOn 归组会把这类阶段拆成好几条并行链，把串行结构画成并行，
 * 方向上正好相反。阶段既然声明了串行，任务就是一条链走到底。
 */
export function groupVersionStageChains(stage: PipelineVersionStage): VersionJobChain[] {
  const jobs = stage.jobs;
  if (jobs.length === 0) return [];

  if (stage.executionMode === 'serial') {
    return [{ key: 'chain-serial', jobs }];
  }

  const indexByRef = indexJobs(jobs);
  const finder = createUnionFinder(jobs.length);

  jobs.forEach((job, position) => {
    for (const ref of job.dependsOn ?? []) {
      const target = indexByRef.get(ref);
      // dependsOn 指向本阶段之外的任务属配置错误，不参与归组，交给 YAML 校验去报
      if (target !== undefined && target !== position) finder.union(position, target);
    }
  });

  const groups = new Map<number, PipelineVersionJob[]>();
  jobs.forEach((job, position) => {
    const root = finder.find(position);
    const group = groups.get(root);
    if (group) {
      group.push(job);
    } else {
      groups.set(root, [job]);
    }
  });

  return [...groups.entries()].map(([root, groupJobs]) => ({
    key: `chain-${jobs[root]?.id ?? root}`,
    jobs: groupJobs,
  }));
}

/**
 * 某条链是否需要单独框起来 —— 只框「一条并行线里串了好几个任务」的链。
 *
 * 口径来自实际场景：阶段内两条并行线，一条是 1 → 2 → 3 串起来，另一条就 x 一个任务。
 * 这时该框的是 1-2-3 这组（不框就分不清它们是一条线上的先后关系）；
 * x 自己就是一条线，框起来只是给一行字加了块底色，没有分组信息。
 *
 * 因此两个条件同时成立才框：
 * - **阶段里分出了不止一条链** —— 只有一条链说明整个阶段是一条线的先后关系
 *   （或只有一个任务），框起来等于把整段阶段画成一个色块，看不出边界；
 * - **这条链自身不止一个任务** —— 单任务链没有「组内先后」可言，框它没有信息量。
 */
export function shouldFrameVersionChain(chain: VersionJobChain, chainCount: number): boolean {
  return chainCount > 1 && chain.jobs.length > 1;
}
