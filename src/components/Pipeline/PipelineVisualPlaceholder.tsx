export function PipelineVisualPlaceholder() {
  return (
    <div className="pipeline-visual-placeholder">
      <div className="pipeline-visual-placeholder__canvas">
        <div className="pipeline-visual-placeholder__hint">
          图形可视化编排
          <p>通过拖拽插件编排流水线阶段与任务。可与 YAML 方式自由切换。</p>
        </div>
        <div className="pipeline-visual-placeholder__demo">
          <div className="pipeline-visual-placeholder__stage">
            <div className="pipeline-visual-placeholder__stage-title">阶段 1</div>
            <div className="pipeline-visual-placeholder__job">Maven 构建</div>
            <div className="pipeline-visual-placeholder__job">单元测试</div>
          </div>
          <div className="pipeline-visual-placeholder__connector">→</div>
          <div className="pipeline-visual-placeholder__stage">
            <div className="pipeline-visual-placeholder__stage-title">阶段 2</div>
            <div className="pipeline-visual-placeholder__job">Docker 构建</div>
          </div>
        </div>
      </div>
    </div>
  );
}
