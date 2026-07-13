import { Tag } from 'antd';
import type { PipelineItem } from '../../data/mockPipelines';
import { PIPELINE_RUN_STATUS_LABELS } from '../../data/mockPipelines';
import type { PipelineRunIntent } from '../../utils/aiPipelineRunIntentAnalyzer';

interface PipelineRunCandidateListProps {
  intent: PipelineRunIntent;
  candidates: PipelineItem[];
}

const STATUS_COLOR: Record<string, string> = {
  success: 'success',
  failed: 'error',
  running: 'processing',
  idle: 'default',
  cancelled: 'warning',
};

export function PipelineRunCandidateList({ intent, candidates }: PipelineRunCandidateListProps) {
  const categoryLabel =
    intent.category === 'build'
      ? '编译构建'
      : intent.category === 'deploy'
        ? '部署'
        : intent.category === 'scan'
          ? '安全扫描'
          : intent.category === 'test'
            ? '测试'
            : '匹配';

  return (
    <div className="pipe-ai-run__candidates">
      <pre className="pipe-ai-run__config-plain-list pipe-ai-run__candidate-plain-list">
        {candidates
          .map(
            (pipeline, index) =>
              `${index + 1}. ${pipeline.name} · ${pipeline.sourceInfo} · 最近${PIPELINE_RUN_STATUS_LABELS[pipeline.lastRunStatus]}`,
          )
          .join('\n')}
      </pre>
      <p className="pipe-ai-run__candidate-hint">
        在{intent.groupName ? `「${intent.groupName}」` : '当前空间'}找到 {candidates.length} 条
        {categoryLabel}流水线，请在对话中输入{' '}
        <Tag className="pipe-ai-run__candidate-hint-tag">序号</Tag> 或{' '}
        <Tag className="pipe-ai-run__candidate-hint-tag">名称</Tag> 选择，发送后进入参数确认。
      </p>
    </div>
  );
}
