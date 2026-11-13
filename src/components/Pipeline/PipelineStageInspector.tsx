import { useMemo, useState } from 'react';
import { Button, Input, Switch, Tag, Tooltip } from 'antd';
import {
  CheckCircleFilled,
  DeleteOutlined,
  ExclamationCircleFilled,
  InfoCircleOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  DEFAULT_STAGE_TRIGGER,
  STAGE_TRIGGER_STATE_HINTS,
  STAGE_TRIGGER_STATE_LABELS,
  createStageParam,
  resolveStageTriggerState,
  type OrchestrationStage,
  type StageParam,
  type StageRunPolicy,
  type StageTriggerPolicy,
} from '../../data/mockPipelineOrchestration';

/**
 * 阶段配置抽屉的两段：
 * - 参数配置：这个阶段是什么（名称）+ 只在本阶段生效的参数
 * - 触发与运行策略：这个阶段什么时候跑、跑不跑（触发方式 / 跳过 / 执行条件）
 *
 * 分组依据与任务面板一致：把「配置这个阶段时必然连续填写」的放一段，
 * 把「多数阶段用不到、需要时才改」的策略单独放一段。
 * 阶段名称虽然可以在画布上原地重命名，这里仍给一个输入框 ——
 * 用户打开配置抽屉时通常已经在想「这个阶段该怎么配」，不该被迫退出去改名字。
 */
type StageInspectorSection = 'params' | 'strategy';

const SECTIONS: { key: StageInspectorSection; label: string }[] = [
  { key: 'params', label: '参数配置' },
  { key: 'strategy', label: '触发与运行策略' },
];

interface PipelineStageInspectorProps {
  stage: OrchestrationStage;
  /**
   * 流水线级参数名。
   * 用于判定某个阶段参数是「覆盖已有流水线参数」还是「阶段内新增」——
   * 同名即覆盖，判定权在参数名而不在一个单独的开关上。
   */
  pipelineVariableNames?: string[];
  onChange: (patch: Partial<OrchestrationStage>) => void;
}

export function PipelineStageInspector({
  stage,
  pipelineVariableNames,
  onChange,
}: PipelineStageInspectorProps) {
  const [section, setSection] = useState<StageInspectorSection>('params');

  const params = useMemo(() => stage.params ?? [], [stage.params]);
  /** 未显式配置过触发策略时按默认值展示，两个开关不会呈现为「关着但也没关」的中间态 */
  const trigger: StageTriggerPolicy = stage.trigger ?? DEFAULT_STAGE_TRIGGER;
  const run: StageRunPolicy = stage.run ?? {};
  const skipped = Boolean(run.skipped);
  const triggerState = resolveStageTriggerState(stage.trigger);

  const variableNames = useMemo(
    () => new Set(pipelineVariableNames ?? []),
    [pipelineVariableNames],
  );

  /* ── 阶段参数：增删改 ── */

  const commitParams = (next: StageParam[]) => onChange({ params: next });

  const addParam = () => commitParams([...params, createStageParam()]);

  const updateParam = (id: string, patch: Partial<StageParam>) => {
    commitParams(params.map((param) => (param.id === id ? { ...param, ...patch } : param)));
  };

  const removeParam = (id: string) => {
    commitParams(params.filter((param) => param.id !== id));
  };

  /**
   * 参数名为空的行会被 YAML 写入侧丢掉，属于「填了一半」的配置，
   * 在保存前如实提示，避免用户以为它已经生效。
   */
  const unnamedCount = params.filter((param) => !param.key.trim()).length;

  /** 同名参数在 YAML 里是同一个键，后一条会覆盖前一条，属于静默丢数据，必须拦 */
  const duplicateKeys = useMemo(() => {
    const counter = new Map<string, number>();
    for (const param of params) {
      const key = param.key.trim();
      if (!key) continue;
      counter.set(key, (counter.get(key) ?? 0) + 1);
    }
    return [...counter.entries()].filter(([, count]) => count > 1).map(([key]) => key);
  }, [params]);

  const patchTrigger = (patch: Partial<StageTriggerPolicy>) => {
    onChange({ trigger: { ...trigger, ...patch } });
  };

  const patchRun = (patch: Partial<StageRunPolicy>) => {
    onChange({ run: { ...run, ...patch } });
  };

  /** 底部校验条要报的问题，按「会真的影响运行」的严重度排序 */
  const issues: string[] = [];
  if (triggerState === 'never') {
    issues.push('未配置任何触发方式，本阶段不会执行');
  }
  if (duplicateKeys.length > 0) {
    issues.push(`阶段参数名重复：${duplicateKeys.join('、')}，同名参数只会保留最后一条`);
  }
  if (unnamedCount > 0) {
    issues.push(`还有 ${unnamedCount} 项阶段参数未填写参数名`);
  }

  return (
    /*
     * 根节点同时带 pipeline-task-inspector：阶段抽屉与任务抽屉的
     * 字段 / 标签 / 分组标题 / 页签是同一套视觉，直接复用那套基础样式，
     * 只在本组件里补阶段特有的参数表与徽标。
     */
    <div className="pipeline-task-inspector pipeline-stage-inspector">
      <nav className="pipeline-task-inspector__sections">
        {SECTIONS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`pipeline-task-inspector__section-tab${
              section === item.key ? ' pipeline-task-inspector__section-tab--active' : ''
            }`}
            onClick={() => setSection(item.key)}
          >
            {item.label}
            {/*
              小红点标在「有问题的那一段」上：参数段是填了一半 / 重名，
              策略段是两个触发开关都关（阶段永远不会执行）。
            */}
            {((item.key === 'params' && (unnamedCount > 0 || duplicateKeys.length > 0)) ||
              (item.key === 'strategy' && triggerState === 'never')) && (
              <span className="pipeline-task-inspector__section-dot" aria-hidden />
            )}
          </button>
        ))}
      </nav>

      {/* ── 参数配置 ── */}
      {section === 'params' && (
        <div className="pipeline-task-inspector__pane">
          <div className="pipeline-task-inspector__group-title">阶段信息</div>

          <div className="pipeline-task-inspector__field">
            <label className="pipeline-task-inspector__label" htmlFor="stage-name">
              阶段名称
            </label>
            <Input
              id="stage-name"
              value={stage.name}
              placeholder="请输入阶段名称"
              onChange={(e) => onChange({ name: e.target.value })}
            />
          </div>

          <div className="pipeline-task-inspector__group-title">阶段参数</div>

          <div className="pipeline-stage-inspector__lead">
            阶段参数只在<strong>本阶段内</strong>生效；与流水线级参数同名时覆盖它的取值，
            不同名则是本阶段新增的局部参数。
          </div>

          {params.length === 0 ? (
            <div className="pipeline-stage-inspector__empty">
              本阶段暂未设置参数，任务直接使用流水线级参数。
            </div>
          ) : (
            <div className="pipeline-stage-inspector__params">
              <div className="pipeline-stage-inspector__params-head">
                <span>参数名</span>
                <span>参数值</span>
                <span>来源</span>
                <span aria-hidden />
              </div>

              {params.map((param) => {
                const trimmedKey = param.key.trim();
                const isOverride = Boolean(trimmedKey) && variableNames.has(trimmedKey);
                const isDuplicate = Boolean(trimmedKey) && duplicateKeys.includes(trimmedKey);

                return (
                  <div className="pipeline-stage-inspector__params-row" key={param.id}>
                    <Input
                      value={param.key}
                      placeholder="如 JDK_VERSION"
                      status={isDuplicate ? 'error' : undefined}
                      className="mono"
                      onChange={(e) => updateParam(param.id, { key: e.target.value })}
                    />
                    <Input
                      value={param.value}
                      placeholder="如 17"
                      className="mono"
                      onChange={(e) => updateParam(param.id, { value: e.target.value })}
                    />
                    <span className="pipeline-stage-inspector__params-source">
                      {isOverride ? (
                        <Tooltip title={`覆盖流水线级参数 ${trimmedKey} 的取值`}>
                          <Tag className="pipeline-stage-inspector__tag pipeline-stage-inspector__tag--override">
                            覆盖
                          </Tag>
                        </Tooltip>
                      ) : trimmedKey ? (
                        <Tag className="pipeline-stage-inspector__tag">新增</Tag>
                      ) : null}
                    </span>
                    <Tooltip title="删除该参数">
                      <button
                        type="button"
                        className="pipeline-stage-inspector__param-remove"
                        onClick={() => removeParam(param.id)}
                        aria-label="删除该参数"
                      >
                        <DeleteOutlined />
                      </button>
                    </Tooltip>
                  </div>
                );
              })}
            </div>
          )}

          <Button
            type="link"
            className="pipeline-stage-inspector__add"
            icon={<PlusOutlined />}
            onClick={addParam}
          >
            添加阶段参数
          </Button>

          <div className="pipeline-task-inspector__hint">
            参数值支持引用流水线级参数与系统变量，如 $CI_COMMIT_BRANCH。
          </div>
        </div>
      )}

      {/* ── 触发与运行策略 ── */}
      {section === 'strategy' && (
        <div className="pipeline-task-inspector__pane">
          {/*
            顺序按「触发 → 执行与否 → 执行条件」：先讲这个阶段什么时候开始，
            再讲它在这次运行里到底跑不跑，最后才是跑的条件。
          */}
          <div className="pipeline-task-inspector__group-title">阶段启动方式</div>

          <div className="pipeline-task-inspector__field pipeline-task-inspector__field--switch">
            <label className="pipeline-task-inspector__label" htmlFor="stage-trigger-auto">
              随上游自动开始
              <Tooltip title="上游阶段全部完成后，本阶段自动开始">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Switch
              id="stage-trigger-auto"
              checked={trigger.auto}
              onChange={(checked) => patchTrigger({ auto: checked })}
            />
          </div>

          <div className="pipeline-task-inspector__field pipeline-task-inspector__field--switch">
            <label className="pipeline-task-inspector__label" htmlFor="stage-trigger-manual">
              允许单独运行
              <Tooltip title="不改变自动开始的行为；开启后可在运行页单独运行本阶段，常用于生产发布">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Switch
              id="stage-trigger-manual"
              checked={trigger.manual}
              onChange={(checked) => patchTrigger({ manual: checked })}
            />
          </div>

          {/* 两个开关的实际组合结论：开关本身看不出「最终会怎么跑」，这里直说 */}
          <div
            className={`pipeline-stage-inspector__verdict${
              triggerState === 'never' ? ' pipeline-stage-inspector__verdict--warn' : ''
            }`}
          >
            <span className="pipeline-stage-inspector__verdict-tag">
              {STAGE_TRIGGER_STATE_LABELS[triggerState]}
            </span>
            {STAGE_TRIGGER_STATE_HINTS[triggerState]}
          </div>

          <div className="pipeline-task-inspector__group-title">运行策略</div>

          <div className="pipeline-task-inspector__field pipeline-task-inspector__field--switch">
            <label className="pipeline-task-inspector__label" htmlFor="stage-skip">
              跳过本阶段
              <Tooltip title="开启后本次运行不执行该阶段，结果标记为「已跳过」，不影响流水线整体成败">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Switch
              id="stage-skip"
              checked={skipped}
              onChange={(checked) => patchRun({ skipped: checked })}
            />
          </div>
          {skipped && (
            <div className="pipeline-task-inspector__hint pipeline-task-inspector__hint--warn">
              本阶段已被跳过，阶段内的任务与执行条件都不会生效；关闭开关后恢复执行。
            </div>
          )}

          <div className="pipeline-task-inspector__field">
            <label className="pipeline-task-inspector__label" htmlFor="stage-condition">
              执行条件
              <Tooltip title="支持变量表达式，如 $CI_COMMIT_BRANCH == 'main'；留空表示总是执行">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Input
              id="stage-condition"
              value={run.runCondition ?? ''}
              placeholder="留空表示总是执行"
              className="mono"
              disabled={skipped}
              onChange={(e) => patchRun({ runCondition: e.target.value })}
            />
            <div className="pipeline-task-inspector__hint">
              条件不成立时整个阶段被跳过；条件里可引用流水线级参数与本阶段参数。
            </div>
          </div>
        </div>
      )}

      {/* 底部配置校验：两段都常驻，避免切页签后看不到还缺什么 */}
      <div className="pipeline-task-inspector__check">
        {issues.length > 0 ? (
          <>
            <ExclamationCircleFilled className="pipeline-task-inspector__check-icon pipeline-task-inspector__check-icon--warn" />
            <span>{issues.join('；')}</span>
          </>
        ) : (
          <>
            <CheckCircleFilled className="pipeline-task-inspector__check-icon" />
            <span>阶段配置校验通过，可以保存并运行</span>
          </>
        )}
      </div>
    </div>
  );
}
