import { PipeDrawer } from '../Shared/PipeDrawer';
import type { KnowledgeVersion } from '../../data/pipelineKnowledgeStore';

interface KnowledgeVersionSnapshotDrawerProps {
  version: KnowledgeVersion | null;
  onClose: () => void;
}

/**
 * 知识版本快照抽屉（宽 680，详情档位）—— 只读。
 *
 * 承载力口径变更（2026-12-10）：原来用弹窗（640）承载"看某一版当时的内容"。
 * 按判定树，这是「查看某个历史版本当时的内容（只读）」→ 详情档抽屉，
 * 与「运行使用的配置版本」同一形态（PipelineRunHistoryTable 的配置抽屉），
 * 全站"看版本内容"只有一种承载。
 */
export function KnowledgeVersionSnapshotDrawer({
  version,
  onClose,
}: KnowledgeVersionSnapshotDrawerProps) {
  if (!version) return null;

  const { snapshot } = version;

  return (
    <PipeDrawer
      open={Boolean(version)}
      onClose={onClose}
      title={`v${version.versionNumber} 知识快照`}
      tier="detail"
    >
      <div className="kn-version-meta">
        <span>修改人：{version.modifiedBy}</span>
        <span style={{ marginLeft: 16 }}>时间：{version.modifiedAt}</span>
        <span style={{ marginLeft: 16 }}>操作：{version.action}</span>
      </div>

      <div className="kn-version-blocks">
        <div className="kn-version-block">
          <div className="kn-version-block__label">场景</div>
          <div className="kn-version-block__content">{snapshot.scenarioLabel}</div>
        </div>

        {snapshot.pluginIdentifier && (
          <div className="kn-version-block">
            <div className="kn-version-block__label">类型</div>
            <div className="kn-version-block__content">{snapshot.pluginIdentifier}</div>
          </div>
        )}

        <div className="kn-version-block">
          <div className="kn-version-block__label">问题描述</div>
          <div className="kn-version-block__content">{snapshot.oneLineDiagnosis}</div>
        </div>

        <div className="kn-version-block">
          <div className="kn-version-block__label">根因分析</div>
          <div className="kn-version-block__content">{snapshot.rootCause}</div>
        </div>

        <div className="kn-version-block">
          <div className="kn-version-block__label">解决方案</div>
          <div className="kn-version-block__content">{snapshot.fixGuide}</div>
        </div>
      </div>
    </PipeDrawer>
  );
}
