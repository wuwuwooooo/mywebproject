import { useMemo, useState } from 'react';
import { Button, Input, Select, Tabs, Tag } from 'antd';
import {
  CloseCircleFilled,
  CloseOutlined,
  ColumnWidthOutlined,
  DownloadOutlined,
  FullscreenOutlined,
  ReloadOutlined,
  RobotOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import type { PipelineItem, StageRunStatus } from '../../data/mockPipelines';
import type { PipelineJobRun, PipelineRunDetail } from '../../data/mockPipelineRunDetail';
import { AiTroubleshootDevtoolPanel } from '../Troubleshoot/AiTroubleshootDevtoolPanel';
import type { PipeAiPipelineFixRequest } from '../../data/pipeAiNavigation';

interface LogLine {
  text: string;
  ai: boolean;
}

interface PipelineRunDevtoolPanelProps {
  pipeline: PipelineItem;
  runDetail: PipelineRunDetail;
  job: PipelineJobRun;
  showAiAnalysis: boolean;
  onSelectJob: (jobId: string) => void;
  onClose: () => void;
  onToggleAi: () => void;
  /** 演示：抽屉头部重试当前任务 */
  onRetry?: (label: string) => void;
  /** 点击「帮我修复」时，进入流水线编辑态 AI 助手发起修复轮 */
  onStartFixInEditor?: (request: PipeAiPipelineFixRequest) => void;
}

function stageTreeIcon(status?: StageRunStatus) {
  if (status === 'failed') {
    return <CloseCircleFilled className="pipeline-devtool-tree__icon pipeline-devtool-tree__icon--failed" />;
  }
  return null;
}

export function PipelineRunDevtoolPanel({
  pipeline,
  runDetail,
  job,
  showAiAnalysis,
  onSelectJob,
  onClose,
  onToggleAi,
  onRetry,
  onStartFixInEditor,
}: PipelineRunDevtoolPanelProps) {
  const [activeTab, setActiveTab] = useState('logs');
  const [logSearch, setLogSearch] = useState('');
  /** 0904迭代：当前选中的执行尝试 */
  const [selectedAttempt, setSelectedAttempt] = useState<number>(
    runDetail.attempts ? runDetail.attempts.length - 1 : 0,
  );

  // 0904迭代：根据选中尝试获取有效日志内容
  const effectiveLogContent = useMemo(() => {
    if (!runDetail.attempts) return job.logContent;
    const attempt = runDetail.attempts.find((a) => a.attemptIndex === selectedAttempt);
    return attempt?.logContentOverride?.[job.id] ?? job.logContent;
  }, [job.logContent, job.id, runDetail.attempts, selectedAttempt]);

  const rawLines = useMemo<LogLine[]>(
    () => effectiveLogContent.split('\n').map((text) => ({ text, ai: false })),
    [effectiveLogContent],
  );

  const filteredLines = useMemo<LogLine[]>(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return rawLines;
    return rawLines.filter((line) => line.text.toLowerCase().includes(q));
  }, [rawLines, logSearch]);

  const showAi = showAiAnalysis && job.status === 'failed';

  return (
    <div className="pipeline-devtool">
      <div className="pipeline-devtool__shell-header">
        <Tabs
          size="small"
          activeKey={activeTab}
          onChange={setActiveTab}
          className="pipeline-devtool__tabs"
          items={[
            { key: 'overview', label: '概览' },
            { key: 'detail', label: '任务详情' },
            { key: 'params', label: '参数' },
            { key: 'logs', label: '日志' },
          ]}
        />
        {onRetry && (
          <Button
            type="default"
            size="small"
            className="pipeline-devtool__retry-btn"
            onClick={() => onRetry?.(`重试任务「${job.name}」`)}
          >
            重试
          </Button>
        )}
        <Button type="text" size="small" icon={<CloseOutlined />} onClick={onClose} aria-label="关闭" />
      </div>

      <div className={`pipeline-devtool__workspace${showAi ? ' pipeline-devtool__workspace--with-ai' : ''}`}>
        {activeTab === 'logs' && (
          <aside className="pipeline-devtool-tree">
            {pipeline.stages.map((stage, index) => {
              const stageStatus = pipeline.stageRunStatuses[index];
              const stageJobs = runDetail.jobs.filter((item) => item.stageId === stage.id);
              return (
                <div key={stage.id} className="pipeline-devtool-tree__stage">
                  <div className="pipeline-devtool-tree__stage-head">
                    {stageTreeIcon(stageStatus)}
                    <span>{stage.name}</span>
                  </div>
                  <ul className="pipeline-devtool-tree__jobs">
                    {stageJobs.map((stageJob) => (
                      <li key={stageJob.id}>
                        <button
                          type="button"
                          className={`pipeline-devtool-tree__job${
                            stageJob.id === job.id ? ' pipeline-devtool-tree__job--active' : ''
                          }`}
                          onClick={() => onSelectJob(stageJob.id)}
                        >
                          {stageJob.status === 'failed' && (
                            <CloseCircleFilled className="pipeline-devtool-tree__icon pipeline-devtool-tree__icon--failed" />
                          )}
                          <span>{stageJob.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </aside>
        )}

        <div className="pipeline-devtool__center">
          {activeTab === 'logs' && (
            <>
              <div className="pipeline-devtool__meta-row">
                <span className="pipeline-devtool__meta-item">
                  状态：
                  <Tag color={job.status === 'failed' ? 'error' : 'success'} className="pipeline-devtool__meta-tag">
                    {job.status === 'failed' ? '失败' : '成功'}
                  </Tag>
                </span>
                <span className="pipeline-devtool__meta-item">任务：{job.name}</span>
                <span className="pipeline-devtool__meta-item">插件：{job.pluginId ?? '-'}</span>
                {job.agentId && <span className="pipeline-devtool__meta-item">Agent ID：{job.agentId}</span>}
              </div>

              <div className="pipeline-devtool__log-toolbar">
                {/* 0904迭代：运行历史下拉 */}
                {runDetail.attempts && runDetail.attempts.length > 1 && (
                  <Select
                    size="small"
                    value={selectedAttempt}
                    onChange={setSelectedAttempt}
                    style={{ width: 140 }}
                    options={runDetail.attempts.map((a) => ({
                      label: a.label,
                      value: a.attemptIndex,
                    }))}
                  />
                )}
                <Input
                  size="small"
                  allowClear
                  placeholder="Please input"
                  prefix={<SearchOutlined />}
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  className="pipeline-devtool__log-search"
                />
                <Button size="small" type="text" icon={<ReloadOutlined />} />
                <Button size="small" type="text" icon={<ColumnWidthOutlined />} />
                <Button size="small" type="text" icon={<DownloadOutlined />} />
                <Button size="small" type="text" icon={<FullscreenOutlined />} />
              </div>

              <pre className="pipeline-devtool__log-viewer">
                {filteredLines.map((line, index) => (
                  <div
                    key={`${index}-${line.text}`}
                    className={`pipeline-devtool__log-line${
                      !line.ai && /\[ERROR\]|error:|FAILED|Agent离线/i.test(line.text)
                        ? ' pipeline-devtool__log-line--error'
                        : ''
                    }${line.ai ? ' pipeline-devtool__log-line--ai' : ''}`}
                  >
                    <span className="pipeline-devtool__log-num">{index + 1}</span>
                    <span className="pipeline-devtool__log-text">{line.text || ' '}</span>
                  </div>
                ))}

                {job.status === 'failed' && (
                  <div className="pipeline-devtool__log-line pipeline-devtool__log-line--ai-entry">
                    <span className="pipeline-devtool__log-num" />
                    <span className="pipeline-devtool__log-ai-bar" />
                    <span className="pipeline-devtool__log-text">
                      <RobotOutlined className="pipeline-devtool__log-ai-entry-icon" />
                      当前任务执行失败，让 AI 帮你快速定位问题？
                      <Button
                        type="default"
                        size="small"
                        icon={<RobotOutlined />}
                        onClick={onToggleAi}
                        className="pipeline-devtool__log-ai-entry-btn"
                        style={{ color: '#1677ff', borderColor: '#1677ff', background: 'transparent' }}
                      >
                        AI 定位
                      </Button>
                    </span>
                  </div>
                )}
              </pre>
            </>
          )}

          {activeTab === 'overview' && (
            <div className="pipeline-devtool__placeholder">
              <p>运行编号：#{runDetail.runNumber}</p>
              <p>耗时：{runDetail.duration}</p>
              <p>触发人：{runDetail.triggeredBy}</p>
              <p>触发时间：{runDetail.triggeredAt}</p>
            </div>
          )}

          {activeTab === 'detail' && (
            <div className="pipeline-devtool__placeholder">
              <p>任务名称：{job.name}</p>
              <p>所属阶段：{job.stageName}</p>
              <p>插件：{job.pluginId ?? '-'}</p>
              {job.agentId && <p>Agent ID：{job.agentId}</p>}
            </div>
          )}

          {activeTab === 'params' && (
            <div className="pipeline-devtool__placeholder">
              <p>源码：{pipeline.sourceRepo}</p>
              <p>分支：{pipeline.sourceBranch}</p>
              <p>触发方式：{pipeline.triggerInfo}</p>
            </div>
          )}
        </div>

        {showAi && (
          <AiTroubleshootDevtoolPanel
            pipeline={pipeline}
            runDetail={runDetail}
            job={job}
            visible={showAiAnalysis}
            onToggle={onToggleAi}
            onStartFixInEditor={onStartFixInEditor ?? (() => {})}
          />
        )}
      </div>
    </div>
  );
}
