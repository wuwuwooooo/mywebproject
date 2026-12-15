import { useMemo, useState } from 'react';
import { Button, Input, Select, Tabs, Tag } from 'antd';
import {
  CloseCircleFilled,
  CloseOutlined,
  ColumnWidthOutlined,
  DownloadOutlined,
  FileTextOutlined,
  FullscreenOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  RightOutlined,
  RobotOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import type { PipelineItem, StageRunStatus } from '../../data/mockPipelines';
import type { PipelineJobRun, PipelineRunDetail } from '../../data/mockPipelineRunDetail';
import { AiTroubleshootDevtoolPanel } from '../Troubleshoot/AiTroubleshootDevtoolPanel';
import type { PipeAiPipelineFixRequest } from '../../data/pipeAiNavigation';
import { buildTaskConfigView, taskRunStatusText, type TaskConfigField } from '../../utils/pipelineTaskConfig';
import { RANCHER_DEPLOY_TARGETS } from '../../data/rancherDeploy';
import { RancherPodPanel } from './RancherPodPanel';
import { isTaskLogExpired, useLogRetentionDays } from '../../utils/logRetentionStore';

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
  /** 查看本次运行固化的配置版本 */
  onOpenVersion?: (versionLabel?: string) => void;
}

function stageTreeIcon(status?: StageRunStatus) {
  if (status === 'failed') {
    return <CloseCircleFilled className="pipeline-devtool-tree__icon pipeline-devtool-tree__icon--failed" />;
  }
  return null;
}

/** 一行配置：左标签右值，值过长时换行而不是截断（镜像 / 命令常常很长） */
function ConfigRow({ field }: { field: TaskConfigField }) {
  return (
    <div className="pipeline-devtool-config__row">
      <span className="pipeline-devtool-config__label">{field.label}</span>
      <span
        className={`pipeline-devtool-config__value${field.mono ? ' pipeline-devtool-config__value--mono' : ''}${
          field.value === '—' ? ' pipeline-devtool-config__value--empty' : ''
        }`}
      >
        {field.value}
      </span>
    </div>
  );
}

/** 一组配置：小标题 + 若干行；hint 用来解释空值的含义 */
function ConfigGroup({ title, fields, hint }: { title: string; fields: TaskConfigField[]; hint?: string }) {
  return (
    <section className="pipeline-devtool-config__group">
      <h4 className="pipeline-devtool-config__group-title">
        {title}
        {hint && <span className="pipeline-devtool-config__group-hint">{hint}</span>}
      </h4>
      <div className="pipeline-devtool-config__group-body">
        {fields.map((field) => (
          <ConfigRow key={field.label} field={field} />
        ))}
      </div>
    </section>
  );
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
  onOpenVersion,
}: PipelineRunDevtoolPanelProps) {
  const [activeTab, setActiveTab] = useState('logs');
  const [logSearch, setLogSearch] = useState('');
  /** 0904迭代：当前选中的执行尝试 */
  const [selectedAttempt, setSelectedAttempt] = useState<number>(
    runDetail.attempts ? runDetail.attempts.length - 1 : 0,
  );

  const retentionDays = useLogRetentionDays();
  const taskLogExpired = isTaskLogExpired(runDetail.triggeredAt, retentionDays);

  /** 该任务在本次运行下用到的配置（取自本次运行固化的版本快照） */
  const taskConfig = useMemo(
    () => buildTaskConfigView(pipeline, job, runDetail.jobs),
    [pipeline, job, runDetail.jobs],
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

  /** 1218迭代：只有对接 Rancher 的部署任务才需要「Pod 详情」Tab */
  const podTarget = RANCHER_DEPLOY_TARGETS[job.id];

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
            // 1218迭代：对接 Rancher 的部署任务多一个 Pod 详情入口
            ...(podTarget ? [{ key: 'pod', label: 'Pod 详情' }] : []),
          ]}
        />
        {/*
          「重试」只对失败任务有意义，因此只在回调存在时出现。
          配置在抽屉里只做只读展示，不提供跳去配置页的入口。
        */}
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
                  disabled={taskLogExpired}
                />
                <Button size="small" type="text" icon={<ReloadOutlined />} disabled={taskLogExpired} />
                <Button size="small" type="text" icon={<ColumnWidthOutlined />} disabled={taskLogExpired} />
                <Button size="small" type="text" icon={<DownloadOutlined />} disabled={taskLogExpired} />
                <Button size="small" type="text" icon={<FullscreenOutlined />} disabled={taskLogExpired} />
              </div>

              <pre className="pipeline-devtool__log-viewer">
                {taskLogExpired ? (
                  <div className="pipeline-devtool__log-expired">
                    <FileTextOutlined className="pipeline-devtool__log-expired-icon" />
                    <p className="pipeline-devtool__log-expired-text">日志过期已清理</p>
                    <p className="pipeline-devtool__log-expired-desc">
                      本任务日志已超过保存时长（{retentionDays} 天），已按通用配置清理。
                    </p>
                  </div>
                ) : (
                  <>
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
                  </>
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
            <div className="pipeline-devtool-config">
              <div className="pipeline-devtool-config__head">
                <div className="pipeline-devtool-config__title-row">
                  <h3 className="pipeline-devtool-config__title">{taskConfig.taskName}</h3>
                  <Tag
                    className={`pipeline-devtool-config__status pipeline-devtool-config__status--${taskConfig.runStatus}`}
                  >
                    {taskRunStatusText(taskConfig.runStatus)}
                  </Tag>
                </div>
                <p className="pipeline-devtool-config__subtitle">
                  以下为本次运行使用的任务配置
                  {taskConfig.versionLabel ? `（取自配置 ${taskConfig.versionLabel}）` : ''}，只读。
                </p>
              </div>

              {taskConfig.note && (
                <div className="pipeline-devtool-config__notice">
                  <InfoCircleOutlined />
                  <span>{taskConfig.note}</span>
                </div>
              )}

              <div className="pipeline-devtool-config__body">
                <ConfigGroup title="基础信息" fields={taskConfig.basics} />
                <ConfigGroup
                  title="执行配置"
                  fields={taskConfig.runtime}
                  hint="未单独设置的字段显示为 —"
                />
                <ConfigGroup title="编排关系" fields={taskConfig.orchestration} />
              </div>

              {/* 只留一条版本入口：配置本身通过版本历史查看变更，不再提供跳去配置页的链接 */}
              {onOpenVersion && taskConfig.versionLabel && (
                <div className="pipeline-devtool-config__foot">
                  <button
                    type="button"
                    className="pipeline-devtool-config__link"
                    onClick={() => onOpenVersion(taskConfig.versionLabel)}
                  >
                    查看配置 {taskConfig.versionLabel} 的变更记录
                    <RightOutlined className="pipeline-devtool-config__link-arrow" />
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'params' && (
            <div className="pipeline-devtool__placeholder">
              <p>源码：{pipeline.sourceRepo}</p>
              <p>分支：{pipeline.sourceBranch}</p>
              <p>触发方式：{pipeline.triggerInfo}</p>
            </div>
          )}

          {activeTab === 'pod' && podTarget && (
            <RancherPodPanel job={job} autoRefresh={job.status === 'running' || job.status === 'pending'} />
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
