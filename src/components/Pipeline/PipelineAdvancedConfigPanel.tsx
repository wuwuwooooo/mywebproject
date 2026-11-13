import { useState } from 'react';
import { Button, Form, Input, InputNumber, Select, Switch, Tooltip } from 'antd';
import {
  DeleteOutlined,
  DownOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import {
  DEFAULT_NOTIFY_CONTENT,
  PIPELINE_NOTIFY_CONTENT_VARIABLES,
  PIPELINE_NOTIFY_SCENE_OPTIONS,
  PIPELINE_NOTIFY_TARGET_OPTIONS,
  PIPELINE_NOTIFY_TARGET_TYPE_OPTIONS,
  createNotifyRule,
} from '../../data/mockPipelineAdvancedConfig';
import {
  triggerEventLabels,
  type PipelineSource,
} from '../../data/mockPipelineSources';
import type { PipelineTemplateRef } from '../../data/mockPipelineTemplates';

/**
 * 流水线「高级配置」页签
 *
 * 版式沿用配置页既有骨架：扁平单列、组内字段紧排、组与组之间靠小标题 + 上间距分隔，
 * 不使用卡片容器与控件下方解释小字（解释统一走标题旁 Tooltip）。
 *
 * 设计取舍：
 * - 触发能力按「归属层级」拆成两块展示，不合并成一个方式列表：
 *   · 源级（自动触发 + 事件 + 匹配规则）的唯一入口是画布上的源卡；
 *   · 流水线级（定时 / 接口调用）在本页配置，与源级并列、各自独立开关。
 *   一条流水线可以同时挂多个源、同时开定时，合并成一个列表就表达不了「并存」。
 * - 但配置分散在两处，用户配完答不上「这条流水线总共有哪些入口能把它叫起来」，
 *   因此本页顶端给一块**只读**的「触发方式一览」——只汇总，不承载配置，避免第二套口径。
 * - 「模板同步配置」与「通知」同页：两者都是模板可下发的平台侧设置，
 *   放在一起才能讲清「模板一变，通知也跟着变」的关系。
 */
interface PipelineAdvancedConfigPanelProps {
  /** 「模板变更时自动同步」开关当前值，仅用于联动展示 */
  templateAutoSync?: boolean;
  /** 本条流水线引用的模板；未引用时展示空态 */
  template?: PipelineTemplateRef;
  /** 当前画布上的源，用于「触发方式一览」汇总源级自动触发 */
  sources?: PipelineSource[];
  /** 打开「源配置」抽屉；不传则不渲染跳转入口 */
  onOpenSourceDrawer?: () => void;
}

function FieldLabel({ text, tip }: { text: string; tip?: string }) {
  return (
    <span className="pipeline-advanced__label">
      {text}
      {tip && (
        <Tooltip title={tip}>
          <QuestionCircleOutlined className="pipeline-advanced__label-tip" />
        </Tooltip>
      )}
    </span>
  );
}

export function PipelineAdvancedConfigPanel({
  templateAutoSync,
  template,
  sources = [],
  onOpenSourceDrawer,
}: PipelineAdvancedConfigPanelProps) {
  return (
    <>
      <TriggerOverviewGroup sources={sources} onOpenSourceDrawer={onOpenSourceDrawer} />
      <TriggerConfigGroup onOpenSourceDrawer={onOpenSourceDrawer} />
      <RuntimeConfigGroup />
      <NotifyConfigGroup />
      <TemplateSyncGroup templateAutoSync={templateAutoSync} template={template} />
    </>
  );
}

/* ── 以下分组按含义独立导出，配置页按新页签分别组合使用 ── */

/**
 * 触发方式一览：只读汇总。
 *
 * 为什么需要它：触发能力的配置入口天然分散——自动触发在源卡上（一条流水线可挂多个源），
 * 定时与接口调用在本页签下方。用户配完最想确认的是「到底有哪些入口能把我叫起来」，
 * 分散两处就答不上来。这里把三类入口并排摆出来，一眼读完；
 * 值全部只读，改值仍回各自入口，不在这里长出第二套可编辑控件。
 *
 * 手动运行一行常驻且不显示开关：它不需要配置，也就没有「关掉」这个动作。
 */
export function TriggerOverviewGroup({
  sources,
  onOpenSourceDrawer,
}: {
  sources: PipelineSource[];
  onOpenSourceDrawer?: () => void;
}) {
  /** 定时与接口调用是本页表单字段，汇总要跟着输入实时变，因此读感知值而非 props */
  const cronValue = Form.useWatch('cron') as string | undefined;
  const webhookValue = Form.useWatch('webhookUrl') as string | undefined;

  const sourceRows = sources.map((source) => ({
    id: source.id,
    name: source.displayName || source.refKey || '未命名源',
    events: triggerEventLabels(source.trigger, source.kind),
  }));
  const autoRows = sourceRows.filter((row) => row.events.length > 0);

  return (
    <div className="pipeline-config__group">
      <h4 className="pipeline-config__group-title">触发方式一览</h4>

      <div className="pipeline-trigger-overview">
        <div className="pipeline-trigger-overview__row">
          <span className="pipeline-trigger-overview__label">自动触发</span>
          <div className="pipeline-trigger-overview__value">
            {autoRows.length > 0 ? (
              autoRows.map((row) => (
                <div key={row.id} className="pipeline-trigger-overview__source">
                  <span className="pipeline-trigger-overview__source-name">{row.name}</span>
                  <span className="pipeline-trigger-overview__source-events">
                    {row.events.join('、')}
                  </span>
                </div>
              ))
            ) : sourceRows.length > 0 ? (
              <span className="pipeline-trigger-overview__muted">
                已添加 {sourceRows.length} 个源，均未开启自动触发
              </span>
            ) : (
              <span className="pipeline-trigger-overview__muted">未添加源</span>
            )}
          </div>
          {onOpenSourceDrawer && (
            <button
              type="button"
              className="pipeline-trigger-overview__action"
              onClick={onOpenSourceDrawer}
            >
              配置源
            </button>
          )}
        </div>

        <div className="pipeline-trigger-overview__row">
          <span className="pipeline-trigger-overview__label">定时触发</span>
          <div className="pipeline-trigger-overview__value">
            {cronValue?.trim() ? (
              <span className="pipeline-trigger-overview__mono">{cronValue.trim()}</span>
            ) : (
              <span className="pipeline-trigger-overview__muted">未配置</span>
            )}
          </div>
        </div>

        <div className="pipeline-trigger-overview__row">
          <span className="pipeline-trigger-overview__label">接口调用</span>
          <div className="pipeline-trigger-overview__value">
            {webhookValue?.trim() ? (
              <span className="pipeline-trigger-overview__mono">{webhookValue.trim()}</span>
            ) : (
              <span className="pipeline-trigger-overview__muted">未启用</span>
            )}
          </div>
        </div>

        <div className="pipeline-trigger-overview__row">
          <span className="pipeline-trigger-overview__label">手动运行</span>
          <div className="pipeline-trigger-overview__value">
            <span className="pipeline-trigger-overview__muted">
              始终可用，在运行页点「运行」即发起
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 触发配置：事件触发入口指向源卡，定时 / Webhook 留在本处 */
export function TriggerConfigGroup({ onOpenSourceDrawer }: { onOpenSourceDrawer?: () => void }) {
  return (
    <div className="pipeline-config__group">
      <h4 className="pipeline-config__group-title">事件触发</h4>

      {/* 自动触发只给入口提示，不展示源的具体配置（避免与源卡形成两套口径） */}
      <div className="pipeline-advanced__notice">
        <InfoCircleOutlined className="pipeline-advanced__notice-icon" />
        <span>
          自动触发的事件挂在源上：代码提交、合并请求、标签、制品更新、上游流水线完成，
          都在
          {onOpenSourceDrawer ? (
            <button type="button" className="pipeline-advanced__notice-link" onClick={onOpenSourceDrawer}>
              源配置
            </button>
          ) : (
            '源配置'
          )}
          里勾选，勾了才算数。
        </span>
      </div>
    </div>
  );
}

/**
 * 定时与接口调用：与源级自动触发并列的第二类触发入口。
 *
 * 归在本页是因为它不挂在任何源上——定时策略到点就跑、外部系统拿地址就能调，
 * 与「哪个仓库推了代码」无关。三条触发链路（自动 / 定时 / 接口）各自独立开关，
 * 可以同时生效，因此不做互斥单选。
 */
export function TriggerScheduleGroup() {
  return (
    <div className="pipeline-config__group">
      <h4 className="pipeline-config__group-title">定时与接口调用</h4>
      <Form.Item
        label="定时策略"
        name="cron"
        tooltip="按 Cron 表达式周期性触发构建，留空表示不定时触发；定时运行没有提交人，分支取默认分支"
      >
        <Input placeholder="0 2 * * *" allowClear />
      </Form.Item>
      <Form.Item
        label="接口调用地址"
        name="webhookUrl"
        tooltip="平台生成的地址，外部系统 POST 该地址或用访问令牌调接口即可触发；清空后不再接受接口触发"
      >
        <Input placeholder="https://pipe.example.com/webhook/xxx" allowClear />
      </Form.Item>
    </div>
  );
}

/** 运行控制：并发与超时 */
export function RuntimeConfigGroup() {
  return (
    <div className="pipeline-config__group">
      <h4 className="pipeline-config__group-title">运行控制</h4>
      <Form.Item
        label="并发数"
        name="concurrency"
        tooltip="同一流水线可同时运行的实例数量，超出的触发进入排队"
      >
        <InputNumber min={1} max={20} precision={0} style={{ width: '100%' }} suffix="个" />
      </Form.Item>
      <Form.Item
        label="超时时间"
        name="timeoutMinutes"
        tooltip="单次运行超过该时长自动判定失败并终止，0 表示不限制"
      >
        <InputNumber min={0} max={1440} precision={0} style={{ width: '100%' }} suffix="分钟" />
      </Form.Item>
    </div>
  );
}

/**
 * 通知：一条流水线可配多条通知。
 *
 * 版式是一条行式列表（不是一堆散落的折叠块）：
 * - 每行一眼读完「什么场景 / 叫什么 / 发给谁」，开关与展开在行尾，不需要点开才知道配了什么；
 * - 行与行之间只有一条内部分隔线，整体收在一个描边容器里，避免每条通知顶上悬一条线；
 * - 展开体只在行下方长出来，字段左边缘与行首场景徽标对齐，不出现「越展开越往右缩」。
 * 多条之间是并集关系——各自命中各自发送，互不覆盖。
 *
 * 允许删到 0 条（通知本就不是必填项：有的流水线只在群里看结果）。
 * 删空后给一块可点的空态，点了直接长出一条，不把人卡在「没有通知也加不回来」的死角。
 *
 * 默认全部收起：通知常配好几条，全展开会把模板同步推到第二屏。
 */
export function NotifyConfigGroup() {
  return (
    <Form.List name="notifyRules">
      {(fields, { add, remove }) => (
        <div className="pipeline-config__group">
          <div className="pipeline-notify__head">
            <h4 className="pipeline-config__group-title">通知</h4>
            <Button
              type="text"
              size="small"
              className="pipeline-advanced__list-add"
              icon={<PlusOutlined />}
              onClick={() => add(createNotifyRule(fields.length + 1))}
            >
              添加通知
            </Button>
          </div>

          {fields.length === 0 && (
            <button
              type="button"
              className="pipeline-notify__empty"
              onClick={() => add(createNotifyRule(1))}
            >
              <PlusOutlined />
              还没有通知，点击添加第一条
            </button>
          )}

          {fields.length > 0 && (
            <div className="pipeline-notify-list">
              {fields.map((field, index) => (
                <NotifyRuleItem
                  key={field.key}
                  field={field}
                  index={index}
                  onRemove={() => remove(field.name)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </Form.List>
  );
}

/** 场景 → 徽标文案与色调。徽标宽度固定，让多行名称左对齐成一条竖线 */
const SCENE_META: Record<string, { label: string; tone: 'danger' | 'success' | 'warning' | 'info' }> = {
  failed: { label: '失败', tone: 'danger' },
  success: { label: '成功', tone: 'success' },
  cancelled: { label: '取消', tone: 'warning' },
  edited: { label: '编辑', tone: 'info' },
};

/** 指定对象的展示名，用于行尾摘要（不再让用户点开才知道发给了谁） */
const TARGET_LABEL_MAP = new Map<string, string>();
PIPELINE_NOTIFY_TARGET_OPTIONS.forEach((group) => {
  (group.options ?? []).forEach((opt) => TARGET_LABEL_MAP.set(opt.value, opt.label));
});

/** 行尾「发给谁」摘要：操作人 / 未指定 / 某个具体对象 / N 个对象 */
function summarizeTarget(rule?: {
  targetType?: string;
  targetIds?: string[];
}): string {
  if (!rule) return '';
  if (rule.targetType !== 'specified') return '触发本次运行的人';
  const ids = rule.targetIds ?? [];
  if (ids.length === 0) return '未选择对象';
  if (ids.length === 1) return TARGET_LABEL_MAP.get(ids[0]) ?? ids[0];
  const first = TARGET_LABEL_MAP.get(ids[0]) ?? ids[0];
  return `${first} 等 ${ids.length} 个对象`;
}

/**
 * 单条通知：行首场景徽标 + 名称 + 对象摘要，行尾开关与展开箭头。
 *
 * 行本身不是 antd Collapse —— 行内还要放开关，Collapse 的 header 会与「点击展开」抢事件；
 * 用 div + role="button" 自己处理展开，内部可交互元素各自 stopPropagation。
 */
function NotifyRuleItem({
  field,
  index,
  onRemove,
}: {
  field: { name: number; key: number };
  index: number;
  onRemove: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Form.Item
      noStyle
      shouldUpdate={(prev, next) =>
        prev.notifyRules?.[field.name]?.name !== next.notifyRules?.[field.name]?.name ||
        prev.notifyRules?.[field.name]?.scenes !== next.notifyRules?.[field.name]?.scenes ||
        prev.notifyRules?.[field.name]?.enabled !== next.notifyRules?.[field.name]?.enabled ||
        prev.notifyRules?.[field.name]?.targetType !== next.notifyRules?.[field.name]?.targetType ||
        prev.notifyRules?.[field.name]?.targetIds !== next.notifyRules?.[field.name]?.targetIds
      }
    >
      {({ getFieldValue }) => {
        const rule = getFieldValue(['notifyRules', field.name]) as
          | {
              name?: string;
              enabled?: boolean;
              scenes?: string[];
              targetType?: string;
              targetIds?: string[];
            }
          | undefined;

        const scenes = rule?.scenes ?? [];
        const primaryScene = scenes.find((s) => SCENE_META[s]) ?? scenes[0];
        const sceneMeta = primaryScene ? SCENE_META[primaryScene] : undefined;
        // 徽标定宽 44（最多容 3 个字），多场景时主场景 + 「+N」，完整场景名走 Tooltip
        const sceneLabel = sceneMeta
          ? scenes.length > 1
            ? `${sceneMeta.label}+${scenes.length - 1}`
            : sceneMeta.label
          : '未设';
        const sceneLabelFull = scenes
          .map((s) => SCENE_META[s]?.label)
          .filter((l): l is string => !!l)
          .join('、') || '未设场景';
        const tone = sceneMeta?.tone ?? 'info';

        const name = (rule?.name ?? '').trim();
        const title = name || (primaryScene ? `${SCENE_META[primaryScene]?.label ?? ''}通知` : `通知 ${index + 1}`);
        const isOff = rule?.enabled === false;

        return (
          <div className={`pipeline-notify${expanded ? ' is-expanded' : ''}${isOff ? ' is-off' : ''}`}>
            <div
              className="pipeline-notify__row"
              role="button"
              tabIndex={0}
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setExpanded((v) => !v);
                }
              }}
            >
              <span
                className={`pipeline-notify__scene pipeline-notify__scene--${tone}`}
                title={sceneLabelFull}
              >
                {sceneLabel}
              </span>
              <span className="pipeline-notify__name" title={title}>
                {title}
              </span>
              <span className="pipeline-notify__target">{summarizeTarget(rule)}</span>

              {/* 开关不带「启用/停用」文字：状态由开关本身表达，省出的宽度留给对象摘要 */}
              <Form.Item
                name={[field.name, 'enabled']}
                valuePropName="checked"
                className="pipeline-notify__switch"
                noStyle
              >
                <Switch size="small" onClick={(_, e) => e.stopPropagation()} />
              </Form.Item>

              <DownOutlined
                className={`pipeline-notify__arrow${expanded ? ' is-expanded' : ''}`}
              />
            </div>

            {expanded && (
              <div className="pipeline-notify__body">
                <Form.Item
                  label="通知名称"
                  name={[field.name, 'name']}
                  rules={[{ required: true, message: '请输入通知名称' }]}
                >
                  <Input placeholder={`通知 ${index + 1}`} />
                </Form.Item>

                <Form.Item
                  label="通知场景"
                  name={[field.name, 'scenes']}
                  tooltip="可多选：流水线被编辑、运行成功、运行失败、运行取消时分别发送"
                >
                  <Select
                    mode="multiple"
                    placeholder="请选择通知场景"
                    options={PIPELINE_NOTIFY_SCENE_OPTIONS}
                  />
                </Form.Item>

                {/* 对象类型 + 指定对象同一行：选「指定」才展开用户选择，避免恒显一个空控件 */}
                <Form.Item label="通知对象" className="pipeline-notify__target-field">
                  <div className="pipeline-notify__target-row">
                    <Form.Item name={[field.name, 'targetType']} noStyle>
                      <Select options={PIPELINE_NOTIFY_TARGET_TYPE_OPTIONS} />
                    </Form.Item>
                    <Form.Item
                      noStyle
                      shouldUpdate={(prev, next) =>
                        prev.notifyRules?.[field.name]?.targetType !==
                        next.notifyRules?.[field.name]?.targetType
                      }
                    >
                      {({ getFieldValue: get }) =>
                        get(['notifyRules', field.name, 'targetType']) === 'specified' ? (
                          <Form.Item name={[field.name, 'targetIds']} noStyle>
                            <Select
                              mode="multiple"
                              placeholder="请选择用户或用户组"
                              options={PIPELINE_NOTIFY_TARGET_OPTIONS}
                              allowClear
                            />
                          </Form.Item>
                        ) : (
                          <div className="pipeline-notify__target-hint">触发本次运行的用户</div>
                        )
                      }
                    </Form.Item>
                  </div>
                </Form.Item>

                <Form.Item
                  label="通知内容"
                  name={[field.name, 'content']}
                  tooltip={`支持变量：${PIPELINE_NOTIFY_CONTENT_VARIABLES}`}
                >
                  <Input.TextArea
                    placeholder={DEFAULT_NOTIFY_CONTENT}
                    autoSize={{ minRows: 3, maxRows: 6 }}
                  />
                </Form.Item>

                {/* 删除从行尾收进展开体底部：收起态行尾只有「开关 + 箭头」，不给误点机会 */}
                <div className="pipeline-notify__actions">
                  <Button
                    type="text"
                    size="small"
                    danger
                    className="pipeline-notify__remove"
                    icon={<DeleteOutlined />}
                    onClick={onRemove}
                  >
                    删除该通知
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      }}
    </Form.Item>
  );
}

/**
 * 模板同步配置：这条流水线引用哪个模板，以及模板变更时是否覆盖本流水线。
 *
 * 归属「通知及高级配置」——模板能下发的正是本页的触发、运行控制与通知，
 * 用户看到开关时就能对上「覆盖的是上面这几项」。
 * 版式与同页其它字段一致：标签在上、内容在下（不搞「横排标签 + 竖排字段」两套对齐），
 * 单独把模板名称摆出来：只给一个开关的话，无从判断变更从哪来、覆盖什么。
 */
export function TemplateSyncGroup({
  templateAutoSync,
  template,
}: {
  templateAutoSync?: boolean;
  template?: PipelineTemplateRef;
}) {
  return (
    <div className="pipeline-config__group">
      <h4 className="pipeline-config__group-title">模板同步</h4>

      <div className="pipeline-template__ref">
        <div className="pipeline-template__ref-label">引用的模板</div>
        {template ? (
          <div className="pipeline-template__ref-body">
            <span className="pipeline-template__ref-name" title={template.name}>
              {template.name}
            </span>
            <span className="pipeline-template__ref-meta">
              v{template.version} · {template.groupName} · 最近下发 {template.releasedAt}
            </span>
          </div>
        ) : (
          <div className="pipeline-template__ref-empty">未引用模板，配置不受模板下发影响</div>
        )}
      </div>

      <Form.Item
        label={
          <FieldLabel
            text="模板变更时自动同步"
            tip={
              templateAutoSync
                ? '已开启：所引用模板的触发、运行控制与通知配置变更时自动下发到本流水线，手动修改会在下一次模板变更时被覆盖'
                : '开启后，所引用模板的触发、运行控制与通知配置变更时自动下发到本流水线'
            }
          />
        }
        name="templateAutoSync"
        valuePropName="checked"
        className="pipeline-template__sync"
      >
        <Switch disabled={!template} />
      </Form.Item>
    </div>
  );
}
