import { buildAiCreatePreviewMarkdown } from '../../utils/aiCreatePreviewReport';
import type { AiPluginBlueprint } from '../../utils/aiPluginGenerator';
import { PluginAiMarkdownView } from './PluginAiMarkdownView';

interface PluginAiCreatePreviewViewProps {
  blueprint: AiPluginBlueprint;
  footerHint?: string;
  showFooter?: boolean;
}

export function PluginAiCreatePreviewView({
  blueprint,
  footerHint = '配置已同步至开发页，可返回各配置页继续微调。',
  showFooter = true,
}: PluginAiCreatePreviewViewProps) {
  const markdown = buildAiCreatePreviewMarkdown(blueprint);

  return (
    <div className="plugin-ai-preview">
      <PluginAiMarkdownView markdown={markdown} />
      {showFooter && (
        <p className="plugin-ai-preview__footer-hint">{footerHint}</p>
      )}
    </div>
  );
}
