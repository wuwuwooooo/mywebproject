import { useMemo, useState } from 'react';
import { Alert, Button, Empty, Modal, Space, Table, Tag, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  KNOWLEDGE_SOURCE_LABELS,
  KNOWLEDGE_STATUS_LABELS,
  addCustomKnowledge,
  approveKnowledgeRecord,
  batchApproveKnowledgeRecords,
  batchDeleteKnowledgeRecords,
  batchRejectKnowledgeRecords,
  getKnowledgePipelineRefs,
  isKnowledgeDeletable,
  isKnowledgeEditable,
  listAllKnowledgeRecords,
  rejectKnowledgeRecord,
  updateKnowledgeRecord,
  type CustomKnowledgeInput,
  type PipelineKnowledgeRecord,
} from '../../data/pipelineKnowledgeStore';
import type { TroubleshootScenario } from '../../data/mockTroubleshootKnowledge';
import {
  PipelineKnowledgeFilterBar,
  matchesSourceFilter,
  type SourceFilter,
  type StatusFilter,
} from './PipelineKnowledgeFilterBar';
import { PipelineKnowledgeDetailModal } from './PipelineKnowledgeDetailModal';
import { PipelineKnowledgeFormModal } from './PipelineKnowledgeFormModal';
import { KnowledgePipelineList } from './KnowledgePipelineList';
import {
  formatKnowledgePipelineLabel,
  formatKnowledgeSubmitter,
  formatKnowledgeReviewer,
} from '../../utils/troubleshootKnowledgeUtils';
import '../../styles/troubleshoot.css';

function matchesKeyword(item: PipelineKnowledgeRecord, keyword: string): boolean {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return true;
  return [
    item.id,
    item.scenarioLabel,
    item.oneLineDiagnosis,
    item.rootCause,
    item.fixGuide,
    ...getKnowledgePipelineRefs(item).flatMap((pipeline) => [
      pipeline.pipelineName,
      pipeline.taskName,
      String(pipeline.runNumber),
      formatKnowledgePipelineLabel(pipeline),
    ]),
    formatKnowledgeSubmitter(item),
    formatKnowledgeReviewer(item),
    item.reviewedByName,
    item.reviewedByUsername,
    item.submittedByName,
    item.submittedByUsername,
    KNOWLEDGE_SOURCE_LABELS[item.sourceType],
  ]
    .filter(Boolean)
    .some((field) => String(field).toLowerCase().includes(kw));
}

export function AiKnowledgeAuditPage() {
  const [items, setItems] = useState<PipelineKnowledgeRecord[]>(() => listAllKnowledgeRecords());
  const [keyword, setKeyword] = useState('');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [scenarioFilter, setScenarioFilter] = useState<TroubleshootScenario | 'all'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [detailItem, setDetailItem] = useState<PipelineKnowledgeRecord | null>(null);
  const [formItem, setFormItem] = useState<PipelineKnowledgeRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [batchProcessing, setBatchProcessing] = useState(false);
  const [saving, setSaving] = useState(false);

  const pendingCount = useMemo(
    () => items.filter((item) => item.status === 'pending_review').length,
    [items],
  );

  const filteredItems = useMemo(
    () =>
      items.filter(
        (item) =>
          matchesKeyword(item, keyword) &&
          matchesSourceFilter(item.sourceType, sourceFilter) &&
          (statusFilter === 'all' || item.status === statusFilter) &&
          (scenarioFilter === 'all' || item.scenario === scenarioFilter),
      ),
    [items, keyword, sourceFilter, statusFilter, scenarioFilter],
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
    setKeyword('');
    setSourceFilter('all');
    setStatusFilter('all');
    setScenarioFilter('all');
    setCurrentPage(1);
    setSelectedRowKeys([]);
  };

  const handleApprove = async (record: PipelineKnowledgeRecord) => {
    setProcessingId(record.id);
    await new Promise((resolve) => setTimeout(resolve, 300));
    approveKnowledgeRecord(record.id);
    message.success('审核已通过，内容已正式归档至知识库');
    setProcessingId(null);
    setDetailItem(null);
    setSelectedRowKeys((keys) => keys.filter((key) => key !== record.id));
    refresh();
  };

  const confirmReject = (record: PipelineKnowledgeRecord) => {
    Modal.confirm({
      title: '确认驳回该知识条目？',
      content: '驳回后内容不予入库，条目状态将标记为已驳回。',
      okText: '确认驳回',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => handleReject(record),
    });
  };

  const handleReject = async (record: PipelineKnowledgeRecord) => {
    setProcessingId(record.id);
    await new Promise((resolve) => setTimeout(resolve, 300));
    rejectKnowledgeRecord(record.id);
    message.warning('审核已驳回，内容不予入库');
    setProcessingId(null);
    setDetailItem(null);
    setSelectedRowKeys((keys) => keys.filter((key) => key !== record.id));
    refresh();
  };

  const confirmDelete = (ids: string[], label = '该知识条目') => {
    Modal.confirm({
      title: '确认删除所选知识？',
      content: `删除后「${label}」将从知识库中移除，此操作不可恢复。系统预置知识不可删除。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => handleDelete(ids),
    });
  };

  const handleDelete = async (ids: string[]) => {
    if (ids.length === 0) return;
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
      dataIndex: 'scenarioLabel',
      width: 120,
      ellipsis: true,
    },
    {
      title: '知识概览',
      dataIndex: 'oneLineDiagnosis',
      ellipsis: true,
      render: (text, record) => (
        <button
          type="button"
          className="ai-knowledge-audit__detail-link"
          onClick={() => setDetailItem(record)}
        >
          {text}
        </button>
      ),
    },
    {
      title: '知识来源',
      dataIndex: 'sourceType',
      width: 130,
      render: (sourceType: PipelineKnowledgeRecord['sourceType']) => (
        <Tag color={sourceType === 'system' ? 'blue' : 'default'}>
          {KNOWLEDGE_SOURCE_LABELS[sourceType]}
        </Tag>
      ),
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
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status: PipelineKnowledgeRecord['status']) => (
        <Tag
          color={
            status === 'pending_review' ? 'processing' : status === 'published' ? 'success' : 'error'
          }
        >
          {KNOWLEDGE_STATUS_LABELS[status]}
        </Tag>
      ),
    },
    {
      title: '提交人',
      key: 'submitter',
      width: 140,
      ellipsis: true,
      render: (_, record) => formatKnowledgeSubmitter(record),
    },
    {
      title: '审核人',
      key: 'reviewer',
      width: 140,
      ellipsis: true,
      render: (_, record) => formatKnowledgeReviewer(record),
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      width: 170,
      render: (time, record) => time ?? record.submittedAt ?? '—',
    },
    {
      title: '操作',
      key: 'actions',
      width: 220,
      fixed: 'right',
      align: 'right',
      render: (_, record) => {
        const editable = isKnowledgeEditable(record);
        const deletable = isKnowledgeDeletable(record);
        const pending = record.status === 'pending_review';

        return (
          <Space size={4}>
            <Button type="link" size="small" onClick={() => setDetailItem(record)}>
              查看
            </Button>
            {editable && record.status === 'published' && (
              <Button type="link" size="small" onClick={() => openEditForm(record)}>
                编辑
              </Button>
            )}
            {editable && pending && (
              <>
                <Button type="link" size="small" onClick={() => openEditForm(record)}>
                  调整
                </Button>
                <Button
                  type="link"
                  size="small"
                  loading={processingId === record.id}
                  onClick={() => void handleApprove(record)}
                >
                  同意
                </Button>
                <Button
                  type="link"
                  size="small"
                  danger
                  loading={processingId === record.id}
                  onClick={() => confirmReject(record)}
                >
                  拒绝
                </Button>
              </>
            )}
            {deletable && (
              <Button
                type="link"
                size="small"
                danger
                disabled={batchProcessing}
                onClick={() => confirmDelete([record.id], record.oneLineDiagnosis.slice(0, 20))}
              >
                删除
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div className="ai-knowledge-audit">
      <div className="ai-knowledge-audit__header">
        <h2 className="ai-knowledge-audit__title">流水线知识库</h2>
        <p className="ai-knowledge-audit__desc">
          管理 AI 排错诊断知识：系统预置条目只读；非系统预置知识支持编辑、删除与批量审核。
        </p>
      </div>

      {pendingCount > 0 && (
        <Alert
          type="info"
          showIcon
          className="ai-knowledge-audit__banner"
          message={`当前待审核 ${pendingCount} 条。可勾选条目进行批量同意或批量驳回。`}
        />
      )}

      <PipelineKnowledgeFilterBar
        keyword={keyword}
        sourceFilter={sourceFilter}
        statusFilter={statusFilter}
        scenarioFilter={scenarioFilter}
        onKeywordChange={(value) => {
          setKeyword(value);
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
        onScenarioFilterChange={(value) => {
          setScenarioFilter(value);
          setCurrentPage(1);
        }}
        onReset={resetFilters}
        onRefresh={refresh}
        onCreate={openCreateForm}
      />

      {selectedRowKeys.length > 0 && (
        <div className="ai-knowledge-audit__batch-bar">
          <span className="ai-knowledge-audit__batch-count">已选 {selectedRowKeys.length} 条</span>
          <Space size={8}>
            <Button
              type="primary"
              size="small"
              loading={batchProcessing}
              disabled={selectedPendingIds.length === 0}
              onClick={() => void handleBatchApprove()}
            >
              批量同意{selectedPendingIds.length > 0 ? `（${selectedPendingIds.length}）` : ''}
            </Button>
            <Button
              size="small"
              danger
              loading={batchProcessing}
              disabled={selectedPendingIds.length === 0}
              onClick={handleBatchReject}
            >
              批量拒绝{selectedPendingIds.length > 0 ? `（${selectedPendingIds.length}）` : ''}
            </Button>
            <Button
              size="small"
              danger
              loading={batchProcessing}
              disabled={selectedDeletableIds.length === 0}
              onClick={() => confirmDelete(selectedDeletableIds, `${selectedDeletableIds.length} 条知识`)}
            >
              批量删除{selectedDeletableIds.length > 0 ? `（${selectedDeletableIds.length}）` : ''}
            </Button>
            <Button size="small" type="link" onClick={() => setSelectedRowKeys([])}>
              取消选择
            </Button>
          </Space>
        </div>
      )}

      <Table
        rowKey="id"
        size="middle"
        columns={columns}
        dataSource={filteredItems}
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
              description={keyword.trim() ? '未找到匹配的知识条目' : '暂无知识条目'}
            />
          ),
        }}
        pagination={{
          current: currentPage,
          pageSize,
          total: filteredItems.length,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          showTotal: (total) => `共 ${total} 条`,
          onChange: (page, size) => {
            setCurrentPage(page);
            setPageSize(size);
          },
        }}
        scroll={{ x: 1420 }}
      />

      <PipelineKnowledgeDetailModal
        item={detailItem}
        processingId={processingId}
        onClose={() => setDetailItem(null)}
        onEdit={openEditForm}
        onApprove={(record) => void handleApprove(record)}
        onReject={confirmReject}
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
