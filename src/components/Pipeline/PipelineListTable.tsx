import { Avatar, Button, Dropdown, message, Pagination, Space, Table, Tag, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { MenuProps } from 'antd';
import {
  BranchesOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  EditOutlined,
  MinusCircleFilled,
  MoreOutlined,
  PlayCircleOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import {
  PIPELINE_RUN_STATUS_LABELS,
  type PipelineItem,
  type PipelineRunStatus,
} from '../../data/mockPipelines';
import { PipelineRunStageIcons } from './PipelineRunStageIcons';

const STATUS_RENDER: Record<
  PipelineRunStatus,
  { icon: React.ReactNode; className: string }
> = {
  success: { icon: <CheckCircleFilled />, className: 'pipeline-status--success' },
  failed: { icon: <CloseCircleFilled />, className: 'pipeline-status--failed' },
  running: { icon: <SyncOutlined spin />, className: 'pipeline-status--running' },
  idle: { icon: <MinusCircleFilled />, className: 'pipeline-status--idle' },
  cancelled: { icon: <MinusCircleFilled />, className: 'pipeline-status--cancelled' },
};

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
        message.info(`查看「${record.name}」的版本记录（仅原型）`);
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
    /* ── 查看类型 ── */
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
    /* ── 操作类型 ── */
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
    /* ── 删除 ── */
    {
      key: 'delete',
      label: '删除流水线',
      danger: true,
      onClick: () => handleMoreMenuClick(record, 'delete'),
    },
  ];

  const columns: ColumnsType<PipelineItem> = [
    {
      title: '流水线名称',
      dataIndex: 'name',
      key: 'name',
      width: 200,
      ellipsis: true,
      render: (name: string, record) => (
        <div className="pipeline__name-cell">
          <button
            type="button"
            className="pipeline__table-name"
            onClick={() => onOpenRun(record)}
          >
            {name}
          </button>
          {record.isCopy && <Tag className="pipeline__copy-tag">复制</Tag>}
        </div>
      ),
    },
    {
      title: '分组',
      dataIndex: 'groupName',
      key: 'groupName',
      width: 160,
      ellipsis: true,
    },
    {
      title: '状态',
      key: 'status',
      width: 130,
      render: (_, record) => {
        const cfg = STATUS_RENDER[record.lastRunStatus];
        return (
          <button
            type="button"
            className={`pipeline-status ${cfg.className}${
              record.configMode === 'visual' && record.lastRunStatus !== 'idle'
                ? ' pipeline-status--clickable'
                : ''
            }`}
            onClick={() => {
              if (record.configMode === 'visual' && record.lastRunStatus !== 'idle') {
                onOpenRun(record);
              }
            }}
          >
            <span className="pipeline-status__icon">{cfg.icon}</span>
            <span className="pipeline-status__text">{PIPELINE_RUN_STATUS_LABELS[record.lastRunStatus]}</span>
            {record.lastRunNumber != null && (
              <span className="pipeline-status__meta">#{record.lastRunNumber}</span>
            )}
            {record.lastRunDuration && (
              <span className="pipeline-status__meta">{record.lastRunDuration}</span>
            )}
          </button>
        );
      },
    },
    {
      title: '源',
      key: 'source',
      width: 180,
      render: (_, record) => (
        <div className="pipeline__source-cell">
          <div className="pipeline__source-repo">
            <span className="pipeline__source-icon">{'</>'}</span>
            {record.sourceRepo}
          </div>
          <div className="pipeline__source-branch">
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
          </div>
        </div>
      ),
    },
    {
      title: '触发来源',
      dataIndex: 'triggerInfo',
      key: 'triggerInfo',
      width: 130,
      render: (info: string) => {
        const isManual = info.includes('手动');
        return (
          <Tag color={isManual ? 'blue' : 'green'} className="pipeline__trigger-source">
            {info}
          </Tag>
        );
      },
    },
    {
      title: '运行阶段',
      key: 'runStages',
      width: 140,
      render: (_, record) => (
        <PipelineRunStageIcons
          statuses={record.stageRunStatuses}
          stageNames={record.stages.map((s) => s.name)}
        />
      ),
    },
    {
      title: '触发信息',
      key: 'triggerInfoDetail',
      width: 200,
      render: (_, record) => (
        <div className="pipeline__trigger-info">
          <Avatar size={22} className="pipeline__trigger-avatar">
            {record.triggerUser.slice(0, 1).toUpperCase()}
          </Avatar>
          <div className="pipeline__trigger-info-text">
            <span className="pipeline__trigger-user">{record.triggerUser}</span>
            <span className="pipeline__trigger-time">{record.lastRunTime}</span>
          </div>
        </div>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 100,
      fixed: 'right',
      align: 'right',
      render: (_, record) => (
        <Space size={0}>
          <Tooltip title="执行">
            <Button type="link" size="small" icon={<PlayCircleOutlined />} onClick={() => onRun(record)} />
          </Tooltip>
          <Tooltip title="编辑">
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => onEdit(record)} />
          </Tooltip>
          <Dropdown menu={{ items: moreMenu(record) }} trigger={['click']}>
            <Button type="link" size="small" icon={<MoreOutlined />} />
          </Dropdown>
        </Space>
      ),
    },
  ];

  return (
    <div className="pipeline__table-wrap">
      <Table
        rowKey="id"
        columns={columns}
        dataSource={data}
        size="middle"
        pagination={false}
        scroll={{ x: 1350 }}
        rowSelection={{
          selectedRowKeys,
          onChange: onSelectionChange,
        }}
      />
      <div className="pipeline__pagination">
        <Pagination
          current={currentPage}
          pageSize={pageSize}
          total={total}
          showSizeChanger
          pageSizeOptions={[10, 20, 50]}
          onChange={onPageChange}
        />
      </div>
    </div>
  );
}
