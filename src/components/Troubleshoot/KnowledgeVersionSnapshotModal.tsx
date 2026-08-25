import { Modal } from 'antd';
import type { KnowledgeVersion } from '../../data/pipelineKnowledgeStore';

interface KnowledgeVersionSnapshotModalProps {
  version: KnowledgeVersion | null;
  onClose: () => void;
}

/** 0904迭代：知识版本快照弹窗（只读） */
export function KnowledgeVersionSnapshotModal({
  version,
  onClose,
}: KnowledgeVersionSnapshotModalProps) {
  if (!version) return null;

  const { snapshot } = version;

  return (
    <Modal
      title={`v${version.versionNumber} 知识快照`}
      open={Boolean(version)}
      onCancel={onClose}
      footer={null}
      width={640}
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
    </Modal>
  );
}
