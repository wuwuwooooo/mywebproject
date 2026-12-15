import { Empty, Table, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { PipelineTemplate } from '../../data/mockPipelineTemplates';
import {
  listTemplatePipelineRefs,
  type TemplatePipelineRef,
} from '../../data/mockTemplatePipelineRefs';
import '../../styles/templateManagement.css';
import { PipeDrawer } from '../Shared/PipeDrawer';

interface TemplatePipelineRefsDrawerProps {
  /** null = 关闭 */
  template: PipelineTemplate | null;
  onClose: () => void;
}

/**
 * 关联流水线抽屉（宽 680，详情抽屉档位）。
 *
 * 回答的是「这个模板现在被谁用着、还跟不跟随」——它是「同步到流水线」这类写操作的事前依据，
 * 所以四列只保留判断需要的：流水线名称、所属分组、是否跟随模板、最近同步时间。
 * 没有引用时给空态而不是空表：空表看起来像加载失败。
 */
export function TemplatePipelineRefsDrawer({
  template,
  onClose,
}: TemplatePipelineRefsDrawerProps) {
  const refs = template ? listTemplatePipelineRefs(template.id) : [];

  const columns: ColumnsType<TemplatePipelineRef> = [
    {
      title: '流水线名称',
      dataIndex: 'name',
      render: (name: string) => (
        <span className="template-refs__name" title={name}>
          {name}
        </span>
      ),
    },
    {
      title: '所属分组',
      dataIndex: 'groupName',
      width: 160,
      render: (groupName: string) => (
        <span className="template-refs__muted" title={groupName}>
          {groupName || '—'}
        </span>
      ),
    },
    {
      title: '是否跟随模板',
      dataIndex: 'followTemplate',
      width: 120,
      render: (followTemplate: boolean) => (
        <Tooltip
          title={
            followTemplate
              ? '模板变更时自动同步到该流水线'
              : '不跟随：模板变更不自动下发，需手动同步'
          }
        >
          <span className={`template-refs__follow${followTemplate ? ' is-following' : ''}`}>
            {followTemplate ? '跟随' : '不跟随'}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '最近同步时间',
      dataIndex: 'lastSyncedAt',
      width: 170,
      render: (lastSyncedAt: string) => (
        <span className="template-refs__time">{lastSyncedAt}</span>
      ),
    },
  ];

  return (
    <PipeDrawer
      open={template != null}
      onClose={onClose}
      tier="detail"
      destroyOnHidden
      className="template-refs-drawer"
      title={template ? `模板「${template.name}」的关联流水线` : '关联流水线'}
    >
      {template ? (
        <div className="template-refs">
          <p className="template-refs__summary">
            共 <strong>{refs.length}</strong> 条流水线引用此模板
            {template.enabled ? null : (
              <span className="template-refs__disabled-note">（模板已停用，同步已关闭）</span>
            )}
          </p>
          {refs.length > 0 ? (
            <Table
              rowKey="id"
              size="small"
              columns={columns}
              dataSource={refs}
              pagination={false}
              className="template-refs__table"
            />
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="暂无流水线引用此模板"
              className="template-refs__empty"
            />
          )}
          <p className="template-refs__note">
            「同步到流水线」会把该模板下发的公共配置（触发 / 运行控制 / 通知）覆盖到上述流水线的对应配置；
            关闭跟随的流水线仍算引用，只是不再自动接收模板变更。
          </p>
        </div>
      ) : null}
    </PipeDrawer>
  );
}
