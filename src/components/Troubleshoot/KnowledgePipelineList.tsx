import { Tooltip } from 'antd';
import { formatKnowledgePipelineLabel } from '../../utils/troubleshootKnowledgeUtils';
import type { KnowledgePipelineRef } from '../../data/pipelineKnowledgeStore';

interface KnowledgePipelineListProps {
  pipelines: KnowledgePipelineRef[];
  /** 列表紧凑模式：仅展示首条，其余以 +n 汇总，hover 查看全部 */
  compact?: boolean;
}

export function KnowledgePipelineList({ pipelines, compact = false }: KnowledgePipelineListProps) {
  if (pipelines.length === 0) return <>—</>;

  if (!compact || pipelines.length === 1) {
    return (
      <div
        className={`ai-knowledge-audit__pipeline-list${compact ? ' ai-knowledge-audit__pipeline-list--compact' : ''}`}
      >
        {pipelines.map((pipeline) => (
          <div key={pipelineRefKey(pipeline)} className="ai-knowledge-audit__pipeline-item">
            {formatKnowledgePipelineLabel(pipeline)}
          </div>
        ))}
      </div>
    );
  }

  const [first, ...rest] = pipelines;
  const extraCount = rest.length;

  return (
    <Tooltip
      title={
        <div className="ai-knowledge-audit__pipeline-tooltip">
          {pipelines.map((pipeline) => (
            <div key={pipelineRefKey(pipeline)} className="ai-knowledge-audit__pipeline-tooltip-item">
              {formatKnowledgePipelineLabel(pipeline)}
            </div>
          ))}
        </div>
      }
      placement="topLeft"
    >
      <div className="ai-knowledge-audit__pipeline-list ai-knowledge-audit__pipeline-list--compact ai-knowledge-audit__pipeline-list--summary">
        <span className="ai-knowledge-audit__pipeline-item ai-knowledge-audit__pipeline-item--primary">
          {formatKnowledgePipelineLabel(first)}
        </span>
        <span className="ai-knowledge-audit__pipeline-extra">+{extraCount}</span>
      </div>
    </Tooltip>
  );
}

function pipelineRefKey(ref: KnowledgePipelineRef): string {
  return `${ref.pipelineName}::${ref.taskName}::${ref.runNumber}`;
}
