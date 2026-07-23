import type { AiPipelineBlueprint } from '../../utils/aiPipelineGenerator';
import type { PipeAiCollectedSlots } from '../../utils/pipeAiFollowUpEngine';

interface SummaryRow {
  label: string;
  value: string;
}

interface PipeAiPipelineDraftSummaryProps {
  blueprint: AiPipelineBlueprint;
  slots?: PipeAiCollectedSlots;
  groupName?: string;
  mode?: 'create' | 'modify';
  baseVersion?: string;
  nextVersion?: string;
  changes?: string[];
  saved?: boolean;
}

function triggerText(slots?: PipeAiCollectedSlots): string {
  if (!slots?.trigger) return '按 YAML 配置';
  const base =
    slots.trigger === 'pr'
      ? 'Pull Request'
      : slots.trigger === 'cron'
        ? '定时'
        : slots.trigger === 'manual'
          ? '手动触发'
          : 'Push';
  return slots.branch ? `${base} → ${slots.branch}` : base;
}

export function PipeAiPipelineDraftSummary({
  blueprint,
  slots,
  groupName,
  mode = 'create',
  baseVersion,
  nextVersion,
  changes,
  saved = false,
}: PipeAiPipelineDraftSummaryProps) {
  const langTool = [slots?.language, slots?.buildTool].filter(Boolean).join(' + ');

  const rows: SummaryRow[] = [
    { label: '流水线名称', value: blueprint.pipelineName },
    ...(groupName ? [{ label: '目标分组', value: groupName }] : []),
    ...(langTool ? [{ label: '基础信息', value: langTool }] : []),
    { label: '触发条件', value: triggerText(slots) },
    ...(mode === 'modify'
      ? [
          { label: '当前版本', value: baseVersion ?? '1.0.0' },
          ...(saved
            ? []
            : [{ label: '应用后版本', value: nextVersion ?? '1.0.1' }]),
        ]
      : [{ label: '状态', value: saved ? '已保存' : '草稿（未保存）' }]),
  ];

  return (
    <div className="plugin-ai-id-confirm pipe-ai-draft-summary">
      <p className="plugin-ai-assistant__text plugin-ai-assistant__text--lead">配置信息</p>
      <dl className="plugin-ai-id-confirm__list">
        {rows.map((row) => (
          <div key={row.label} className="plugin-ai-id-confirm__row">
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>

      {changes && changes.length > 0 && (
        <div className="pipe-ai-draft-summary__changes">
          <p className="pipe-ai-draft-summary__changes-title">本次变更</p>
          <ul>
            {changes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
