import { Fragment, useRef } from 'react';
import { Tag } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import {
  GROUP_ROBOT_SPECS,
  NOTIFY_SCENE_LABELS,
  PIPELINE_NOTIFY_TARGET_TYPE_OPTIONS,
  notifyMethodLabels,
} from '../../data/mockPipelineAdvancedConfig';
import {
  TASK_ARCH_OPTIONS,
  TASK_CACHE_SCOPE_OPTIONS,
  TASK_RESOURCE_SPEC_OPTIONS,
  TASK_TYPE_OPTIONS,
  resolveStageTriggerState,
  STAGE_TRIGGER_STATE_LABELS,
} from '../../data/mockPipelineOrchestration';
import type {
  PipelineVersionConfig,
  PipelineVersionJob,
  PipelineVersionStage,
} from '../../utils/pipelineVersionYaml';
import {
  groupVersionStageChains,
  type VersionJobChain,
} from '../../utils/pipelineVersionChains';
import { PipeDrawer, PipeTitle } from '../Shared/PipeDrawer';

/**
 * 版本记录 · 阶段 / 任务的「当时的配置」只读抽屉。
 *
 * 为什么和配置页的两个 Inspector 分开写：
 * 那两个是**录入**组件（表单控件、可改值、底部校验条），这里要的是**证据**——
 * 某个历史版本当时到底配成什么样，只读、给谁看都不能改。共用一个组件就得满屏
 * disabled 输入框，既读不清也容易被误以为可以编辑。
 *
 * 字段口径对齐两个 Inspector 的分组（阶段：信息 / 参数 / 触发 / 运行；
 * 任务：信息 / 执行 / 环境 / 编排 / 插件参数 / 通知），
 * 少一项都会让人怀疑这个版本是不是运行用的那一版。
 */

export type VersionNodeRef =
  | { kind: 'stage'; stageId: string }
  | { kind: 'job'; stageId: string; jobId: string };

/** 一行「字段 — 取值」；空值统一显示为「—」并弱化，避免和真实取值混淆 */
function RoField({
  label,
  value,
  mono,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  const isEmpty = value === undefined || value === null || value === '';
  return (
    <div className="pipeline-ov__ro-row">
      <span className="pipeline-ov__ro-label">{label}</span>
      <span
        className={`pipeline-ov__ro-value${mono ? ' pipeline-ov__ro-value--mono' : ''}${
          isEmpty ? ' pipeline-ov__ro-value--empty' : ''
        }`}
      >
        {isEmpty ? '—' : value}
      </span>
    </div>
  );
}

/** 一组配置：小标题 + 若干行 */
function RoGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="pipeline-ov__ro-group">
      <h4 className="pipeline-ov__ro-group-title">{title}</h4>
      {children}
    </section>
  );
}

/** 开关类字段的统一文案：开 / 关比「是 / 否」更贴近这两个抽屉里的语感 */
function onOff(value?: boolean): string {
  return value ? '开启' : '关闭';
}

function taskTypeLabel(value?: string): string | undefined {
  if (!value) return undefined;
  return TASK_TYPE_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

function archLabel(value?: string): string | undefined {
  if (!value) return undefined;
  return TASK_ARCH_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

function resourceSpecLabel(value?: string): string | undefined {
  if (!value) return undefined;
  return TASK_RESOURCE_SPEC_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

function cacheScopeLabel(value?: string): string | undefined {
  if (!value) return undefined;
  return TASK_CACHE_SCOPE_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

/** unknown → 可展示文本（插件参数值可能是数组 / 布尔，直接 String 会出现 "a,b" 或 "true"） */
function paramValueText(value: unknown): string {
  if (Array.isArray(value)) return value.length ? value.map(String).join('、') : '空';
  if (typeof value === 'boolean') return value ? '是' : '否';
  const text = String(value ?? '').trim();
  return text || '空';
}

/** 阶段的只读视图 */
function StageRoView({
  stage,
  stageIndex,
  stageCount,
  variableNames,
}: {
  stage: PipelineVersionStage;
  stageIndex: number;
  stageCount: number;
  variableNames: string[];
}) {
  const triggerState = resolveStageTriggerState(stage.trigger);
  const params = stage.params ?? [];
  /**
   * 同名即覆盖流水线级参数，判定权在参数名（与阶段配置抽屉同一口径）。
   * 键要先 trim 再比 —— 用户填参数名时常带空格，不 trim 会把「同名」误判成「新增」。
   */
  const overrideKeys = new Set(variableNames.map((name) => name.trim()));

  return (
    <>
      <RoGroup title="阶段信息">
        <RoField label="阶段名称" value={stage.name} />
        <RoField label="阶段标识" value={stage.id} mono />
        <RoField
          label="阶段顺序"
          value={`第 ${stageIndex + 1} 个 / 共 ${stageCount} 个`}
        />
        <RoField
          label="与前阶段"
          value={
            stageIndex === 0
              ? '首个阶段，接到代码源之后开始'
              : stage.linkMode === 'parallel'
                ? '并行：与前一个阶段同时开始'
                : '串行：前一个阶段全部完成后开始'
          }
        />
        <RoField
          label="阶段内编排"
          value={
            stage.executionMode === 'parallel'
              ? '并行：阶段内任务同时触发，互不等待'
              : '串行：阶段内任务依次执行，前一个结束才触发下一个'
          }
        />
        <RoField label="人工审批" value={stage.needsApproval ? '进入本阶段前需要审批' : '不需要审批'} />
      </RoGroup>

      <RoGroup title={`阶段参数（${params.length} 项）`}>
        {params.length === 0 ? (
          <p className="pipeline-ov__ro-empty">
            该版本本阶段没有设置参数，阶段内任务直接使用流水线级参数。
          </p>
        ) : (
          <div className="pipeline-ov__ro-kv">
            {params.map((param) => {
              const trimmedKey = param.key.trim();
              const isOverride = Boolean(trimmedKey) && overrideKeys.has(trimmedKey);
              return (
                <Fragment key={`${stage.id}-${param.key}`}>
                  <code className="pipeline-ov__ro-kv-key">{param.key || '（未命名）'}</code>
                  <span className="pipeline-ov__ro-kv-value">{param.value || '空'}</span>
                  {/* 未命名的参数谈不上来源，这里不占一个标签位 */}
                  {trimmedKey ? (
                    <Tag
                      className={`pipeline-ov__ro-kv-tag${
                        isOverride ? ' pipeline-ov__ro-kv-tag--override' : ''
                      }`}
                    >
                      {isOverride ? '覆盖流水线级' : '本阶段新增'}
                    </Tag>
                  ) : (
                    <span aria-hidden />
                  )}
                </Fragment>
              );
            })}
          </div>
        )}
      </RoGroup>

      <RoGroup title="启动方式">
        <RoField label="随上游自动开始" value={onOff(stage.trigger.auto)} />
        <RoField label="允许单独运行" value={onOff(stage.trigger.manual)} />
        <div className="pipeline-ov__ro-verdict">
          <span className="pipeline-ov__ro-verdict-tag">{STAGE_TRIGGER_STATE_LABELS[triggerState]}</span>
          {triggerState === 'never'
            ? '两个开关都关着，本阶段不会执行。'
            : '这是两个开关叠加后的实际行为。'}
        </div>
      </RoGroup>

      <RoGroup title="运行策略">
        <RoField label="跳过本阶段" value={stage.skipped ? '已跳过，本次运行不执行' : '不跳过'} />
        <RoField
          label="执行条件"
          value={stage.runCondition}
          mono
        />
      </RoGroup>
    </>
  );
}

/** 任务的只读视图 */
function JobRoView({
  job,
  stage,
  chains,
}: {
  job: PipelineVersionJob;
  stage: PipelineVersionStage;
  /** 阶段内的链路归组，用来解释这个任务「在链上第几个」 */
  chains: VersionJobChain[];
}) {
  /** dependsOn 里存的是任务 id，展示时换成任务名才算看得懂 */
  const nameById = new Map(stage.jobs.map((item) => [item.id, item.name]));
  const dependNames = job.dependsOn?.length
    ? job.dependsOn.map((ref) => nameById.get(ref) ?? ref)
    : [];
  const withEntries = Object.entries(job.withValues ?? {});
  const notify = job.notify;
  const notifyScenes = (notify?.onEvents ?? [])
    .map((value) => NOTIFY_SCENE_LABELS.get(value) ?? value)
    .join('、');
  const notifyTarget = notify
    ? PIPELINE_NOTIFY_TARGET_TYPE_OPTIONS.find((item) => item.value === notify.target)?.label
    : undefined;
  const notifyRobot = notify?.groupRobotKind
    ? GROUP_ROBOT_SPECS[notify.groupRobotKind as keyof typeof GROUP_ROBOT_SPECS]?.label
    : undefined;

  /**
   * 这个任务在所在链上的位置。
   * 「阶段内编排」按阶段整体说不够准 —— 并行阶段里也可能有两条任务串成一条链，
   * 说它「与其他任务同时触发」就和它的 dependsOn 自相矛盾。
   */
  const chain = chains.find((item) => item.jobs.some((entry) => entry.id === job.id));
  const chainPosition = chain
    ? { index: chain.jobs.findIndex((entry) => entry.id === job.id) + 1, total: chain.jobs.length }
    : undefined;
  const hasMoreThanOneChain = chains.length > 1;

  /** 链位置说成人话：一条链里第几个、这条链是否与其他链并行 */
  const chainText = chainPosition
    ? hasMoreThanOneChain
      ? `第 ${chainPosition.index} 个 / 共 ${chainPosition.total} 个（本链与其他链同时开始）`
      : `第 ${chainPosition.index} 个 / 共 ${chainPosition.total} 个`
    : undefined;

  return (
    <>
      <RoGroup title="任务信息">
        <RoField label="任务名称" value={job.name} />
        <RoField label="任务标识" value={job.id} mono />
        <RoField label="所属阶段" value={stage.name} />
        <RoField label="插件标识" value={job.plugin} mono />
        <RoField label="插件版本" value={job.pluginVersion} mono />
        <RoField label="任务类型" value={taskTypeLabel(job.taskType)} />
        <RoField label="质量门禁" value={job.qualityGate ? '参与质量判定' : '不参与'} />
      </RoGroup>

      <RoGroup title="执行配置">
        <RoField label="执行镜像" value={job.image} mono />
        <RoField label="执行命令" value={job.command} mono />
        <RoField
          label="超时时间"
          value={
            job.timeoutDisabled
              ? '不限时长'
              : job.timeout !== undefined
                ? `${job.timeout} 分钟`
                : undefined
          }
        />
        <RoField
          label="失败重试"
          value={
            job.retries
              ? `${job.retries} 次${job.retryInterval !== undefined ? ` · 间隔 ${job.retryInterval} 秒` : ''}`
              : '不重试'
          }
        />
        <RoField
          label="失败处理"
          value={job.failureStrategy === 'ignore' ? '不阻断，继续后续任务' : '阻断流水线'}
        />
        <RoField label="跳过本任务" value={job.skipped ? '已跳过，本次运行不执行' : '不跳过'} />
        <RoField label="执行条件" value={job.runCondition} mono />
      </RoGroup>

      <RoGroup title="运行环境">
        <RoField label="节点架构" value={archLabel(job.arch) ?? 'x86_64（默认）'} />
        <RoField label="资源规格" value={resourceSpecLabel(job.resourceSpec) ?? '4 核 8 GiB（默认）'} />
        <RoField
          label="构建缓存"
          value={
            job.cache?.enabled
              ? `已启用 · ${cacheScopeLabel(job.cache.scope) ?? '同分支复用'}`
              : '未启用'
          }
        />
        {job.cache?.enabled && (
          <RoField
            label="缓存目录"
            value={job.cache.paths?.length ? job.cache.paths.join('、') : '插件声明的默认目录'}
            mono={Boolean(job.cache.paths?.length)}
          />
        )}
      </RoGroup>

      <RoGroup title="编排关系">
        <RoField
          label="阶段内编排"
          value={stage.executionMode === 'parallel' ? '并行：阶段内任务同时触发' : '串行：阶段内任务依次执行'}
        />
        <RoField label="链路位置" value={chainText} />
        <RoField
          label="前置依赖"
          value={dependNames.length ? dependNames.join('、') : '无（所在链路里的第一个任务）'}
        />
      </RoGroup>

      <RoGroup title={`插件参数（${withEntries.length} 项）`}>
        {withEntries.length === 0 ? (
          <p className="pipeline-ov__ro-empty">该版本没有为该任务填写插件表单，任务按插件默认值执行。</p>
        ) : (
          <div className="pipeline-ov__ro-kv pipeline-ov__ro-kv--wide">
            {withEntries.map(([key, value]) => (
              <Fragment key={key}>
                <code className="pipeline-ov__ro-kv-key">{key}</code>
                <span className="pipeline-ov__ro-kv-value">{paramValueText(value)}</span>
              </Fragment>
            ))}
          </div>
        )}
      </RoGroup>

      <RoGroup title="任务级通知">
        {notify?.enabled ? (
          <>
            <RoField label="通知时机" value={notifyScenes || '未设置'} />
            <RoField
              label="通知方式"
              value={
                notify.target === 'groupChat'
                  ? `群机器人${notifyRobot ? ` · ${notifyRobot}` : ''}`
                  : notifyMethodLabels(notify.methods)
              }
            />
            <RoField label="通知对象" value={notifyTarget} />
            <RoField label="通知内容" value={notify.content} />
          </>
        ) : (
          <p className="pipeline-ov__ro-empty">
            未开启任务级通知，本任务不单独发通知，结果随流水线级通知一起发出。
          </p>
        )}
      </RoGroup>
    </>
  );
}

interface PipelineVersionNodeDrawerProps {
  open: boolean;
  onClose: () => void;
  /** 正在看的版本号，写进抽屉标题，避免和配置页的当前配置混淆 */
  versionLabel: string;
  config: PipelineVersionConfig;
  node: VersionNodeRef | null;
}

export function PipelineVersionNodeDrawer({
  open,
  onClose,
  versionLabel,
  config,
  node,
}: PipelineVersionNodeDrawerProps) {
  /**
   * 关闭时调用方立刻把 node 置空，而抽屉还有一段退场动画 ——
   * 直接用最新 props 渲染，抽屉会在消失前闪一下「该版本里找不到这个对象」。
   * 这里记住最后一次打开的 node，open 转 false 后仍按它渲染，动画走完内容不变。
   */
  const lastNodeRef = useRef<VersionNodeRef | null>(null);
  if (node) lastNodeRef.current = node;
  const activeNode = node ?? lastNodeRef.current;

  const stage = activeNode
    ? config.stages.find((item) => item.id === activeNode.stageId)
    : undefined;
  const job =
    stage && activeNode && 'jobId' in activeNode
      ? stage.jobs.find((item) => item.id === activeNode.jobId)
      : undefined;

  const stageIndex = stage ? config.stages.indexOf(stage) : -1;
  const title = job
    ? '任务配置'
    : stage
      ? '阶段配置'
      : '配置详情';
  const suffix = job ? job.name : stage ? stage.name : undefined;

  return (
    <PipeDrawer
      open={open}
      onClose={onClose}
      title={<PipeTitle title={title} suffix={suffix} />}
      /*
       * 查看详情类：detail 档不带蒙层、点外侧关闭。
       * 版本记录页本身是只读的，这里不拦人离开，也不给保存按钮 —— 看一眼就走。
       */
      tier="detail"
      extra={
        <span className="pipeline-ov__ro-lock">
          <LockOutlined /> {versionLabel} · 只读
        </span>
      }
    >
      {!stage ? (
        <p className="pipeline-ov__ro-empty">该版本里找不到这个对象，可能已被删除。</p>
      ) : job ? (
        <JobRoView job={job} stage={stage} chains={groupVersionStageChains(stage)} />
      ) : (
        <StageRoView
          stage={stage}
          stageIndex={stageIndex}
          stageCount={config.stages.length}
          variableNames={config.variables.map((item) => item.name)}
        />
      )}
    </PipeDrawer>
  );
}
