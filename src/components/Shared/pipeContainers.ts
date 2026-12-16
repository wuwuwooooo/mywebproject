/**
 * pipe 承载容器 —— 单一权威口径（2026-12-15 对齐 v7.0 统一 UI 设计）
 *
 * 口径来源：v7.0 统一 UI 设计「二、交互层 · 原则 / 抽屉&弹窗约定」。
 * 那份文档给的是**判定条件**，本篇把它落成常量 + 判定树。
 *
 * ── 逐条照 v7.0 抄的（这是硬约束，冲突一律以它为准）──────────────
 *   · 确认一个动作，可逆且高频            → 气泡确认
 *   · 删除 / 不可逆，需说明后果            → 弹窗（报错色 + 按钮写动作名）
 *   · 短表单录入（≤1 屏、无二次跳转）      → 弹窗 400 / 520 / 720 三档，
 *                                          宽度固定、高度自适应、最高不超一屏
 *   · 长表单 / 内容多 / 需二次跳转         → 抽屉（需手动关闭，带蒙层）或新开页
 *   · 看详情、要保留列表上下文             → 抽屉（**查看详情类不带蒙层**，点外侧关闭）
 *   · 沉浸式浏览 / 跨模块 / 需独立 URL 深链 → 新开页
 *
 * ── v7.0 点名的八处归属（正文「抽屉&弹窗约定」逐条列出，别改）──
 *   用弹窗：新建/编辑凭证 · 新建/编辑主机 · 新建插件 · 新建模板 ·
 *           新建/编辑主机分组 · 审批待办审批
 *   用抽屉：分组权限管理 · 查看审批待办详情
 *   拆分归属：流水线分组**新建**用抽屉（就地授权带成员明细，超一屏）·
 *            流水线分组**编辑**用弹窗（只有四个基本字段，一屏可容纳）
 *   新建流水线属「超级复杂场景、分步骤进行」，另行处理不走以上两类
 *
 * ── 仍沿用家族标准的部分（v7.0 未覆盖，零冲突）──────────────
 *   · 抽屉宽度档位（detail 680 / config 720 / readme 760 / compare 960）
 *   · 录入类容器不响应蒙层点击关闭（防丢已填数据）
 *   · 抽屉超一屏：正文垂直滚动、标题与行动按钮固定、禁止横向滚动
 *   · 蒙层不 blur；圆角走 radius token（控件 4 / 卡片弹窗 6）
 *
 * 纪律：**宽度一律取本文件档位常量**，禁在组件里随手写数字。
 * 家族反模式在册：「弹窗宽度随手拍」。
 */

/** Modal 宽度档（v7.0 三档：400 / 520 / 720，宽度固定、高度自适应、最高不超一屏） */
export const MODAL_WIDTH = {
  /** 轻确认 / 紧急告知：一句后果 + 两个按钮。轻二次确认优先用 PipeConfirm，不要开弹窗 */
  confirm: 400,
  /**
   * 带名单的确认：解释不可做的原因，并列出受影响的几项（引用流水线 / 引用分类）。
   * 与 `confirm` 的差别只在内容量 —— 要放得下 4 行清单 + 一句补救指引，400 会挤成一坨。
   */
  confirmList: 520,
  /** 标准表单：字段 ≤ 一屏的新建与编辑 */
  form: 520,
  /** 复杂表单：双列、带步骤条 / 标签页，仍需中断式录入 */
  complexForm: 720,
} as const;

/** Drawer 宽度档（家族实测四档，v7.0 未给数值，沿用） */
export const DRAWER_WIDTH = {
  /** 详情查看（家族档 620~680，取上限）：只读信息 + 少量动作，默认档 */
  detail: 680,
  /** 配置型表单：结构化配置，超出弹窗承载能力时上移到抽屉 */
  config: 720,
  /** 长文只读：README / 帮助 / 说明 */
  readme: 760,
  /** 对比类：左右并排 / 差异对照 */
  compare: 960,
} as const;

export type ModalWidthTier = keyof typeof MODAL_WIDTH;
export type DrawerWidthTier = keyof typeof DRAWER_WIDTH;

/** 承载容器种类 */
export type ContainerKind = 'popconfirm' | 'modal' | 'drawer' | 'page';

export interface ContainerDecision {
  /** 场景名（与文档、评审同一套词） */
  scene: string;
  /** 机械判定条件 */
  when: string;
  kind: ContainerKind;
  /** 宽度档位标识；null = 不适用（气泡确认 / 独立页） */
  tier: string | null;
  /** 出处与理由 */
  basis: string;
}

/**
 * pipe 承载容器判定树（八个场景逐条钉死）。
 * 顺序即判定顺序：从上往下取第一条命中的。
 */
export const CONTAINER_DECISIONS: readonly ContainerDecision[] = [
  {
    scene: '轻二次确认',
    when: '可逆，或对象轻（标签 / 字典项 / 参数 / AI 会话 / 解散分组归属 / 放弃未保存编辑）',
    kind: 'popconfirm',
    tier: null,
    basis: '家族 C 节「轻删除用 Popconfirm」+ 飞书「频繁确认用气泡确认框，动线更短」',
  },
  {
    scene: '重删除确认',
    when: '不可逆，且对象有下游引用（流水线 / 模板 / 凭证 / 插件 / 主机 / 插件版本）',
    kind: 'modal',
    tier: 'confirm',
    basis: '飞书「破坏性操作使用报错警告色」。家族 A7 要求重对象升级为「警示框 + 输入名匹配解锁」，pipe 待补',
  },
  {
    scene: '有引用时的拦截说明',
    when: '操作因存在引用被禁止（删除标签 / 删除分类），需列出受影响的几项并给出替代动作（停用）',
    kind: 'modal',
    tier: 'confirmList',
    basis:
      '2026-12-16 定稿：内容要放 4 行影响清单 + 一句补救指引，400 档会挤成一坨；与「新建 / 编辑」表单同为 520，但档位单独列出，避免被当作表单宽度随手复用',
  },
  {
    scene: '通知 / 结果告知',
    when: '告知系统错误或执行结果，不需要用户输入',
    kind: 'modal',
    tier: 'confirm',
    basis: '飞书「通知用户紧急信息」——这类不降级成气泡确认，用户需要读完',
  },
  {
    scene: '新建 / 编辑（含授权名单）',
    when: '基本字段之外还带授权名单（成员明细表 + 添加授权入口），字段超一屏；实例：**新建**分组',
    kind: 'drawer',
    tier: 'config',
    basis:
      '2026-12-15 定稿：新建分组支持授权后 520 弹窗装不下（授权名单只能压成简易列表），新建态用配置抽屉 720，与「权限配置」同档、同版式、同一份编辑器',
  },
  {
    scene: '新建',
    when: '字段 ≤ 一屏、无二次跳转（新建主机 / 凭证 / 插件 / 插件版本 / 主机分组 / 调度集群）',
    kind: 'modal',
    tier: 'form',
    basis: '用户口径「新建用弹窗」+ 家族 C 节「结构化操作 → Modal」',
  },
  {
    scene: '编辑',
    when: '字段 ≤ 一屏的编辑（名称 / 描述 / 权限 / 分类 / 授权范围）；实例：**编辑**分组',
    kind: 'modal',
    tier: 'form',
    basis:
      '家族 C 节「编辑属性 → Modal」（字段 ≤ 一屏的编辑用弹窗）。编辑分组只有名称 / 密级 / 保密期限 / 描述，授权由「权限管理」抽屉承接，故落在弹窗',
  },
  {
    scene: '权限配置',
    when: '授权对象多、含成员明细表或多段配置块，超出一屏',
    kind: 'drawer',
    tier: 'config',
    basis: '家族 C 节「配置型大表单用宽抽屉(720)」',
  },
  {
    scene: '查看详情',
    when: '中等复杂度，看完要回到列表原位置（主机 / 模板 / 知识条目 / 版本快照）',
    kind: 'drawer',
    tier: 'detail',
    basis: '用户口径「详情查看用抽屉」+ 家族 C 节「看完要回到列表原位置 → Drawer」',
  },
  {
    scene: '版本 / 历史快照',
    when: '查看某个历史版本当时的内容（只读）',
    kind: 'drawer',
    tier: 'detail',
    basis: '家族 v1.10.0 定稿「配置版本 → 点击开抽屉」',
  },
  {
    scene: '导入',
    when: '选文件 + 预览解析结果，字段 ≤ 一屏',
    kind: 'modal',
    tier: 'form',
    basis: '家族 C 节；导入是中断式结构化操作，不是浏览',
  },
  {
    scene: '运行配置',
    when: '触发一次运行前确认参数，字段一屏可容纳',
    kind: 'modal',
    tier: 'complexForm',
    basis: '家族 C 节 720 档；超出则上移独立页（运行过程本身已是独立页）',
  },
  {
    scene: '沉浸式浏览',
    when: '多级、需分享链接 / 深链、或需要长时间停留（流水线编排、运行详情）',
    kind: 'page',
    tier: null,
    basis: '家族 C 节「沉浸式、多级、需分享链接 → 新页面 + 左导航深链」',
  },
];

/** 承载意图 —— 调用方声明「我要干什么」，由本文件决定「用什么装」 */
export type ContainerIntent =
  | 'lightConfirm'
  | 'heavyConfirm'
  | 'notice'
  | 'create'
  | 'edit'
  /** 新建表单里带授权名单（成员明细）：走配置抽屉，不走弹窗（实例：新建分组） */
  | 'createWithPermission'
  | 'permission'
  | 'detail'
  | 'versionSnapshot'
  | 'import'
  | 'runConfig'
  | 'immersive';

const INTENT_MAP: Record<ContainerIntent, { kind: ContainerKind; tier: ModalWidthTier | DrawerWidthTier | null }> = {
  lightConfirm: { kind: 'popconfirm', tier: null },
  heavyConfirm: { kind: 'modal', tier: 'confirm' },
  notice: { kind: 'modal', tier: 'confirm' },
  create: { kind: 'modal', tier: 'form' },
  edit: { kind: 'modal', tier: 'form' },
  createWithPermission: { kind: 'drawer', tier: 'config' },
  permission: { kind: 'drawer', tier: 'config' },
  detail: { kind: 'drawer', tier: 'detail' },
  versionSnapshot: { kind: 'drawer', tier: 'detail' },
  import: { kind: 'modal', tier: 'form' },
  runConfig: { kind: 'modal', tier: 'complexForm' },
  immersive: { kind: 'page', tier: null },
};

/**
 * 判定树的可执行入口。返回该意图对应的容器与宽度像素值。
 *
 * 用法（写代码时先想清楚意图，再拿宽度）：
 *   const { kind, width } = resolveContainer('detail');   // → drawer / 680
 * 需要 modal 但内容更像详情时，说明意图选错了，回到 CONTAINER_DECISIONS 复核。
 */
export function resolveContainer(intent: ContainerIntent): {
  kind: ContainerKind;
  tier: ModalWidthTier | DrawerWidthTier | null;
  width: number | null;
} {
  const { kind, tier } = INTENT_MAP[intent];
  if (tier == null) return { kind, tier: null, width: null };
  const width = kind === 'modal' ? MODAL_WIDTH[tier as ModalWidthTier] : DRAWER_WIDTH[tier as DrawerWidthTier];
  return { kind, tier, width };
}
