import { getPipelineTagColor, type PipelineTag } from '../../data/mockPipelineTags';
import '../../styles/tagManagement.css';

interface PipelineTagChipProps {
  tag: PipelineTag;
  /** 紧凑态：列表里成片出现时用，高 18px、字 11px */
  size?: 'default' | 'compact';
  /** 是否为当前生效的筛选项（筛选器回显用，底色调深一档） */
  active?: boolean;
  onClick?: () => void;
}

/**
 * 标签胶囊：浅底 + 深字，无描边。
 *
 * 列表里一屏会出现十几枚，因此不给阴影、不给描边、不放大字号——
 * 靠色相区分语义，靠形态统一保证不抢「状态」与「源」两列的注意力。
 *
 * 胶囊**不表达启用状态**：状态是标签管理列表里「状态」列的事，
 * 而流水线列表上的胶囊只是这条流水线的属性。在胶囊上再标一次停用，
 * 会让一处信息在两处重复，且让人误以为流水线本身出了问题。
 */
export function PipelineTagChip({ tag, size = 'default', active, onClick }: PipelineTagChipProps) {
  const color = getPipelineTagColor(tag.color);

  return (
    <span
      className={`pipeline-tag-chip pipeline-tag-chip--${size}${active ? ' is-active' : ''}${
        onClick ? ' is-clickable' : ''
      }`}
      style={{ background: color.bg, color: color.text }}
      title={tag.description || tag.name}
      onClick={
        onClick
          ? (event) => {
              event.stopPropagation();
              onClick();
            }
          : undefined
      }
    >
      {tag.name}
    </span>
  );
}
