interface PipeAiCreateLocationFooterProps {
  location: string;
  linkLabel: string;
  href: string;
}

export function PipeAiCreateLocationFooter({
  location,
  linkLabel,
  href,
}: PipeAiCreateLocationFooterProps) {
  return (
    <div className="pipe-ai-create__location">
      <p className="pipe-ai-create__location-text">
        已保存至 <span className="pipe-ai-create__location-path">{location}</span>
        ，可继续编辑配置。
      </p>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="pipe-ai-create__link"
      >
        {linkLabel}
      </a>
    </div>
  );
}
