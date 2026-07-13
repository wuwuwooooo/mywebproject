import { renderSimpleMarkdown } from '../../utils/simpleMarkdown';

interface PluginAiMarkdownViewProps {
  markdown: string;
  className?: string;
}

export function PluginAiMarkdownView({ markdown, className }: PluginAiMarkdownViewProps) {
  return (
    <div className={`plugin-ai-md${className ? ` ${className}` : ''}`}>
      {renderSimpleMarkdown(markdown)}
    </div>
  );
}
