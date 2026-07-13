import { Alert } from 'antd';
import { PipelineYamlDiffPreview } from './PipelineYamlDiffPreview';

interface PipelineAiModifyResultViewProps {
  summary: string;
  yamlContent: string;
  baseYaml?: string;
  changes: string[];
  validationWarnings?: number;
}

export function PipelineAiModifyResultView({
  summary,
  yamlContent,
  baseYaml,
  changes,
  validationWarnings = 0,
}: PipelineAiModifyResultViewProps) {
  return (
    <div className="pipeline-ai-modify">
      {summary && <p className="pipeline-ai-modify__summary">{summary}</p>}

      {validationWarnings > 0 && (
        <Alert
          type="warning"
          showIcon
          className="pipeline-ai-preview__alert"
          message={`存在 ${validationWarnings} 处校验提示，可在编排页继续调整`}
        />
      )}

      <section className="pipeline-ai-preview__section">
        <h4 className="pipeline-ai-preview__section-title">YAML 预览</h4>
        <div className="pipeline-ai-preview__yaml">
          <PipelineYamlDiffPreview
            baseYaml={baseYaml}
            yamlContent={yamlContent}
            expanded
          />
        </div>
      </section>

      {changes.length > 0 && (
        <section className="plugin-ai-modify__annotations">
          <h5 className="plugin-ai-modify__section-title">本次变更</h5>
          <ul className="plugin-ai-modify__change-list">
            {changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </section>
      )}

      <p className="plugin-ai-modify__footer-hint">以上修改已同步至 YAML 编排页</p>
    </div>
  );
}
