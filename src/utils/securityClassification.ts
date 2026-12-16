/**
 * 密级管理常量与工具函数
 * 0904迭代：双密级体系
 *
 * - SecurityLevel：分组 / 流水线密级（绝密 > 机密 > 秘密 > 内部 > 非密）
 * - PersonSecurityLevel：人员密级（核心 > 重要 > 一般 > 内部 > 非密）
 *
 * 两套体系都是 5 级，rank 1~5，通过 rank 跨体系比较。
 */

/* ========================================================================== *
 *  分组 / 流水线密级                                                          *
 * ========================================================================== */

/** 分组/流水线密级枚举（从高到低） */
export type SecurityLevel = 'juemi' | 'jimi' | 'mimi' | 'neibu' | 'feimi';

/** 分组/流水线密级有序列表（从高到低） */
export const SECURITY_LEVELS: SecurityLevel[] = [
  'juemi',
  'jimi',
  'mimi',
  'neibu',
  'feimi',
];

/** 别名：ALL_SECURITY_LEVELS = SECURITY_LEVELS */
export const ALL_SECURITY_LEVELS: SecurityLevel[] = SECURITY_LEVELS;

/** 分组/流水线密级中文标签 */
export const SECURITY_LEVEL_LABELS: Record<SecurityLevel, string> = {
  juemi: '绝密',
  jimi: '机密',
  mimi: '秘密',
  neibu: '内部',
  feimi: '非密',
};

/** 密级选项（Select 用，含中文 label），从高到低排序 */
export const SECURITY_LEVEL_OPTIONS: { value: SecurityLevel; label: string }[] =
  SECURITY_LEVELS.map((v) => ({ value: v, label: SECURITY_LEVEL_LABELS[v] }));

/** 分组/流水线密级数值排名（越高越受限） */
export const SECURITY_LEVEL_RANK: Record<SecurityLevel, number> = {
  juemi: 5,
  jimi: 4,
  mimi: 3,
  neibu: 2,
  feimi: 1,
};

/**
 * 分组/流水线密级颜色映射 —— 私有化语义色卡（v7.0 统一 UI 设计）
 *
 * 五档取「红 → 橙 → 紫 → 蓝 → 灰」一条色相梯度：
 * 高密级暖色最抢眼、低密级灰阶退场。色值全部取 primitives，
 * 原来「秘密 / 一般」两档用的是旧家族紫，已随配色换轨改为私有化紫。
 * 文字色 = 语义主色，给同色淡底，**不描边**（border 一律 none）。
 */
export const SECURITY_LEVEL_COLORS: Record<
  SecurityLevel,
  { bg: string; text: string; border: string }
> = {
  juemi: { bg: '#ffebe5', text: '#de350d', border: 'transparent' },
  jimi: { bg: '#fff7e6', text: '#b65c00', border: 'transparent' },
  mimi: { bg: '#eeebff', text: '#5b42ff', border: 'transparent' },
  neibu: { bg: '#eaf1ff', text: '#0c62ff', border: 'transparent' },
  feimi: { bg: '#f4f4f5', text: '#5a5b70', border: 'transparent' },
};

/* ========================================================================== *
 *  人员密级                                                                   *
 * ========================================================================== */

/** 人员密级枚举（从高到低） */
export type PersonSecurityLevel = 'hexin' | 'zhongyao' | 'yiban' | 'neibu' | 'feimi';

/** 人员密级有序列表（从高到低） */
export const PERSON_SECURITY_LEVELS: PersonSecurityLevel[] = [
  'hexin',
  'zhongyao',
  'yiban',
  'neibu',
  'feimi',
];

/** 人员密级中文标签 */
export const PERSON_SECURITY_LEVEL_LABELS: Record<PersonSecurityLevel, string> = {
  hexin: '核心',
  zhongyao: '重要',
  yiban: '一般',
  neibu: '内部',
  feimi: '非密',
};

/** 人员密级数值排名（越高越受限） */
export const PERSON_SECURITY_LEVEL_RANK: Record<PersonSecurityLevel, number> = {
  hexin: 5,
  zhongyao: 4,
  yiban: 3,
  neibu: 2,
  feimi: 1,
};

/** 人员密级颜色映射 —— 与分组/流水线密级共用同一套语义色卡（A2 配色铁律：同一色系只用一套值） */
export const PERSON_SECURITY_LEVEL_COLORS: Record<
  PersonSecurityLevel,
  { bg: string; text: string; border: string }
> = {
  hexin: { bg: '#ffebe5', text: '#de350d', border: 'transparent' },
  zhongyao: { bg: '#fff7e6', text: '#b65c00', border: 'transparent' },
  yiban: { bg: '#eeebff', text: '#5b42ff', border: 'transparent' },
  neibu: { bg: '#eaf1ff', text: '#0c62ff', border: 'transparent' },
  feimi: { bg: '#f4f4f5', text: '#5a5b70', border: 'transparent' },
};

/* ========================================================================== *
 *  跨体系比较工具函数                                                         *
 * ========================================================================== */

/** 判断分组/流水线密级 levelA 是否严格高于 levelB */
export function isStrictlyHigherThan(
  levelA: SecurityLevel,
  levelB: SecurityLevel,
): boolean {
  return SECURITY_LEVEL_RANK[levelA] > SECURITY_LEVEL_RANK[levelB];
}

/** 判断分组/流水线密级 levelA 是否高于或等于 levelB */
export function isAtLeast(
  levelA: SecurityLevel,
  levelB: SecurityLevel,
): boolean {
  return SECURITY_LEVEL_RANK[levelA] >= SECURITY_LEVEL_RANK[levelB];
}

/** 获取不超过 ceiling 的所有分组/流水线密级（含 ceiling 本身） */
export function getAvailableSecurityLevels(
  ceiling: SecurityLevel,
): SecurityLevel[] {
  const ceilingRank = SECURITY_LEVEL_RANK[ceiling];
  return SECURITY_LEVELS.filter(
    (level) => SECURITY_LEVEL_RANK[level] <= ceilingRank,
  );
}

/**
 * 判断人员密级是否严格高于流水线密级
 * 通过 rank 跨体系比较（两套体系 rank 1~5 对齐）
 */
export function isPersonStrictlyHigherThanPipeline(
  personLevel: PersonSecurityLevel,
  pipelineLevel: SecurityLevel,
): boolean {
  return PERSON_SECURITY_LEVEL_RANK[personLevel] > SECURITY_LEVEL_RANK[pipelineLevel];
}

/**
 * 获取人员密级中严格高于给定流水线密级的所有级别
 */
export function getPersonLevelsStrictlyHigherThanPipeline(
  pipelineLevel: SecurityLevel,
): PersonSecurityLevel[] {
  const thresholdRank = SECURITY_LEVEL_RANK[pipelineLevel];
  return PERSON_SECURITY_LEVELS.filter(
    (level) => PERSON_SECURITY_LEVEL_RANK[level] > thresholdRank,
  );
}
