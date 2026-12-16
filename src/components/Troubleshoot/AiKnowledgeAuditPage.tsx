import { useMemo, useState } from 'react';
import { Alert, Button, Dropdown, Empty, Modal, Space, Table, Tag, Tooltip, message } from 'antd';
import type { MenuProps } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { MoreOutlined, PlusOutlined, QuestionCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  KNOWLEDGE_SOURCE_LABELS,
  KNOWLEDGE_STATUS_LABELS,
  addCustomKnowledge,
  approveKnowledgeRecord,
  batchApproveKnowledgeRecords,
  batchDeleteKnowledgeRecords,
  batchRejectKnowledgeRecords,
  getKnowledgePipelineRefs,
  getKnowledgeVersions,
  isKnowledgeDeletable,
  isKnowledgeEditable,
  listAllKnowledgeRecords,
  rejectKnowledgeRecord,
  updateKnowledgeRecord,
  type CustomKnowledgeInput,
  type PipelineKnowledgeRecord,
} from '../../data/pipelineKnowledgeStore';
import {
  PipelineKnowledgeFilterBar,
  matchesPluginFilter,
  matchesSourceFilter,
  type PluginTypeFilter,
  type SourceFilter,
  type StatusFilter,
} from './PipelineKnowledgeFilterBar';
import { PipelineKnowledgeDetailDrawer } from './PipelineKnowledgeDetailDrawer';
import { PipelineKnowledgeFormModal } from './PipelineKnowledgeFormModal';
import { PipelineKnowledgeReviewModal } from './PipelineKnowledgeReviewModal';
import { KnowledgePipelineList } from './KnowledgePipelineList';
import { KnowledgeVersionHistory } from './KnowledgeVersionHistory';
import {
  formatKnowledgeReviewer,
  formatKnowledgeSubmitter,
  getKnowledgeTypeLabel,
} from '../../utils/troubleshootKnowledgeUtils';
import '../../styles/troubleshoot.css';

function getKnowledgeTaskName(item: PipelineKnowledgeRecord): string {
  return getKnowledgePipelineRefs(item)[0]?.taskName || item.scenarioLabel;
}

export function AiKnowledgeAuditPage() {
  const [items, setItems] = useState<PipelineKnowledgeRecord[]>(() => listAllKnowledgeRecords());
  const [pluginFilter, setPluginFilter] = useState<PluginTypeFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [detailItem, setDetailItem] = useState<PipelineKnowledgeRecord | null>(null);
  const [reviewItem, setReviewItem] = useState<PipelineKnowledgeRecord | null>(null);
  const [formItem, setFormItem] = useState<PipelineKnowledgeRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [batchProcessing, setBatchProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  /** 0904迭代：当前查看版本的记录ID */
  const [versionRecordId, setVersionRecordId] = useState<string | null>(null);

  const pendingCount = useMemo(
    () => items.filter((item) => item.status === 'pending_review').length,
    [items],
  );

  const filteredItems = useMemo(
    () =>
      items.filter(
        (item) =>
          matchesPluginFilter(item.pluginId, pluginFilter) &&
          matchesSourceFilter(item.sourceType, sourceFilter) &&
          (statusFilter === 'all' || item.status === statusFilter),
      ),
    [items, pluginFilter, sourceFilter, statusFilter],
  );

  const selectedRecords = useMemo(
    () => items.filter((item) => selectedRowKeys.includes(item.id)),
    [items, selectedRowKeys],
  );

  const selectedPendingIds = useMemo(
    () => selectedRecords.filter((item) => item.status === 'pending_review').map((item) => item.id),
    [selectedRecords],
  );

  const selectedDeletableIds = useMemo(
    () => selectedRecords.filter(isKnowledgeDeletable).map((item) => item.id),
    [selectedRecords],
  );

  const refresh = () => {
    setItems(listAllKnowledgeRecords());
    setSelectedRowKeys([]);
  };

  const resetFilters = () => {
    setPluginFilter('all');
    setSourceFilter('all');
    setStatusFilter('all');
    setCurrentPage(1);
    setSelectedRowKeys([]);
  };

  const handleApprove = async (opinion: string) => {
    if (!reviewItem) return;
    setProcessingId(reviewItem.id);
    await new Promise((resolve) => setTimeout(resolve, 300));
    approveKnowledgeRecord(reviewItem.id, opinion);
    message.success('审核已通过，内容已正式归档至知识库');
    setProcessingId(null);
    setReviewItem(null);
    setDetailItem(null);
    refresh();
  };

  const handleReject = async (opinion: string) => {
    if (!reviewItem) return;
    setProcessingId(reviewItem.id);
    await new Promise((resolve) => setTimeout(resolve, 300));
    rejectKnowledgeRecord(reviewItem.id, opinion);
    message.warning('审核已驳回，内容不予入库');
    setProcessingId(null);
    setReviewItem(null);
    setDetailItem(null);
    refresh();
  };

  const confirmDelete = (ids: string[], label = '该知识条目') => {
    Modal.confirm({
      title: '确认删除所选知识？',
      content: `删除后「${label}」将从知识库中移除，此操作不可恢复。系统预置知识不可删除。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        setBatchProcessing(true);
        await new Promise((resolve) => setTimeout(resolve, 200));
        const count = batchDeleteKnowledgeRecords(ids);
        setBatchProcessing(false);
        if (count > 0) {
          message.success(`已删除 ${count} 条知识`);
        } else {
          message.warning('没有可删除的知识条目');
        }
        setDetailItem(null);
        refresh();
      },
    });
  };

  const handleBatchApprove = async () => {
    if (selectedPendingIds.length === 0) {
      message.warning('所选条目中无待审核知识');
      return;
    }
    setBatchProcessing(true);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const count = batchApproveKnowledgeRecords(selectedPendingIds);
    setBatchProcessing(false);
    message.success(`已批量通过 ${count} 条，内容已正式归档至知识库`);
    refresh();
  };

  const handleBatchReject = () => {
    if (selectedPendingIds.length === 0) {
      message.warning('所选条目中无待审核知识');
      return;
    }
    Modal.confirm({
      title: `确认批量驳回 ${selectedPendingIds.length} 条知识？`,
      content: '驳回后内容不予入库，条目状态将标记为已驳回。',
      okText: '确认驳回',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        setBatchProcessing(true);
        await new Promise((resolve) => setTimeout(resolve, 300));
        const count = batchRejectKnowledgeRecords(selectedPendingIds);
        setBatchProcessing(false);
        message.warning(`已批量驳回 ${count} 条`);
        refresh();
      },
    });
  };

  const openCreateForm = () => {
    setFormItem(null);
    setFormOpen(true);
  };

  const openEditForm = (record: PipelineKnowledgeRecord) => {
    if (!isKnowledgeEditable(record)) {
      message.info('系统预置知识不可编辑');
      return;
    }
    setFormItem(record);
    setFormOpen(true);
    setDetailItem(null);
  };

  const handleFormSubmit = async (input: CustomKnowledgeInput) => {
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    if (formItem) {
      updateKnowledgeRecord(formItem.id, input);
      message.success('知识已更新');
    } else {
      addCustomKnowledge(input);
      message.success('自定义知识已创建并发布');
    }
    setSaving(false);
    setFormOpen(false);
    setFormItem(null);
    refresh();
  };

  const columns: ColumnsType<PipelineKnowledgeRecord> = [
    {
      title: '场景',
      key: 'scene',
      width: 140,
      ellipsis: true,
      render: (_, record) => getKnowledgeTaskName(record),
    },
    {
      title: '知识概览',
      key: 'overview',
      width: 440,
      render: (_, record) => (
        <div className="ai-knowledge-audit__detail-cell">
          <button
            type="button"
            className="ai-knowledge-audit__detail-link"
            onClick={() => setDetailItem(record)}
          >
            {record.oneLineDiagnosis}
          </button>
          <div className="ai-knowledge-audit__detail-meta">
            提交人：{formatKnowledgeSubmitter(record)}
            {' · '}
            更新时间：{record.updatedAt ?? record.submittedAt ?? '—'}
            {' · '}
            类型：{getKnowledgeTypeLabel(record)}
          </div>
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status: PipelineKnowledgeRecord['status']) => (
        <Tag
          className={`ai-knowledge-audit__status-tag ai-knowledge-audit__status-tag--${status}`}
          variant="filled"
        >
          {KNOWLEDGE_STATUS_LABELS[status]}
        </Tag>
      ),
    },
    {
      title: '知识来源',
      dataIndex: 'sourceType',
      width: 130,
      render: (sourceType: PipelineKnowledgeRecord['sourceType']) =>
        KNOWLEDGE_SOURCE_LABELS[sourceType],
    },
    {
      title: '关联流水线',
      key: 'pipelines',
      width: 200,
      render: (_, record) => (
        <KnowledgePipelineList pipelines={getKnowledgePipelineRefs(record)} compact />
      ),
    },
    {
      title: '审核意见',
      key: 'review',
      width: 140,
      render: (_, record) => {
        const opinion = record.reviewOpinion?.trim();
        const reviewer = formatKnowledgeReviewer(record);
        const hasReviewer = reviewer !== '—';
        if (!opinion && !hasReviewer) return '—';
        return (
          <div className="ai-knowledge-audit__person-cell">
            <div className="ai-knowledge-audit__review-opinion" title={opinion || undefined}>
              {opinion || '—'}
            </div>
            {hasReviewer && (
              <div className="ai-knowledge-audit__person-time">
                {reviewer}
                {record.reviewedAt ? ` · ${record.reviewedAt}` : ''}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 100,
      fixed: 'right',
      align: 'right',
      render: (_, record) => {
        const editable = isKnowledgeEditable(record);
        const deletable = isKnowledgeDeletable(record);
        const pending = record.status === 'pending_review';
        const showReview = editable && pending;

        const moreItems: MenuProps['items'] = [];
        if (editable) {
          moreItems.push({
            key: 'edit',
            label: '编辑',
            onClick: () => openEditForm(record),
          });
        }
        // 0904迭代：版本入口放入更多操作菜单（仅有版本时显示）
        const versions = getKnowledgeVersions(record.id);
        if (versions.length > 0) {
          moreItems.push({
            key: 'version',
            label: '版本',
            onClick: () => setVersionRecordId(record.id),
          });
        }
        if (deletable) {
          moreItems.push({
            key: 'delete',
            label: '删除',
            danger: true,
            disabled: batchProcessing,
            onClick: () => confirmDelete([record.id], record.oneLineDiagnosis.slice(0, 20)),
          });
        }

        const hasMore = moreItems.length > 0;
        if (!showReview && !hasMore) return '—';

        return (
          <Space size={0} className="ai-knowledge-audit__actions">
            {showReview && (
              <Button type="link" size="small" onClick={() => setReviewItem(record)}>
                审核
              </Button>
            )}
            {hasMore && (
              <Dropdown menu={{ items: moreItems }} trigger={['click']}>
                <Button
                  type="link"
                  size="small"
                  className="ai-knowledge-audit__actions-more"
                  icon={<MoreOutlined />}
                  onClick={(e) => e.stopPropagation()}
                />
              </Dropdown>
            )}
          </Space>
        );
      },
    },
  ];

  // 0904迭代：版本历史视图
  if (versionRecordId) {
    const versionRecord = items.find((item) => item.id === versionRecordId);
    return (
      <div className="ai-knowledge-audit">
        <KnowledgeVersionHistory
          record={versionRecord ?? null}
          onBack={() => setVersionRecordId(null)}
        />
      </div>
    );
  }

  return (
    <div className="ai-knowledge-audit">
      <div className="ai-knowledge-audit__panel">
        <div className="ai-knowledge-audit__header">
          <div className="ai-knowledge-audit__title-row">
            <h2 className="ai-knowledge-audit__title">
              AI 知识库管理
              <Tooltip
                placement="right"
                title="管理 AI 排错诊断知识。系统预置条目只读；非系统预置知识支持编辑、删除与审核入库。"
              >
                <QuestionCircleOutlined className="ai-knowledge-audit__title-tip" />
              </Tooltip>
            </h2>
            <div className="ai-knowledge-audit__title-actions">
              <Button icon={<ReloadOutlined />} onClick={refresh}>
                刷新
              </Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreateForm}>
                新增知识
              </Button>
            </div>
          </div>
        </div>

        {pendingCount > 0 && (
          <Alert
            type="info"
            showIcon
            className="ai-knowledge-audit__banner"
            title={`当前待审核 ${pendingCount} 条。可勾选条目进行批量同意或批量驳回。`}
          />
        )}

        <PipelineKnowledgeFilterBar
          pluginFilter={pluginFilter}
          sourceFilter={sourceFilter}
          statusFilter={statusFilter}
          onPluginFilterChange={(value) => {
            setPluginFilter(value);
            setCurrentPage(1);
          }}
          onSourceFilterChange={(value) => {
            setSourceFilter(value);
            setCurrentPage(1);
          }}
          onStatusFilterChange={(value) => {
            setStatusFilter(value);
            setCurrentPage(1);
          }}
          onReset={resetFilters}
        />

        {selectedRowKeys.length > 0 && (
          <div className="ai-knowledge-audit__batch-bar">
            <span className="ai-knowledge-audit__batch-count">
              已选 <strong>{selectedRowKeys.length}</strong> 条
            </span>
            <span className="ai-knowledge-audit__batch-gap" />
            <Button
              type="link"
              size="small"
              loading={batchProcessing}
              disabled={selectedPendingIds.length === 0}
              onClick={() => void handleBatchApprove()}
            >
              批量同意{selectedPendingIds.length > 0 ? `（${selectedPendingIds.length}）` : ''}
            </Button>
            <Button
              type="link"
              size="small"
              loading={batchProcessing}
              disabled={selectedPendingIds.length === 0}
              onClick={handleBatchReject}
            >
              批量拒绝{selectedPendingIds.length > 0 ? `（${selectedPendingIds.length}）` : ''}
            </Button>
            <Button
              type="link"
              size="small"
              className="is-danger"
              loading={batchProcessing}
              disabled={selectedDeletableIds.length === 0}
              onClick={() =>
                confirmDelete(selectedDeletableIds, `${selectedDeletableIds.length} 条知识`)
              }
            >
              批量删除{selectedDeletableIds.length > 0 ? `（${selectedDeletableIds.length}）` : ''}
            </Button>
            <Button type="link" size="small" onClick={() => setSelectedRowKeys([])}>
              取消选择
            </Button>
          </div>
        )}

        <Table
          rowKey="id"
          size="medium"
          columns={columns}
          dataSource={filteredItems}
          className="ai-knowledge-audit__table"
          rowSelection={{
            selectedRowKeys,
            onChange: setSelectedRowKeys,
            getCheckboxProps: (record) => ({
              disabled: record.sourceType === 'system',
            }),
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="暂无知识条目"
              />
            ),
          }}
          pagination={{
            current: currentPage,
            pageSize,
            total: filteredItems.length,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
          scroll={{ x: 1360 }}
        />
      </div>

      <PipelineKnowledgeDetailDrawer
        item={detailItem}
        processingId={processingId}
        onClose={() => setDetailItem(null)}
        onEdit={openEditForm}
        onReview={(record) => {
          setDetailItem(null);
          setReviewItem(record);
        }}
        onDelete={(record) =>
          confirmDelete([record.id], record.oneLineDiagnosis.slice(0, 20))
        }
      />

      <PipelineKnowledgeReviewModal
        item={reviewItem}
        open={Boolean(reviewItem)}
        loading={Boolean(reviewItem && processingId === reviewItem.id)}
        onCancel={() => setReviewItem(null)}
        onApprove={(opinion) => void handleApprove(opinion)}
        onReject={(opinion) => void handleReject(opinion)}
      />

      <PipelineKnowledgeFormModal
        open={formOpen}
        editingItem={formItem}
        saving={saving}
        onCancel={() => {
          setFormOpen(false);
          setFormItem(null);
        }}
        onSubmit={(input) => void handleFormSubmit(input)}
      />
    </div>
  );
}
