import { useState } from 'react';
import { Button, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { ArrowLeftOutlined } from '@ant-design/icons';
import type { PipelineKnowledgeRecord, KnowledgeVersion } from '../../data/pipelineKnowledgeStore';
import { getKnowledgeVersions } from '../../data/pipelineKnowledgeStore';
import { KnowledgeVersionSnapshotDrawer } from './KnowledgeVersionSnapshotDrawer';

interface KnowledgeVersionHistoryProps {
  record: PipelineKnowledgeRecord | null;
  onBack: () => void;
}

/** 0904迭代：知识版本历史视图 */
export function KnowledgeVersionHistory({ record, onBack }: KnowledgeVersionHistoryProps) {
  const [snapshotVersion, setSnapshotVersion] = useState<KnowledgeVersion | null>(null);

  if (!record) return null;

  const versions = getKnowledgeVersions(record.id);
  // 按版本号倒序排列（最新在前）
  const sortedVersions = [...versions].sort((a, b) => b.versionNumber - a.versionNumber);
  const latestVersionNumber = versions.length > 0 ? Math.max(...versions.map((v) => v.versionNumber)) : 0;

  const columns: ColumnsType<KnowledgeVersion> = [
    {
      title: '版本号',
      dataIndex: 'versionNumber',
      key: 'versionNumber',
      width: 120,
      render: (num: number) => (
        <span>
          v{num}
          {num === latestVersionNumber && (
            <Tag color="green" style={{ marginLeft: 8 }}>当前版本</Tag>
          )}
        </span>
      ),
    },
    {
      title: '修改人',
      dataIndex: 'modifiedBy',
      key: 'modifiedBy',
      width: 120,
    },
    {
      title: '修改时间',
      dataIndex: 'modifiedAt',
      key: 'modifiedAt',
      width: 180,
    },
    {
      title: '操作说明',
      dataIndex: 'action',
      key: 'action',
      width: 160,
    },
    {
      title: '操作',
      key: 'actions',
      width: 80,
      align: 'right',
      render: (_, version) => (
        <Button type="link" size="small" onClick={() => setSnapshotVersion(version)}>
          查看
        </Button>
      ),
    },
  ];

  return (
    <div className="ai-knowledge-audit__panel">
      <div className="ai-knowledge-audit__header">
        <Button
          type="link"
          icon={<ArrowLeftOutlined />}
          onClick={onBack}
          style={{ padding: 0, marginBottom: 8 }}
        >
          返回列表
        </Button>
        <h2 className="ai-knowledge-audit__title">
          版本记录 — {record.scenarioLabel}
        </h2>
        <p className="ai-knowledge-audit__desc">
          共 {versions.length} 个版本。点击「查看」可查看该版本的知识快照。
        </p>
      </div>

      <Table
        rowKey="versionNumber"
        size="middle"
        columns={columns}
        dataSource={sortedVersions}
        pagination={false}
      />

      <KnowledgeVersionSnapshotDrawer
        version={snapshotVersion}
        onClose={() => setSnapshotVersion(null)}
      />
    </div>
  );
}
