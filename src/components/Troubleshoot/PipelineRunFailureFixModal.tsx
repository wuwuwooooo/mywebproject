import { Button, Modal, Tag } from 'antd';
import {
  ArrowRightOutlined,
  BookOutlined,
  CheckCircleTwoTone,
  CloseCircleOutlined,
  RobotOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import type { AiTroubleshootAnalysis } from '../../utils/aiPipelineRunTroubleshooter';
import type { AiFixPlan } from '../../utils/aiFixBridge';
import { AiTroubleshootAnalysisView } from './AiTroubleshootAnalysisView';
import '../../styles/aiFix.css';

interface PipelineRunFailureFixModalProps {
  open: boolean;
  pipeline: PipelineItem;
  analysis: AiTroubleshootAnalysis;
  fixPlan: AiFixPlan;
  onCancel: () => void;
  /** 点击「帮我修复」：跳转到 Pipe AI 页面按建议调整配置 */
  onFix: () => void;
}

export function PipelineRunFailureFixModal({
  open,
  pipeline,
  analysis,
  fixPlan,
  onCancel,
  onFix,
}: PipelineRunFailureFixModalProps) {
  return (
    <Modal
      open={open}
      onCancel={onCancel}
      width={780}
      destroyOnClose
      className="ai-fix-modal"
      title={
        <div className="ai-fix-modal__title">
          <CloseCircleOutlined className="ai-fix-modal__title-icon" />
          <span>AI 智能排错 · 流水线运行失败</span>
        </div>
      }
      footer={
        <div className="ai-fix-modal__footer">
          <Button onClick={onCancel}>稍后处理</Button>
          <Button type="primary" icon={<RobotOutlined />} onClick={onFix}>
            帮我修复
          </Button>
        </div>
      }
    >
      <div className="ai-fix-modal__body">
        <AiTroubleshootAnalysisView analysis={analysis} variant="full" />

        <div className="ai-fix-suggestion">
          <div className="ai-fix-suggestion__head">
            <BookOutlined className="ai-fix-suggestion__head-icon" />
            <span className="ai-fix-suggestion__head-title">知识库修复建议</span>
            <Tag color="blue" className="ai-fix-suggestion__tag">
              已匹配知识库
            </Tag>
            {analysis.verifiedBySme && (
              <span className="ai-fix-suggestion__sme">
                <SafetyCertificateOutlined /> 专家认证
              </span>
            )}
          </div>

          <p className="ai-fix-suggestion__summary">{fixPlan.summary}</p>

          <ol className="ai-fix-suggestion__list">
            {fixPlan.changes.map((change, index) => (
              <li key={change.field} className="ai-fix-suggestion__item">
                <span className="ai-fix-suggestion__step">{index + 1}</span>
                <div className="ai-fix-suggestion__item-body">
                  <div className="ai-fix-suggestion__field">{change.field}</div>
                  <div className="ai-fix-suggestion__delta">
                    <span className="ai-fix-suggestion__before">{change.before}</span>
                    <ArrowRightOutlined className="ai-fix-suggestion__arrow" />
                    <span className="ai-fix-suggestion__after">{change.after}</span>
                  </div>
                  <div className="ai-fix-suggestion__reason">
                    <CheckCircleTwoTone twoToneColor="#52c41a" /> {change.reason}
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <div className="ai-fix-suggestion__hint">
            点击下方「帮我修复」，Pipe AI 将按以上建议自动调整「{pipeline.name}」的流水线配置。
          </div>
        </div>
      </div>
    </Modal>
  );
}
