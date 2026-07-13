import { Fragment, useMemo } from 'react';
import type { PipelineStageSummary } from '../../data/mockPipelines';
import { parseStagesFromYaml } from '../../utils/pipelineYamlUtils';

interface PipelineGraphPreviewProps {
  yamlText?: string;
  stages?: PipelineStageSummary[];
  className?: string;
  emptyText?: string;
}

export function PipelineGraphPreview({
  yamlText,
  stages: stagesProp,
  className,
  emptyText = '暂无阶段数据，请检查 YAML 配置',
}: PipelineGraphPreviewProps) {
  const stages = useMemo(() => {
    if (stagesProp) return stagesProp;
    if (yamlText) return parseStagesFromYaml(yamlText);
    return [];
  }, [yamlText, stagesProp]);

  const rootClass = ['pipeline-preview', className].filter(Boolean).join(' ');

  if (stages.length === 0) {
    return (
      <div className={rootClass}>
        <div className="pipeline-preview__empty">{emptyText}</div>
      </div>
    );
  }

  return (
    <div className={rootClass}>
      <div className="pipeline-preview__flow">
        {stages.map((stage, stageIdx) => (
          <Fragment key={stage.id}>
            {stageIdx > 0 && <div className="pipeline-preview__bridge" aria-hidden />}
            <div className="pipeline-preview__stage-column">
              <div className="pipeline-preview__stage-label">{stage.name}</div>
              <div className="pipeline-preview__task-row">
                {stage.jobs.length === 0 ? (
                  <div className="pipeline-preview__empty-jobs">暂无任务</div>
                ) : (
                  stage.jobs.map((job, jobIdx) => (
                    <Fragment key={job.id}>
                      {jobIdx > 0 && <div className="pipeline-preview__line" aria-hidden />}
                      <div className="pipeline-preview__task-card">{job.name}</div>
                    </Fragment>
                  ))
                )}
              </div>
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
