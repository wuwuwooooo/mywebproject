import { formatKnowledgePipelineLabel } from '../../utils/troubleshootKnowledgeUtils';
import type { KnowledgePipelineRef } from '../../data/pipelineKnowledgeStore';

interface KnowledgePipelineListProps {
  pipelines: KnowledgePipelineRef[];
  compact?: boolean;
}

export function KnowledgePipelineList({ pipelines, compact = false }: KnowledgePipelineListProps) {
  if (pipelines.length === 0) return <>—</>;

  return (
    <div className={`ai-knowledge-audit__pipeline-list${compact ? ' ai-knowledge-audit__pipeline-list--compact' : ''}`}>
      {pipelines.map((pipeline) => (
        <div key={pipelineRefKey(pipeline)} className="ai-knowledge-audit__pipeline-item">
          {formatKnowledgePipelineLabel(pipeline)}
        </div>
      ))}
    </div>
  );
}

function pipelineRefKey(ref: KnowledgePipelineRef): string {
  return `${ref.pipelineName}::${ref.taskName}::${ref.runNumber}`;
}
