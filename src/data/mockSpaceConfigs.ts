/** 空间级流水线集中配置参数（键值对） */

export interface SpaceConfigParam {
  id: string;
  /** 参数名称，空间内唯一，建议大写蛇形命名 */
  key: string;
  value: string;
  description: string;
  updatedAt: string;
  updatedBy: string;
}

export interface SpaceConfigParamInput {
  key: string;
  value: string;
  description: string;
}

const INITIAL_PARAMS: SpaceConfigParam[] = [
  {
    id: 'cfg-1',
    key: 'ARTIFACT_REPO_URL',
    value: 'https://repo.gitee.local/maven',
    description: '企业制品库 Maven 仓库地址，插件拉取依赖时使用',
    updatedAt: '2026-07-20 14:32:00',
    updatedBy: '张三',
  },
  {
    id: 'cfg-2',
    key: 'DEFAULT_JDK_VERSION',
    value: '17',
    description: '空间默认 JDK 版本',
    updatedAt: '2026-07-18 09:15:00',
    updatedBy: '李四',
  },
  {
    id: 'cfg-3',
    key: 'NOTIFY_WEBHOOK',
    value: 'https://open.feishu.cn/open-apis/bot/v2/hook/xxx',
    description: '流水线结果通知 Webhook',
    updatedAt: '2026-07-15 16:48:00',
    updatedBy: '王五',
  },
  {
    id: 'cfg-4',
    key: 'BUILD_NODE_LABEL',
    value: 'linux-x86-ci',
    description: '默认构建节点标签',
    updatedAt: '2026-07-12 11:20:00',
    updatedBy: '张三',
  },
  {
    id: 'cfg-5',
    key: 'DOCKER_REGISTRY',
    value: 'registry.gitee.local',
    description: '容器镜像仓库域名',
    updatedAt: '2026-07-10 08:05:00',
    updatedBy: '赵六',
  },
];

let paramsStore: SpaceConfigParam[] = INITIAL_PARAMS.map((item) => ({ ...item }));
let idSeq = INITIAL_PARAMS.length + 1;

function nowText(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function listSpaceConfigParams(): SpaceConfigParam[] {
  return paramsStore.map((item) => ({ ...item }));
}

export function getSpaceConfigParamByKey(key: string): SpaceConfigParam | undefined {
  return paramsStore.find((item) => item.key === key);
}

export function addSpaceConfigParam(input: SpaceConfigParamInput): SpaceConfigParam {
  const trimmedKey = input.key.trim();
  if (paramsStore.some((item) => item.key === trimmedKey)) {
    throw new Error(`参数名称「${trimmedKey}」已存在`);
  }
  const created: SpaceConfigParam = {
    id: `cfg-${idSeq++}`,
    key: trimmedKey,
    value: input.value,
    description: input.description.trim(),
    updatedAt: nowText(),
    updatedBy: '当前管理员',
  };
  paramsStore = [created, ...paramsStore];
  return { ...created };
}

export function updateSpaceConfigParam(
  id: string,
  input: SpaceConfigParamInput,
): SpaceConfigParam {
  const index = paramsStore.findIndex((item) => item.id === id);
  if (index < 0) {
    throw new Error('参数不存在');
  }
  const trimmedKey = input.key.trim();
  if (paramsStore.some((item) => item.key === trimmedKey && item.id !== id)) {
    throw new Error(`参数名称「${trimmedKey}」已存在`);
  }
  const updated: SpaceConfigParam = {
    ...paramsStore[index],
    key: trimmedKey,
    value: input.value,
    description: input.description.trim(),
    updatedAt: nowText(),
    updatedBy: '当前管理员',
  };
  paramsStore = [
    ...paramsStore.slice(0, index),
    updated,
    ...paramsStore.slice(index + 1),
  ];
  return { ...updated };
}

export function deleteSpaceConfigParam(id: string): boolean {
  const next = paramsStore.filter((item) => item.id !== id);
  if (next.length === paramsStore.length) return false;
  paramsStore = next;
  return true;
}

export const SPACE_CONFIG_KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
