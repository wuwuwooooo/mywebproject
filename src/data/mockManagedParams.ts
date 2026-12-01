/**
 * 参数管理（空间级 / 仓库级共用一套模型 · 2026-11-25）
 *
 * 口径：**空间参数与仓库级参数完全同构** —— 字段为
 * 名称 / 类型（文本、单选、多选）/ 默认值 / 描述 / 维护人 / 维护时间，
 * 列表、搜索、弹窗、删除确认这些交互也一致（同一个组件）。
 * 流水线「参数设计」里的全局参数另有一套字段，不在本模型内 —— 它多一个「设置为运行参数」开关。
 *
 * 三个层级的定位：
 *   - 空间参数：空间内集中维护，空间下所有流水线可用；
 *   - 仓库级参数：代码库这一层维护，本仓库下所有流水线可用；
 *   - 全局参数：单条流水线自己的参数。
 *
 * 同名时的取值优先级不在本文件定义 —— 权威口径在 `Shared/ParamPriorityChain.tsx`，
 * 五档：运行参数 > 阶段参数 > 流水线全局参数 > 仓库级参数 > 空间参数。
 * 系统参数（`pipeline.` 前缀）是平台注入的只读值、且与自定义参数不可能同名，
 * 所以不在这条链上。
 */

export type ManagedParamScope = 'space' | 'repo';

/** 文本即多行文本；单选 / 多选需要候选值 */
export type ManagedParamType = 'textarea' | 'select' | 'multiSelect';

export const MANAGED_PARAM_TYPE_LABELS: Record<ManagedParamType, string> = {
  textarea: '文本',
  select: '单选',
  multiSelect: '多选',
};

export const MANAGED_PARAM_TYPE_OPTIONS = (
  Object.entries(MANAGED_PARAM_TYPE_LABELS) as [ManagedParamType, string][]
).map(([value, label]) => ({ value, label }));

export interface ManagedParam {
  id: string;
  /** 参数名称：空间内 / 仓库内唯一，大写蛇形 */
  name: string;
  type: ManagedParamType;
  /**
   * 默认值。
   * - 文本：多行文本
   * - 单选：单个候选值
   * - 多选：多个候选值，用英文逗号分隔
   */
  defaultValue: string;
  /** 单选 / 多选的候选值 */
  options?: string[];
  description: string;
  updatedBy: string;
  updatedAt: string;
}

export interface ManagedParamInput {
  name: string;
  type: ManagedParamType;
  defaultValue: string;
  options?: string[];
  description: string;
}

/** 参数名称规则：字母 / 数字 / 下划线，不能以数字开头 */
export const MANAGED_PARAM_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

const INITIAL_PARAMS: Record<ManagedParamScope, ManagedParam[]> = {
  /* 空间级：沿用原「空间设置 - 参数管理」的演示数据，补齐类型与默认值 */
  space: [
    {
      id: 'sp-1',
      name: 'ARTIFACT_REPO_URL',
      type: 'textarea',
      defaultValue: 'https://repo.gitee.local/maven',
      description: '企业制品库 Maven 仓库地址，插件拉取依赖时使用',
      updatedBy: '张三',
      updatedAt: '2026-07-20 14:32:00',
    },
    {
      id: 'sp-2',
      name: 'DEFAULT_JDK_VERSION',
      type: 'select',
      defaultValue: '17',
      options: ['8', '11', '17', '21'],
      description: '空间默认 JDK 版本，流水线未单独指定时按它编译',
      updatedBy: '李四',
      updatedAt: '2026-07-18 09:15:00',
    },
    {
      id: 'sp-3',
      name: 'NOTIFY_WEBHOOK',
      type: 'textarea',
      defaultValue: 'https://open.feishu.cn/open-apis/bot/v2/hook/xxx',
      description: '流水线结果通知 Webhook',
      updatedBy: '王五',
      updatedAt: '2026-07-15 16:48:00',
    },
    {
      id: 'sp-4',
      name: 'BUILD_NODE_LABEL',
      type: 'textarea',
      defaultValue: 'linux-x86-ci',
      description: '默认构建节点标签',
      updatedBy: '张三',
      updatedAt: '2026-07-12 11:20:00',
    },
    {
      id: 'sp-5',
      name: 'NOTIFY_CHANNELS',
      type: 'multiSelect',
      defaultValue: '飞书',
      options: ['飞书', '企业微信', '邮件'],
      description: '空间默认的通知渠道，可多选',
      updatedBy: '赵六',
      updatedAt: '2026-07-10 08:05:00',
    },
  ],
  /* 仓库级：本次需求新增，本仓库（osc/backend/spring-boot-demo）下所有流水线可用 */
  repo: [
    {
      id: 'rp-1',
      name: 'DEPLOY_ENV',
      type: 'select',
      defaultValue: 'test',
      options: ['test', 'staging', 'prod'],
      description: '部署目标环境，由各条流水线按用途挑选',
      updatedBy: 'osc-admin',
      updatedAt: '2026-11-24 16:08:22',
    },
    {
      id: 'rp-2',
      name: 'JDK_VERSION',
      type: 'select',
      defaultValue: '17',
      options: ['8', '11', '17', '21'],
      description: '本仓库编译与单测使用的 JDK 版本',
      updatedBy: 'liwei',
      updatedAt: '2026-11-12 09:37:18',
    },
    {
      id: 'rp-3',
      name: 'NOTIFY_TARGET',
      type: 'textarea',
      defaultValue: 'spring-boot-demo-研发群',
      description: '构建结果通知的接收群，成功与失败通知都引用它',
      updatedBy: 'liwei',
      updatedAt: '2026-11-18 15:22:56',
    },
    {
      id: 'rp-4',
      name: 'IMAGE_REPO',
      type: 'textarea',
      defaultValue: 'registry.gitee.local/osc/spring-boot-demo',
      description: '本仓库镜像推送地址，构建与部署流水线共用',
      updatedBy: 'osc-admin',
      updatedAt: '2026-11-20 10:41:05',
    },
    {
      id: 'rp-5',
      name: 'NIGHTLY_CHANNELS',
      type: 'multiSelect',
      defaultValue: '飞书',
      options: ['飞书', '企业微信', '邮件'],
      description: '每日构建结果的通知渠道，可多选',
      updatedBy: 'zhangyu',
      updatedAt: '2026-11-10 18:03:44',
    },
  ],
};

/* 原型内的内存态：真实实现落各自的接口，交互与校验口径保持一致 */
const store: Record<ManagedParamScope, ManagedParam[]> = {
  space: [...INITIAL_PARAMS.space],
  repo: [...INITIAL_PARAMS.repo],
};

const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

export function listManagedParams(scope: ManagedParamScope): ManagedParam[] {
  return [...store[scope]];
}

export function getManagedParamByName(
  scope: ManagedParamScope,
  name: string,
): ManagedParam | undefined {
  return store[scope].find((item) => item.name === name);
}

export function addManagedParam(scope: ManagedParamScope, input: ManagedParamInput): ManagedParam {
  if (getManagedParamByName(scope, input.name)) {
    throw new Error('参数名称已存在，请更换名称');
  }
  const next: ManagedParam = {
    id: `${scope}-${Date.now()}`,
    name: input.name,
    type: input.type,
    defaultValue: input.defaultValue,
    options: input.options,
    description: input.description,
    updatedBy: 'osc-admin',
    updatedAt: now(),
  };
  store[scope] = [next, ...store[scope]];
  return next;
}

export function updateManagedParam(
  scope: ManagedParamScope,
  id: string,
  input: ManagedParamInput,
): void {
  const duplicated = store[scope].find((item) => item.name === input.name && item.id !== id);
  if (duplicated) throw new Error('参数名称已存在，请更换名称');
  store[scope] = store[scope].map((item) =>
    item.id === id
      ? {
          ...item,
          name: input.name,
          type: input.type,
          defaultValue: input.defaultValue,
          options: input.options,
          description: input.description,
          updatedBy: 'osc-admin',
          updatedAt: now(),
        }
      : item,
  );
}

export function deleteManagedParam(scope: ManagedParamScope, id: string): void {
  store[scope] = store[scope].filter((item) => item.id !== id);
}
