/**
 * 主机配置详情（主机管理 → 行内「配置」抽屉）
 *
 * 口径（改数据前先读）：
 * 1. **不另存一份主机表**。`HOSTS` 仍是唯一权威来源，这里只做「由已知事实派生详情」：
 *    系统盘 / 规格 / Agent / 网卡都是 agent 上报的，原型里用确定性函数派生，
 *    同一台主机每次进页面看到的值完全一致（不能刷新一次换个硬盘型号）。
 * 2. **不编造与已知事实冲突的值**：主机名是 IP 的，主网卡 IP 就用那个 IP；
 *    操作系统已知的，Agent 版本与系统盘的取值要从这个系统推出来，不能 Ubuntu 报个 CentOS 路径。
 * 3. 并发限制**不在本文件**：它就是 `Host.maxConcurrency`，抽屉直接读原字段，
 *    否则同一台机器会出现「Agent 并发限制 3」而「运行负载 3 / 4」两个数打架。
 */
import type { Host } from './mockHosts';

/** 一块网卡 */
export interface HostNetworkCard {
  /** eth0 / eth1 */
  name: string;
  ip: string;
  /** 子网掩码前缀，如 24 */
  prefix: number;
  mac: string;
  /** 链路速率，如 1000 Mbps */
  speed: string;
}

/** Agent 运行信息 */
export interface HostAgentInfo {
  /** 上报版本 */
  version: string;
  /** 安装目录 */
  installPath: string;
  /** 运行身份（Agent 进程以哪个系统用户跑） */
  runAs: string;
}

/** 抽屉「查看主机配置」需要的全部字段 */
export interface HostDetail {
  /** 用户填的备注，与分组描述一样用于「看一眼就知道这台机器干嘛的」 */
  description: string;
  /** 操作系统里的 HostName，可能和平台里的主机名不同 */
  hostName: string;
  /** 系统盘 */
  systemDisk: string;
  /** 主机规格：CPU / 内存，GPU 机器带上显卡 */
  spec: string;
  agent: HostAgentInfo;
  networkCards: HostNetworkCard[];
}

/** 稳定散列：同一台主机每次派生都相同 */
function seedOf(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 100000;
  }
  return hash;
}

const SPEC_POOL = ['2 核 / 4 GB', '4 核 / 8 GB', '8 核 / 16 GB', '16 核 / 32 GB'];
const AGENT_RUN_AS_POOL = ['root', 'root', 'root', 'pipe'];
const SPEED_POOL = ['1000 Mbps', '10000 Mbps'];

/** 由操作系统决定系统盘与 Agent 版本：不同发行版的路径与包版本必须自洽 */
function osTraits(os: string): { disk: string; agentVersion: string } {
  if (os.includes('CentOS Linux release 7')) {
    return { disk: '/dev/vda1 · 100 GB · ext4', agentVersion: '3.2.6' };
  }
  if (os.includes('CentOS Linux release 8')) {
    return { disk: '/dev/vda1 · 120 GB · xfs', agentVersion: '3.2.9' };
  }
  if (os.includes('Ubuntu 22')) {
    return { disk: '/dev/nvme0n1p1 · 200 GB · ext4', agentVersion: '3.3.1' };
  }
  if (os.includes('Ubuntu 20')) {
    return { disk: '/dev/vda1 · 160 GB · ext4', agentVersion: '3.2.6' };
  }
  /* 操作系统还没上报（纳管中）：磁盘与版本都无从得知，交由调用方显示「—」 */
  return { disk: '', agentVersion: '' };
}

function macFrom(seed: number, offset: number): string {
  const hex = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
  const base = seed + offset * 7919;
  return [
    '00',
    '16',
    '3E',
    hex((base % 200) + 20),
    hex((base * 3) % 256),
    hex((base * 7) % 256),
  ].join(':');
}

const IP_LIKE = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;

/**
 * 由主机现成事实派生详情。
 *
 * 每台机器都在 agent 上报；原型用确定性函数，保证同一主机多次打开一样。
 */
export function hostDetailOf(host: Host): HostDetail {
  const seed = seedOf(host.id);
  const traits = osTraits(host.os);

  /* HostName 取主机名去掉分隔符：repo-48.65 → repo-48-65，IP 型主机给一个主机段号 */
  const hostName = IP_LIKE.test(host.name)
    ? `ip-${host.name.replace(/\./g, '-')}`
    : host.name.replace(/\./g, '-');

  /* 主机规格：GPU 机器必须写显卡，否则「GPU 节点」和普通构建机看起来没区别 */
  const isGpu = host.groupId === 'proxima-gpu' || host.name.includes('gpu');
  const spec = isGpu
    ? `${SPEC_POOL[(seed + 3) % SPEC_POOL.length]} + 1 × A100 40 GB`
    : SPEC_POOL[seed % SPEC_POOL.length];

  /* 主网卡 IP：主机名本身就是 IP 时直接用它，避免列表里叫 192.168.48.49、
     抽屉里却写着另一个 IP */
  const primaryIp = IP_LIKE.test(host.name)
    ? host.name
    : `10.0.${(seed % 8) + 1}.${(seed % 200) + 20}`;

  const networkCards: HostNetworkCard[] = [
    {
      name: 'eth0',
      ip: primaryIp,
      prefix: 24,
      mac: macFrom(seed, 1),
      speed: SPEED_POOL[seed % SPEED_POOL.length],
    },
  ];
  /* 生产部署机与构建机常做双网卡（一条内网调度、一条业务网），其余单网卡 */
  const hasSecondCard = host.groupId === 'repo-prod' || host.groupId === 'proxima-build';
  if (hasSecondCard) {
    networkCards.push({
      name: 'eth1',
      ip: `172.16.${(seed % 8) + 1}.${(seed % 200) + 20}`,
      prefix: 24,
      mac: macFrom(seed, 2),
      speed: '1000 Mbps',
    });
  }

  return {
    description: host.description?.trim() ?? '',
    hostName,
    systemDisk: traits.disk,
    spec,
    agent: {
      version: traits.agentVersion,
      installPath: '/opt/gitee-pipe/agent',
      runAs: AGENT_RUN_AS_POOL[seed % AGENT_RUN_AS_POOL.length],
    },
    networkCards,
  };
}
