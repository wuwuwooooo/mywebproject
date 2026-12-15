import { useMemo, useState } from 'react';
import { Input, InputNumber, Select, Switch, Tag, Tooltip } from 'antd';
import {
  CheckCircleFilled,
  ExclamationCircleFilled,
  InfoCircleOutlined,
  WarningFilled,
} from '@ant-design/icons';
import {
  TASK_ARCH_OPTIONS,
  TASK_CACHE_SCOPE_OPTIONS,
  TASK_RESOURCE_SPEC_OPTIONS,
  TASK_TYPE_OPTIONS,
  type OrchestrationTask,
  type TaskAdvancedConfig,
  type TaskArch,
  type TaskResourceSpec,
} from '../../data/mockPipelineOrchestration';
import {
  PluginFormRenderer,
  buildInitialFormValues,
  findMissingRequired,
  type PluginFormValue,
  type PluginFormValues,
} from './PluginFormRenderer';
import {
  GROUP_ROBOT_KIND_OF_METHOD,
  GROUP_ROBOT_SPECS,
  PIPELINE_NOTIFY_METHOD_OPTIONS,
  PIPELINE_NOTIFY_TARGET_OPTIONS,
  TASK_NOTIFY_SCENE_OPTIONS,
} from '../../data/mockPipelineAdvancedConfig';
import type { GroupRobotKind, NotifyMethod } from '../../data/mockPipelines';
import type { PluginFormComponent } from '../../data/mockPluginDevConfig';
import type { PipelineGlobalVariable } from '../../data/mockPipelineGlobalVariables';
import type { RancherCluster } from '../../data/rancherDeploy';

interface PipelineTaskInspectorProps {
  task: OrchestrationTask;
  /** 阶段编排方式，用于说明 dependsOn 语义 */
  mode: 'serial' | 'parallel';
  /** 该任务所用插件的表单定义（由插件开放平台提供） */
  pluginComponents: PluginFormComponent[];
  /** 该插件在开放平台的版本列表，用于任务内切换版本 */
  pluginVersions?: { id: string; version: string; label?: string }[];
  /** 切换插件版本（会重建表单默认值） */
  onChangePluginVersion?: (versionId: string) => void;
  onChange: (patch: Partial<OrchestrationTask>) => void;
  /** 当前编排人在 Rancher 上可选的集群（部署类插件的集群选择器用它） */
  rancherClusters?: RancherCluster[];
  /**
   * 当前流水线的全局参数。
   * 凭证组件据它列出可引用的凭证类型参数，并识别写进来的引用是否成立。
   */
  globalVariables?: PipelineGlobalVariable[];
}

/**
 * 任务面板两段：
 * - 常规配置：任务是什么（名称 / 插件版本 / 类型 / 插件表单）
 * - 通知及高级配置：这个任务怎么跑（执行策略 / 运行环境 / 缓存 / 通知）
 *
 * 之所以把「基本信息 + 任务配置」并成一段：这两块是**配置一个插件任务时必然
 * 连续填写**的内容，拆成两段会让用户每次都要来回切页签。真正该折叠的是那些
 * 「多数任务用不到、需要时才展开」的策略项——它们才是独立一段的理由。
 */
type InspectorSection = 'general' | 'advanced';

/** 打开「超时终止」但没填时长时的兜底值：构建类任务的常见上限 */
const DEFAULT_TIMEOUT_MINUTES = 30;

const SECTIONS: { key: InspectorSection; label: string }[] = [
  { key: 'general', label: '常规配置' },
  { key: 'advanced', label: '通知及高级配置' },
];

export function PipelineTaskInspector({
  task,
  mode,
  pluginComponents,
  pluginVersions,
  onChangePluginVersion,
  onChange,
  rancherClusters,
  globalVariables,
}: PipelineTaskInspectorProps) {
  const [section, setSection] = useState<InspectorSection>('general');

  /** 表单值：父级已存过就用存量，否则按插件定义生成默认值 */
  const formValues: PluginFormValues = useMemo(() => {
    if (task.pluginFormValues) return task.pluginFormValues;
    return buildInitialFormValues(pluginComponents);
  }, [task.pluginFormValues, pluginComponents]);

  const missingRequired = useMemo(
    () => findMissingRequired(pluginComponents, formValues, globalVariables),
    [pluginComponents, formValues, globalVariables],
  );

  const handleFormChange = (name: string, value: PluginFormValue) => {
    onChange({ pluginFormValues: { ...formValues, [name]: value } });
  };

  const notify = task.notify ?? { enabled: false };
  const advanced = task.advanced ?? {};
  const patchAdvanced = (patch: Partial<TaskAdvancedConfig>) =>
    onChange({ advanced: { ...advanced, ...patch } });

  /** 跳过本任务时，超时与重试都不再生效，整组置灰 */
  const skipped = Boolean(advanced.skipped);
  /** 未显式配置过开关时，按时长是否已填推断（兼容存量任务） */
  const timeoutEnabled = advanced.timeoutEnabled ?? task.timeoutMinutes !== undefined;
  const retryEnabled = (advanced.retryTimes ?? task.maxRetries ?? 0) > 0;
  const cache = advanced.cache ?? { enabled: false };

  return (
    <div className="pipeline-task-inspector">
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
            {item.key === 'general' && missingRequired.length > 0 && (
              <span className="pipeline-task-inspector__section-dot" aria-hidden />
            )}
          </button>
        ))}
      </nav>

      {/* ── 常规配置：任务是什么 ── */}
      {section === 'general' && (
        <div className="pipeline-task-inspector__pane">
          <div className="pipeline-task-inspector__group-title">任务信息</div>

          <div className="pipeline-task-inspector__field">
            <label className="pipeline-task-inspector__label" htmlFor="task-name">
              任务名称
            </label>
            <Input
              id="task-name"
              value={task.name}
              placeholder="请输入任务名称"
              onChange={(e) => onChange({ name: e.target.value })}
            />
          </div>

          <div className="pipeline-task-inspector__field">
            <label className="pipeline-task-inspector__label" htmlFor="task-plugin-version">
              插件版本
              <Tooltip title="由插件开放平台管理；切换版本会按新版本的表单定义重建任务配置">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            {pluginVersions && pluginVersions.length > 1 ? (
              <Select
                id="task-plugin-version"
                value={task.pluginVersionId}
                placeholder="请选择插件版本"
                options={pluginVersions.map((v) => ({
                  value: v.id,
                  label: v.label ?? `v${v.version}`,
                }))}
                onChange={(value) => onChangePluginVersion?.(value)}
              />
            ) : (
              <div className="pipeline-task-inspector__readonly">
                <Tag className="pipeline-task-inspector__plugin-tag">{task.plugin || '未指定插件'}</Tag>
                <span className="pipeline-task-inspector__readonly-text">
                  {task.pluginVersion || '暂无可用版本'}
                </span>
              </div>
            )}
          </div>

          <div className="pipeline-task-inspector__field">
            <label className="pipeline-task-inspector__label" htmlFor="task-type">
              任务类型
            </label>
            <Select
              id="task-type"
              value={task.taskType}
              placeholder="请选择任务类型"
              options={TASK_TYPE_OPTIONS}
              onChange={(value) => onChange({ taskType: value })}
            />
          </div>

          <div className="pipeline-task-inspector__field pipeline-task-inspector__field--switch">
            <label className="pipeline-task-inspector__label" htmlFor="task-gate">
              质量门禁
              <Tooltip title="开启后本任务的结果参与流水线质量判定，不通过即判为失败">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Switch
              id="task-gate"
              checked={Boolean(task.gateEnabled)}
              onChange={(checked) => onChange({ gateEnabled: checked })}
            />
          </div>

          <div className="pipeline-task-inspector__mode-hint">
            {mode === 'serial'
              ? '当前阶段为串行编排，本任务在上一个任务结束后执行。'
              : '当前阶段为并行编排，本任务与同阶段其他任务同时触发。'}
          </div>

          <div className="pipeline-task-inspector__group-title">任务配置</div>

          {pluginComponents.length > 0 ? (
            <>
              <div className="pipeline-task-inspector__pane-lead">
                以下字段由插件「{task.plugin || '未指定'}」定义，按需调整后即可执行
              </div>
              <PluginFormRenderer
                components={pluginComponents}
                values={formValues}
                onChange={handleFormChange}
                rancherClusters={rancherClusters}
                globalVariables={globalVariables}
              />
            </>
          ) : (
            <div className="pipeline-task-inspector__empty">
              <WarningFilled className="pipeline-task-inspector__empty-icon" />
              <p className="pipeline-task-inspector__empty-title">该插件未提供配置表单</p>
              <p className="pipeline-task-inspector__empty-desc">
                可在插件开放平台为该插件补充表单组件；当前任务只能配置通用执行参数。
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── 通知及高级配置：任务怎么跑 ── */}
      {section === 'advanced' && (
        <div className="pipeline-task-inspector__pane">
          {/*
            组内排序按「使用频次 × 出问题代价」：
            执行策略几乎每个任务都要调（跳过/超时/重试）→ 运行环境资源不够就必然来改
            → 缓存是构建类任务才开 → 单独通知多数任务不配（默认继承流水线级）。
          */}

          {/* 1. 执行策略 */}
          <div className="pipeline-task-inspector__group-title">执行策略</div>

          <div className="pipeline-task-inspector__field pipeline-task-inspector__field--switch">
            <label className="pipeline-task-inspector__label" htmlFor="task-skip">
              跳过本任务
              <Tooltip title="开启后本次运行不执行该任务，结果标记为「已跳过」，不影响流水线整体成败">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Switch
              id="task-skip"
              checked={skipped}
              onChange={(checked) => patchAdvanced({ skipped: checked })}
            />
          </div>
          {skipped && (
            <div className="pipeline-task-inspector__hint pipeline-task-inspector__hint--warn">
              本任务已被跳过，超时与重试设置暂不生效；关闭开关后恢复执行。
            </div>
          )}

          <div className="pipeline-task-inspector__field pipeline-task-inspector__field--switch">
            <label className="pipeline-task-inspector__label" htmlFor="task-timeout-on">
              超时终止
              <Tooltip title="任务运行超过设定时长将被自动终止，并按失败处理">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Switch
              id="task-timeout-on"
              checked={timeoutEnabled}
              disabled={skipped}
              onChange={(checked) => {
                /*
                 * 打开开关必须同时落下时长，否则 YAML 里只剩一个空开关，
                 * 超时策略等于没配。已有值就保留，不覆盖用户填过的数字。
                 *
                 * 必须合成一次 onChange 提交：父级 updateTask 是基于同一份
                 * stages 快照做合并，连发两次会让后一次把前一次的字段冲掉。
                 */
                onChange({
                  timeoutMinutes:
                    checked && task.timeoutMinutes === undefined
                      ? DEFAULT_TIMEOUT_MINUTES
                      : task.timeoutMinutes,
                  advanced: { ...advanced, timeoutEnabled: checked },
                });
              }}
            />
          </div>
          {timeoutEnabled && (
            <div className="pipeline-task-inspector__field pipeline-task-inspector__field--inline">
              <label className="pipeline-task-inspector__label" htmlFor="task-timeout">
                超时时长
              </label>
              <div className="pipeline-task-inspector__inline">
                <InputNumber
                  id="task-timeout"
                  min={1}
                  max={1440}
                  value={task.timeoutMinutes}
                  placeholder="30"
                  disabled={skipped}
                  className="pipeline-task-inspector__number"
                  onChange={(value) => onChange({ timeoutMinutes: value ?? undefined })}
                />
                <span className="pipeline-task-inspector__unit">分钟</span>
              </div>
            </div>
          )}

          <div className="pipeline-task-inspector__field pipeline-task-inspector__field--switch">
            <label className="pipeline-task-inspector__label" htmlFor="task-retry-on">
              失败重试
              <Tooltip title="任务失败后自动重新执行，重试次数用尽仍失败才判定为失败">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Switch
              id="task-retry-on"
              checked={retryEnabled}
              disabled={skipped}
              onChange={(checked) => {
                // 与超时开关同理：次数与间隔必须和开关合并成同一次提交
                if (!checked) {
                  // 关闭时把次数与间隔一起清掉，避免 YAML 里留下无意义的重试配置
                  onChange({
                    maxRetries: undefined,
                    advanced: { ...advanced, retryTimes: undefined, retryInterval: undefined },
                  });
                } else {
                  onChange({
                    maxRetries: 1,
                    advanced: { ...advanced, retryTimes: 1, retryInterval: advanced.retryInterval ?? 10 },
                  });
                }
              }}
            />
          </div>
          {retryEnabled && (
            <div className="pipeline-task-inspector__row">
              <div className="pipeline-task-inspector__field">
                <label className="pipeline-task-inspector__label" htmlFor="task-retries">
                  重试次数
                </label>
                <div className="pipeline-task-inspector__inline">
                  <InputNumber
                    id="task-retries"
                    min={1}
                    max={10}
                    value={advanced.retryTimes ?? task.maxRetries ?? 1}
                    disabled={skipped}
                    className="pipeline-task-inspector__number"
                    onChange={(value) => {
                      // 次数同时写回 maxRetries（YAML 的 retries）与 advanced，合成一次提交
                      const times = value ?? undefined;
                      onChange({
                        maxRetries: times,
                        advanced: { ...advanced, retryTimes: times },
                      });
                    }}
                  />
                  <span className="pipeline-task-inspector__unit">次</span>
                </div>
              </div>
              <div className="pipeline-task-inspector__field">
                <label className="pipeline-task-inspector__label" htmlFor="task-retry-interval">
                  重试间隔
                </label>
                <div className="pipeline-task-inspector__inline">
                  <InputNumber
                    id="task-retry-interval"
                    min={0}
                    max={600}
                    value={advanced.retryInterval ?? 10}
                    placeholder="10"
                    disabled={skipped}
                    className="pipeline-task-inspector__number"
                    onChange={(value) => patchAdvanced({ retryInterval: value ?? undefined })}
                  />
                  <span className="pipeline-task-inspector__unit">秒</span>
                </div>
              </div>
            </div>
          )}

          <div className="pipeline-task-inspector__field">
            <label className="pipeline-task-inspector__label" htmlFor="task-failure">
              失败处理
              <Tooltip title="本任务失败后对整条流水线的影响">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Select
              id="task-failure"
              value={advanced.failureStrategy ?? 'abort'}
              options={[
                { value: 'abort', label: '阻断流水线（默认）' },
                { value: 'ignore', label: '不阻断，继续后续任务' },
              ]}
              onChange={(value) => patchAdvanced({ failureStrategy: value })}
            />
          </div>

          <div className="pipeline-task-inspector__field">
            <label className="pipeline-task-inspector__label" htmlFor="task-condition">
              执行条件
              <Tooltip title="支持变量表达式，如 $CI_COMMIT_BRANCH == 'main'；留空表示总是执行">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Input
              id="task-condition"
              value={advanced.runCondition ?? ''}
              placeholder="留空表示总是执行"
              className="mono"
              onChange={(e) => patchAdvanced({ runCondition: e.target.value })}
            />
            <div className="pipeline-task-inspector__hint">
              需要按分支或参数精细控制时使用，条件不成立则跳过该任务
            </div>
          </div>

          {/* 2. 运行环境 */}
          <div className="pipeline-task-inspector__group-title">运行环境</div>

          <div className="pipeline-task-inspector__field">
            <label className="pipeline-task-inspector__label" htmlFor="task-arch">
              节点架构
              <Tooltip title="决定任务调度到哪种架构的执行节点；需与构建镜像架构一致">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Select
              id="task-arch"
              value={advanced.arch ?? 'x86_64'}
              options={TASK_ARCH_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              onChange={(value: TaskArch) => patchAdvanced({ arch: value })}
            />
            <div className="pipeline-task-inspector__hint">
              {TASK_ARCH_OPTIONS.find((o) => o.value === (advanced.arch ?? 'x86_64'))?.desc}
            </div>
          </div>

          <div className="pipeline-task-inspector__field">
            <label className="pipeline-task-inspector__label" htmlFor="task-spec">
              资源规格
              <Tooltip title="分配给该任务的 CPU 与内存；规格不足会导致构建变慢甚至 OOM">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Select
              id="task-spec"
              value={advanced.resourceSpec ?? 'medium'}
              options={TASK_RESOURCE_SPEC_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              onChange={(value: TaskResourceSpec) => patchAdvanced({ resourceSpec: value })}
            />
            <div className="pipeline-task-inspector__hint">
              {TASK_RESOURCE_SPEC_OPTIONS.find((o) => o.value === (advanced.resourceSpec ?? 'medium'))
                ?.desc}
            </div>
          </div>

          {/* 3. 缓存加载 */}
          <div className="pipeline-task-inspector__group-title">缓存加载</div>

          <div className="pipeline-task-inspector__field pipeline-task-inspector__field--switch">
            <label className="pipeline-task-inspector__label" htmlFor="task-cache">
              启用构建缓存
              <Tooltip title="复用历史运行的依赖与产物，可显著缩短构建耗时">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Switch
              id="task-cache"
              checked={cache.enabled}
              onChange={(checked) =>
                patchAdvanced({
                  cache: {
                    ...cache,
                    enabled: checked,
                    scope: cache.scope ?? 'branch',
                    paths: cache.paths ?? [],
                  },
                })
              }
            />
          </div>

          {cache.enabled && (
            <>
              <div className="pipeline-task-inspector__field">
                <label className="pipeline-task-inspector__label" htmlFor="task-cache-scope">
                  缓存范围
                </label>
                <Select
                  id="task-cache-scope"
                  value={cache.scope ?? 'branch'}
                  options={TASK_CACHE_SCOPE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                  onChange={(value) =>
                    patchAdvanced({
                      cache: { ...cache, enabled: true, scope: value },
                    })
                  }
                />
                <div className="pipeline-task-inspector__hint">
                  {
                    TASK_CACHE_SCOPE_OPTIONS.find((o) => o.value === (cache.scope ?? 'branch'))
                      ?.desc
                  }
                </div>
              </div>

              <div className="pipeline-task-inspector__field">
                <label className="pipeline-task-inspector__label" htmlFor="task-cache-paths">
                  缓存目录
                  <Tooltip title="填绝对路径或相对工作区的路径；留空则使用插件声明的默认缓存目录">
                    <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
                  </Tooltip>
                </label>
                <Select
                  id="task-cache-paths"
                  mode="tags"
                  value={cache.paths ?? []}
                  placeholder="如 ~/.m2/repository，回车添加多个"
                  tokenSeparators={[',', ' ']}
                  onChange={(value: string[]) =>
                    patchAdvanced({ cache: { ...cache, enabled: true, paths: value } })
                  }
                />
              </div>
            </>
          )}

          {/* 4. 通知配置 */}
          <div className="pipeline-task-inspector__group-title">通知配置</div>

          <div className="pipeline-task-inspector__field pipeline-task-inspector__field--switch">
            <label className="pipeline-task-inspector__label" htmlFor="task-notify">
              任务级通知
              <Tooltip title="任务级通知纯自定义，不继承流水线级与全局配置；不开启时本任务不发单独通知">
                <InfoCircleOutlined className="pipeline-task-inspector__label-icon" />
              </Tooltip>
            </label>
            <Switch
              id="task-notify"
              checked={notify.enabled}
              onChange={(checked) => onChange({ notify: { ...notify, enabled: checked } })}
            />
          </div>

          {!notify.enabled && (
            <div className="pipeline-task-inspector__hint">
              未开启：本任务不发单独通知，任务结果仍随流水线级通知一起发出
            </div>
          )}

          {notify.enabled && (
            <>
              <div className="pipeline-task-inspector__field">
                <label className="pipeline-task-inspector__label">通知时机</label>
                <Select
                  mode="multiple"
                  value={notify.onEvents ?? ['failure']}
                  placeholder="请选择通知时机"
                  options={TASK_NOTIFY_SCENE_OPTIONS.map((item) => ({
                    value: item.value,
                    label: `任务${item.label}`,
                  }))}
                  onChange={(value: ('success' | 'failure' | 'skipped' | 'cancelled')[]) =>
                    onChange({ notify: { ...notify, onEvents: value } })
                  }
                />
              </div>

              <div className="pipeline-task-inspector__field">
                <label className="pipeline-task-inspector__label">通知对象</label>
                <Select
                  value={notify.target ?? 'triggerUser'}
                  options={[
                    { value: 'triggerUser', label: '触发本次运行的用户' },
                    { value: 'specified', label: '指定成员 / 用户组' },
                    { value: 'groupChat', label: '通知到群' },
                  ]}
                  onChange={(value) => onChange({ notify: { ...notify, target: value } })}
                />
              </div>

              {/* 通知方式：通知到群时只留群能力三类且单选（站内信、邮件按人投递，不支持群） */}
              {notify.target === 'groupChat' ? (
                <div className="pipeline-task-inspector__field">
                  <label className="pipeline-task-inspector__label">群机器人类型</label>
                  <Select
                    value={notify.groupRobotKind}
                    placeholder="请选择群机器人类型"
                    options={PIPELINE_NOTIFY_METHOD_OPTIONS.filter((item) => item.groupCapable).map(
                      (item) => ({ value: GROUP_ROBOT_KIND_OF_METHOD[item.value], label: item.label }),
                    )}
                    onChange={(value: GroupRobotKind) =>
                      onChange({ notify: { ...notify, groupRobotKind: value, methods: [] } })
                    }
                  />
                </div>
              ) : (
                <div className="pipeline-task-inspector__field">
                  <label className="pipeline-task-inspector__label">通知方式</label>
                  <Select
                    mode="multiple"
                    value={notify.methods ?? ['inApp']}
                    placeholder="请选择通知方式"
                    options={PIPELINE_NOTIFY_METHOD_OPTIONS.filter((item) => !item.groupCapable).map(
                      (item) => ({ value: item.value, label: item.label }),
                    )}
                    onChange={(value: NotifyMethod[]) => onChange({ notify: { ...notify, methods: value } })}
                  />
                </div>
              )}

              {notify.target === 'specified' && (
                <div className="pipeline-task-inspector__field">
                  <label className="pipeline-task-inspector__label">指定成员 / 用户组</label>
                  <Select
                    mode="multiple"
                    value={notify.members ?? []}
                    placeholder="请选择成员或用户组"
                    options={PIPELINE_NOTIFY_TARGET_OPTIONS}
                    onChange={(value) => onChange({ notify: { ...notify, members: value } })}
                  />
                </div>
              )}

              {notify.target === 'groupChat' && (
                <div className="pipeline-task-inspector__field">
                  <label className="pipeline-task-inspector__label">
                    {notify.groupRobotKind
                      ? GROUP_ROBOT_SPECS[notify.groupRobotKind].addressLabel
                      : '群机器人 Webhook 地址'}
                  </label>
                  <Input
                    value={notify.groupWebhook ?? ''}
                    placeholder={
                      notify.groupRobotKind
                        ? GROUP_ROBOT_SPECS[notify.groupRobotKind].addressPlaceholder
                        : '请先选择群机器人类型'
                    }
                    disabled={!notify.groupRobotKind}
                    onChange={(e) => onChange({ notify: { ...notify, groupWebhook: e.target.value } })}
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 底部配置校验：两段都常驻，避免切页签后看不到还缺什么 */}
      <div className="pipeline-task-inspector__check">
        {missingRequired.length > 0 ? (
          <>
            <ExclamationCircleFilled className="pipeline-task-inspector__check-icon pipeline-task-inspector__check-icon--warn" />
            <span>
              还有 {missingRequired.length} 项必填未配置或取值不成立：{missingRequired.join('、')}
            </span>
          </>
        ) : (
          <>
            <CheckCircleFilled className="pipeline-task-inspector__check-icon" />
            <span>配置校验通过，可以保存并运行</span>
          </>
        )}
      </div>
    </div>
  );
}
