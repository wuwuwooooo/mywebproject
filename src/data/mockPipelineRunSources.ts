/**
 * 手动触发流水线的「源物料」选择模型（2026-12 迭代）
 *
 * 背景：Pipe 支持一条流水线挂多个源（代码 / 制品 / 流水线 / 集成交付）。
 * 手动运行时，每个源都要能**指定这次实际消费的那一版物料**，
 * 并且能单独决定「这次参不参与集成」—— 不参与的源，依赖它的任务直接跳过，
 * 而不是拿默认分支凑合跑一遍。
 *
 * 因此运行配置的粒度从「一条流水线一套参数」变成「N 个源各一套物料 + 一套参数」。
 *
 * 物料选取方式与源类型强相关，矩阵见 RUN_PICK_METHODS_BY_KIND：
 * - 代码源：分支 / 提交、标签、合并请求（Gerrit 换成变更 / 补丁集，SVN 多一个版本）
 * - 制品源：通用制品的文件路径 + 版本、镜像 + tag
 * - 流水线源：上游某次运行的构建号
 * - 集成交付源：服务版本 / 产品版本
 *
 * 界面里「选什么」永远是两层：先选一个**前置项**（分支 / 变更 / 镜像仓库），
 * 再选它下面的**具体物料**（提交 / 补丁集 / tag）。这样同一套渲染逻辑能覆盖所有类型，
 * 不必为每种源各写一套控件。
 */

import dayjs from 'dayjs';
import type { PipelineSource, PipelineSourceKind } from './mockPipelineSources';
import { DELIVERY_SOURCE_KIND_LABEL } from './mockPipelineSources';
import { DEMO_GERRIT_CHANGES, PATCHSET_KIND_LABEL } from './mockGerritChanges';
import type { PipelineItem } from './mockPipelines';

/** 物料选取方式 */
export type RunPickMethod =
  | 'ref' // 分支 / 提交
  | 'tag' // 标签
  | 'pr' // 合并请求
  | 'revision' // 版本（SVN）
  | 'patchset' // 变更 / 补丁集（Gerrit）
  | 'artifact' // 通用制品：文件路径 + 版本
  | 'image' // 镜像：镜像 + tag
  | 'upstreamBuild' // 上游流水线的构建号
  | 'serviceVersion' // 服务版本
  | 'productVersion'; // 产品版本

export const RUN_PICK_METHOD_LABELS: Record<RunPickMethod, string> = {
  ref: '代码提交',
  tag: '标签',
  pr: '合并请求',
  revision: '版本',
  patchset: '变更 / 补丁集',
  artifact: '通用制品',
  image: '镜像',
  upstreamBuild: '上游构建',
  serviceVersion: '服务版本',
  productVersion: '产品版本',
};

/**
 * 哪种源能给到哪些选取方式。
 *
 * 只用「有分支 / 有评审单 / 有构建号」这类客观能力做判据：
 * 给 SVN 摆「合并请求」、给制品源摆「标签」都是无意义的选项，
 * 用户点进去只会看到一个空下拉。
 */
export const RUN_PICK_METHODS_BY_KIND: Record<PipelineSourceKind, RunPickMethod[]> = {
  code: ['ref', 'tag', 'pr'],
  gitlab: ['ref', 'tag', 'pr'],
  svn: ['ref', 'tag', 'revision'],
  gerrit: ['ref', 'tag', 'patchset'],
  repo: ['artifact', 'image'],
  jfrog: ['artifact', 'image'],
  pipeline: ['upstreamBuild'],
  delivery: ['serviceVersion', 'productVersion'],
};

/** 一个候选项：value 落库，label 给人看，meta 与 updatedAt 是右侧的次要信息 */
export interface RunSourceOption {
  value: string;
  label: string;
  /**
   * 补充信息：提交人、版本状态、补丁集类型、制品所属目录等。
   * 只放**帮用户在同类选项之间做判断**的那一项，不放版本号这类可从名字读出来的内容。
   */
  meta?: string;
  /**
   * 提交说明（commit message 首行）。
   *
   * 只对代码提交类候选有意义：一串短哈希在没有说明时根本没法比较，
   * 而提交说明恰好是「这条改动是干什么的」的唯一线索。
   * 只取首行、超长省略 —— 完整 message 常带多段正文，塞进下拉框会把其他候选挤没。
   */
  message?: string;
  /**
   * 更新时间，统一 `YYYY-MM-DD HH:mm:ss`。
   *
   * 全站统一到秒是因为「2 小时前」在选物料这一步没有用 —— 用户要判断的是
   * 「这是不是我要的那一版」「它是不是已经过期」，差几分钟不影响结论，
   * 但相对时间会让人算不出来，也无法和别处的记录对照。
   * 前置项（分支 / 镜像仓库）这类没有更新概念的留空。
   */
  updatedAt?: string;
}

/** 时间格式的唯一入口：任何物料的更新时间都从这里出 */
export const RUN_OPTION_TIME_FORMAT = 'YYYY-MM-DD HH:mm:ss';

/**
 * 提交类候选的分批大小。
 *
 * 一个分支的历史动辄上千条，一次全塞进下拉框既渲染慢也没人翻到底。
 * 先给最近 20 条（多数人要在里面挑的就是这几条），滚到底再续下一批。
 */
export const COMMIT_PAGE_SIZE = 20;

/** 一种选取方式对应的两层选择 */
export interface RunMethodData {
  /** 前置选择的标题，如「分支」「变更」「镜像仓库」 */
  secondaryLabel?: string;
  secondaryOptions?: RunSourceOption[];
  /** 前置项 → 具体物料的候选。前置项为空时用下面的 primaryOptions */
  primaryOptionsBySecondary?: Record<string, RunSourceOption[]>;
  /** 具体物料的标题，如「提交」「补丁集」「标签」 */
  primaryLabel: string;
  /** 不带前置项时的候选项（标签 / 构建号 / 服务版本等） */
  primaryOptions?: RunSourceOption[];
  /** 物料为空时的占位文案 */
  emptyHint?: string;
}

/** 一次运行里某个源的配置 */
export interface RunSourceConfig {
  /** 源标识，与 YAML sources 段的 key 一致 */
  id: string;
  /** 源展示名 */
  name: string;
  kind: PipelineSourceKind;
  /** 子类型标签：制品源区分通用 / 镜像，交付源区分服务 / 产品 */
  subKindLabel?: string;
  /** 该源支持的选取方式（缺省按源类型走矩阵） */
  methods?: RunPickMethod[];
  /** 默认选取方式 */
  defaultMethod?: RunPickMethod;
  /** 每种方式的候选物料 */
  methodData: Partial<Record<RunPickMethod, RunMethodData>>;
  /** 依赖这个源的任务名，用于「不集成会跳过哪些任务」的提示 */
  affectedJobs: string[];
}

/** 默认「集成」—— 多源流水线绝大多数是整套跑，默认全不选反而每次都要点一遍 */
export const DEFAULT_INTEGRATED = true;

/** 取某源可用的选取方式 */
export function getRunPickMethods(source: RunSourceConfig): RunPickMethod[] {
  return source.methods ?? RUN_PICK_METHODS_BY_KIND[source.kind] ?? [];
}

/** 取某源的默认选取方式 */
export function getDefaultRunPickMethod(source: RunSourceConfig): RunPickMethod {
  const methods = getRunPickMethods(source);
  return source.defaultMethod && methods.includes(source.defaultMethod)
    ? source.defaultMethod
    : methods[0];
}

/** 取某种方式下、某前置项对应的物料候选 */
export function getPrimaryOptions(
  data: RunMethodData | undefined,
  secondary?: string,
): RunSourceOption[] {
  if (!data) return [];
  if (data.primaryOptionsBySecondary) {
    return (secondary ? data.primaryOptionsBySecondary[secondary] : undefined) ?? [];
  }
  return data.primaryOptions ?? [];
}

/**
 * 跟随型选项的取值约定。
 *
 * 「最后一次成功运行」不是一个具体构建号，而是「执行时取上游最近一次成功的那一版」。
 * 值写在这里，是因为后端要按这个字面量分支解析：拿到 `latest-success` 才知道该去查
 * 上游最近一次成功运行，而不是当成某个构建号直接取产物。
 *
 * 代码源没有同类选项：提交必须能指名点姓，见 DEMO_ALL_SOURCE_RUN_CONFIGS 里 ref 的注释。
 */
export const LATEST_BUILD_VALUE = 'latest-success';

/** 一条运行里的源选择（受控状态） */
export interface RunSourceSelection {
  sourceId: string;
  integrated: boolean;
  method: RunPickMethod;
  /** 前置项的值（分支 / 变更号 / 镜像仓库） */
  secondary?: string;
  /** 具体物料的值（提交 / 补丁集 / tag / 路径 / 构建号 / 版本） */
  primary?: string;
}

/** 初始化一个源的运行选择：默认方式 + 第一组候选的第一项 */
export function createInitialSelection(source: RunSourceConfig): RunSourceSelection {
  const method = getDefaultRunPickMethod(source);
  const data = source.methodData[method];
  const secondary = data?.secondaryOptions?.[0]?.value;
  const primary = getPrimaryOptions(data, secondary)[0]?.value;
  return { sourceId: source.id, integrated: DEFAULT_INTEGRATED, method, secondary, primary };
}

/**
 * 一条选择的一句话文案：「代码提交 · master · 3b6fa8a」。
 *
 * 触发成功后的提示、运行记录里的源信息都要用这句，
 * 两处各拼一次必然出现「提示写分支、记录写提交」的错位，因此只留这一份。
 */
export function describeSelection(
  source: RunSourceConfig,
  selection: RunSourceSelection,
): string {
  if (!selection.integrated) return '未集成 · 任务跳过';
  const data = source.methodData[selection.method];
  if (!data) return '';
  const secondaryLabel = selection.secondary
    ? data.secondaryOptions?.find((item) => item.value === selection.secondary)?.label
    : undefined;
  const primaryLabel = getPrimaryOptions(data, selection.secondary).find(
    (item) => item.value === selection.primary,
  )?.label;
  /*
   * 方式只有一种时，方式名已经把「是什么物料」说完（上游构建 / 产品版本 / 服务版本），
   * 再拼一遍主物料名会得到「产品版本 · 产品版本 · demo」这种重复串，因此只在多方式时带方式名。
   */
  const methodPart =
    getRunPickMethods(source).length > 1 ? RUN_PICK_METHOD_LABELS[selection.method] : undefined;
  const parts = [methodPart, secondaryLabel, primaryLabel].filter(Boolean);
  return parts.join(' · ');
}

/* ══════════════════════════════════════════════════════════════════
 *  演示数据：一条「全源全插件运行测试流水线」，覆盖全部源类型
 * ══════════════════════════════════════════════════════════════════ */

const gitTags: RunSourceOption[] = [
  { value: 'v2.4.0', label: 'v2.4.0', meta: '3b6fa8a', updatedAt: '2026-11-30 10:24:07' },
  { value: 'v2.3.1', label: 'v2.3.1', meta: '4c0d91e', updatedAt: '2026-10-12 16:03:55' },
];

/*
 * 代码源没有「最新一次提交」这类跟随型选项。
 *
 * 它看起来省事，实际是把风险藏起来了：选项上只能显示当下 HEAD 的那个人那段时间，
 * 等真正执行时分支往往又往前走了，跑的和看到的不是同一版；用户事后拿运行记录
 * 回查，也看不出当时究竟检出了哪个提交。所以代码源只给**具体提交号**，
 * 要跑最新版就挑列表第一条（它本身就是 HEAD）。
 */

/** 上游流水线的「最后一次成功运行」：值取 `latest-success`，时间取该次运行的时间 */
function latestBuildOption(updatedAt: string): RunSourceOption {
  return { value: LATEST_BUILD_VALUE, label: '最后一次成功运行', updatedAt };
}

/**
 * 提交候选：`[短哈希, 提交人, 提交时间, 提交说明]`。
 *
 * 用一个四元组而不是对象字面量，是因为一条分支要列二十条提交，
 * 二十个对象各写四个 key 会把演示数据淹掉，看不清结构本身。
 */
type CommitTuple = [hash: string, committer: string, updatedAt: string, message: string];

function commitOption([hash, committer, updatedAt, message]: CommitTuple): RunSourceOption {
  return {
    value: hash,
    label: hash,
    meta: committer,
    message,
    updatedAt,
  };
}

/** 一维元组 → 候选列表，顺序即展示顺序（调用方按时间倒序写好） */
function commitOptions(tuples: CommitTuple[]): RunSourceOption[] {
  return tuples.map(commitOption);
}

/** 演示提交说明：够真实、能一眼分出改动类型，不必逐条手写 */
const DEMO_COMMIT_MESSAGES = [
  'fix: 修正订单超时时间单位换算',
  'feat: 结算单支持按渠道拆分导出',
  'refactor: 拆出支付回调的统一重试策略',
  'fix: 并发场景下退款流水重复写入',
  'feat: 新增对账差异的自动补偿开关',
  'chore: 升级构建插件到 3.2.1',
  'test: 补齐网关超时的边界用例',
  'docs: 补充环境变量与部署说明',
  'perf: 批量查询改为分页拉取，避免大结果集',
  'fix: 空列表时分页器仍显示总页数',
  'style: 统一表单校验提示的措辞',
  'feat: 支持按标签筛选流水线历史',
];

/**
 * 一条分支的提交历史。
 *
 * `head` 是真实写的那一条（标识、提交人、时间、说明都与演示数据里的其它引用对得上），
 * 其余由**确定性生成器**补齐：同一个 seed 每次刷新都得到同一批标识与时间，
 * 否则每次打开弹窗看到的都是陌生的一串号，前后对不上。
 *
 * 默认生成 28 条，比首批 20 条多几条，好让「滚到底续加载」这条路径在原型里走得通。
 *
 * `style` 只影响标识的形态：Git 系是十六进制短哈希，SVN 是递减的修订号（r147、r146…）。
 * 两者不能混——SVN 的 r 号是全局递增的整数，生成个哈希出来一眼就是假的。
 */
function commitHistory(
  seed: string,
  head: CommitTuple,
  options: { total?: number; style?: 'hash' | 'revision' } = {},
): RunSourceOption[] {
  const { total = COMMIT_PAGE_SIZE + 8, style = 'hash' } = options;
  const committers = ['zhangwei', 'liuqiang', 'zhaomin', 'wangfang', 'pipe-ci-bot'];
  /* 线性同余发生器：只要确定性，不需要统计学意义上的随机 */
  let state = [...seed].reduce((acc, ch) => (acc * 131 + ch.charCodeAt(0)) % 2147483647, 7) || 7;
  const next = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };

  /* SVN 修订号从 head 上那条往下递减；head 不是 r 号时（不该发生）退回 148 起算 */
  const headRevision = style === 'revision' ? Number(head[0].replace(/^r/, '')) || 148 : 0;

  const list: CommitTuple[] = [head];
  let cursor = dayjs(head[2], RUN_OPTION_TIME_FORMAT);
  for (let index = 1; index < total; index += 1) {
    /* 往回退 2–40 小时：同一分支的提交不会均匀分布，隔几天再连推几条更像真的 */
    cursor = cursor.subtract(2 + Math.floor(next() * 38), 'hour');
    const hash =
      style === 'revision'
        ? `r${headRevision - index}`
        : Math.floor(next() * 0xfffffff)
            .toString(16)
            .padStart(7, '0');
    const message = DEMO_COMMIT_MESSAGES[Math.floor(next() * DEMO_COMMIT_MESSAGES.length)];
    list.push([
      hash,
      committers[Math.floor(next() * committers.length)],
      cursor.format(RUN_OPTION_TIME_FORMAT),
      message,
    ]);
  }
  return commitOptions(list);
}

const gerritPatchsetOptions = (() => {
  const byChange: Record<string, RunSourceOption[]> = {};
  for (const change of DEMO_GERRIT_CHANGES) {
    byChange[String(change.number)] = change.patchSets.map((patchSet) => ({
      value: String(patchSet.number),
      label: `补丁集 ${patchSet.number} · ${patchSet.revision}`,
      meta: `${PATCHSET_KIND_LABEL[patchSet.kind]} · ${patchSet.uploader}`,
      updatedAt: patchSet.uploadedAt,
    }));
  }
  return byChange;
})();

/** 演示：全源流水线的源清单（顺序与画布源阶段一致） */
export const DEMO_ALL_SOURCE_RUN_CONFIGS: RunSourceConfig[] = [
  {
    id: 'gerrit-run-test',
    name: 'gerrit-run-test',
    kind: 'gerrit',
    methods: ['ref', 'tag', 'patchset'],
    defaultMethod: 'ref',
    affectedJobs: ['Gerrit 门禁扫描'],
    methodData: {
      ref: {
        secondaryLabel: '分支',
        secondaryOptions: [
          { value: 'bkw_branch1', label: 'bkw_branch1' },
          { value: 'master', label: 'master' },
          { value: 'release/1.0', label: 'release/1.0' },
        ],
        primaryLabel: '提交',
        primaryOptionsBySecondary: {
          bkw_branch1: commitHistory('gerrit-bkw_branch1', [
            '6f43f9e',
            'wangfang',
            '2026-11-30 09:41:18',
            'fix: 补丁集校验失败时回滚工作区',
          ]),
          master: commitHistory('gerrit-master', [
            'd5c7e10',
            'liuqiang',
            '2026-11-29 20:13:44',
            'feat: 门禁支持按目录跳过检查',
          ]),
          'release/1.0': commitHistory('gerrit-release-1.0', [
            'f37a9c5',
            'zhaomin',
            '2026-11-25 10:07:19',
            'fix: 1.0 分支回填缺失的单元测试',
          ]),
        },
      },
      tag: {
        primaryLabel: '标签',
        primaryOptions: [
          { value: 'v1.2.0', label: 'v1.2.0', meta: '2c9d7a1', updatedAt: '2026-11-18 14:26:31' },
          { value: 'v1.1.0', label: 'v1.1.0', meta: '8e4f2b6', updatedAt: '2026-09-30 09:12:05' },
        ],
      },
      patchset: {
        secondaryLabel: '变更',
        secondaryOptions: DEMO_GERRIT_CHANGES.map((change) => ({
          value: String(change.number),
          label: `#${change.number} ${change.subject}`,
          meta: `${change.project} · ${change.branch}`,
        })),
        primaryLabel: '补丁集',
        primaryOptionsBySecondary: gerritPatchsetOptions,
      },
    },
  },
  {
    id: 'gitee-one-run-test',
    name: 'gitee-one-run-test',
    kind: 'code',
    affectedJobs: ['Maven 编译构建', '单元测试'],
    methodData: {
      ref: {
        secondaryLabel: '分支',
        secondaryOptions: [
          { value: 'master', label: 'master' },
          { value: 'develop', label: 'develop' },
          { value: 'release/2.4', label: 'release/2.4' },
        ],
        primaryLabel: '提交',
        primaryOptionsBySecondary: {
          master: commitHistory('gitee-master', [
            '3b6fa8a',
            'zhangwei',
            '2026-12-01 17:35:22',
            'fix: 订单超时时间单位由毫秒改回秒',
          ]),
          develop: commitHistory('gitee-develop', [
            'e59a7d3',
            'liuqiang',
            '2026-11-28 16:22:40',
            'feat: 结算单支持按渠道拆分导出',
          ]),
          'release/2.4': commitHistory('gitee-release-2.4', [
            '2f8c1b9',
            'zhaomin',
            '2026-11-24 09:05:13',
            'fix: 2.4 分支补齐对账差异补偿',
          ]),
        },
      },
      tag: { primaryLabel: '标签', primaryOptions: gitTags },
      /*
       * 合并请求取「最后一次变更的创建时间」，不是合并请求本身的创建时间 ——
       * 一个 MR 可能是两周前开的，但最后一批改动是一小时前推上去的。
       * 手动跑门禁时要知道的是「上一次改动什么时候进这个 MR」，那个时间才是判断依据。
       */
      pr: {
        primaryLabel: '合并请求',
        primaryOptions: [
          {
            value: '18',
            label: '!18 修复订单超时时间单位',
            meta: 'develop → master · 待合入',
            updatedAt: '2026-12-01 19:12:33',
          },
          {
            value: '16',
            label: '!16 接入链路追踪',
            meta: 'feature/observability → master · 待合入',
            updatedAt: '2026-11-27 14:50:08',
          },
        ],
      },
    },
  },
  {
    id: 'gitlab-run-test',
    name: 'gitlab-run-test',
    kind: 'gitlab',
    affectedJobs: ['前端依赖安装', '前端编译'],
    methodData: {
      ref: {
        secondaryLabel: '分支',
        secondaryOptions: [
          { value: 'test', label: 'test' },
          { value: 'main', label: 'main' },
          { value: 'develop', label: 'develop' },
        ],
        primaryLabel: '提交',
        primaryOptionsBySecondary: {
          test: commitHistory('gitlab-test', [
            '7c0436d8',
            'wangfang',
            '2026-12-01 08:36:41',
            'fix: 列表空态时不再请求下一页',
          ]),
          main: commitHistory('gitlab-main', [
            'a8e21c37',
            'liuqiang',
            '2026-11-30 10:24:07',
            'feat: 前端依赖缓存命中率提升到 92%',
          ]),
          develop: commitHistory('gitlab-develop', [
            'b4f70d18',
            'zhaomin',
            '2026-11-27 11:02:58',
            'refactor: 拆出统一的请求重试封装',
          ]),
        },
      },
      tag: {
        primaryLabel: '标签',
        primaryOptions: [
          { value: 'v2.4.0', label: 'v2.4.0', meta: 'a8e21c37', updatedAt: '2026-11-30 10:24:07' },
          { value: 'v2.3.0', label: 'v2.3.0', meta: '6b2d904e', updatedAt: '2026-09-12 14:38:51' },
        ],
      },
      pr: {
        primaryLabel: '合并请求',
        primaryOptions: [
          { value: '7', label: '!7 列表分页体验优化', meta: 'feature/list → test · 待合入', updatedAt: '2026-11-26 16:44:19' },
        ],
      },
    },
  },
  {
    id: 'svn-run-test',
    name: 'svn-run-test',
    kind: 'svn',
    affectedJobs: ['遗留模块编译'],
    methodData: {
      ref: {
        secondaryLabel: '路径',
        secondaryOptions: [
          { value: 'trunk', label: 'trunk' },
          { value: 'branches/release-2.0', label: 'branches/release-2.0' },
        ],
        primaryLabel: '提交',
        primaryOptionsBySecondary: {
          trunk: commitHistory(
            'svn-trunk',
            ['r148', 'zhangwei', '2026-11-30 13:28:05', 'fix: 修复遗留模块的空指针异常'],
            { style: 'revision' },
          ),
          'branches/release-2.0': commitHistory(
            'svn-release-2.0',
            ['r142', 'liuqiang', '2026-11-25 09:41:37', 'chore: 2.0 分支同步主干公共类'],
            { style: 'revision' },
          ),
        },
      },
      tag: {
        primaryLabel: '标签',
        primaryOptions: [
          { value: 'tags/v1.0', label: 'tags/v1.0', meta: 'r3', updatedAt: '2026-09-18 14:02:26' },
          { value: 'tags/v0.9', label: 'tags/v0.9', meta: 'r96', updatedAt: '2026-06-27 10:35:11' },
        ],
      },
      revision: {
        primaryLabel: '版本',
        primaryOptions: [
          { value: 'r3', label: 'r3', meta: 'zhaomin', updatedAt: '2026-09-18 14:02:26' },
          { value: 'r142', label: 'r142', meta: 'liuqiang', updatedAt: '2026-11-25 09:41:37' },
          { value: 'r96', label: 'r96', meta: 'zhaomin', updatedAt: '2026-06-27 10:35:11' },
        ],
      },
    },
  },
  /*
   * 交付源按源类型分死：产品源只有「产品版本」，服务源只有「服务版本」。
   * 两种版本在交付侧是不同的对象（产品版本是交付单上那一版，服务版本是该服务的那一版），
   * 给产品源摆「服务版本」等于让用户在两个不可互换的口径之间选，选错就是发错东西。
   */
  {
    id: 'product-run-test',
    name: 'product-run-test',
    kind: 'delivery',
    subKindLabel: '产品源',
    methods: ['productVersion'],
    defaultMethod: 'productVersion',
    affectedJobs: ['产品集成打包'],
    methodData: {
      productVersion: {
        primaryLabel: '版本',
        primaryOptions: [
          {
            value: 'demo-3.2',
            label: 'demo-3.2',
            meta: '已发布',
            updatedAt: '2026-11-30 18:05:41',
          },
          {
            value: 'demo',
            label: 'demo',
            meta: '待发布',
            updatedAt: '2026-11-28 09:33:12',
          },
          {
            value: 'demo-3.1',
            label: 'demo-3.1',
            meta: '已下线',
            updatedAt: '2026-08-14 15:47:29',
          },
        ],
      },
    },
  },
  {
    id: 'service-run-test',
    name: 'service-run-test',
    kind: 'delivery',
    subKindLabel: '服务源',
    methods: ['serviceVersion'],
    defaultMethod: 'serviceVersion',
    affectedJobs: ['服务灰度部署'],
    methodData: {
      serviceVersion: {
        primaryLabel: '版本',
        primaryOptions: [
          {
            value: 'demo-svc-3.2',
            label: 'demo-svc-3.2',
            meta: '已发布',
            updatedAt: '2026-11-30 18:01:16',
          },
          {
            value: 'demo-svc',
            label: 'demo-svc',
            meta: '待发布',
            updatedAt: '2026-11-29 14:22:50',
          },
          {
            value: 'demo-svc-3.1',
            label: 'demo-svc-3.1',
            meta: '已下线',
            updatedAt: '2026-08-14 15:44:03',
          },
        ],
      },
    },
  },
  {
    id: 'jfrog-image-run-test',
    name: 'jfrog-image-run-test',
    kind: 'jfrog',
    subKindLabel: '镜像仓库',
    defaultMethod: 'image',
    affectedJobs: ['镜像推送'],
    methodData: {
      image: {
        secondaryLabel: '镜像仓库',
        secondaryOptions: [
          { value: 'demo/app', label: 'demo/app' },
          { value: 'demo/gateway', label: 'demo/gateway' },
        ],
        primaryLabel: 'Tag',
        primaryOptionsBySecondary: {
          'demo/app': [
            { value: 'latest', label: 'latest', updatedAt: '2026-12-02 13:46:20' },
            { value: '20222', label: '20222', updatedAt: '2026-12-01 18:20:44' },
          ],
          'demo/gateway': [
            { value: 'v2.4.0', label: 'v2.4.0', updatedAt: '2026-11-30 10:31:05' },
            { value: 'v2.3.1', label: 'v2.3.1', updatedAt: '2026-10-12 16:07:38' },
          ],
        },
      },
      artifact: {
        primaryLabel: '文件路径',
        primaryOptions: [
          { value: 'release/app-1.0.0.jar', label: 'release/app-1.0.0.jar', updatedAt: '2026-11-21 11:04:53' },
        ],
      },
    },
  },
  {
    id: 'jfrog-generic-run-test',
    name: 'jfrog-generic-run-test',
    kind: 'jfrog',
    subKindLabel: '通用制品库',
    defaultMethod: 'artifact',
    affectedJobs: ['制品签名校验'],
    methodData: {
      artifact: {
        primaryLabel: '文件路径',
        primaryOptions: [
          { value: 'release/notes/notes.txt', label: 'release/notes/notes.txt', updatedAt: '2026-11-30 13:41:26' },
          { value: 'release/notes/notes-1.1.txt', label: 'release/notes/notes-1.1.txt', updatedAt: '2026-10-27 10:08:14' },
          { value: 'release/libs/common-utils-2.0.0.jar', label: 'release/libs/common-utils-2.0.0.jar', updatedAt: '2026-11-28 17:22:03' },
          { value: 'release/libs/common-utils-1.9.3.jar', label: 'release/libs/common-utils-1.9.3.jar', updatedAt: '2026-09-05 09:47:31' },
          { value: 'snapshot/toolchain/checkstyle-rules.xml', label: 'snapshot/toolchain/checkstyle-rules.xml', updatedAt: '2026-11-11 15:36:48' },
        ],
      },
      image: {
        secondaryLabel: '镜像仓库',
        secondaryOptions: [{ value: 'demo/tools', label: 'demo/tools' }],
        primaryLabel: 'Tag',
        primaryOptionsBySecondary: {
          'demo/tools': [{ value: '1.0', label: '1.0', updatedAt: '2026-11-27 16:14:59' }],
        },
      },
    },
  },
  {
    id: 'pipeline-source-run-test',
    name: 'pipeline-source-run-test',
    kind: 'pipeline',
    affectedJobs: ['上游产物下游部署'],
    methodData: {
      /*
       * 第一个选项固定是「最后一次成功运行」，与第一轮需求的口径一致：
       * 下游最常要的就是「上游上次跑成功的那一版」，因此它排首位、也是默认值；
       * 下面再列具体构建号，想钉死某一版时才有得选。
       */
      upstreamBuild: {
        primaryLabel: '构建号',
        emptyHint: '上游流水线暂无成功记录，请先把它跑成功一次',
        primaryOptions: [
          latestBuildOption('2026-12-02 12:20:08'),
          {
            value: '45',
            label: '#45',
            meta: '成功',
            updatedAt: '2026-12-02 12:20:08',
          },
          {
            value: '43',
            label: '#43',
            meta: '失败',
            updatedAt: '2026-12-01 16:40:52',
          },
          {
            value: '41',
            label: '#41',
            meta: '成功',
            updatedAt: '2026-12-01 09:12:27',
          },
        ],
      },
    },
  },
  {
    id: 'gitee-repo-docker-run-test',
    name: 'gitee-repo-docker-run-test',
    kind: 'repo',
    subKindLabel: '镜像仓库',
    defaultMethod: 'image',
    affectedJobs: ['基础镜像构建'],
    methodData: {
      image: {
        secondaryLabel: '镜像仓库',
        secondaryOptions: [
          { value: 'plugin/base', label: 'plugin/base' },
          { value: 'plugin/runtime', label: 'plugin/runtime' },
        ],
        primaryLabel: 'Tag',
        primaryOptionsBySecondary: {
          'plugin/base': [
            { value: 'plugin-20222', label: 'plugin-20222', updatedAt: '2026-12-01 18:20:31' },
            { value: 'plugin-20218', label: 'plugin-20218', updatedAt: '2026-11-29 11:05:47' },
          ],
          'plugin/runtime': [
            { value: 'plugin-20221', label: 'plugin-20221', updatedAt: '2026-12-01 15:05:22' },
          ],
        },
      },
      artifact: {
        primaryLabel: '文件路径',
        primaryOptions: [
          { value: 'plugin/plugin.yaml', label: 'plugin/plugin.yaml', updatedAt: '2026-11-26 14:19:08' },
          { value: 'plugin/0.9/plugin.yaml', label: 'plugin/0.9/plugin.yaml', updatedAt: '2026-07-22 16:33:41' },
        ],
      },
    },
  },
  {
    id: 'gitee-repo-generic-run-test',
    name: 'gitee-repo-generic-run-test',
    kind: 'repo',
    subKindLabel: '通用制品库',
    defaultMethod: 'artifact',
    affectedJobs: ['制品归档'],
    methodData: {
      artifact: {
        primaryLabel: '文件路径',
        primaryOptions: [
          { value: 'docs/README.md', label: 'docs/README.md', updatedAt: '2026-12-02 10:51:37' },
          { value: 'docs/CHANGELOG.md', label: 'docs/CHANGELOG.md', updatedAt: '2026-10-19 17:28:04' },
          { value: 'dist/pipe-web-2.4.0.tgz', label: 'dist/pipe-web-2.4.0.tgz', updatedAt: '2026-11-30 15:42:16' },
        ],
      },
      image: {
        secondaryLabel: '镜像仓库',
        secondaryOptions: [{ value: 'demo/web', label: 'demo/web' }],
        primaryLabel: 'Tag',
        primaryOptionsBySecondary: {
          'demo/web': [{ value: 'latest', label: 'latest', updatedAt: '2026-12-02 09:12:53' }],
        },
      },
    },
  },
];

/** 演示流水线 id → 富源清单。其它流水线走下面的通用回退。 */
const RUN_CONFIGS_BY_PIPELINE: Record<string, RunSourceConfig[]> = {
  'pl-run-all-sources': DEMO_ALL_SOURCE_RUN_CONFIGS,
};

/** 通用回退：非演示流水线按源类型给一份最小可用的候选 */
function buildFallbackConfig(kind: PipelineSourceKind, name: string, index: number): RunSourceConfig {
  const methodData: Partial<Record<RunPickMethod, RunMethodData>> = {
    ref: {
      secondaryLabel: '分支',
      secondaryOptions: [
        { value: 'master', label: 'master' },
        { value: 'develop', label: 'develop' },
      ],
      primaryLabel: '提交',
      primaryOptionsBySecondary: {
        master: commitHistory('fallback-master', [
          'a1b2c3d',
          'pipe-ci-bot',
          '2026-11-30 17:08:22',
          'chore: 同步流水线模板配置',
        ]),
        develop: commitHistory('fallback-develop', [
          'e4f5a6b',
          'pipe-ci-bot',
          '2026-11-29 09:41:05',
          'chore: 补齐构建脚本的环境变量',
        ]),
      },
    },
    tag: {
      primaryLabel: '标签',
      /* 标签的补充信息是它指向的那个提交，和真实标签列表保持同一口径 */
      primaryOptions: [
        { value: 'v1.0.0', label: 'v1.0.0', meta: 'a1b2c3d', updatedAt: '2026-10-08 11:16:39' },
      ],
    },
    pr: {
      primaryLabel: '合并请求',
      primaryOptions: [
        {
          value: '1',
          label: '!1 待合入的合并请求',
          meta: 'feature/init → master · 待合入',
          updatedAt: '2026-11-25 15:33:47',
        },
      ],
    },
    revision: {
      primaryLabel: '版本',
      /* 与代码源同一口径：给具体修订号，不给 HEAD 这类执行时才解析的取值 */
      primaryOptions: [
        { value: 'r148', label: 'r148', meta: 'zhangwei', updatedAt: '2026-11-30 13:28:05' },
      ],
    },
    patchset: {
      secondaryLabel: '变更',
      secondaryOptions: DEMO_GERRIT_CHANGES.map((change) => ({
        value: String(change.number),
        label: `#${change.number} ${change.subject}`,
      })),
      primaryLabel: '补丁集',
      primaryOptionsBySecondary: gerritPatchsetOptions,
    },
    artifact: {
      primaryLabel: '文件路径',
      primaryOptions: [
        { value: 'release/app-1.0.0.jar', label: 'release/app-1.0.0.jar', updatedAt: '2026-11-20 14:06:18' },
      ],
    },
    image: {
      secondaryLabel: '镜像仓库',
      secondaryOptions: [{ value: 'demo/app', label: 'demo/app' }],
      primaryLabel: 'Tag',
      primaryOptionsBySecondary: {
        'demo/app': [{ value: 'latest', label: 'latest', updatedAt: '2026-12-02 08:05:44' }],
      },
    },
    upstreamBuild: {
      primaryLabel: '构建号',
      primaryOptions: [
        latestBuildOption('2026-12-02 12:20:08'),
        { value: '45', label: '#45', meta: '成功', updatedAt: '2026-12-02 12:20:08' },
      ],
    },
    serviceVersion: {
      primaryLabel: '服务版本',
      primaryOptions: [
        { value: 'demo-svc', label: 'demo-svc', meta: '已发布', updatedAt: '2026-11-30 10:02:35' },
      ],
    },
    productVersion: {
      primaryLabel: '产品版本',
      primaryOptions: [
        { value: 'demo', label: 'demo', meta: '待发布', updatedAt: '2026-11-28 16:47:12' },
      ],
    },
  };

  return {
    id: name || `source-${index + 1}`,
    name: name || `source-${index + 1}`,
    kind,
    methods: kind === 'delivery' ? ['productVersion'] : RUN_PICK_METHODS_BY_KIND[kind],
    affectedJobs: [],
    methodData,
  };
}

/** YAML sources 段的极简解析（只取标识 / 别名 / 类型，够运行面板用） */
function parseSourceEntries(yamlText: string): { id: string; name: string; kind: PipelineSourceKind }[] {
  const entries: { id: string; name: string; kind: PipelineSourceKind }[] = [];
  const kindSet: PipelineSourceKind[] = ['code', 'gitlab', 'svn', 'gerrit', 'repo', 'jfrog', 'pipeline', 'delivery'];
  let inSources = false;
  for (const line of yamlText.split('\n')) {
    if (/^sources:\s*$/.test(line)) {
      inSources = true;
      continue;
    }
    if (inSources && /^[^\s]/.test(line) && !/^sources:/.test(line)) {
      inSources = false;
    }
    if (!inSources) continue;
    const idMatch = line.match(/^\s{2}([A-Za-z0-9_-]+):\s*$/);
    if (idMatch) {
      entries.push({ id: idMatch[1], name: idMatch[1], kind: 'code' });
      continue;
    }
    const typeMatch = line.match(/^\s{4}type:\s*([A-Za-z0-9_-]+)/);
    if (typeMatch && entries.length > 0 && kindSet.includes(typeMatch[1] as PipelineSourceKind)) {
      entries[entries.length - 1].kind = typeMatch[1] as PipelineSourceKind;
    }
    const aliasMatch = line.match(/^\s{4}aliasName:\s*([^\s#]+)/);
    if (aliasMatch && entries.length > 0) {
      entries[entries.length - 1].name = aliasMatch[1];
    }
  }
  return entries;
}

/**
 * 取一条流水线的运行源清单。
 *
 * 演示流水线用预置的富数据；其余从 YAML 的 sources 段读源（标识 / 别名 / 类型），
 * 物料候选用通用回退。读不到源时按流水线的代码库信息给一个源，
 * 保证运行面板永远能渲染出一行来（哪怕是单源流水线）。
 */
export function getPipelineRunSources(pipeline?: PipelineItem): RunSourceConfig[] {
  if (!pipeline) return [];
  const preset = RUN_CONFIGS_BY_PIPELINE[pipeline.id];
  if (preset) return preset;

  const parsed = pipeline.yamlContent ? parseSourceEntries(pipeline.yamlContent) : [];
  if (parsed.length > 0) {
    return parsed.map((entry, index) => buildFallbackConfig(entry.kind, entry.name, index));
  }

  const repo = pipeline.sourceRepo && pipeline.sourceRepo !== '-' ? pipeline.sourceRepo : '';
  if (!repo) return [];
  return [
    buildFallbackConfig(
      pipeline.sourceKind === 'gerrit' ? 'gerrit' : 'code',
      repo,
      0,
    ),
  ];
}

/**
 * 从配置页当前编辑态的源（`PipelineSource[]`）构建运行源清单。
 *
 * 「保存并运行」时 pipeline 上挂的可能还是旧的 YAML，从 YAML 反推会把刚加的源吞掉；
 * 这里直接吃表单里的源，标识取 workspaceId（与 YAML sources 段的 key 同一口径），
 * 展示名优先取 displayName。
 *
 * 物料候选复用预置数据里同名源的那一份 —— 演示源清单的 id 就是源标识，
 * 因此同一批源在「画布 → 运行弹窗」两处看到的候选完全一致；
 * 找不到同名预置源时退回通用候选。
 */
export function buildRunSourcesFromPanel(
  sources: PipelineSource[],
  pipeline?: PipelineItem,
): RunSourceConfig[] {
  if (sources.length === 0) return getPipelineRunSources(pipeline);

  const presetById = new Map(DEMO_ALL_SOURCE_RUN_CONFIGS.map((item) => [item.id, item]));

  return sources.map((source, index) => {
    const id = source.workspaceId.trim() || `source-${index + 1}`;
    const preset = presetById.get(id) ?? presetById.get(source.refKey);

    /* 交付源按 deliveryKind 决定只有产品版本还是只有服务版本，不能都塞进去 */
    if (source.kind === 'delivery') {
      const deliveryKind = source.deliveryKind ?? 'product';
      const deliveryMethod: RunPickMethod =
        deliveryKind === 'service' ? 'serviceVersion' : 'productVersion';
      const fallback = buildFallbackConfig(source.kind, source.displayName || source.refKey || id, index);
      return {
        ...fallback,
        id,
        name: source.displayName || source.refKey || id,
        kind: 'delivery',
        subKindLabel: DELIVERY_SOURCE_KIND_LABEL[deliveryKind],
        methods: [deliveryMethod],
        defaultMethod: deliveryMethod,
        /* 预置源没有对应 deliveryKind 的候选时，用回退的那一份 */
        methodData: preset?.methodData ?? {
          [deliveryMethod]: fallback.methodData[deliveryMethod],
        },
      };
    }

    return {
      ...buildFallbackConfig(source.kind, source.displayName || source.refKey || id, index),
      id,
      name: source.displayName || source.refKey || id,
      kind: source.kind,
      ...(preset
        ? {
            methods: preset.methods,
            defaultMethod: preset.defaultMethod,
            methodData: preset.methodData,
            affectedJobs: preset.affectedJobs,
            subKindLabel: preset.subKindLabel,
          }
        : {}),
    };
  });
}
