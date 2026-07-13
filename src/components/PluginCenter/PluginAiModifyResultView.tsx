import { buildAiModifyPreviewMarkdown } from '../../utils/aiCreatePreviewReport';
import type { AiModifyDiffReport } from '../../utils/aiModifyDiffReport';
import type { AiPluginBlueprint } from '../../utils/aiPluginGenerator';
import { PluginAiMarkdownView } from './PluginAiMarkdownView';

interface PluginAiModifyResultViewProps {
  report: AiModifyDiffReport;
  blueprint: AiPluginBlueprint;
}

export function PluginAiModifyResultView({ report, blueprint }: PluginAiModifyResultViewProps) {
  const markdown = buildAiModifyPreviewMarkdown(blueprint, report);

  return (
    <div className="plugin-ai-modify">
      <div className="plugin-ai-preview">
        <PluginAiMarkdownView markdown={markdown} />
      </div>
      <p className="plugin-ai-modify__footer-hint">以上修改已同步至插件开发页配置</p>
    </div>
  );
}
