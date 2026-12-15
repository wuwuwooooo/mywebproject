import { Button } from 'antd';
import { ArrowRightOutlined, CheckOutlined } from '@ant-design/icons';
import { getPluginCategoryLabel } from '../../data/mockPlugins';
import { PLUGIN_VERSION_RUNTIME_LABELS } from '../../data/mockPluginVersions';
import type { AiPipelineBlueprint } from '../../utils/aiPipelineGenerator';
import type { AiPluginBlueprint } from '../../utils/aiPluginGenerator';
import { parseStagesFromYaml } from '../../utils/pipelineYamlUtils';
import type { PipeAiCollectedSlots } from '../../utils/pipeAiFollowUpEngine';

/**
 * Pipe AI 的结果卡：只给「摘要 + 跳转」，不再内联整段 YAML / 任务图 / Markdown 预览。
 * 视觉对齐 DSH 的工具结果卡（浅灰底 + 发丝描边 + 12px 圆角 + 状态点）。
 */

interface PipeAiOutcomeConfirm {
  label: string;
  disabled?: boolean;
  onConfirm: () => void;
}

export interface PipeAiOutcomeCardProps {
  /** 对象类型：流水线 / 插件 */
  kindLabel: string;
  title: string;
  /** 状态点色调 */
  tone?: 'draft' | 'saved' | 'warning';
  /** 状态标签：草稿 / 已保存 / 待应用 */
  badge?: string;
  /** 一句话说明 */
  summary?: string;
  /** 「·」连接的概要行 */
  meta?: string[];
  /** 变更条目（修改模式），只展示条数与前几项 */
  changes?: string[];
  /** 需要用户注意的提示（校验未通过、兜底任务等） */
  warning?: string;
  /** 后续建议（占位项），最多展示 2 条 */
  suggestions?: string[];
  /** 跳转链接：流水线编排页 / 插件开发页 */
  href?: string;
  linkLabel?: string;
  /** 主操作：确认创建 / 应用修改 */
  confirm?: PipeAiOutcomeConfirm;
  /** 底部补充说明 */
  footnote?: string;
}

function triggerText(slots?: PipeAiCollectedSlots): string {
  if (!slots?.trigger) return '';
  const base =
    slots.trigger === 'pr'
      ? 'Pull Request 触发'
      : slots.trigger === 'cron'
        ? '定时触发'
        : slots.trigger === 'manual'
          ? '手动触发'
          : 'Push 触发';
  return slots.branch ? `${base} → ${slots.branch}` : base;
}

/** 流水线草稿/结果的概要行：分组、规模、触发、版本、校验 */
export function buildPipelineOutcomeMeta(input: {
  blueprint: AiPipelineBlueprint;
  slots?: PipeAiCollectedSlots;
  groupName?: string;
  mode?: 'create' | 'modify';
  baseVersion?: string;
  nextVersion?: string;
}): string[] {
  const {
    blueprint,
    slots,
    groupName,
    mode = 'create',
    baseVersion,
    nextVersion,
  } = input;
  const stages = parseStagesFromYaml(blueprint.yamlContent);
  const taskCount = stages.reduce((sum, stage) => sum + stage.jobs.length, 0);
  const langTool = [slots?.language, slots?.buildTool].filter(Boolean).join(' + ');

  return [
    groupName ? `分组 ${groupName}` : '',
    stages.length > 0 ? `${stages.length} 阶段 / ${taskCount} 任务` : '',
    langTool,
    mode === 'modify'
      ? baseVersion && nextVersion
        ? `v${baseVersion} → v${nextVersion}`
        : ''
      : triggerText(slots),
    blueprint.validationPassed ? '校验通过' : '校验有提示',
  ].filter(Boolean);
}

/** 插件草稿/结果的概要行：分类、运行环境、配置项规模、回调 */
export function buildPluginOutcomeMeta(blueprint: AiPluginBlueprint): string[] {
  const componentCount = blueprint.configComponents.length + blueprint.resultComponents.length;
  return [
    getPluginCategoryLabel(blueprint.category),
    PLUGIN_VERSION_RUNTIME_LABELS[blueprint.runtime],
    `标识 ${blueprint.identifier}`,
    componentCount > 0 ? `${componentCount} 个表单项` : '',
    blueprint.steps.length > 0 ? `${blueprint.steps.length} 个执行步骤` : '',
    blueprint.callbackEnabled ? '回调解析已开启' : '',
  ].filter(Boolean);
}

export function PipeAiOutcomeCard({
  kindLabel,
  title,
  tone = 'draft',
  badge,
  summary,
  meta = [],
  changes = [],
  warning,
  suggestions = [],
  href,
  linkLabel = '查看详情',
  confirm,
  footnote,
}: PipeAiOutcomeCardProps) {
  const visibleChanges = changes.slice(0, 3);
  const restChangeCount = changes.length - visibleChanges.length;
  const visibleSuggestions = suggestions.slice(0, 2);

  return (
    <div className={`pipe-ai-outcome pipe-ai-outcome--${tone}`}>
      <div className="pipe-ai-outcome__head">
        <span className="pipe-ai-outcome__dot" aria-hidden />
        <span className="pipe-ai-outcome__kind">{kindLabel}</span>
        <span className="pipe-ai-outcome__title" title={title}>
          {title}
        </span>
        {badge ? <span className="pipe-ai-outcome__badge">{badge}</span> : null}
      </div>

      {summary ? <p className="pipe-ai-outcome__summary">{summary}</p> : null}
      {meta.length > 0 ? <p className="pipe-ai-outcome__meta">{meta.join(' · ')}</p> : null}

      {visibleChanges.length > 0 ? (
        <p className="pipe-ai-outcome__meta pipe-ai-outcome__meta--changes">
          本次变更 {changes.length} 项：{visibleChanges.join('；')}
          {restChangeCount > 0 ? ` 等 ${restChangeCount} 项` : ''}
        </p>
      ) : null}

      {warning ? <p className="pipe-ai-outcome__warning">{warning}</p> : null}
      {visibleSuggestions.length > 0 ? (
        <p className="pipe-ai-outcome__suggest">建议：{visibleSuggestions.join('；')}</p>
      ) : null}

      {(confirm || href) && (
        <div className="pipe-ai-outcome__foot">
          {confirm ? (
            <Button
              type="primary"
              size="small"
              icon={<CheckOutlined />}
              disabled={confirm.disabled}
              onClick={confirm.onConfirm}
              className="pipe-ai-outcome__confirm"
            >
              {confirm.label}
            </Button>
          ) : (
            <span />
          )}
          {href ? (
            <a
              className="pipe-ai-outcome__link"
              href={href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {linkLabel}
              <ArrowRightOutlined />
            </a>
          ) : null}
        </div>
      )}

      {footnote ? <p className="pipe-ai-outcome__footnote">{footnote}</p> : null}
    </div>
  );
}
