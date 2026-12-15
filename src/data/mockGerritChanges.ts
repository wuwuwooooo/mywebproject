/**
 * Gerrit 补丁集选择（0904 迭代 · 场景六：手动指定补丁集执行）
 *
 * Gerrit 的评审单位是「变更 + 补丁集」：一次变更可以有多个补丁集，
 * 每个补丁集对应一个不可变的引用，流水线验证的是某一个具体补丁集而不是分支。
 * 因此手动执行不能只选分支，必须能选到「第几个补丁集」。
 *
 * 原型的静态清单模拟从评审系统检索到的变更；真实实现走评审系统的变更查询接口。
 */

export interface GerritPatchSet {
  /** 补丁集号，如 3 */
  number: number;
  /** 该补丁集的提交版本（短 SHA） */
  revision: string;
  /** 补丁集类型：新增内容 / 无损变基 / 无代码变更 */
  kind: 'REWORK' | 'TRIVIAL_REBASE' | 'NO_CODE_CHANGE';
  /** 上传时间，`YYYY-MM-DD HH:mm:ss`（与全站物料时间的统一格式一致） */
  uploadedAt: string;
  /** 上传人 */
  uploader: string;
}

export interface GerritChange {
  /** 变更号 */
  number: number;
  /** Change-Id */
  changeId: string;
  /** 变更标题（提交信息首行） */
  subject: string;
  /** 所属项目 */
  project: string;
  /** 目标分支 */
  branch: string;
  /** 变更主题 */
  topic?: string;
  /** 状态 */
  status: 'NEW' | 'MERGED' | 'ABANDONED';
  /** 该变更下的补丁集，按编号倒序（最新的在前） */
  patchSets: GerritPatchSet[];
}

/** 演示用变更清单：故意做出「多补丁集」「无代码变更」「已合入」几种形态 */
export const DEMO_GERRIT_CHANGES: GerritChange[] = [
  {
    number: 1842,
    changeId: 'I8f3a91c27d5e4b06a1f2c3d4e5f60718293a4b5c',
    subject: '修复结算金额四舍五入偏差',
    project: 'platform/core-service',
    branch: 'master',
    topic: 'settle-fix',
    status: 'NEW',
    patchSets: [
      {
        number: 4,
        revision: '9c1d4f2',
        kind: 'REWORK',
        uploadedAt: '2026-10-28 16:42:11',
        uploader: 'wangfang',
      },
      {
        number: 3,
        revision: '3b7e905',
        kind: 'TRIVIAL_REBASE',
        uploadedAt: '2026-10-28 11:20:36',
        uploader: 'wangfang',
      },
      {
        number: 2,
        revision: 'd05a83c',
        kind: 'NO_CODE_CHANGE',
        uploadedAt: '2026-10-27 19:05:48',
        uploader: 'wangfang',
      },
      {
        number: 1,
        revision: '7e2b1a4',
        kind: 'REWORK',
        uploadedAt: '2026-10-27 14:31:02',
        uploader: 'wangfang',
      },
    ],
  },
  {
    number: 1836,
    changeId: 'I2b6d0e48c9f1a35b7d2e8c4f6a1b3d5e7f901234',
    subject: '网关限流阈值支持按租户配置',
    project: 'platform/gateway',
    branch: 'master',
    topic: 'gateway-limit',
    status: 'NEW',
    patchSets: [
      {
        number: 2,
        revision: 'a44f7d1',
        kind: 'REWORK',
        uploadedAt: '2026-10-28 09:18:25',
        uploader: 'liuqiang',
      },
      {
        number: 1,
        revision: '5c9e302',
        kind: 'REWORK',
        uploadedAt: '2026-10-27 17:55:40',
        uploader: 'liuqiang',
      },
    ],
  },
  {
    number: 1820,
    changeId: 'I5e1c8a37b2d940f6e3a5c7b1d8f204a6e9c3b5d7',
    subject: '升级构建镜像基础版本',
    project: 'platform/core-service',
    branch: 'release/1.0',
    status: 'MERGED',
    patchSets: [
      {
        number: 1,
        revision: 'f37a9c5',
        kind: 'REWORK',
        uploadedAt: '2026-10-25 10:07:19',
        uploader: 'zhaomin',
      },
    ],
  },
];

/** 补丁集类型的展示文案 */
export const PATCHSET_KIND_LABEL: Record<GerritPatchSet['kind'], string> = {
  REWORK: '代码变更',
  TRIVIAL_REBASE: '无损变基',
  NO_CODE_CHANGE: '无代码变更',
};

/** 变更状态的展示文案 */
export const CHANGE_STATUS_LABEL: Record<GerritChange['status'], string> = {
  NEW: '待合入',
  MERGED: '已合入',
  ABANDONED: '已放弃',
};
