/**
 * 流水线创建策略（产品配置 → 系统设置 → 通用配置 → 流水线创建策略）
 *
 * 口径（全局唯一权威）：决定企业内**允许通过哪些方式创建流水线**。
 * 取值直接复用 `PipelineCreateKind`（空白新建 / 从模板创建 / 导入配置）——
 * 这三个就是产品里仅有的三条创建路径，不另立一套枚举，否则策略与入口会各说各话。
 *
 * 典型用法：有的企业要求流水线必须从统一模板派生（编排规范、镜像与凭证都要合规），
 * 就把「新建空白」与「导入配置」关掉，只留「从模板创建」。
 *
 * 三条约束：
 * 1. **至少保留一种**。全关等于任何人都建不了流水线，属配置失误而非管控意图，
 *    保存时拦住。
 * 2. 策略作用于**所有创建入口**（流水线列表页与仓库级流水线页同口径），
 *    被禁用的入口在页面上直接不渲染。
 * 3. 「AI 创建流水线」**不受本策略约束**：它是同一条空白新建路径加上 AI 辅助，
 *    本策略只管「从哪儿起手」，不管起手之后怎么填。
 *
 * 真实实现：企业级配置项，服务端下发并在创建入口做准入校验；原型用 localStorage
 * 模拟「单企业即时生效」。
 */
import type { PipelineCreateKind } from './pipelineCreateSeed';

/* 转出去：调用方（通用配置页、创建入口）只跟本文件打交道，不必再回头找 seed 文件 */
export type { PipelineCreateKind };

/** 可管控的创建方式集合（顺序即页面上勾选项的排列顺序） */
export const PIPELINE_CREATE_KINDS: PipelineCreateKind[] = ['blank', 'template', 'import'];

export const PIPELINE_CREATE_KIND_LABELS: Record<PipelineCreateKind, string> = {
  blank: '新建空白流水线',
  template: '通过模板创建',
  import: '导入流水线',
};

export const PIPELINE_CREATE_KIND_DESCS: Record<PipelineCreateKind, string> = {
  blank: '从空的编排画布开始，自行添加阶段与任务',
  template: '从已有模板派生，阶段与任务已预置',
  import: '上传流水线配置文件，解析后进入编排',
};

/**
 * 创建入口的菜单文案。与 `PIPELINE_CREATE_KIND_LABELS` 刻意不同：
 * 设置页是管理者视角，写「通过模板创建 / 导入流水线」（名词化的方式）；
 * 创建入口是操作者视角，写「从模板创建 / 导入流水线配置」（动作）。
 * 两套文案都收在这里，两个入口页共用，免得各写一份慢慢漂移。
 */
export const PIPELINE_CREATE_ENTRY_LABELS: Record<PipelineCreateKind, string> = {
  blank: '新建流水线',
  template: '从模板创建',
  import: '导入流水线配置',
};

/** 默认放开全部三种，与现有产品行为一致（不改默认行为） */
export const DEFAULT_PIPELINE_CREATE_KINDS: PipelineCreateKind[] = [
  'blank',
  'template',
  'import',
];

/**
 * 创建入口的形态：主按钮承接哪一种，其余几种进下拉。
 *
 * 取值顺序 `PIPELINE_CREATE_KINDS` 就是优先级顺序（空白 > 模板 > 导入），
 * 与页面上原本的视觉顺序一致，不另立一套「首选方式」的定义。
 *
 * 这样三种可用组合都落得下，且不会出现两种退化形态：
 *   · 只有一种可用 → 单个按钮，点下去直接进那一条路径，没有下拉可点；
 *   · 全不可用     → `primaryKind` 为 null，调用方整块不渲染。
 */
export interface PipelineCreateEntry {
  primaryKind: PipelineCreateKind | null;
  secondaryKinds: PipelineCreateKind[];
}

export function resolvePipelineCreateEntry(allowed: PipelineCreateKind[]): PipelineCreateEntry {
  const primaryKind = PIPELINE_CREATE_KINDS.find((kind) => allowed.includes(kind)) ?? null;
  return {
    primaryKind,
    secondaryKinds: PIPELINE_CREATE_KINDS.filter(
      (kind) => kind !== primaryKind && allowed.includes(kind),
    ),
  };
}

/** 主按钮文案：空白新建直说是「新建」，其余方式统一收成「创建流水线」 */
export function primaryCreateButtonLabel(kind: PipelineCreateKind): string {
  return kind === 'blank' ? '新建流水线' : '创建流水线';
}

/** 至少保留一种：全部关掉等于把创建能力整体关停，不是这个配置项能表达的意思 */
export const PIPELINE_CREATE_POLICY_ERROR = '至少保留一种流水线创建方式，否则将无法创建流水线';

/** 保存前校验：返回错误文案，通过则返回 null */
export function validatePipelineCreateKinds(allowed: PipelineCreateKind[]): string | null {
  if (allowed.length === 0) return PIPELINE_CREATE_POLICY_ERROR;
  return null;
}

/** 把任意数组收敛成合法取值（去重 + 只留已知项 + 保序），读存储时用 */
export function normalizePipelineCreateKinds(value: unknown): PipelineCreateKind[] {
  if (!Array.isArray(value)) return [...DEFAULT_PIPELINE_CREATE_KINDS];
  const picked = PIPELINE_CREATE_KINDS.filter((kind) => value.includes(kind));
  /* 存的是一份空集或全都不是已知项：按默认放开处理，不把页面搞成建不了流水线 */
  return picked.length > 0 ? picked : [...DEFAULT_PIPELINE_CREATE_KINDS];
}
