import { Button, Dropdown, Pagination, Space, Table, Tag, Tooltip } from 'antd';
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
  PIPELINE_CONFIG_MODE_LABELS,
  PIPELINE_RUN_STATUS_LABELS,
  type PipelineItem,
  type PipelineRunStatus,
} from '../../data/mockPipelines';
import { PipelineRunStageIcons } from './PipelineRunStageIcons';
import { SecurityTag } from '../Shared/SecurityTag';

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
  const moreMenu = (record: PipelineItem): MenuProps['items'] => [
    { key: 'copy', label: '复制流水线' },
    { key: 'favorite', label: record.isFavorite ? '取消收藏' : '收藏' },
    { key: 'delete', label: '删除', danger: true },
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
            className={`pipeline__table-name${
              record.configMode === 'visual' && record.lastRunStatus !== 'idle'
                ? ' pipeline__table-name--link'
                : ''
            }`}
            onClick={() => {
              if (record.configMode === 'visual' && record.lastRunStatus !== 'idle') {
                onOpenRun(record);
              }
            }}
          >
            {name}
          </button>
          {record.isCopy && <Tag className="pipeline__copy-tag">复制</Tag>}
        </div>
      ),
    },
    {
      title: '密级',
      dataIndex: 'securityClassification',
      key: 'securityClassification',
      width: 90,
      render: (level: PipelineItem['securityClassification']) => (
        <SecurityTag level={level ?? 'feimi'} />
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
      title: '配置方式',
      dataIndex: 'configMode',
      key: 'configMode',
      width: 110,
      render: (mode: PipelineItem['configMode']) => PIPELINE_CONFIG_MODE_LABELS[mode],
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
            {record.sourceBranch}
          </div>
        </div>
      ),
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
      title: '结束信息',
      dataIndex: 'endInfo',
      key: 'endInfo',
      width: 280,
      ellipsis: true,
      render: (text: string) => <span className="pipeline__end-info">{text}</span>,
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
        scroll={{ x: 1300 }}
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
