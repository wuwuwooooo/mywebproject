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
import type { PipelineTemplateRef } from '../../data/mockPipelineTemplates';

/**
 * 流水线「高级配置」页签
 *
 * 版式沿用配置页既有骨架：扁平单列、组内字段紧排、组与组之间靠小标题 + 上间距分隔，
 * 不使用卡片容器与控件下方解释小字（解释统一走标题旁 Tooltip）。
 *
 * 设计取舍：
 * - 「自动触发」不在本页配置，也不展示当前源的触发信息，只提示用户去源里配置——
 *   源级事件（代码提交 / 合并请求 / 标签）的唯一入口是画布上的源卡，本页重复展示会形成两处口径。
 * - 「模板同步配置」与「通知」同页：两者都是模板可下发的平台侧设置，
 *   放在一起才能讲清「模板一变，通知也跟着变」的关系。
 */
interface PipelineAdvancedConfigPanelProps {
  /** 「模板变更时自动同步」开关当前值，仅用于联动展示 */
  templateAutoSync?: boolean;
  /** 本条流水线引用的模板；未引用时展示空态 */
  template?: PipelineTemplateRef;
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
  onOpenSourceDrawer,
}: PipelineAdvancedConfigPanelProps) {
  return (
    <>
      <TriggerConfigGroup onOpenSourceDrawer={onOpenSourceDrawer} />
      <RuntimeConfigGroup />
      <NotifyConfigGroup />
      <TemplateSyncGroup templateAutoSync={templateAutoSync} template={template} />
    </>
  );
}

/* ── 以下四个分组按含义独立导出，配置页按新页签分别组合使用 ── */

/** 触发配置：事件触发入口指向源卡，定时 / Webhook 留在本处 */
export function TriggerConfigGroup({ onOpenSourceDrawer }: { onOpenSourceDrawer?: () => void }) {
  return (
    <div className="pipeline-config__group">
      <h4 className="pipeline-config__group-title">事件触发</h4>

      {/* 自动触发只给入口提示，不展示源的具体配置（避免与源卡形成两套口径） */}
      <div className="pipeline-advanced__notice">
        <InfoCircleOutlined className="pipeline-advanced__notice-icon" />
        <span>
          代码提交、合并请求、标签等事件触发，需在
          {onOpenSourceDrawer ? (
            <button type="button" className="pipeline-advanced__notice-link" onClick={onOpenSourceDrawer}>
              源配置
            </button>
          ) : (
            '源配置'
          )}
          中开启。
        </span>
      </div>
    </div>
  );
}

/** 触发方式：定时与 Webhook（与事件触发同页，构成完整的「什么时候跑」） */
export function TriggerScheduleGroup() {
  return (
    <div className="pipeline-config__group">
      <h4 className="pipeline-config__group-title">定时与外部触发</h4>
      <Form.Item
        label="定时触发"
        name="cron"
        tooltip="按 Cron 表达式周期性触发构建，留空表示不定时触发"
      >
        <Input placeholder="0 2 * * *" allowClear />
      </Form.Item>
      <Form.Item
        label="Webhook 触发"
        name="webhookUrl"
        tooltip="平台生成的回调地址，外部系统调用即可触发构建；清空后不再接受 Webhook 触发"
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
