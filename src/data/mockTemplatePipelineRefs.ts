/**
 * 模板 → 关联流水线（演示数据）
 *
 * 口径说明（与真实实现的关系）：
 * - 模板被流水线引用后，模板下发的公共配置（触发 / 运行控制 / 通知）会同步到那些流水线；
 *   本文件是「谁引用了这个模板」的唯一演示数据源，模板管理页的「查看关联流水线」抽屉读它，
 *   「同步到流水线」的条数也取自它。
 * - 流水线侧的 `advancedConfig.templateId` 是同一件事的另一种记法（见 mockPipelines.ts），
 *   真实实现里由后端维护这层引用关系；原型不要求两份数据逐条对齐，
 *   但命名与分组沿用 mockPipelines 里已有的流水线，避免演示时对不上号。
 * - **是否跟随模板**（`followTemplate`）= 模板变更时自动同步到该流水线；
 *   关闭跟随的流水线仍算「引用此模板」，只是不再自动接收模板变更。
 * - 复制出来的副本、导入进来的模板默认没有关联流水线，抽屉给空态。
 */

export interface TemplatePipelineRef {
  /** 流水线 ID（与 mockPipelines 对齐，便于演示时互相指认） */
  id: string;
  /** 流水线名称 */
  name: string;
  /** 所属分组 */
  groupName: string;
  /** 是否跟随模板：跟随即模板变更时自动同步下发 */
  followTemplate: boolean;
  /** 最近同步时间 */
  lastSyncedAt: string;
}

/** 按模板 ID 归档的关联流水线；没有键或数组为空 = 暂无引用 */
export const TEMPLATE_PIPELINE_REFS: Record<string, TemplatePipelineRef[]> = {
  'tpl-java-maven': [
    {
      id: 'pl-pipe-001',
      name: 'Pipe_Java_编译构建-日常',
      groupName: 'Pipe项目',
      followTemplate: true,
      lastSyncedAt: '2026-11-12 15:20:11',
    },
    {
      id: 'pl-pipe-002',
      name: 'Pipe_Maven_编译构建-Release',
      groupName: 'Pipe项目',
      followTemplate: false,
      lastSyncedAt: '2026-10-18 09:41:58',
    },
    {
      id: 'pl-001',
      name: 'pipe_java_maven',
      groupName: 'pipe产品走查_备用空间',
      followTemplate: true,
      lastSyncedAt: '2026-11-08 20:12:03',
    },
  ],
  'tpl-frontend-node': [
    {
      id: 'pl-pipe-003',
      name: 'Pipe_前端_编译构建',
      groupName: 'Pipe项目',
      followTemplate: true,
      lastSyncedAt: '2026-11-09 10:02:36',
    },
    {
      id: 'pl-006',
      name: '前端构建部署流水线',
      groupName: '研发一组',
      followTemplate: false,
      lastSyncedAt: '2026-10-21 16:33:20',
    },
  ],
  'tpl-docker-image': [
    {
      id: 'pl-002',
      name: '拷贝_from_xx_maven',
      groupName: 'pipe产品走查_备用空间',
      followTemplate: false,
      lastSyncedAt: '2026-10-25 11:07:45',
    },
    {
      id: 'pl-005',
      name: '前端构建部署流水线-日常环境',
      groupName: 'pipe产品走查_备用空间',
      followTemplate: true,
      lastSyncedAt: '2026-11-05 14:37:05',
    },
  ],
  'tpl-host-compile': [
    {
      id: 'pl-007',
      name: '主机脚本自动化',
      groupName: '运维组',
      followTemplate: true,
      lastSyncedAt: '2026-11-14 17:26:40',
    },
  ],
  /* tpl-pr-gate 与企业自建的 tpl-release-archive 故意留空：演示「暂无流水线引用此模板」空态 */
};

/** 某个模板的关联流水线；没有引用时返回空数组（不要返回 undefined，调用方少一层判空） */
export function listTemplatePipelineRefs(templateId?: string): TemplatePipelineRef[] {
  if (!templateId) return [];
  return TEMPLATE_PIPELINE_REFS[templateId] ?? [];
}
