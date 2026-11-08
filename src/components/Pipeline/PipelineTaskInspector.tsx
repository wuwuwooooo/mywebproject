import { Select, Switch, Tooltip } from 'antd';
import {
  CheckCircleFilled,
  InfoCircleOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import {
  INSERTABLE_BUILTIN_VARIABLES,
  TASK_TYPE_OPTIONS,
  type OrchestrationTask,
} from '../../data/mockPipelineOrchestration';

interface PipelineTaskInspectorProps {
  task: OrchestrationTask;
  /** 阶段编排方式，用于说明 dependsOn 语义 */
  mode: 'serial' | 'parallel';
  onChange: (patch: Partial<OrchestrationTask>) => void;
}

/**
 * 右侧任务配置面板。
 * 字段顺序与产品设计稿一致：任务名称 / 任务类型 / 执行镜像 / 执行命令 / 超时 / 失败重试 / 质量门禁。
 */
export function PipelineTaskInspector({
  task,
  mode,
  onChange,
}: PipelineTaskInspectorProps) {
  return (
    <div className="pipeline-task-inspector">
      {/* AI 建议提示 */}
      <div className="pipeline-task-inspector__ai-tip">
        <div className="pipeline-task-inspector__ai-tip-head">
          <ThunderboltOutlined />
          <span>让 AI 依据仓库技术栈全量镜像与命令</span>
        </div>
        <button type="button" className="pipeline-task-inspector__ai-link">
          生成建议 →
        </button>
      </div>

      <div className="pipeline-task-inspector__field">
        <label className="pipeline-task-inspector__label" htmlFor="task-name">
          任务名称
        </label>
        <input
          id="task-name"
          className="pipeline-task-inspector__input"
          value={task.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </div>

      <div className="pipeline-task-inspector__field">
        <label className="pipeline-task-inspector__label" htmlFor="task-type">
          任务类型
          <Tooltip title="任务类型决定该任务在流水线中的定位与默认配置">
            <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
          </Tooltip>
        </label>
        <Select
          id="task-type"
          className="pipeline-task-inspector__select"
          value={task.taskType}
          placeholder="请选择任务类型"
          options={TASK_TYPE_OPTIONS}
          onChange={(value) => onChange({ taskType: value })}
        />
      </div>

      <div className="pipeline-task-inspector__field">
        <label className="pipeline-task-inspector__label" htmlFor="task-image">
          执行镜像
          <Tooltip title="任务在哪个镜像环境中执行">
            <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
          </Tooltip>
        </label>
        <input
          id="task-image"
          className="pipeline-task-inspector__input mono"
          value={task.image ?? ''}
          placeholder="请输入执行镜像"
          onChange={(e) => onChange({ image: e.target.value })}
        />
      </div>

      <div className="pipeline-task-inspector__field">
        <label className="pipeline-task-inspector__label" htmlFor="task-command">
          执行命令
          <Tooltip title="支持多行脚本，变量以 $ 引用">
            <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
          </Tooltip>
        </label>
        <textarea
          id="task-command"
          className="pipeline-task-inspector__textarea mono"
          rows={4}
          value={task.command ?? ''}
          placeholder="请输入执行命令"
          onChange={(e) => onChange({ command: e.target.value })}
        />
        {/* 内置变量快捷插入 */}
        <div className="pipeline-task-inspector__vars">
          <span className="pipeline-task-inspector__vars-label">插入内置变量</span>
          <div className="pipeline-task-inspector__vars-list">
            {INSERTABLE_BUILTIN_VARIABLES.map((v) => (
              <button
                key={v.name}
                type="button"
                className="pipeline-task-inspector__var-chip"
                title={v.desc}
                onClick={() => onChange({ command: `${task.command ?? ''}${v.name}` })}
              >
                {v.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pipeline-task-inspector__row">
        <div className="pipeline-task-inspector__field">
          <label className="pipeline-task-inspector__label" htmlFor="task-timeout">
            超时（分钟）
            <Tooltip title="超过该时长任务自动终止">
              <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
            </Tooltip>
          </label>
          <input
            id="task-timeout"
            className="pipeline-task-inspector__input"
            type="number"
            min={0}
            value={task.timeoutMinutes ?? ''}
            placeholder="0"
            onChange={(e) =>
              onChange({
                timeoutMinutes: e.target.value === '' ? undefined : Number(e.target.value),
              })
            }
          />
        </div>
        <div className="pipeline-task-inspector__field">
          <label className="pipeline-task-inspector__label" htmlFor="task-retries">
            失败重试
            <Tooltip title="任务失败后自动重试的次数">
              <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
            </Tooltip>
          </label>
          <input
            id="task-retries"
            className="pipeline-task-inspector__input"
            type="number"
            min={0}
            value={task.maxRetries ?? ''}
            placeholder="0"
            onChange={(e) =>
              onChange({
                maxRetries: e.target.value === '' ? undefined : Number(e.target.value),
              })
            }
          />
        </div>
      </div>

      <div className="pipeline-task-inspector__field pipeline-task-inspector__field--switch">
        <label className="pipeline-task-inspector__label" htmlFor="task-gate">
          质量门禁
        </label>
        <Switch
          id="task-gate"
          checked={Boolean(task.gateEnabled)}
          onChange={(checked) => onChange({ gateEnabled: checked })}
        />
      </div>

      {task.gateEnabled && (
        <div className="pipeline-task-inspector__field">
          <label className="pipeline-task-inspector__label" htmlFor="task-gate-rule">
            门禁规则
            <Tooltip title="不满足门禁规则时流水线将中止，不进入下一阶段">
              <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
            </Tooltip>
          </label>
          <input
            id="task-gate-rule"
            className="pipeline-task-inspector__input"
            value="覆盖率不低于 80%"
            readOnly
          />
        </div>
      )}

      {/* 编排说明 */}
      <div className="pipeline-task-inspector__mode-hint">
        {mode === 'serial'
          ? '当前阶段为串行编排，本任务在上一个任务结束后执行。'
          : '当前阶段为并行编排，本任务与同阶段其他任务同时触发。'}
      </div>

      {/* 底部配置校验 */}
      <div className="pipeline-task-inspector__check">
        <CheckCircleFilled className="pipeline-task-inspector__check-icon" />
        <span>配置校验通过，可以保存并运行</span>
      </div>
    </div>
  );
}
