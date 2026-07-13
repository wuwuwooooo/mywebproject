import { useMemo } from 'react';
import { highlightYamlLine } from '../../utils/pipelineYamlHighlight';
import {
  computeYamlLineDiff,
  type YamlLineDiffKind,
} from '../../utils/pipelineYamlDiff';

interface PipelineYamlDiffPreviewProps {
  baseYaml?: string;
  yamlContent: string;
  expanded: boolean;
  previewMaxLines?: number;
}

function buildPreviewText(yaml: string, expanded: boolean, maxLines: number): string {
  if (expanded) return yaml;
  const lines = yaml.split('\n');
  if (lines.length <= maxLines) return yaml;
  return `${lines.slice(0, maxLines).join('\n')}\n# … 共 ${lines.length} 行`;
}

export function PipelineYamlDiffPreview({
  baseYaml,
  yamlContent,
  expanded,
  previewMaxLines = 30,
}: PipelineYamlDiffPreviewProps) {
  const diffResult = useMemo(() => {
    if (!baseYaml) return null;
    return computeYamlLineDiff(baseYaml, yamlContent);
  }, [baseYaml, yamlContent]);

  const displayText = useMemo(
    () => buildPreviewText(yamlContent, expanded, previewMaxLines),
    [yamlContent, expanded, previewMaxLines],
  );

  const displayLines = displayText.split('\n');
  const kindMap = useMemo(() => {
    if (!diffResult) return null;
    return new Map(diffResult.lines.map((line) => [line.lineNumber, line.kind]));
  }, [diffResult]);

  const showDiff = Boolean(baseYaml && diffResult && (diffResult.stats.added > 0 || diffResult.stats.modified > 0));

  return (
    <div
      className={`pipeline-ai-panel__code pipeline-ai-panel__code--diff${
        expanded ? ' pipeline-ai-panel__code--diff-full' : ''
      }`}
    >
      {showDiff && (
        <div className="pipeline-ai-panel__diff-legend">
          <span className="pipeline-ai-panel__diff-legend-item pipeline-ai-panel__diff-legend-item--added">
            + 新增
          </span>
          <span className="pipeline-ai-panel__diff-legend-item pipeline-ai-panel__diff-legend-item--modified">
            ~ 修改
          </span>
          {diffResult && (
            <span className="pipeline-ai-panel__diff-legend-stats">
              {diffResult.stats.added > 0 && `新增 ${diffResult.stats.added} 行`}
              {diffResult.stats.added > 0 && diffResult.stats.modified > 0 && ' · '}
              {diffResult.stats.modified > 0 && `修改 ${diffResult.stats.modified} 行`}
            </span>
          )}
        </div>
      )}
      <div className="pipeline-ai-panel__diff-body">
        {displayLines.map((line, index) => {
          const lineNumber = index + 1;
          const kind: YamlLineDiffKind = kindMap?.get(lineNumber) ?? 'unchanged';
          const isTruncatedMarker = line.startsWith('# … 共 ');
          const lineKind = showDiff && !isTruncatedMarker ? kind : 'unchanged';

          return (
            <div
              key={`${lineNumber}-${line}`}
              className={`pipeline-ai-panel__diff-line${
                lineKind === 'added'
                  ? ' pipeline-ai-panel__diff-line--added'
                  : lineKind === 'modified'
                    ? ' pipeline-ai-panel__diff-line--modified'
                    : ''
              }`}
            >
              <span className="pipeline-ai-panel__diff-gutter">{lineNumber}</span>
              <code
                className="pipeline-ai-panel__diff-content"
                dangerouslySetInnerHTML={{ __html: highlightYamlLine(line) }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
