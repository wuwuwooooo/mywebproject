import { Alert } from 'antd';
import { BulbOutlined } from '@ant-design/icons';
import type { AiPipelineBlueprint } from '../../utils/aiPipelineGenerator';
import { parseStagesFromYaml } from '../../utils/pipelineYamlUtils';
import { PipelineGraphPreview } from './PipelineGraphPreview';
import { PipelineYamlDiffPreview } from './PipelineYamlDiffPreview';

interface PipelineAiCreatePreviewViewProps {
  blueprint: AiPipelineBlueprint;
  /** 修改前 YAML，传入后高亮新增/修改行 */
  baseYaml?: string;
  footerHint?: string;
  showFooter?: boolean;
}

export function PipelineAiCreatePreviewView({
  blueprint,
  baseYaml,
  footerHint = '配置已同步至编排页，可返回继续编辑 YAML。',
  showFooter = true,
}: PipelineAiCreatePreviewViewProps) {
  const stages = parseStagesFromYaml(blueprint.yamlContent);
  const stageCount = stages.length;
  const taskCount = stages.reduce((sum, stage) => sum + stage.jobs.length, 0);

  return (
    <div className="pipeline-ai-preview">
      {!blueprint.validationPassed && (
        <Alert
          type="warning"
          showIcon
          className="pipeline-ai-preview__alert"
          message="生成结果存在校验提示，可在编排页继续调整"
        />
      )}

      {stageCount > 0 && (
        <section className="pipeline-ai-preview__section">
          <h4 className="pipeline-ai-preview__section-title">
            任务预览
            <span className="pipeline-ai-preview__section-meta">
              {stageCount} 个阶段 · {taskCount} 个任务
            </span>
          </h4>
          <PipelineGraphPreview
            stages={stages}
            className="pipeline-preview--embedded"
            emptyText="暂无编排任务"
          />
        </section>
      )}

      <section className="pipeline-ai-preview__section">
        <h4 className="pipeline-ai-preview__section-title">
          YAML 预览
          {baseYaml ? <span className="pipeline-ai-preview__section-meta">已高亮变更行</span> : null}
        </h4>
        <div className="pipeline-ai-preview__yaml">
          <PipelineYamlDiffPreview
            baseYaml={baseYaml}
            yamlContent={blueprint.yamlContent}
            expanded
          />
        </div>
      </section>

      {blueprint.suggestions.length > 0 && (
        <div className="pipeline-ai-preview__tips">
          <BulbOutlined />
          <span>{blueprint.suggestions.join('；')}</span>
        </div>
      )}

      {showFooter && (
        <p className="pipeline-ai-preview__footer-hint">{footerHint}</p>
      )}
    </div>
  );
}
