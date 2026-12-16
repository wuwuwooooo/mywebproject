import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Dropdown,
  Empty,
  Input,
  Modal,
  Select,
  Table,
  Tooltip,
  message,
} from 'antd';
import type { MenuProps } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ExclamationCircleFilled,
  InfoCircleOutlined,
  MoreOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  HOST_ENVIRONMENT_LABEL,
  HOST_ENVIRONMENT_OPTIONS,
  HOST_RUNTIME_LABEL,
  HOST_RUNTIME_TONE,
  HOSTS,
  UNASSIGNED_GROUP_ID,
  groupSubtreeIds,
  hostScope,
  isGroupVisibleInSpace,
  type Host,
  type HostEnvironment,
  type HostGroup,
  type HostOperationType,
  type HostRuntimeState,
} from '../../data/mockHosts';
import { SPACE_SETTINGS_SPACE_KEY } from '../../data/spaceSettingsNav';
import { CURRENT_USER } from '../../data/mockCurrentUser';
import { PIPELINE_GROUP_TREE } from '../../data/mockPipelineGroups';
import { buildHostGroupTasks, buildHostTasks } from '../../data/mockHostGroupTasks';
import { hostCategoryApi } from '../../data/mockTaxonomies';
import { useHostGroups } from './useHostGroups';
import { AddHostModal, type AddHostFormValues } from './AddHostModal';
import { DeleteConfirmModal } from '../Shared/DeleteConfirmModal';
import { EditHostModal, type EditHostFormValues } from './EditHostModal';
import { HostDetailDrawer } from './HostDetailDrawer';
import { HostTasksDrawer } from './HostTasksDrawer';
import { HostTerminalDrawer } from './HostTerminalDrawer';
import { HostGroupEditModal, type HostGroupFormValues } from './HostGroupEditModal';
import { HostGroupMoveModal } from './HostGroupMoveModal';
import { HostGroupPermissionModal } from './HostGroupPermissionModal';
import { HostGroupTasksDrawer } from './HostGroupTasksDrawer';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import { HostGroupNav } from './HostGroupNav';
import '../../styles/hostManagement.css';

/** 页面作用域：product = 产品设置（企业/空间主机都可维护）；space = 空间设置（企业主机只读，空间主机可维护） */
export type HostPageScope = 'product' | 'space';

/** 环境标签：生产用警示橙（发布要小心）、准生产主色、测试中性灰，一列三档不堆色 */
const ENV_TAG_CLASS: Record<HostEnvironment, string> = {
  production: 'host-management__env-tag--production',
  staging: 'host-management__env-tag--staging',
  test: 'host-management__env-tag--test',
};

/**
 * 行内动作：**编辑主机 / 配置 / 任务** 收进 ⋯ 菜单，常驻位只留「配置」。
 *
 * 排序口径（按频次）：配置（排查先看它，也最常点）→ 任务（看这机器在忙什么）→ 编辑 → 分隔线 → 删除。
 * 管理动作（重连 / 重启 / 关机 / 终端）**不在这里**：
 *   它们不是「信息操作」而是「对机器的操作」，混进信息菜单＝把危险按钮埋在一堆只读入口中间。
 *   统一放在「配置」抽屉顶部，用户在看着这台机器的状态时才可能想起来点它们。
 */
const buildHostMenuItems = (): MenuProps['items'] => [
  { key: 'config', label: '查看主机配置' },
  { key: 'tasks', label: '查看主机任务' },
  { key: 'edit', label: '编辑主机' },
  { type: 'divider', key: 'divider' },
  { key: 'delete', label: '删除主机', danger: true },
];

/** 最近更新时间文案：与模板管理共用一套格式，避免各处各写一份 dayjs().format */
function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

/**
 * 中间态 → 操作类型：留痕记的是「下发了什么指令」，
 * 而中间态（reconnecting / restarting / shutting_down）本身就指明了指令种类。
 * 重连没有专属中间态名，因此单独映射；这个映射只此一处，别在调用点各写一份三元表达式。
 */
function opTypeOf(pending: HostRuntimeState): HostOperationType {
  if (pending === 'restarting') return 'restart';
  if (pending === 'shutting_down') return 'shutdown';
  return 'reconnect';
}

/**
 * 主机管理（产品设置 → 资源管理 → 主机管理）
 *
 * 定位：主机 = 承载流水线任务的执行节点。本页负责按分组看清有哪些节点、
 * 归属哪个环境、当前跑着多少任务，以及纳管新主机、维护分组、管理单台机器。
 *
 * **单台主机的四项操作**（容器按 v7.0 判定树选，不要随手改）：
 *   · 编辑主机   → 弹窗 520：名称 / 描述 / 任务并发限制（平台侧可写的三个字段）
 *   · 查看主机配置 → 抽屉 680：基础信息 / Agent 信息 / 网卡配置（纯只读）
 *   · 查看主机任务 → 抽屉 680：排队中 / 运行中 / 已完成，与主机组任务同一套版式
 *   · 删除主机   → 双重保险弹窗（输入主机名解锁）
 *
 * **机器管理能力**（重连 / 重启 / 关机 / Web 终端）**不在行内菜单里**：
 * 它们是「对机器下手的动作」，混进一堆只读信息入口会把危险操作埋起来。
 * 前三个是确认类弹窗、从「查看主机配置」抽屉顶部发起 —— 用户看着这台机器的状态时才会想起来点；
 * Web 终端是**独立的全屏容器**（沉浸式、长时间停留、要独占焦点），同样从配置抽屉拉起。
 *
 * 版式与模板管理 / 凭证管理一致：白底面板 + 标题 + 工具条 + 表格。
 * 区别只有左栏——主机有成建制的**分组**，因此保留 232 宽的分组导航（与流水线列表的分组侧栏同一口径），
 * 分组的主机数由清单实时派生，分组本身可新建 / 重命名 / 删除，删除分组时组内主机回落到「未分配主机组」。
 *
 * 分组数据与「系统设置 → 分类管理 → 主机分类」是**同一份字典**：这里的新建/改名/删除都走字典的写接口，
 * 不做本地副本，否则会和分类页各说一套。
 *
 * 空间作用域（空间设置 → 主机管理）：
 *   分组分企业 / 空间两级：企业分组仅当配置了流水线分组授权（= 与本空间关联）才可见，
 *   空间分组一律可见。企业分组下的主机只读（可查看详情与任务，不可纳管/编辑/删除/下发管理动作），
 *   空间分组下的主机由空间管理员维护（可纳管/编辑/删除）。
 */
export function HostManagement({ pageScope = 'product' }: { pageScope?: HostPageScope } = {}) {
  const isSpaceScope = pageScope === 'space';
  /* 主机与分组都是会变的：纳管 / 删除主机、增删改分组都要真实反映在界面上 */
  const [hosts, setHosts] = useState<Host[]>(() => [...HOSTS]);
  /* 分组直接订阅主机分类字典：分类页改了名字，这里的侧栏立刻跟着变 */
  const allGroups = useHostGroups();

  /* 空间作用域：只显示「当前空间的分组 + 分配给本空间的企业分组」。
     企业分组仅当配置了流水线分组授权（= 与本空间关联）才可见，余下全隐藏。 */
  const groups = useMemo(
    () =>
      isSpaceScope
        ? allGroups.filter((group) => isGroupVisibleInSpace(group, SPACE_SETTINGS_SPACE_KEY))
        : allGroups,
    [allGroups, isSpaceScope],
  );

  /** 某台主机在空间作用域下是否只读：企业级主机只读，空间级主机可维护 */
  const isHostReadOnly = (host: Host): boolean =>
    isSpaceScope && hostScope(host, allGroups) !== 'space';

  const [selectedGroupId, setSelectedGroupId] = useState('all');
  const [groupSearch, setGroupSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [environmentFilter, setEnvironmentFilter] = useState<HostEnvironment | undefined>();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  /* 添加主机弹窗 */
  const [addHostOpen, setAddHostOpen] = useState(false);
  /** 单台主机删除：不可恢复 + 可能压着运行中任务 → 双重保险弹窗（输入主机名才解锁） */
  const [pendingDeleteHost, setPendingDeleteHost] = useState<Host | null>(null);

  /* 主机详情抽屉 */
  const [detailHost, setDetailHost] = useState<Host | null>(null);
  /** 编辑主机（名称 / 描述 / 并发限制）：弹窗 */
  const [editingHost, setEditingHost] = useState<Host | null>(null);
  /** 查看主机任务：抽屉 */
  const [tasksHost, setTasksHost] = useState<Host | null>(null);
  /** Web 终端：独立容器（沉浸式会话，不塞进配置抽屉） */
  const [terminalHost, setTerminalHost] = useState<Host | null>(null);

  /**
   * 管理动作的定时器集合：页面卸载时统一清掉。
   * 不清的话，用户在这一页点完「重启」立刻离开，定时器仍会跑一次 setHosts ——
   * 组件已卸载，属于无意义的状态写入（真实环境还可能把已删除的主机又写回列表）。
   */
  const timersRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  /* 主机分组弹窗 / 抽屉：新建（顶层）× 新建子分组 × 编辑 × 移动 × 权限 × 任务 */
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<HostGroup | null>(null);
  /** 新建子分组时的父分组；null = 新建顶层分组 */
  const [parentGroup, setParentGroup] = useState<HostGroup | null>(null);
  const [movingGroup, setMovingGroup] = useState<HostGroup | null>(null);
  const [permissionGroup, setPermissionGroup] = useState<HostGroup | null>(null);
  const [tasksGroup, setTasksGroup] = useState<HostGroup | null>(null);

  const selectedGroup = groups.find((group) => group.id === selectedGroupId);
  /* 页头标题跟着左栏选中项走：分组侧栏版式下，标题讲「现在在看哪一组」比重复模块名有用 */
  const pageTitle = selectedGroupId === 'all' ? '全部主机' : (selectedGroup?.name ?? '全部主机');

  const hasFilter = keyword.trim().length > 0 || environmentFilter != null;

  /**
   * 选中的分组范围包含**全部子分组**：父组的计数就是子树汇总，
   * 点进去只看直属主机的话，徽章写着 5 而列表只有 2 行，两个数字当场打架。
   */
  const selectedGroupIds = useMemo(
    () => (selectedGroupId === 'all' ? null : groupSubtreeIds(groups, selectedGroupId)),
    [groups, selectedGroupId],
  );

  const filteredHosts = useMemo(() => {
    const query = keyword.trim().toLowerCase();
    return hosts.filter((host) => {
      /* 空间作用域：只显示可见分组下的主机（企业分组有授权才可见，空间分组一律可见） */
      if (isSpaceScope && !groups.some((group) => group.id === host.groupId)) return false;
      if (selectedGroupIds && !selectedGroupIds.includes(host.groupId)) return false;
      if (environmentFilter && host.environment !== environmentFilter) return false;
      if (!query) return true;
      /* 搜索按名称 + 主机 ID：IP 型主机名的 ID 记不住，两个字段一起搜才好用 */
      return host.name.toLowerCase().includes(query) || host.id.toLowerCase().includes(query);
    });
  }, [hosts, keyword, selectedGroupIds, environmentFilter, groups, isSpaceScope]);

  /** 已勾选的主机（从全量里取，切换分组 / 筛选不会让已选条目消失） */
  const selectedHosts = useMemo(
    () => hosts.filter((host) => selectedRowKeys.includes(host.id)),
    [hosts, selectedRowKeys],
  );

  /**
   * 流水线分组选项：给「主机权限」与「权限管理」两处弹窗共用。
   * 走 PIPELINE_GROUP_TREE（与流水线列表左栏同一份数据），按层级缩进成树形候选。
   */
  const pipelineGroupSelectOptions = useMemo(() => {
    const depthOf = (id: string): number => {
      let depth = 0;
      let cursor: string | undefined = PIPELINE_GROUP_TREE.find((node) => node.id === id)?.parentId;
      const guard = new Set<string>();
      while (cursor && !guard.has(cursor)) {
        guard.add(cursor);
        depth += 1;
        cursor = PIPELINE_GROUP_TREE.find((node) => node.id === cursor)?.parentId;
      }
      return depth;
    };
    return PIPELINE_GROUP_TREE.map((node) => ({
      /* 树形层级在平面下拉里靠全角缩进 + 上级名表达，避免为了一棵两层的树开一个 TreeSelect */
      label: `${'　'.repeat(depthOf(node.id))}${node.name}`,
      value: node.id,
    }));
  }, []);

  const pipelineGroupTree = useMemo(() => {
    type NodeOption = { title: string; value: string; children?: NodeOption[] };
    const build = (parentId: string | undefined): NodeOption[] =>
      PIPELINE_GROUP_TREE.filter((node) => node.parentId === parentId).map((node) => {
        const children = build(node.id);
        return {
          title: node.name,
          value: node.id,
          ...(children.length > 0 ? { children } : {}),
        };
      });
    return build(undefined);
  }, []);

  /** 该分组（含子分组）当前的任务清单：抽屉打开时才算，避免每帧都跑一遍派生 */
  const groupTasks = useMemo(() => {
    if (!tasksGroup) return [];
    return buildHostGroupTasks(
      tasksGroup.id,
      groupSubtreeIds(groups, tasksGroup.id),
    );
  }, [tasksGroup, groups]);

  /** 单台主机上的任务：只在这台机器的任务抽屉打开时派生 */
  const hostTasks = useMemo(
    () => (tasksHost ? buildHostTasks(tasksHost.id, hosts) : []),
    [tasksHost, hosts],
  );

  const resetFilters = () => {
    setKeyword('');
    setEnvironmentFilter(undefined);
    setCurrentPage(1);
  };

  /* ------------------------------ 主机纳管与下线 ------------------------------ */

  const handleAddHost = (values: AddHostFormValues) => {
    const group = groups.find((g) => g.id === values.groupId);
    const primaryIp = values.ip.split(';')[0]?.trim() || values.ip.trim();

    const newHost: Host = {
      id: crypto.randomUUID(),
      /* 纳管时只知道 IP：主机名与操作系统都要等 agent 上报 */
      name: primaryIp,
      state: 'offline',
      groupId: values.groupId,
      groupName: group?.name ?? values.groupId,
      environment: values.environment,
      os: '',
      poolIds: [],
      runningTasks: 0,
      /* 并发上限先给纳管默认值，纳管完成后可在资源池策略里调 */
      maxConcurrency: 3,
      updatedAt: nowText(),
    };

    setHosts((prev) => [newHost, ...prev]);
    setAddHostOpen(false);
    /* 新主机是离线态、分组与环境都是刚选的：把左栏切到它所属的分组，用户才能立刻看见这条件 */
    setSelectedGroupId(newHost.groupId);
    resetFilters();
    message.success('已提交纳管任务，节点心跳恢复后状态变为「在线」');
  };

  /** 删除：单台走双重保险，批量走普通弹窗（讲清对运行中任务的影响） */
  const confirmDeleteHosts = (targets: Host[]) => {
    /* 单台 → 重删除双重保险：输入主机名才解锁确定按钮 */
    if (targets.length === 1) {
      setPendingDeleteHost(targets[0]);
      return;
    }

    /* 批量 → 普通弹窗：批量场景让用户逐字输入不现实，
       第二把锁改落在「数量 + 清单 + 后果」上（判定树的批量例外） */
    const runningTasks = targets.reduce((sum, host) => sum + host.runningTasks, 0);
    Modal.confirm({
      title: `确认删除选中的 ${targets.length} 台主机？`,
      icon: <ExclamationCircleFilled style={{ color: 'var(--pipe-danger)' }} />,
      content: (
        <div className="host-management__delete-content">
          <p className="host-management__delete-lead">
            {runningTasks > 0
              ? `这些主机上还有 ${runningTasks} 个任务在运行，删除后任务会失败并需要重新调度。`
              : '删除后平台不再向这些主机派发任务，纳管关系需要重新添加才能恢复。'}
          </p>
          <p className="host-management__delete-name">
            主机：
            <b>
              {targets
                .slice(0, 3)
                .map((host) => host.name)
                .join('、')}
              {targets.length > 3 ? ` 等 ${targets.length} 台` : ''}
            </b>
          </p>
        </div>
      ),
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        const ids = targets.map((host) => host.id);
        setHosts((prev) => prev.filter((host) => !ids.includes(host.id)));
        setSelectedRowKeys((prev) => prev.filter((key) => !ids.includes(String(key))));
        setDetailHost((prev) => (prev && ids.includes(prev.id) ? null : prev));
        message.success(`已删除 ${targets.length} 台主机`);
      },
    });
  };

  const handleHostMenuClick = (record: Host, key: string) => {
    if (key === 'config') setDetailHost(record);
    if (key === 'tasks') setTasksHost(record);
    /* 空间侧企业主机只读：编辑与删除不给入口 */
    if (isHostReadOnly(record)) return;
    if (key === 'edit') setEditingHost(record);
    if (key === 'delete') confirmDeleteHosts([record]);
  };

  /* --------------------------- 编辑主机与机器管理 --------------------------- */

  const handleEditHostSubmit = (values: EditHostFormValues) => {
    if (!editingHost) return;
    setHosts((prev) =>
      prev.map((host) =>
        host.id === editingHost.id
          ? {
              ...host,
              name: values.name,
              description: values.description,
              maxConcurrency: values.maxConcurrency,
              /* 改了并发上限或名称都算一次配置变更，更新时间跟着走 */
              updatedAt: nowText(),
            }
          : host,
      ),
    );
    message.success(`主机「${values.name}」已保存`);
    setEditingHost(null);
  };

  /**
   * 管理状态流转（重连 / 重启 / 关机共用一个入口）。
   *
   * 原型里用定时器把「中间态 → 终态」走完，而不是只弹一条消息就结束：
   *   · 中间态的作用是**禁用所有管理动作**，真实场景下用户点完会盯着按钮想知道「到底动了没有」，
   *     没有中间态就必然连点，下发互斥指令；
   *   · 终态必须落到数据上（在线 / 已关机），否则下一次打开抽屉看到的还是旧状态，
   *     用户会以为操作没生效——这正是上一版「假动作」的问题。
   *
   * 定时器统一在页面卸载时清掉：抽屉关掉时组件还在，但主机可能已被删除，
   * 留着定时器会拿着已失效的 id 去 setHosts。
   */
  const runHostOperation = (
    target: Host,
    options: {
      /** 指令执行中的中间态 */
      pending: HostRuntimeState;
      /** 执行完成后的终态 */
      settled: HostRuntimeState;
      /** 中间态持续时长（ms）：重启比关机慢，重连最快 */
      duration: number;
      /** 完成提示 */
      done: string;
    },
  ) => {
    /* 先落中间态 + 留痕：留痕记的是「谁在这一刻下发了什么」，与结果无关 */
    setHosts((prev) =>
      prev.map((host) =>
        host.id === target.id
          ? {
              ...host,
              state: options.pending,
              updatedAt: nowText(),
              lastOperation: {
                type: opTypeOf(options.pending),
                at: nowText(),
                operator: CURRENT_USER.name,
              },
            }
          : host,
      ),
    );
    /* 抽屉开着的话，它读的是同一个 host 对象快照，需要让页面把新的那台重新塞进去 */
    setDetailHost((prev) => (prev && prev.id === target.id ? { ...prev, state: options.pending } : prev));

    const timer = window.setTimeout(() => {
      setHosts((prev) =>
        prev.map((host) =>
          host.id === target.id
            ? {
                ...host,
                state: options.settled,
                updatedAt: nowText(),
                /* 关机/重启会把跑着的任务中断：终态下负载清零，负载条不能还挂着旧占用 */
                runningTasks:
                  options.settled === 'online' ? host.runningTasks : 0,
              }
            : host,
        ),
      );
      setDetailHost((prev) =>
        prev && prev.id === target.id
          ? { ...prev, state: options.settled }
          : prev,
      );
      message.success(options.done);
      timersRef.current.delete(timer);
    }, options.duration);

    timersRef.current.add(timer);
  };

  /**
   * 「重连」：离线 / 已关机的主机都能试。
   * 区别只体现在结果可靠性上 —— 已关机的主机 agent 根本不在，重连大概率还是失败，
   * 所以文案不承诺「一定连上」，只说「尝试」。
   */
  const handleReconnect = (target: Host) => {
    const restartable = target.state === 'stopped';
    Modal.confirm({
      title: restartable ? `尝试重连「${target.name}」？` : `重连「${target.name}」`,
      icon: <ExclamationCircleFilled style={{ color: 'var(--pipe-warning)' }} />,
      content: (
        <div className="host-management__delete-content">
          <p className="host-management__delete-lead">
            {restartable
              ? '这台主机已由平台关机断电，agent 不在运行，远程重连通常无法成功；需要人工或带外管理开机。'
              : target.state === 'online'
                ? '重连会重建与 agent 的握手，不会重启主机也不会打断正在跑的任务；agent 卡死时用它。'
                : `主机自 ${target.updatedAt} 起没有心跳。重连会尝试重新唤起 agent；成功后自动回到调度池。`}
          </p>
        </div>
      ),
      okText: '重连',
      cancelText: '取消',
      onOk: () =>
        runHostOperation(target, {
          pending: 'reconnecting',
          settled: 'online',
          duration: 900,
          done: `「${target.name}」已恢复连接`,
        }),
    });
  };

  /**
   * 重启 / 关机：都会打断运行中的任务，且是从平台下发的远端动作 → 重确认 + 讲清后果。
   *
   * 重启的终态是**在线**（主机重启完 agent 自己会回来）；
   * 关机的终态是**已关机**（平台唤不醒，只能人工开机）——
   * 这两条差别就是当初把 `online: boolean` 换成状态机的原因：
   * 都写「离线」的话，用户会对着一台已关机的机器反复点重连。
   */
  const handlePowerAction = (target: Host, action: 'restart' | 'shutdown') => {
    const isRestart = action === 'restart';
    Modal.confirm({
      title: `${isRestart ? '重启' : '关机'}「${target.name}」？`,
      icon: <ExclamationCircleFilled style={{ color: 'var(--pipe-danger)' }} />,
      width: MODAL_WIDTH.confirm,
      content: (
        <div className="host-management__delete-content">
          <p className="host-management__delete-lead">
            {target.runningTasks > 0
              ? `这台主机上还有 ${target.runningTasks} 个任务在运行，${
                  isRestart ? '重启后任务会失败并需要重新调度' : '关机后任务会被强制终止'
                }。`
              : isRestart
                ? '重启期间主机不接新任务，恢复心跳后自动回到调度池。'
                : '关机后节点从调度池移除，不再接任何任务，需要重新开机才能恢复。'}
          </p>
          <p className="host-management__delete-name">
            {isRestart
              ? '重启由 agent 执行，主机上未落盘的工作会丢失。'
              : '关机后只能用带外管理或人工开机恢复，平台无法远程开机。'}
          </p>
        </div>
      ),
      okText: isRestart ? '重启' : '关机',
      okType: isRestart ? 'primary' : 'danger',
      cancelText: '取消',
      onOk: () =>
        runHostOperation(target, {
          pending: isRestart ? 'restarting' : 'shutting_down',
          settled: isRestart ? 'online' : 'stopped',
          /* 重启比关机慢：真实环境要等系统起来 + agent 重连，这里用不同时长把节奏做出来 */
          duration: isRestart ? 3200 : 2400,
          done: isRestart ? `「${target.name}」已重启完成` : `「${target.name}」已关机`,
        }),
    });
  };

  /* -------------------------------- 分组维护 -------------------------------- */

  /** 新建顶层分组 */
  const openCreateGroup = () => {
    setEditingGroup(null);
    setParentGroup(null);
    setGroupModalOpen(true);
  };

  /** 新建子分组：把父分组带进弹窗，标题与「主机权限」默认值都靠它 */
  const openCreateChildGroup = (group: HostGroup) => {
    setEditingGroup(null);
    setParentGroup(group);
    setGroupModalOpen(true);
  };

  const openEditGroup = (group: HostGroup) => {
    setEditingGroup(group);
    setParentGroup(null);
    setGroupModalOpen(true);
  };

  const handleGroupSubmit = (values: HostGroupFormValues) => {
    if (editingGroup) {
      /* 改名要连带改主机上的分组名快照，否则列表列还停在旧名字 */
      hostCategoryApi.rename(editingGroup.id, values.name, values.description);
      /* 编辑形态不带授权（它是「更多 → 权限管理」的活）：没给就不写，别把已有配置清成「不限」 */
      if (values.pipelineGroupIds !== undefined) {
        hostCategoryApi.setPipelineGroups(editingGroup.id, values.pipelineGroupIds);
      }
      setHosts((prev) =>
        prev.map((host) =>
          host.groupId === editingGroup.id ? { ...host, groupName: values.name } : host,
        ),
      );
      message.success(`分组「${values.name}」已保存，分类字典同步更新`);
    } else {
      const created = hostCategoryApi.create(values.name, values.description, {
        parentId: parentGroup?.id,
        pipelineGroupIds: values.pipelineGroupIds ?? parentGroup?.pipelineGroupIds ?? [],
        /* 子分组继承父组级别；空间设置下只能建空间分组；产品设置下按用户选的级别 */
        scope: values.scope,
      });
      message.success(
        parentGroup
          ? `已在「${parentGroup.name}」下新建子分组「${values.name}」`
          : `已新建分组「${values.name}」，同时写入「分类管理」的主机分类`,
      );
      /* 新建的分组直接切过去：用户刚建完，下一步就是往里面放主机 */
      if (created) setSelectedGroupId(created.id);
    }
    setGroupModalOpen(false);
    setEditingGroup(null);
    setParentGroup(null);
  };

  /** 移动分组：只改上级，不动组内主机与子分组（子孙整棵子树跟着走） */
  const handleMoveGroup = (targetParentId: string | null) => {
    if (!movingGroup) return;
    hostCategoryApi.move(movingGroup.id, targetParentId ?? undefined);
    message.success(`已将分组「${movingGroup.name}」移动到新位置`);
    setMovingGroup(null);
  };

  /** 权限管理：只管本组可用的流水线分组，不动主机归属 */
  const handlePermissionSubmit = (pipelineGroupIds: string[]) => {
    if (!permissionGroup) return;
    hostCategoryApi.setPipelineGroups(permissionGroup.id, pipelineGroupIds);
    message.success(
      pipelineGroupIds.length > 0
        ? `「${permissionGroup.name}」的可用流水线分组已更新（${pipelineGroupIds.length} 个）`
        : `「${permissionGroup.name}」已改为不限流水线分组`,
    );
    setPermissionGroup(null);
  };

  /** 删除分组：只解散归属，不动主机——组内主机（含子分组的主机）一律回落「未分配主机组」 */
  const handleDeleteGroup = (group: HostGroup) => {
    if (group.id === UNASSIGNED_GROUP_ID) return;
    /* 连同子分组一起删：留着子组会成为挂在已删父组上的孤儿，左栏根本渲染不出来 */
    const subtreeIds = groupSubtreeIds(groups, group.id);
    const descendants = groups.filter(
      (item) => item.id !== group.id && subtreeIds.includes(item.id),
    );
    const affected = hosts.filter((host) => subtreeIds.includes(host.groupId));
    const fallbackName =
      groups.find((item) => item.id === UNASSIGNED_GROUP_ID)?.name ?? '未分配主机组';

    Modal.confirm({
      title: '确认删除该分组？',
      icon: <ExclamationCircleFilled style={{ color: 'var(--pipe-danger)' }} />,
      content: (
        <div className="host-management__delete-content">
          <p className="host-management__delete-lead">
            {affected.length > 0
              ? `删除分组不会删除主机：组内 ${affected.length} 台主机将回落到「${fallbackName}」。`
              : '该分组下暂无主机，删除后不可恢复。'}
          </p>
          <p className="host-management__delete-name">
            分组：<b>{group.name}</b>
            {descendants.length > 0 ? `（连同 ${descendants.length} 个子分组一起删除）` : ''}
          </p>
        </div>
      ),
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        hostCategoryApi.removeSubtree(group.id);
        setHosts((prev) =>
          prev.map((host) =>
            subtreeIds.includes(host.groupId)
              ? { ...host, groupId: UNASSIGNED_GROUP_ID, groupName: fallbackName }
              : host,
          ),
        );
        /* 正在看这个分组（或它的某个子分组）：切回全部主机，避免停在已不存在的作用域上 */
        if (selectedGroupId !== 'all' && subtreeIds.includes(selectedGroupId)) {
          setSelectedGroupId('all');
        }
        setTasksGroup((prev) =>
          prev && subtreeIds.includes(prev.id) ? null : prev,
        );
        message.success(`已删除分组「${group.name}」，分类字典同步移除`);
      },
    });
  };

  /* --------------------------------- 表格 --------------------------------- */

  const columns: ColumnsType<Host> = [
    {
      title: '主机名称',
      dataIndex: 'name',
      width: 300,
      render: (_, record) => (
        <div className="host-management__name-cell">
          {/* 点名称看详情：与模板 / 凭证管理同一套交互，行内不再单独占一个「查看」按钮 */}
          <span
            className="host-management__name"
            title={record.name}
            onClick={() => setDetailHost(record)}
          >
            {record.name}
          </span>
          {/* 主机 ID 是 36 位 UUID，占一整列会把其它列挤瘦：退到名称下方一行等宽灰字 */}
          <span className="host-management__host-id" title={record.id}>
            {record.id}
          </span>
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'state',
      width: 96,
      render: (_: unknown, record) => (
        <span
          className={`host-management__status-tag host-management__status-tag--${HOST_RUNTIME_TONE[record.state]}`}
        >
          <span className="host-management__status-dot" />
          {HOST_RUNTIME_LABEL[record.state]}
        </span>
      ),
    },
    {
      title: '运行任务',
      key: 'tasks',
      width: 100,
      align: 'right',
      render: (_, record) => (
        <Tooltip title={`最大并发 ${record.maxConcurrency}`}>
          <span className="host-management__number">
            {record.runningTasks}
            <span className="host-management__number-total"> / {record.maxConcurrency}</span>
          </span>
        </Tooltip>
      ),
    },
    {
      title: '所属主机组',
      dataIndex: 'groupName',
      width: 170,
      ellipsis: true,
    },
    {
      title: '所属环境',
      dataIndex: 'environment',
      width: 100,
      render: (environment: HostEnvironment) => (
        <span className={`host-management__env-tag ${ENV_TAG_CLASS[environment]}`}>
          {HOST_ENVIRONMENT_LABEL[environment]}
        </span>
      ),
    },
    {
      /* 描述优先于操作系统：描述是用户自己写的「这台机器干嘛的」，
         比一串版本号更该在列表里被看见；操作系统退成第二行的补充信息 */
      title: '描述 / 操作系统',
      dataIndex: 'description',
      width: 260,
      render: (_, record) => (
        <div className="host-management__desc-cell">
          {record.description ? (
            <span className="host-management__desc" title={record.description}>
              {record.description}
            </span>
          ) : (
            <span className="host-management__muted">未填写</span>
          )}
          {/* 操作系统由 agent 上报，纳管完成前为空：显示「—」灰字，不编造版本号 */}
          <span className="host-management__os-line">
            {record.os || '—'}
          </span>
        </div>
      ),
    },
    {
      title: '最近更新时间',
      dataIndex: 'updatedAt',
      width: 170,
      render: (updatedAt: string) => <span className="host-management__time">{updatedAt}</span>,
    },
    {
      title: '操作',
      key: 'actions',
      width: 130,
      fixed: 'right',
      render: (_, record) => (
        <div className="host-management__actions">
          {/* 常驻位只留「配置」：它是排查这台机器时的第一站，点击率远高于其余三项；
              编辑 / 任务 / 删除收进 ⋯ 菜单，与主机分组行的分工同一套逻辑 */}
          <Button type="link" size="small" onClick={() => setDetailHost(record)}>
            配置
          </Button>
          {isHostReadOnly(record) ? (
            <Tooltip title="企业主机由企业管理员在产品设置 → 主机管理中维护，空间侧只读">
              <span className="host-management__muted">只读</span>
            </Tooltip>
          ) : (
            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              menu={{
                items: buildHostMenuItems(),
                onClick: ({ key, domEvent }) => {
                  domEvent.stopPropagation();
                  handleHostMenuClick(record, key);
                },
              }}
            >
              <Button type="text" size="small" icon={<MoreOutlined />} aria-label="更多操作" />
            </Dropdown>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="host-management">
      <HostGroupNav
        groups={groups}
        hosts={hosts}
        selectedGroupId={selectedGroupId}
        searchText={groupSearch}
        pageScope={pageScope}
        onCreateGroup={openCreateGroup}
        onEditGroup={openEditGroup}
        onCreateChildGroup={openCreateChildGroup}
        onMoveGroup={setMovingGroup}
        onOpenPermission={setPermissionGroup}
        onViewTasks={setTasksGroup}
        onDeleteGroup={handleDeleteGroup}
        onSelectGroup={(groupId) => {
          setSelectedGroupId(groupId);
          setCurrentPage(1);
        }}
        onSearchChange={setGroupSearch}
      />

      <div className="host-management__panel">
        <div className="host-management__header">
          <div className="host-management__title-row">
            <h2 className="host-management__title">
              {pageTitle}
              <Tooltip title={isSpaceScope
                ? '本页是当前空间的主机视图：企业主机只读，由企业管理员在产品设置 → 主机管理中维护；空间主机由本空间管理员维护，可纳管、编辑、删除。'
                : '主机经 agent 纳管后进入平台调度池：按主机组归属、按环境隔离，任务由资源池策略派发到具体节点。离线主机不参与调度，「最近更新时间」即最后一次心跳时间。'}>
                <InfoCircleOutlined className="host-management__title-tip" />
              </Tooltip>
            </h2>
          </div>
        </div>

        <div className="host-management__toolbar">
          <div className="host-management__filters">
            <Input
              className="host-management__search"
              placeholder="搜索主机名称或主机 ID"
              prefix={<SearchOutlined className="host-management__search-icon" />}
              value={keyword}
              allowClear
              onChange={(event) => {
                setKeyword(event.target.value);
                setCurrentPage(1);
              }}
            />
            <Select
              className="host-management__env-filter"
              placeholder="所属环境"
              allowClear
              value={environmentFilter}
              options={HOST_ENVIRONMENT_OPTIONS}
              onChange={(value) => {
                setEnvironmentFilter(value);
                setCurrentPage(1);
              }}
            />
            {hasFilter ? (
              <Button type="link" onClick={resetFilters}>
                重置
              </Button>
            ) : null}
          </div>

          <div className="host-management__actions-bar">
            {/* 添加主机在空间作用域保留：空间主机由空间管理员纳管 */}
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddHostOpen(true)}>
              添加主机
            </Button>
          </div>
        </div>

        {selectedRowKeys.length > 0 ? (
          <div className="host-management__batch">
            已选 <strong>{selectedRowKeys.length}</strong> 台
            <span className="host-management__batch-gap" />
            <Button
              type="link"
              size="small"
              className="is-danger"
              onClick={() => confirmDeleteHosts(selectedHosts)}
            >
              批量删除
            </Button>
            <Button type="text" size="small" onClick={() => setSelectedRowKeys([])}>
              取消选择
            </Button>
          </div>
        ) : null}

        <Table
          rowKey="id"
          size="middle"
          columns={columns}
          dataSource={filteredHosts}
          className="host-management__table"
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
            /* 空间作用域下企业主机只读，不给勾选 */
            getCheckboxProps: (record) =>
              isHostReadOnly(record) ? ({ disabled: true } as const) : ({} as const),
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  hasFilter
                    ? '未找到匹配的主机'
                    : selectedGroupId === 'all'
                      ? '暂无主机，点击「添加主机」纳管第一个节点'
                      : `「${pageTitle}」下暂无主机，可在添加主机时选择该分组`
                }
              />
            ),
          }}
          pagination={{
            current: currentPage,
            pageSize,
            total: filteredHosts.length,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
          scroll={{ x: 1320 }}
        />
      </div>

      <HostDetailDrawer
        host={detailHost}
        readOnly={detailHost ? isHostReadOnly(detailHost) : false}
        onClose={() => setDetailHost(null)}
        onReconnect={handleReconnect}
        onRestart={(target) => handlePowerAction(target, 'restart')}
        onShutdown={(target) => handlePowerAction(target, 'shutdown')}
        onOpenTerminal={(target) => {
          /* 开终端是「进到机器里去了」的高危入口，必须留痕：事后查「谁上过这台生产机」靠这条 */
          setHosts((prev) =>
            prev.map((host) =>
              host.id === target.id
                ? {
                    ...host,
                    lastOperation: {
                      type: 'terminal' as HostOperationType,
                      at: nowText(),
                      operator: CURRENT_USER.name,
                    },
                  }
                : host,
            ),
          );
          /* 从配置抽屉拉起终端：先把配置收掉，避免两个容器叠着抢焦点 */
          setDetailHost(null);
          setTerminalHost(target);
        }}
      />

      <HostTasksDrawer
        host={tasksHost}
        rows={hostTasks}
        onClose={() => setTasksHost(null)}
      />

      <HostTerminalDrawer host={terminalHost} onClose={() => setTerminalHost(null)} />

      <EditHostModal
        key={editingHost?.id ?? 'none'}
        open={editingHost != null}
        host={editingHost}
        existingNames={hosts
          .filter((host) => host.id !== editingHost?.id)
          .map((host) => host.name)}
        onCancel={() => setEditingHost(null)}
        onSubmit={handleEditHostSubmit}
      />

      <AddHostModal
        open={addHostOpen}
        pageScope={pageScope}
        onCancel={() => setAddHostOpen(false)}
        onSubmit={handleAddHost}
      />

      <HostGroupEditModal
        /* 换目标即重挂：新建子分组、编辑、新建顶层三种形态的表单与默认值互不串味 */
        key={editingGroup?.id ?? (parentGroup ? `child-${parentGroup.id}` : 'new-root')}
        open={groupModalOpen}
        group={editingGroup}
        parentGroup={parentGroup}
        existingNames={groups
          .filter((group) => group.id !== editingGroup?.id)
          .map((group) => group.name)}
        pipelineGroupOptions={pipelineGroupSelectOptions}
        pageScope={pageScope}
        onCancel={() => {
          setGroupModalOpen(false);
          setEditingGroup(null);
          setParentGroup(null);
        }}
        onSubmit={handleGroupSubmit}
      />

      <HostGroupMoveModal
        key={`move-${movingGroup?.id ?? 'none'}`}
        open={movingGroup != null}
        group={movingGroup}
        groups={groups}
        pageScope={pageScope}
        onCancel={() => setMovingGroup(null)}
        onSubmit={handleMoveGroup}
      />

      <HostGroupPermissionModal
        key={`perm-${permissionGroup?.id ?? 'none'}`}
        open={permissionGroup != null}
        group={permissionGroup}
        pipelineGroupTree={pipelineGroupTree}
        onCancel={() => setPermissionGroup(null)}
        onSubmit={handlePermissionSubmit}
      />

      <HostGroupTasksDrawer
        group={tasksGroup}
        rows={groupTasks}
        onClose={() => setTasksGroup(null)}
      />

      <DeleteConfirmModal
        open={pendingDeleteHost !== null}
        title="删除主机"
        targetName={pendingDeleteHost?.name ?? ''}
        confirmText="删除主机"
        onCancel={() => setPendingDeleteHost(null)}
        onConfirm={() => {
          const target = pendingDeleteHost;
          if (!target) return;
          setHosts((prev) => prev.filter((host) => host.id !== target.id));
          setSelectedRowKeys((prev) => prev.filter((key) => key !== target.id));
          setDetailHost((prev) => (prev && prev.id === target.id ? null : prev));
          message.success(`已删除主机「${target.name}」`);
          setPendingDeleteHost(null);
        }}
      >
        <p>
          {pendingDeleteHost && pendingDeleteHost.runningTasks > 0
            ? `这台主机上还有 ${pendingDeleteHost.runningTasks} 个任务在运行，删除后任务会失败并需要重新调度。`
            : '删除后平台不再向这台主机派发任务，纳管关系需要重新添加才能恢复。'}
        </p>
        <p>该主机同时退出所属主机组与资源池的调度范围。</p>
      </DeleteConfirmModal>
    </div>
  );
}
