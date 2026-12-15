import { Button, Dropdown, Pagination, Space, Table, Tag, Tooltip, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { MenuProps } from 'antd';
import {
  BranchesOutlined,
  CheckCircleFilled,
  ClockCircleFilled,
  ClockCircleOutlined,
  CloseCircleFilled,
  CloudUploadOutlined,
  EditOutlined,
  MinusCircleFilled,
  MoreOutlined,
  PlayCircleOutlined,
  SyncOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import {
  PIPELINE_RUN_STATUS_LABELS,
  type PipelineItem,
  type PipelineRunStatus,
} from '../../data/mockPipelines';
import { getPipelineTag } from '../../data/mockPipelineTags';
import { triggerSourceLabel } from '../../data/mockPipelineGlobalVariables';
import { PipelineTagChip } from '../Shared/PipelineTagChip';
import { PipelineRunStageIcons } from './PipelineRunStageIcons';

/**
 * 运行结果渲染表：只有 icon 带语义色，文字走中性色（见下方「最新运行」列注释）。
 * 不再需要背景色档位——整块淡底会让一屏十几行变成一片色块，反而是噪音。
 *
 * ★ 色值口径（与「运行阶段」列共用同一套）：**图标取语义色本体**
 *   （--pipe-success / --pipe-danger / --pipe-primary），文字才用 -text 深字变体。
 *   之前这里拿 -text 变体给图标上色（失败 #de350d），而运行阶段的圆点用语义色本体
 *   （失败取 --pipe-danger 本体），同一屏里同一个「失败」出现两种红——用户点名「两块 icon 不协调」。
 */
const STATUS_STYLE: Record<
  PipelineRunStatus,
  { icon: React.ReactNode; label: string; color: string }
> = {
  success: {
    icon: <CheckCircleFilled />,
    label: '成功',
    color: 'var(--pipe-success)',
  },
  failed: {
    icon: <CloseCircleFilled />,
    label: '失败',
    color: 'var(--pipe-danger)',
  },
  running: {
    icon: <SyncOutlined spin />,
    label: '运行中',
    color: 'var(--pipe-primary)',
  },
  cancelled: {
    icon: <MinusCircleFilled />,
    label: '已取消',
    color: 'var(--pipe-text-tertiary)',
  },
  idle: {
    icon: <MinusCircleFilled />,
    label: '未运行',
    color: 'var(--pipe-text-quaternary)',
  },
  // 与 成功/失败/已取消 同族：一律用实心圆图标（*CircleFilled），不用线性图标
  waiting_approval: {
    icon: <ClockCircleFilled />,
    label: '等待审批',
    color: 'var(--pipe-warning)',
  },
};

/**
 * 触发方式 → 图标与色。列表这一列位宽只有 80px，只放「谁把我叫起来的」这一层
 * （自动触发 / 手动运行 / 定时触发 / 接口调用）；具体是代码提交还是合并请求，
 * 属于源级事件的细分，留给运行详情的因果链去讲。
 * 彩色只作语义信号：自动触发绿 / 接口调用蓝 / 手动与定时中性。
 *
 * 文案取自 `triggerSourceLabel()`，不在这里写死 —— 这四个词是全平台共用口径，
 * 各写一份必然出现「列表叫代码推送、详情叫自动触发」这种对不上的情况。
 */
const TRIGGER_VISUAL: Record<string, { icon: React.ReactNode; tone: 'success' | 'primary' | 'plain' }> = {
  [triggerSourceLabel('AUTO')]: { icon: <CloudUploadOutlined />, tone: 'success' },
  [triggerSourceLabel('TIMER')]: { icon: <ClockCircleOutlined />, tone: 'plain' },
  [triggerSourceLabel('WEBHOOK')]: { icon: <ThunderboltOutlined />, tone: 'primary' },
  [triggerSourceLabel('MANUAL')]: { icon: <PlayCircleOutlined />, tone: 'plain' },
};

function triggerVisual(info: string) {
  // 历史数据里可能还留着旧写法（代码推送 / Webhook / 手动触发），按包含关系兜底识别
  const label =
    info.startsWith(triggerSourceLabel('AUTO')) || info.includes('代码推送')
      ? triggerSourceLabel('AUTO')
      : info.startsWith(triggerSourceLabel('TIMER'))
        ? triggerSourceLabel('TIMER')
        : info.startsWith(triggerSourceLabel('WEBHOOK')) || /webhook/i.test(info)
          ? triggerSourceLabel('WEBHOOK')
          : triggerSourceLabel('MANUAL');
  /**
   * 触发描述在数据里是「方式 · 事件」两段（如「自动触发 · 代码提交」）。
   * 方式要归一化后配图标与色；事件原样作为第二行，手动运行没有外部事件 → 空串。
   */
  const event = info.split('·').slice(1).join('·').trim();
  return { ...TRIGGER_VISUAL[label], label, event };
}

/** 首字母头像色板：取私有化 avatar 七色，同一个人多行同色 */
const AVATAR_PALETTE = [
  /* 取私有化 avatar 色阶（--color-background-avatar-*）：不另起色阶 */
  '#5EA1FF',
  '#A994FF',
  '#0CC0F2',
  '#4DD18B',
  '#FFD15E',
  '#FF945E',
  '#FF91CE',
];

function avatarColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
}

interface PipelineListTableProps {
  data: PipelineItem[];
  total: number;
  currentPage: number;
  pageSize: number;
  selectedRowKeys: React.Key[];
  onSelectionChange: (keys: React.Key[]) => void;
  onPageChange: (page: number, size: number) => void;
  onEdit: (pipeline: PipelineItem) => void;
  onRun: (pipeline: PipelineItem) => void;
  onOpenRun: (pipeline: PipelineItem) => void;
  /** 打开版本记录：配置历史与「有没有跑过」无关，未运行过的流水线同样可回看与回滚 */
  onOpenVersions: (pipeline: PipelineItem) => void;
  /** 「更多」菜单里的权限管理：流水线可以脱离分组继承、自己单独授权 */
  onOpenPermission?: (pipeline: PipelineItem) => void;
  /** 已脱离分组继承、自己单独授权的流水线 id（列表行给「权限自定义」标识） */
  customPermissionPipelineIds?: string[];
  /** 点标签 → 以该标签筛选列表（标签在列表上是分类入口，不只是装饰） */
  onTagClick?: (tagId: string) => void;
  /**
   * 仓库级流水线：列表少两列。
   * - `groupName`：仓库级流水线不参与平台分组，没有分组归属；
   * - `source`：仓库即源，再列一次是重复信息。
   * 隐藏「分组」列时，「批量移动」也随之收起（没有分组可移）。
   */
  hiddenColumns?: Array<'groupName' | 'source'>;
  /**
   * 仓库级流水线：仓库即源，但「盯哪个分支」是这一屏最关心的信息，
   * 因此摘掉「源」列后补一列「分支」（插在「源」原来的位置上）。
   */
  branchColumn?: boolean;
}

export function PipelineListTable({
  data,
  total,
  currentPage,
  pageSize,
  selectedRowKeys,
  onSelectionChange,
  onPageChange,
  onEdit,
  onRun,
  onOpenRun,
  onOpenVersions,
  onOpenPermission,
  customPermissionPipelineIds,
  onTagClick,
  hiddenColumns,
  branchColumn,
}: PipelineListTableProps) {
  const handleMoreMenuClick = (record: PipelineItem, key: string) => {
    switch (key) {
      case 'viewLatestRun':
        if (record.configMode === 'visual' && record.lastRunStatus !== 'idle') {
          onOpenRun(record);
        } else {
          message.info('暂无可查看的运行记录');
        }
        break;
      case 'viewVersion':
        onOpenVersions(record);
        break;
      case 'favorite':
        message.success(record.isFavorite ? '已取消收藏' : '已收藏');
        break;
      case 'copy':
        message.info(`复制流水线「${record.name}」（仅原型）`);
        break;
      case 'export':
        message.info(`导出流水线「${record.name}」（仅原型）`);
        break;
      case 'move':
        message.info(`移动流水线「${record.name}」（仅原型）`);
        break;
      case 'delete':
        message.info(`删除流水线「${record.name}」（仅原型）`);
        break;
      default:
        break;
    }
  };

  const moreMenu = (record: PipelineItem): MenuProps['items'] => [
    {
      key: 'viewLatestRun',
      label: '查看最新运行',
      onClick: () => handleMoreMenuClick(record, 'viewLatestRun'),
    },
    {
      key: 'viewVersion',
      label: '查看版本',
      onClick: () => handleMoreMenuClick(record, 'viewVersion'),
    },
    { type: 'divider' },
    {
      key: 'favorite',
      label: record.isFavorite ? '取消收藏' : '收藏',
      onClick: () => handleMoreMenuClick(record, 'favorite'),
    },
    {
      key: 'copy',
      label: '复制',
      onClick: () => handleMoreMenuClick(record, 'copy'),
    },
    {
      key: 'export',
      label: '导出',
      onClick: () => handleMoreMenuClick(record, 'export'),
    },
    {
      key: 'move',
      label: '移动',
      onClick: () => handleMoreMenuClick(record, 'move'),
    },
    { type: 'divider' },
    {
      key: 'permission',
      label: '权限管理',
      onClick: () => onOpenPermission?.(record),
    },
    { type: 'divider' },
    {
      key: 'delete',
      label: '删除流水线',
      danger: true,
      onClick: () => handleMoreMenuClick(record, 'delete'),
    },
  ];

  const columns: ColumnsType<PipelineItem> = [
    {
      /* 名称独占首行；标签降级为第二行 —— 标签是「这条流水线是什么」的定性，
         与名称同属一个扫读单元，放一起比单开一列更省视线；所属分组改由独立列承载 */
      title: '流水线名称',
      dataIndex: 'name',
      key: 'name',
      width: 192,
      render: (name: string, record) => {
        /* 有运行记录才真能点开最新运行；没有的渲染成纯文本，不做成点了落空的按钮 */
        const hasRun = record.configMode === 'visual' && record.lastRunStatus !== 'idle';
        const tags = record.tags.map((id) => getPipelineTag(id)).filter((tag) => tag != null);
        return (
          <div className="pipeline__name-cell">
            <div className="pipeline__name-line">
              {hasRun ? (
                <button
                  type="button"
                  className="pipeline__table-name is-linkable"
                  title={name}
                  onClick={() => onOpenRun(record)}
                >
                  {name}
                </button>
              ) : (
                <span className="pipeline__table-name is-static" title={name}>
                  {name}
                </span>
              )}
              {customPermissionPipelineIds?.includes(record.id) && (
                <Tooltip title="已脱离分组继承：本流水线单独授权，不再跟随所属分组的授权变更">
                  <Tag bordered={false} color="blue" className="pipeline__permission-tag">
                    权限自定义
                  </Tag>
                </Tooltip>
              )}
            </div>
            {/* 副行恒占位（无标签时给「—」），否则单行与双行的行高会打架 */}
            {tags.length === 0 ? (
              <span className="pipeline__name-sub pipeline__tags-empty">—</span>
            ) : (
              <div className="pipeline__tags-cell">
                {tags.slice(0, 2).map((tag) => (
                  <PipelineTagChip
                    key={tag.id}
                    tag={tag}
                    size="compact"
                    onClick={onTagClick ? () => onTagClick(tag.id) : undefined}
                  />
                ))}
                {tags.length > 2 && (
                  <Tooltip
                    title={tags.slice(2).map((tag) => tag.name).join('、')}
                    mouseEnterDelay={0.2}
                  >
                    <span className="pipeline__tags-more">+{tags.length - 2}</span>
                  </Tooltip>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      /* 分组升为独立列：标签挪到名称下后它需要一个明确归属位，
         同时也是「按分组筛选」的未来落点（左导航已有树，这里给平铺视图一个可读锚点） */
      title: '分组',
      dataIndex: 'groupName',
      key: 'groupName',
      width: 84,
      ellipsis: true,
      render: (groupName: string) => (
        <span className="pipeline__muted-cell" title={groupName}>
          {groupName || '—'}
        </span>
      ),
    },
    {
      /* 列头叫「最新运行状态」：这一列承载的是「最近一次运行的结果 + 编号」。
         形态是不带底色的 icon + 中性文字，构建号另起第二行 —— 一屏十几行扫下来
         只有 icon 带色，比整块淡底徽标安静得多。
         宽度 112：结论文字升到 14px 后「等待审批」四字需要更宽的位；88 会折行 */
      title: '最新运行状态',
      key: 'latestRun',
      width: 112,
      render: (_, record) => {
        const cfg = STATUS_STYLE[record.lastRunStatus];
        const clickable = record.configMode === 'visual' && record.lastRunStatus !== 'idle';
        const badge = (
          <span className="pipeline-run-badge">
            <span className="pipeline-run-badge__icon" style={{ color: cfg.color }}>
              {cfg.icon}
            </span>
            <span className="pipeline-run-badge__body">
              <span className="pipeline-run-badge__text">{cfg.label}</span>
              {record.lastRunNumber != null && (
                <span className="pipeline-run-badge__no">#{record.lastRunNumber}</span>
              )}
            </span>
          </span>
        );
        /* 结束信息（耗时）不占列宽，收到 Tooltip 里 */
        return (
          <Tooltip
            title={
              record.lastRunDuration
                ? `${PIPELINE_RUN_STATUS_LABELS[record.lastRunStatus]} · 耗时 ${record.lastRunDuration}`
                : PIPELINE_RUN_STATUS_LABELS[record.lastRunStatus]
            }
            mouseEnterDelay={0.4}
          >
            {clickable ? (
              <button
                type="button"
                className="pipeline-run-badge__btn"
                onClick={() => onOpenRun(record)}
              >
                {badge}
              </button>
            ) : (
              badge
            )}
          </Tooltip>
        );
      },
    },
    {
      title: '源',
      key: 'source',
      width: 102,
      ellipsis: true,
      render: (_, record) => (
        <div className="pipeline__source-cell">
          <span className="pipeline__source-repo" title={record.sourceRepo}>
            {record.sourceRepo}
          </span>
          <span className="pipeline__source-branch">
            <BranchesOutlined />
            {record.sourceRepo && record.sourceRepo !== '-' ? (
              <button
                type="button"
                className="pipeline__source-branch-link"
                title="查看代码库分支"
                onClick={() => {
                  const url = `https://gitee.com/demo/${record.sourceRepo}/tree/${record.sourceBranch}`;
                  window.open(url, '_blank', 'noopener,noreferrer');
                }}
              >
                {record.sourceBranch}
              </button>
            ) : (
              <span>{record.sourceBranch}</span>
            )}
          </span>
        </div>
      ),
    },
    {
      /* 两行：第一行「是谁把它叫起来的」（触发方式），第二行「具体是什么事件」。
         以前只有方式、没有事件，而事件恰恰是自动触发里最有判断力的一层信息
         （代码提交 / 创建·更新合并请求…），不该只藏在运行详情里。
         宽度 104：首行升到 14px 后，「自动触发」四字 + 图标 + 间距 + 单元格内边距约需 91，
         88 会撑出省略号，因此加宽 16 */
      title: '触发方式',
      key: 'triggerSource',
      width: 104,
      render: (_, record) => {
        const v = triggerVisual(record.triggerInfo);
        return (
          <div className="pipeline__trigger-cell">
            <span
              className={`pipeline__trigger-tag${v.tone === 'plain' ? ' is-plain' : ''}${
                v.tone === 'success' ? ' is-success' : ''
              }`}
            >
              {v.icon}
              {v.label}
            </span>
            {/* 手动运行没有外部事件，用「—」占位，保证两行的行高网格不参差 */}
            <span className="pipeline__trigger-event" title={v.event || undefined}>
              {v.event || '—'}
            </span>
          </div>
        );
      },
    },
    {
      title: '运行阶段',
      key: 'runStages',
      width: 96,
      render: (_, record) => (
        <PipelineRunStageIcons
          statuses={record.stageRunStatuses}
          stageNames={record.stages.map((s) => s.name)}
        />
      ),
    },
    {
      /* 触发人 + 时间合成一列两行：两者永远同时被读（谁在何时触发），拆两列会让视线横跳。
         头像收到 16px 并与名字同行 —— 它只是「这是个人」的轻量提示，不占独立视觉位；
         副行时间左对齐贴在头像左缘，两行共用同一条左基线 */
      title: '触发信息',
      key: 'triggerInfoDetail',
      width: 108,
      render: (_, record) => (
        <div className="pipeline__trigger-info">
          <span className="pipeline__trigger-userline">
            <span
              className="pipeline__trigger-avatar"
              style={{ background: avatarColor(record.triggerUser) }}
            >
              {record.triggerUser.slice(0, 1).toUpperCase()}
            </span>
            <span className="pipeline__trigger-user" title={record.triggerUser}>
              {record.triggerUser}
            </span>
          </span>
          <span className="pipeline__trigger-time">{record.lastRunTime}</span>
        </div>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      /* 三个图标按钮实占 76，加上单元格左右内边距共需 92 */
      width: 92,
      fixed: 'right',
      align: 'right',
      render: (_, record) => (
        <Space size={2}>
          <Tooltip title="执行">
            <Button type="text" size="small" icon={<PlayCircleOutlined />} onClick={() => onRun(record)} />
          </Tooltip>
          <Tooltip title="编辑">
            <Button type="text" size="small" icon={<EditOutlined />} onClick={() => onEdit(record)} />
          </Tooltip>
          <Dropdown menu={{ items: moreMenu(record) }} trigger={['click']}>
            <Button type="text" size="small" icon={<MoreOutlined />} />
          </Dropdown>
        </Space>
      ),
    },
  ];

  /* 仓库级流水线：按需摘掉「分组」「源」两列，其余列与平台级流水线完全一致 */
  let visibleColumns = hiddenColumns?.length
    ? columns.filter((col) => !hiddenColumns.includes(col.key as 'groupName' | 'source'))
    : columns;

  /* 仓库级流水线：补一列「分支」，位置沿用被摘掉的「源」列（最新运行之后） */
  if (branchColumn) {
    const branchCol: ColumnsType<PipelineItem>[number] = {
      title: '分支',
      key: 'sourceBranch',
      width: 128,
      ellipsis: true,
      render: (_, record) => (
        <span className="pipeline__branch-cell" title={record.sourceBranch}>
          <BranchesOutlined />
          <span className="pipeline__branch-name">{record.sourceBranch || '—'}</span>
        </span>
      ),
    };
    const at = visibleColumns.findIndex((col) => col.key === 'triggerSource');
    const insertAt = at < 0 ? visibleColumns.length : at;
    visibleColumns = [
      ...visibleColumns.slice(0, insertAt),
      branchCol,
      ...visibleColumns.slice(insertAt),
    ];
  }

  const hideBulkMove = hiddenColumns?.includes('groupName') ?? false;

  const selectedCount = selectedRowKeys.length;

  return (
    <div className="pipeline__table-wrap">
      {/* 批量条：选中才浮现，与表格同宽，不挤压上方工具条 */}
      {selectedCount > 0 && (
        <div className="pipeline__bulk-bar">
          已选 <strong>{selectedCount}</strong> 项
          <span className="pipeline__bulk-bar-gap" />
          {!hideBulkMove && (
            <Button
              type="link"
              size="small"
              onClick={() => message.info(`批量移动 ${selectedCount} 条流水线（仅原型）`)}
            >
              批量移动
            </Button>
          )}
          <Button
            type="link"
            size="small"
            onClick={() => message.info(`批量导出 ${selectedCount} 条流水线（仅原型）`)}
          >
            批量导出
          </Button>
          <Button
            type="link"
            size="small"
            className="is-danger"
            onClick={() => message.info(`批量删除 ${selectedCount} 条流水线（仅原型）`)}
          >
            批量删除
          </Button>
          <Button type="text" size="small" onClick={() => onSelectionChange([])}>
            取消选择
          </Button>
        </div>
      )}
      <Table
        rowKey="id"
        columns={visibleColumns}
        dataSource={data}
        size="middle"
        pagination={false}
        /* 列宽合计：名称192 + 分组84 + 最新运行112 + 源102 + 触发方式104 + 运行阶段96
           + 触发信息108 + 操作92 = 890，加勾选列 32 = 922；
           仓库级流水线摘掉「分组」「源」、补回「分支」后另算 */
        scroll={{ x: !hiddenColumns?.length ? 922 : branchColumn ? 840 : 688 }}
        rowSelection={{
          selectedRowKeys,
          onChange: onSelectionChange,
        }}
        locale={{ emptyText: <span className="pipeline__table-empty">没有符合条件的流水线</span> }}
      />
      <div className="pipeline__pagination">
        <Pagination
          current={currentPage}
          pageSize={pageSize}
          total={total}
          showSizeChanger
          pageSizeOptions={[10, 20, 50]}
          showTotal={(t) => `共 ${t} 条`}
          onChange={onPageChange}
        />
      </div>
    </div>
  );
}
