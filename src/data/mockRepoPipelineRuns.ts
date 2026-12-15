/**
 * 仓库级流水线的运行记录（需求原型 · 2026-11-25）
 *
 * 对标 GitHub Actions 的「All workflows」运行列表：**一次运行 = 一行**，
 * 本仓库下所有流水线的运行按时间倒序混排，流水线只是其中一个筛选维度。
 * 点某一行进入该次运行的执行快照（复用运行详情页）。
 */
import type { PipelineRunStatus } from './mockPipelines';

/** 触发事件：与源上可勾选的触发事件同一套口径 */
export type RepoRunEvent =
  | '代码提交'
  | '合并请求'
  | '标签'
  | '定时触发'
  | '手动运行'
  | '接口调用';

export interface RepoPipelineRun {
  id: string;
  pipelineId: string;
  pipelineName: string;
  runNumber: number;
  status: PipelineRunStatus;
  event: RepoRunEvent;
  branch: string;
  /** 短 SHA */
  commitSha: string;
  commitTitle: string;
  triggerUser: string;
  duration: string;
  startedAt: string;
}

export const REPO_RUN_EVENTS: RepoRunEvent[] = [
  '代码提交',
  '合并请求',
  '标签',
  '定时触发',
  '手动运行',
  '接口调用',
];

export const REPO_RUN_STATUSES: { label: string; value: PipelineRunStatus }[] = [
  { label: '成功', value: 'success' },
  { label: '失败', value: 'failed' },
  { label: '运行中', value: 'running' },
  { label: '已取消', value: 'cancelled' },
  { label: '等待审批', value: 'waiting_approval' },
];

export const REPO_PIPELINE_RUNS: RepoPipelineRun[] = [
  {
    id: 'run-2042',
    pipelineId: 'rpl-spring-deploy-test',
    pipelineName: '部署到测试环境',
    runNumber: 13,
    status: 'success',
    event: '接口调用',
    branch: 'develop',
    commitSha: '7d2b8f0',
    commitTitle: '开放接口触发部署（上游发布流水线回调）',
    triggerUser: 'openapi-bot',
    duration: '2m 05s',
    startedAt: '2026-11-25 11:20:33',
  },
  {
    id: 'run-2041',
    pipelineId: 'rpl-spring-mr-check',
    pipelineName: 'MR 代码检查',
    runNumber: 77,
    status: 'running',
    event: '合并请求',
    branch: 'feature/oauth',
    commitSha: 'a91c4e2',
    commitTitle: 'feat: 支持 OAuth2 登录（#412）',
    triggerUser: 'zhangyu',
    duration: '1m 12s',
    startedAt: '2026-11-25 10:02:15',
  },
  {
    id: 'run-2040',
    pipelineId: 'rpl-spring-ci',
    pipelineName: 'CI 持续集成',
    runNumber: 129,
    status: 'success',
    event: '代码提交',
    branch: 'develop',
    commitSha: '7d2b8f0',
    commitTitle: 'fix: 修正订单超时时间单位',
    triggerUser: 'liwei',
    duration: '1m 44s',
    startedAt: '2026-11-25 09:31:07',
  },
  {
    id: 'run-2039',
    pipelineId: 'rpl-spring-ci',
    pipelineName: 'CI 持续集成',
    runNumber: 128,
    status: 'success',
    event: '代码提交',
    branch: 'develop',
    commitSha: '3c55a17',
    commitTitle: 'chore: 升级 spring-boot 到 3.2.5',
    triggerUser: 'liwei',
    duration: '1m 42s',
    startedAt: '2026-11-25 09:12:31',
  },
  {
    id: 'run-2038',
    pipelineId: 'rpl-spring-ci',
    pipelineName: 'CI 持续集成',
    runNumber: 127,
    status: 'failed',
    event: '代码提交',
    branch: 'develop',
    commitSha: 'b004f9c',
    commitTitle: 'refactor: 拆分订单服务',
    triggerUser: 'wangqi',
    duration: '58s',
    startedAt: '2026-11-24 18:44:02',
  },
  {
    id: 'run-2037',
    pipelineId: 'rpl-spring-nightly',
    pipelineName: '每日构建',
    runNumber: 9,
    status: 'success',
    event: '定时触发',
    branch: 'develop',
    commitSha: '5f1de80',
    commitTitle: '每日 02:00 定时构建',
    triggerUser: '-',
    duration: '6m 21s',
    startedAt: '2026-11-24 02:00:00',
  },
  {
    id: 'run-2036',
    pipelineId: 'rpl-spring-deploy-test',
    pipelineName: '部署到测试环境',
    runNumber: 12,
    status: 'failed',
    event: '手动运行',
    branch: 'develop',
    commitSha: '5f1de80',
    commitTitle: '部署 develop 最新构建到测试环境',
    triggerUser: 'liwei',
    duration: '2m 33s',
    startedAt: '2026-11-21 15:47:02',
  },
  {
    id: 'run-2035',
    pipelineId: 'rpl-spring-release',
    pipelineName: 'Release 构建与制品上传',
    runNumber: 31,
    status: 'success',
    event: '标签',
    branch: 'master',
    commitSha: 'e7a3d11',
    commitTitle: 'release: v2.4.0',
    triggerUser: 'osc-admin',
    duration: '3m 06s',
    startedAt: '2026-11-22 18:20:41',
  },
  {
    id: 'run-2034',
    pipelineId: 'rpl-spring-mr-check',
    pipelineName: 'MR 代码检查',
    runNumber: 76,
    status: 'success',
    event: '合并请求',
    branch: 'feature/oauth',
    commitSha: 'c1188b3',
    commitTitle: 'feat: 补充登录失败重试（#412）',
    triggerUser: 'zhangyu',
    duration: '1m 05s',
    startedAt: '2026-11-22 16:03:19',
  },
  {
    id: 'run-2033',
    pipelineId: 'rpl-spring-ci',
    pipelineName: 'CI 持续集成',
    runNumber: 126,
    status: 'cancelled',
    event: '代码提交',
    branch: 'develop',
    commitSha: '9ab7702',
    commitTitle: 'wip: 调整缓存策略',
    triggerUser: 'wangqi',
    duration: '12s',
    startedAt: '2026-11-21 11:26:40',
  },
  {
    id: 'run-2032',
    pipelineId: 'rpl-spring-nightly',
    pipelineName: '每日构建',
    runNumber: 8,
    status: 'success',
    event: '定时触发',
    branch: 'develop',
    commitSha: '1f0c9ad',
    commitTitle: '每日 02:00 定时构建',
    triggerUser: '-',
    duration: '6m 08s',
    startedAt: '2026-11-23 02:00:00',
  },
  {
    id: 'run-2031',
    pipelineId: 'rpl-spring-release',
    pipelineName: 'Release 构建与制品上传',
    runNumber: 30,
    status: 'success',
    event: '标签',
    branch: 'master',
    commitSha: '2b9c740',
    commitTitle: 'release: v2.3.1',
    triggerUser: 'osc-admin',
    duration: '3m 12s',
    startedAt: '2026-11-18 20:11:07',
  },
  {
    id: 'run-2030',
    pipelineId: 'rpl-spring-mr-check',
    pipelineName: 'MR 代码检查',
    runNumber: 75,
    status: 'failed',
    event: '合并请求',
    branch: 'feature/oauth',
    commitSha: '44de0aa',
    commitTitle: 'feat: 新增令牌刷新接口（#411）',
    triggerUser: 'zhangyu',
    duration: '1m 31s',
    startedAt: '2026-11-18 15:22:56',
  },
];
