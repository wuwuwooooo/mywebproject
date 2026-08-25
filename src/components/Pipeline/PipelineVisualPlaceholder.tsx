import { Button } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import {
  DEMO_PIPELINE_SOURCES,
  PIPELINE_SOURCE_KIND_META,
} from '../../data/mockPipelineSources';

interface PipelineVisualPlaceholderProps {
  /** 点击源节点触发，在右侧打开「编辑源信息」Drawer */
  onOpenSourceDrawer?: () => void;
}

/**
 * 流程编排 Tab 的可视化画布占位
 * - 左侧：源节点（点击 → onOpenSourceDrawer）
 * - 中间：阶段与任务（占位）
 * 仅用于演示源配置入口位置
 */
export function PipelineVisualPlaceholder({ onOpenSourceDrawer }: PipelineVisualPlaceholderProps) {
  const sources = DEMO_PIPELINE_SOURCES;

  return (
    <div className="pipeline-visual-placeholder">
      <div className="pipeline-visual-placeholder__canvas">
        {/* 左侧源节点 */}
        <aside className="pipeline-visual-placeholder__sources">
          <div className="pipeline-visual-placeholder__source-stage">
            <div className="pipeline-visual-placeholder__source-stage-header">
              <span className="pipeline-visual-placeholder__source-stage-name">源</span>
              <span className="pipeline-visual-placeholder__source-stage-meta">
                {sources.length} 个代码源
              </span>
              <button type="button" className="pipeline-visual-placeholder__stage-add">
                <PlusOutlined />
              </button>
            </div>

            <div className="pipeline-visual-placeholder__source-list">
              {sources.map((src) => {
                const meta = PIPELINE_SOURCE_KIND_META[src.kind];
                return (
                  <button
                    key={src.id}
                    type="button"
                    className="pipeline-visual-placeholder__source-card"
                    onClick={onOpenSourceDrawer}
                  >
                    <div
                      className="pipeline-visual-placeholder__source-icon"
                      style={{ background: meta.color }}
                    >
                      {meta.shortName}
                    </div>
                    <div className="pipeline-visual-placeholder__source-info">
                      <div className="pipeline-visual-placeholder__source-name">
                        {src.displayName}
                      </div>
                      <div className="pipeline-visual-placeholder__source-tags">
                        {src.defaultBranch && (
                          <span className="pipeline-visual-placeholder__source-branch">
                            <span className="pipeline-visual-placeholder__branch-icon">⎇</span>
                            {src.defaultBranch}
                            <span className="pipeline-visual-placeholder__branch-default">默认</span>
                          </span>
                        )}
                      </div>
                      <div className="pipeline-visual-placeholder__source-workspace">
                        <span className="pipeline-visual-placeholder__workspace-icon">⊟</span>
                        <span className="pipeline-visual-placeholder__workspace-name">
                          {src.workspaceId}
                        </span>
                        <span className="pipeline-visual-placeholder__workspace-tag">工作区</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <Button type="dashed" block className="pipeline-visual-placeholder__add-source">
              + 添加源
            </Button>
          </div>
        </aside>

        {/* 中间阶段与任务 */}
        <div className="pipeline-visual-placeholder__graph">
          <div className="pipeline-visual-placeholder__stage">
            <div className="pipeline-visual-placeholder__stage-card">
              <div className="pipeline-visual-placeholder__stage-card-header">
                <span className="pipeline-visual-placeholder__stage-card-name">未命名</span>
                <span className="pipeline-visual-placeholder__stage-card-meta">1 个任务</span>
                <span className="pipeline-visual-placeholder__stage-card-actions">
                  <span>✏️</span>
                  <span>🗑️</span>
                </span>
                <button type="button" className="pipeline-visual-placeholder__stage-add">
                  <PlusOutlined />
                </button>
              </div>
              <div className="pipeline-visual-placeholder__stage-card-job">Maven构建</div>
            </div>
          </div>
          <div className="pipeline-visual-placeholder__connector">→</div>
          <div className="pipeline-visual-placeholder__stage">
            <button type="button" className="pipeline-visual-placeholder__stage-card-empty">
              + 新建阶段
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}