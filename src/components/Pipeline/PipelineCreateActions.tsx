import { Button, Dropdown, Space } from 'antd';
import { DownOutlined, PlusOutlined } from '@ant-design/icons';
import { AiSparkIcon } from '../Shared/AiSparkIcon';
import {
  PIPELINE_CREATE_ENTRY_LABELS,
  primaryCreateButtonLabel,
  resolvePipelineCreateEntry,
  type PipelineCreateKind,
} from '../../data/pipelineCreatePolicy';

interface PipelineCreateActionsProps {
  /** 企业允许的创建方式（通用配置 → 流水线创建策略） */
  allowedKinds: PipelineCreateKind[];
  /** AI 创建：不受创建策略约束，始终可用 */
  onAiCreate: () => void;
  onCreateBlank: () => void;
  onOpenTemplate: () => void;
  onOpenImport: () => void;
}

/**
 * 流水线创建入口（页头右上角那一组）。
 *
 * 流水线列表页与仓库级流水线页共用这一份，两处形态天然一致，
 * 不会出现「一边改了策略没同步到另一边」。
 *
 * 形态由 `resolvePipelineCreateEntry` 决定，按可用方式的数量分三种：
 *   1. 空白新建可用（无论还有没有别的）
 *      → [新建流水线][▾]，文字点击进空白编排，箭头展开其余方式；
 *   2. 「新建空白」被关、只剩模板与导入里的一种或两种
 *      → 主按钮写「创建流水线」，**点击直接进首选方式**（模板优先于导入），
 *        只在还有第二种时才挂下箭；只有一种可用时就是一个光按钮，没有下拉可点；
 *   3. 一种都不可用 → 整块不渲染（策略至少保留一种，正常不会走到这里）。
 *
 * 「AI 创建流水线」不受创建策略约束：它是同一条空白路径加上 AI 辅助，
 * 策略管的是「从哪儿起手」，不管起手之后怎么填。
 */
export function PipelineCreateActions({
  allowedKinds,
  onAiCreate,
  onCreateBlank,
  onOpenTemplate,
  onOpenImport,
}: PipelineCreateActionsProps) {
  const { primaryKind, secondaryKinds } = resolvePipelineCreateEntry(allowedKinds);

  /** 每种方式点下去落到哪个动作 */
  const runKind = (kind: PipelineCreateKind) => {
    if (kind === 'blank') onCreateBlank();
    else if (kind === 'template') onOpenTemplate();
    else onOpenImport();
  };

  if (!primaryKind) return null;

  const primaryButton = (
    <Button
      type="primary"
      icon={<PlusOutlined />}
      aria-label={PIPELINE_CREATE_ENTRY_LABELS[primaryKind]}
      onClick={() => runKind(primaryKind)}
    >
      <span className="pipeline__create-text">{primaryCreateButtonLabel(primaryKind)}</span>
    </Button>
  );

  const secondaryMenu = secondaryKinds.length > 0 && (
    <Dropdown
      menu={{
        items: secondaryKinds.map((kind) => ({
          key: kind,
          label: PIPELINE_CREATE_ENTRY_LABELS[kind],
          onClick: () => runKind(kind),
        })),
      }}
      placement="bottomRight"
      trigger={['click']}
    >
      <Button type="primary" icon={<DownOutlined />} aria-label="其他创建方式" />
    </Dropdown>
  );

  return (
    <>
      <Button
        className="pipeline__ai-create-btn"
        icon={<AiSparkIcon size={15} />}
        aria-label="AI 创建流水线"
        onClick={onAiCreate}
      >
        <span className="pipeline__ai-create-text">AI 创建流水线</span>
      </Button>

      {/* 只有主按钮时不套 Compact：单独一个按钮要用完整的四角，套上会残留半截圆角的空壳 */}
      {secondaryMenu ? (
        <Space.Compact className="pipeline__create-group">
          {primaryButton}
          {secondaryMenu}
        </Space.Compact>
      ) : (
        primaryButton
      )}
    </>
  );
}
