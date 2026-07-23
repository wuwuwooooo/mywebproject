interface PipeAiCreateLocationFooterProps {
  location: string;
  linkLabel: string;
  /** 外链跳转；与 onLinkClick 二选一 */
  href?: string;
  /** 页内跳转（如回到编排工作台） */
  onLinkClick?: () => void;
}

export function PipeAiCreateLocationFooter({
  location,
  linkLabel,
  href,
  onLinkClick,
}: PipeAiCreateLocationFooterProps) {
  return (
    <div className="pipe-ai-create__location">
      <p className="pipe-ai-create__location-text">
        已保存至 <span className="pipe-ai-create__location-path">{location}</span>
        ，可继续编辑配置。
      </p>
      {onLinkClick ? (
        <button type="button" className="pipe-ai-create__link" onClick={onLinkClick}>
          {linkLabel}
        </button>
      ) : (
        <a
          href={href ?? '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="pipe-ai-create__link"
        >
          {linkLabel}
        </a>
      )}
    </div>
  );
}
