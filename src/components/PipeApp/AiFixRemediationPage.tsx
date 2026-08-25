import { useEffect, useMemo, useState } from 'react';
import { Button, Progress, Tag } from 'antd';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleFilled,
  CheckCircleTwoTone,
  CloseCircleOutlined,
  LoadingOutlined,
  RobotOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import {
  buildPipelineRunProgressItems,
  simulatePipelineRunAsync,
  type PipelineRunProgressItem,
} from '../../utils/aiPipelineRunSimulator';
import {
  consumePendingFixRequest,
  type AiFixRequest,
} from '../../utils/aiFixBridge';
import '../../styles/aiFix.css';

type Phase = 'applying' | 'applied' | 'rerunning' | 'done' | 'empty';

interface AiFixRemediationPageProps {
  /** 返回流水线列表/运行页 */
  onBack: () => void;
}

function statusIcon(status: PipelineRunProgressItem['status']) {
  if (status === 'success') return <CheckCircleFilled className="ai-fix-rerun__ok" />;
  if (status === 'failed') return <CloseCircleOutlined className="ai-fix-rerun__fail" />;
  if (status === 'running') return <LoadingOutlined className="ai-fix-rerun__running" />;
  return <span className="ai-fix-rerun__pending">○</span>;
}

export function AiFixRemediationPage({ onBack }: AiFixRemediationPageProps) {
  // 仅在挂载时消费一次跨页面修复请求
  const request = useMemo<AiFixRequest | null>(() => consumePendingFixRequest(), []);
  const [phase, setPhase] = useState<Phase>(request ? 'applying' : 'empty');
  const [applyProgress, setApplyProgress] = useState(0);
  const [rerunItems, setRerunItems] = useState<PipelineRunProgressItem[]>([]);
  const [rerunResult, setRerunResult] =
    useState<Awaited<ReturnType<typeof simulatePipelineRunAsync>> | null>(null);

  const pipeline = request?.pipeline;
  const fixPlan = request?.fixPlan;

  // 阶段一：按知识库建议调整配置（动画进度）
  useEffect(() => {
    if (phase !== 'applying') return;
    const timer = setInterval(() => {
      setApplyProgress((prev) => {
        const next = prev + 12;
        if (next >= 100) {
          clearInterval(timer);
          setTimeout(() => setPhase('applied'), 250);
          return 100;
        }
        return next;
      });
    }, 120);
    return () => clearInterval(timer);
  }, [phase]);

  const handleRerun = async () => {
    if (!pipeline) return;
    setPhase('rerunning');
    setRerunItems(buildPipelineRunProgressItems(pipeline));
    const result = await simulatePipelineRunAsync(pipeline, undefined, (items) => {
      setRerunItems(items.map((item) => ({ ...item })));
    }, { forceOutcome: 'success' });
    setRerunResult(result);
    setPhase('done');
  };

  if (phase === 'empty' || !request || !pipeline || !fixPlan) {
    return (
      <div className="ai-fix-page ai-fix-page--empty">
        <RobotOutlined className="ai-fix-page__empty-icon" />
        <p className="ai-fix-page__empty-text">暂无待修复的流水线。</p>
        <Button type="primary" icon={<ArrowLeftOutlined />} onClick={onBack}>
          返回流水线
        </Button>
      </div>
    );
  }

  return (
    <div className="ai-fix-page">
      <div className="ai-fix-page__header">
        <RobotOutlined className="ai-fix-page__header-icon" />
        <div>
          <div className="ai-fix-page__header-title">Pipe AI · 智能修复</div>
          <div className="ai-fix-page__header-sub">
            正在为「{pipeline.name}」应用知识库修复建议
          </div>
        </div>
        <Tag color="blue" className="ai-fix-page__header-tag">
          知识库驱动
        </Tag>
      </div>

      <div className="ai-fix-page__chat">
        <div className="ai-fix-bubble ai-fix-bubble--ai">
          <RobotOutlined className="ai-fix-bubble__avatar" />
          <div className="ai-fix-bubble__content">
            <p>
              我已读取知识库《{fixPlan.title.replace(/ ·.*/, '')}》的修复建议，正在为你调整流水线「
              {pipeline.name}」的配置：
            </p>
          </div>
        </div>

        {/* 阶段一：应用配置调整 */}
        <div className="ai-fix-apply">
          <div className="ai-fix-apply__progress">
            <Progress
              percent={applyProgress}
              size="small"
              status={phase === 'applying' ? 'active' : 'success'}
            />
            <span className="ai-fix-apply__status">
              {phase === 'applying' ? '正在按建议调整配置…' : '配置已调整完成'}
            </span>
          </div>

          <ul className="ai-fix-apply__list">
            {fixPlan.changes.map((change, index) => {
              const applied = applyProgress >= ((index + 1) / fixPlan.changes.length) * 100;
              return (
                <li
                  key={change.field}
                  className={`ai-fix-apply__item${applied ? ' ai-fix-apply__item--done' : ''}`}
                >
                  {applied ? (
                    <CheckCircleTwoTone twoToneColor="#52c41a" className="ai-fix-apply__check" />
                  ) : (
                    <LoadingOutlined className="ai-fix-apply__loading" />
                  )}
                  <div className="ai-fix-apply__item-body">
                    <div className="ai-fix-apply__field">{change.field}</div>
                    <div className="ai-fix-apply__delta">
                      <span className="ai-fix-apply__before">{change.before}</span>
                      <ArrowRightOutlined className="ai-fix-apply__arrow" />
                      <span className="ai-fix-apply__after">{change.after}</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* 阶段二：询问是否重新运行 */}
        {phase === 'applied' && (
          <div className="ai-fix-ask">
            <div className="ai-fix-ask__icon">
              <ThunderboltOutlined />
            </div>
            <div className="ai-fix-ask__text">
              已按修复建议完成配置调整。是否需要重新运行流水线？
            </div>
            <div className="ai-fix-ask__actions">
              <Button onClick={onBack}>暂不运行</Button>
              <Button type="primary" icon={<ThunderboltOutlined />} onClick={handleRerun}>
                重新运行流水线
              </Button>
            </div>
          </div>
        )}

        {/* 阶段三：重新运行进度 */}
        {phase === 'rerunning' && (
          <div className="ai-fix-rerun">
            <div className="ai-fix-rerun__title">
              <LoadingOutlined /> 正在重新运行「{pipeline.name}」…
            </div>
            <ul className="ai-fix-rerun__list">
              {rerunItems.map((item) => (
                <li key={`${item.stageName}-${item.jobName}`} className="ai-fix-rerun__item">
                  {statusIcon(item.status)}
                  <span className="ai-fix-rerun__stage">{item.stageName}</span>
                  <span className="ai-fix-rerun__job">{item.jobName}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 阶段四：运行成功 */}
        {phase === 'done' && rerunResult && (
          <div className="ai-fix-done">
            <div className="ai-fix-done__head">
              <CheckCircleFilled className="ai-fix-done__icon" />
              <div>
                <div className="ai-fix-done__title">
                  运行成功 · #{rerunResult.runNumber}
                </div>
                <div className="ai-fix-done__sub">
                  耗时 {rerunResult.duration} · 触发人 {rerunResult.triggeredBy}
                </div>
              </div>
            </div>

            <div className="ai-fix-done__summary">
              <span>流水线：{rerunResult.pipelineName}</span>
              <span>制品：{rerunResult.artifacts.length} 个</span>
              <span>分支：{rerunResult.sourceBranch}</span>
            </div>

            <div className="ai-fix-done__actions">
              <Button type="primary" icon={<ArrowLeftOutlined />} onClick={onBack}>
                返回流水线
              </Button>
              <Button
                type="link"
                href={rerunResult.runDetailUrl}
                target="_blank"
              >
                查看运行详情
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
