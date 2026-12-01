/**
 * 仓库级流水线（需求原型 · 2026-11-25）
 *
 * 与平台级流水线（mockPipelines）用的是同一个 `PipelineItem` —— 形态与能力完全一致，
 * 差别只在「宿主」：这里的每一条都属于**某一个代码库**，页面本身就是这个代码库的上下文。
 *
 * 因此：
 *   - 不提供代码库切换（进入页面前，仓库已经定了）；
 *   - 不参与平台分组，`groupId / groupName` 只为兼容既有组件保留，列表上不再出现「分组」列；
 *   - 源固定为当前代码库，列表上也不再出现「源」列（仓库即源）。
 */
import type { PipelineItem } from './mockPipelines';

/**
 * 演示用的「当前代码库」上下文。
 *
 * 注意：**没有「默认分支」这个概念**。这一屏按分支查看，打开哪个分支取决于
 * 最近访问过的那个分支（URL 上的 `?branch=` 优先，其次本地记录的最近访问），
 * 首次进入没有历史时，落到分支列表里的第一个。
 */
export const REPO_PIPELINE_CONTEXT = {
  space: 'osc',
  repoPath: 'osc/backend/spring-boot-demo',
  repoName: 'spring-boot-demo',
  /** 当前用户在本仓库内的角色（仓库级流水线的权限边界是仓库成员） */
  myRole: '开发者',
};

/** 最近访问过的分支在本地记录几条（超出后丢最旧的） */
export const REPO_RECENT_BRANCH_LIMIT = 5;

/**
 * 当前代码库下的全部流水线。
 * 对标 GitHub Actions 的 workflow 列表：一个仓库下可以有多条流水线，各自绑定自己的触发事件。
 */
export const REPO_PIPELINES: PipelineItem[] = [
  {
    id: 'rpl-spring-ci',
    name: 'CI 持续集成',
    groupId: 'repo-spring-boot-demo',
    groupName: 'spring-boot-demo',
    tags: ['tag-ent-java', 'tag-sp-build'],
    configMode: 'visual',
    creator: 'osc-admin',
    triggerUser: 'liwei',
    sourceRepo: 'spring-boot-demo',
    sourceBranch: 'develop',
    sourceInfo: 'spring-boot-demo · develop',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'maven', name: 'Maven 编译构建' }] },
      { id: 'test', name: '测试', jobs: [{ id: 'unit', name: '单元测试' }] },
    ],
    stageRunStatuses: ['success', 'success'],
    triggerInfo: '自动触发 · 代码提交',
    lastRunStatus: 'success',
    lastRunNumber: 128,
    lastRunDuration: '1m 42s',
    lastRunTime: '2026-11-25 09:31:07',
    endInfo: 'liwei 提交 develop 分支触发，2026-11-25 09:31:07 运行成功',
    isCreatedByMe: true,
    isFavorite: true,
    updatedAt: '2026-11-25 09:31:07',
    securityClassification: 'neibu',
  },
  {
    id: 'rpl-spring-mr-check',
    name: 'MR 代码检查',
    groupId: 'repo-spring-boot-demo',
    groupName: 'spring-boot-demo',
    tags: ['tag-ent-security'],
    configMode: 'visual',
    creator: 'liwei',
    triggerUser: 'zhangyu',
    sourceRepo: 'spring-boot-demo',
    sourceBranch: 'develop',
    sourceInfo: 'spring-boot-demo · develop',
    stages: [
      { id: 'lint', name: '静态检查', jobs: [{ id: 'scan', name: '代码扫描' }] },
      { id: 'quality', name: '质量门禁', jobs: [{ id: 'gate', name: '质量门禁校验' }] },
    ],
    stageRunStatuses: ['success', 'pending'],
    triggerInfo: '自动触发 · 合并请求',
    lastRunStatus: 'running',
    lastRunNumber: 76,
    lastRunDuration: '48s',
    lastRunTime: '2026-11-25 10:02:15',
    endInfo: 'zhangyu 提交合并请求触发，正在运行',
    isCreatedByMe: false,
    isFavorite: true,
    updatedAt: '2026-11-25 10:02:15',
    securityClassification: 'neibu',
  },
  {
    id: 'rpl-spring-release',
    name: 'Release 构建与制品上传',
    groupId: 'repo-spring-boot-demo',
    groupName: 'spring-boot-demo',
    tags: ['tag-ent-java', 'tag-sp-release'],
    configMode: 'yaml',
    creator: 'osc-admin',
    triggerUser: 'osc-admin',
    sourceRepo: 'spring-boot-demo',
    sourceBranch: 'master',
    sourceInfo: 'spring-boot-demo · master',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'package', name: 'Maven 编译打包' }] },
      { id: 'artifact', name: '制品', jobs: [{ id: 'upload', name: '上传制品库' }] },
    ],
    stageRunStatuses: ['success', 'success'],
    triggerInfo: '自动触发 · 标签',
    lastRunStatus: 'success',
    lastRunNumber: 31,
    lastRunDuration: '3m 06s',
    lastRunTime: '2026-11-22 18:20:41',
    endInfo: 'osc-admin 推送标签 v2.4.0 触发，2026-11-22 18:20:41 运行成功',
    isCreatedByMe: true,
    isFavorite: false,
    updatedAt: '2026-11-22 18:20:41',
    securityClassification: 'mimi',
  },
  {
    id: 'rpl-spring-nightly',
    name: '每日构建',
    groupId: 'repo-spring-boot-demo',
    groupName: 'spring-boot-demo',
    tags: ['tag-sp-nightly'],
    configMode: 'visual',
    creator: 'zhangyu',
    triggerUser: '-',
    sourceRepo: 'spring-boot-demo',
    sourceBranch: 'develop',
    sourceInfo: 'spring-boot-demo · develop',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'maven', name: 'Maven 编译构建' }] },
      { id: 'test', name: '测试', jobs: [{ id: 'unit', name: '单元测试' }] },
    ],
    stageRunStatuses: ['pending', 'pending'],
    triggerInfo: '定时触发',
    lastRunStatus: 'idle',
    lastRunTime: '-',
    endInfo: '尚未运行',
    isCreatedByMe: false,
    isFavorite: false,
    updatedAt: '2026-11-24 16:08:22',
    securityClassification: 'neibu',
  },
  {
    id: 'rpl-spring-oauth',
    name: 'OAuth2 特性验证',
    groupId: 'repo-spring-boot-demo',
    groupName: 'spring-boot-demo',
    tags: ['tag-ent-security'],
    configMode: 'visual',
    creator: 'zhangyu',
    triggerUser: 'zhangyu',
    sourceRepo: 'spring-boot-demo',
    sourceBranch: 'feature/oauth',
    sourceInfo: 'spring-boot-demo · feature/oauth',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'maven', name: 'Maven 编译构建' }] },
      { id: 'test', name: '测试', jobs: [{ id: 'it', name: '接口联调测试' }] },
    ],
    stageRunStatuses: ['success', 'pending'],
    triggerInfo: '自动触发 · 代码提交',
    lastRunStatus: 'running',
    lastRunNumber: 18,
    lastRunDuration: '2m 41s',
    lastRunTime: '2026-11-25 14:08:52',
    endInfo: 'zhangyu 提交 feature/oauth 分支触发，正在运行',
    isCreatedByMe: false,
    isFavorite: false,
    updatedAt: '2026-11-25 14:08:52',
    securityClassification: 'neibu',
  },
  {
    id: 'rpl-spring-deploy-test',
    name: '部署到测试环境',
    groupId: 'repo-spring-boot-demo',
    groupName: 'spring-boot-demo',
    tags: ['tag-ent-ops'],
    configMode: 'visual',
    creator: 'liwei',
    triggerUser: 'liwei',
    sourceRepo: 'spring-boot-demo',
    sourceBranch: 'develop',
    sourceInfo: 'spring-boot-demo · develop',
    stages: [
      { id: 'build', name: '构建', jobs: [{ id: 'image', name: '构建镜像' }] },
      { id: 'deploy', name: '部署', jobs: [{ id: 'k8s', name: 'K8s 部署' }] },
    ],
    stageRunStatuses: ['success', 'failed'],
    triggerInfo: '手动运行',
    lastRunStatus: 'failed',
    lastRunNumber: 12,
    lastRunDuration: '2m 33s',
    lastRunTime: '2026-11-21 15:47:02',
    endInfo: 'liwei 在 2026-11-21 15:47:02 运行失败',
    isCreatedByMe: true,
    isFavorite: false,
    updatedAt: '2026-11-21 15:47:02',
    securityClassification: 'jimi',
  },
];
