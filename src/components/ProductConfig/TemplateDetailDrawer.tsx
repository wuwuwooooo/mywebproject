import { useMemo, useState, type ReactNode } from 'react';
import { Alert, Button, Tooltip } from 'antd';
import { DownOutlined, InfoCircleOutlined } from '@ant-design/icons';
import {
  STAGE_EXECUTION_MODE_LABELS,
  type OrchestrationTask,
} from '../../data/mockPipelineOrchestration';
import {
  TEMPLATE_CONCURRENCY_LABELS,
  TEMPLATE_PARAMETER_TYPE_LABELS,
  TEMPLATE_PERMISSION_LABELS,
  countTemplateTasks,
  isTemplatePluginAvailable,
  listMissingPluginTasks,
  type PipelineTemplate,
  type TemplateCommonConfig,
  type TemplateGlobalParameter,
} from '../../data/mockPipelineTemplates';
import '../../styles/templateManagement.css';
import { PipeDrawer } from '../Shared/PipeDrawer';

interface TemplateDetailDrawerProps {
  /** null = 关闭 */
  template: PipelineTemplate | null;
  onClose: () => void;
}

const SCOPE_LABELS: Record<PipelineTemplate['scope'], string> = {
  builtin: '系统预置',
  enterprise: '自定义',
};

/** 插件缺失提示（逐字口径，替换插件名） */
function missingPluginMessage(plugin: string): string {
  return `插件「${plugin}」在当前环境不存在，请重新添加任务`;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="template-detail__field">
      <span className="template-detail__field-label">{label}</span>
      <span className="template-detail__field-value">{children}</span>
    </div>
  );
}

function ParameterRow({ parameter }: { parameter: TemplateGlobalParameter }) {
  return (
    <div className="template-detail__param">
      <div className="template-detail__param-head">
        <span className="template-detail__param-name">{parameter.name}</span>
        <span className="template-detail__param-type">
          {TEMPLATE_PARAMETER_TYPE_LABELS[parameter.type]}
        </span>
        {parameter.required ? (
          <span className="template-detail__param-required">必填</span>
        ) : (
          <span className="template-detail__param-optional">选填</span>
        )}
      </div>
      <div className="template-detail__param-body">
        <span>
          默认值：
          <b>{parameter.defaultValue || '（空）'}</b>
        </span>
        {parameter.options && parameter.options.length > 0 ? (
          <span>可选项：{parameter.options.join(' / ')}</span>
        ) : null}
      </div>
      {parameter.description ? (
        <p className="template-detail__param-desc">{parameter.description}</p>
      ) : null}
    </div>
  );
}

function TaskCard({ task }: { task: OrchestrationTask }) {
  const [expanded, setExpanded] = useState(false);
  const pluginAvailable = isTemplatePluginAvailable(task.plugin);

  return (
    <div
      className={`template-detail__task${pluginAvailable ? '' : ' template-detail__task--missing'}`}
    >
      <button
        type="button"
        className="template-detail__task-head"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
      >
        <DownOutlined
          className={`template-detail__task-caret${expanded ? ' is-expanded' : ''}`}
        />
        <span className="template-detail__task-name">{task.name}</span>
        <span className="template-detail__task-plugin">
          {task.plugin}
          {task.pluginVersion ? `@${task.pluginVersion}` : ''}
        </span>
        {task.gateEnabled ? (
          <span className="template-detail__task-flag">门禁</span>
        ) : null}
        {pluginAvailable ? null : (
          <span className="template-detail__missing-tag">插件不存在</span>
        )}
      </button>

      {expanded ? (
        <div className="template-detail__task-body">
          {pluginAvailable ? null : (
            <Alert
              type="error"
              showIcon
              className="template-detail__task-alert"
              message={missingPluginMessage(task.plugin)}
            />
          )}
          <div className="template-detail__task-grid">
            <span className="template-detail__task-grid-label">执行镜像</span>
            <span>{task.image || '未指定，使用平台默认镜像'}</span>
            <span className="template-detail__task-grid-label">执行命令</span>
            <span className="template-detail__task-command">{task.command || '未指定'}</span>
            <span className="template-detail__task-grid-label">超时</span>
            <span>{typeof task.timeoutMinutes === 'number' ? `${task.timeoutMinutes} 分钟` : '不限制'}</span>
            <span className="template-detail__task-grid-label">失败重试</span>
            <span>{task.maxRetries ? `${task.maxRetries} 次` : '不重试'}</span>
            <span className="template-detail__task-grid-label">质量门禁</span>
            <span>{task.gateEnabled ? '已开启，结论参与流水线判定' : '未开启'}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CommonConfigBlock({ commonConfig }: { commonConfig: TemplateCommonConfig }) {
  const { schedule, webhook, buildSettings } = commonConfig;
  return (
    <div className="template-detail__common">
      <div className="template-detail__common-block">
        <div className="template-detail__common-title">定时</div>
        <Field label="定时开关">{schedule.enabled ? '已开启' : '未开启'}</Field>
        <Field label="定时表达式">{schedule.cron || '未配置'}</Field>
        <Field label="时区">{schedule.timezone || '未配置'}</Field>
      </div>

      <div className="template-detail__common-block">
        <div className="template-detail__common-title">webhook</div>
        <Field label="webhook 开关">{webhook.enabled ? '已开启' : '未开启'}</Field>
        <Field label="回调地址">{webhook.url || '未配置'}</Field>
        <Field label="密钥引用">
          {webhook.secretRef ? (
            <span className="template-detail__credential">{webhook.secretRef}</span>
          ) : (
            '未指定'
          )}
        </Field>
      </div>

      <div className="template-detail__common-block">
        <div className="template-detail__common-title">构建设置</div>
        <Field label="并发策略">{TEMPLATE_CONCURRENCY_LABELS[buildSettings.concurrency]}</Field>
        <Field label="运行超时">
          {buildSettings.timeoutMinutes > 0 ? `${buildSettings.timeoutMinutes} 分钟` : '不限制'}
        </Field>
        <Field label="失败重试">
          {buildSettings.maxRetries ? `${buildSettings.maxRetries} 次` : '不重试'}
        </Field>
        <Field label="执行凭证">
          {buildSettings.credentialRef ? (
            <span className="template-detail__credential">{buildSettings.credentialRef}</span>
          ) : (
            '未指定'
          )}
        </Field>
      </div>
    </div>
  );
}

/**
 * 查看模板抽屉。
 *
 * 用 Drawer 而不是弹窗：模板要连着看四块内容（信息 / 编排 / 公共配置 / 全局参数），
 * 弹窗放不下会变成内部滚动两层，抽屉更贴近「翻着看」的用法，也不丢列表筛选状态。
 *
 * 插件缺失的处理：任务卡标红 + Tag「插件不存在」，展开时给错误提示条；
 * **模板本身仍然可保存、可应用** —— 缺插件只影响那一个任务能不能跑，
 * 不该把整份模板判为不可用（用户往往就是先搬模板、再补插件）。
 */
export function TemplateDetailDrawer({ template, onClose }: TemplateDetailDrawerProps) {
  const missingTasks = useMemo(
    () => (template ? listMissingPluginTasks(template) : []),
    [template],
  );

  const taskCount = template ? countTemplateTasks(template) : 0;

  return (
    <PipeDrawer
      open={template != null}
      onClose={onClose}
      tier="detail"
      destroyOnHidden
      className="template-detail-drawer"
      title={
        template ? (
          <div className="template-detail__title">
            <span className="template-detail__title-name">{template.name}</span>
            <span className="template-detail__title-state">
              {template.enabled ? '已启用' : '已停用'}
            </span>
          </div>
        ) : (
          '模板详情'
        )
      }
      footer={
        template ? (
          <div className="template-detail__footer">
            <span className="template-detail__footer-note">
              {missingTasks.length > 0
                ? '未修正时：模板不允许保存、不允许对应流水线运行'
                : '模板内容可直接应用到新建流水线，引用后修改再保存'}
            </span>
            <div className="template-detail__footer-actions">
              <Button onClick={onClose}>关闭</Button>
            </div>
          </div>
        ) : null
      }
    >
      {template ? (
        <div className="template-detail">
          <section className="template-detail__section">
            <h3 className="template-detail__section-title">基本信息</h3>
            <div className="template-detail__fields">
              <Field label="模板类型">
                <span
                  className={`template-management__scope-tag template-management__scope-tag--${template.scope}`}
                >
                  {SCOPE_LABELS[template.scope]}
                </span>
                {template.scope === 'builtin' ? (
                  <Tooltip title="系统预置模板不支持导出">
                    <InfoCircleOutlined className="template-detail__inline-tip" />
                  </Tooltip>
                ) : null}
              </Field>
              <Field label="模板权限">
                <span className="template-detail__permission">
                  {TEMPLATE_PERMISSION_LABELS[template.permission]}
                </span>
                <Tooltip title="模板权限由创建 / 导入入口决定；导出文件不携带权限，导入后按目标入口重新判定">
                  <InfoCircleOutlined className="template-detail__inline-tip" />
                </Tooltip>
              </Field>
              <Field label="状态">
                {template.enabled ? (
                  '已启用'
                ) : (
                  <span className="template-detail__disabled">已停用，不能同步到流水线</span>
                )}
              </Field>
              <Field label="模板规模">
                {template.orchestration.length} 个阶段 · {taskCount} 个任务
              </Field>
              <Field label="最近更新时间">{template.updatedAt}</Field>
            </div>
            <p className="template-detail__desc">{template.description}</p>
          </section>

          <section className="template-detail__section">
            <h3 className="template-detail__section-title">
              预置编排
              <span className="template-detail__section-hint">
                选用此模板创建流水线时，这些阶段与任务直接落到画布
              </span>
            </h3>

            {missingTasks.length > 0 ? (
              <Alert
                type="warning"
                showIcon
                className="template-detail__section-alert"
                message={`有 ${missingTasks.length} 个任务引用的插件在当前环境不存在，模板仍可保存，但这些任务不能直接运行`}
              />
            ) : null}

            {template.orchestration.map((stage, index) => (
              <div key={stage.id} className="template-detail__stage">
                <div className="template-detail__stage-head">
                  <span className="template-detail__stage-index">{index + 1}</span>
                  <span className="template-detail__stage-name">{stage.name || '未命名阶段'}</span>
                  <span className="template-detail__stage-mode">
                    {stage.linkMode
                      ? `${STAGE_EXECUTION_MODE_LABELS[stage.linkMode]}衔接 · 阶段内${STAGE_EXECUTION_MODE_LABELS[stage.mode]}`
                      : `阶段内${STAGE_EXECUTION_MODE_LABELS[stage.mode]}`}
                  </span>
                  {stage.needsApproval ? (
                    <span className="template-detail__stage-approval">需审批</span>
                  ) : null}
                  <span className="template-detail__stage-count">{stage.tasks.length} 个任务</span>
                </div>
                <div className="template-detail__tasks">
                  {stage.tasks.length > 0 ? (
                    stage.tasks.map((task) => <TaskCard key={task.id} task={task} />)
                  ) : (
                    <div className="template-detail__task-empty">该阶段没有任务</div>
                  )}
                </div>
              </div>
            ))}
          </section>

          <section className="template-detail__section">
            <h3 className="template-detail__section-title">
              公共配置
              <span className="template-detail__section-hint">
                随模板下发到引用的流水线，导出文件不含凭证内容
              </span>
            </h3>
            <CommonConfigBlock commonConfig={template.commonConfig} />
          </section>

          <section className="template-detail__section">
            <h3 className="template-detail__section-title">
              全局参数定义
              <span className="template-detail__section-hint">
                编排里以 <code>$参数名</code> 引用
              </span>
            </h3>
            {template.globalParameters.length > 0 ? (
              <div className="template-detail__params">
                {template.globalParameters.map((parameter, index) => (
                  <ParameterRow key={`${parameter.name}-${index}`} parameter={parameter} />
                ))}
              </div>
            ) : (
              <div className="template-detail__empty">该模板未定义全局参数</div>
            )}
          </section>
        </div>
      ) : null}
    </PipeDrawer>
  );
}
