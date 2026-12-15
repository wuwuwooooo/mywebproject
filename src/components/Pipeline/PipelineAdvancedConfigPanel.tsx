import { useState } from 'react';
import {
  Button,
  Checkbox,
  Dropdown,
  Form,
  Input,
  InputNumber,
  Popover,
  Radio,
  Select,
  Switch,
  Tooltip,
} from 'antd';
import {
  DeleteOutlined,
  DownOutlined,
  InfoCircleOutlined,
  LockOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import {
  DEFAULT_WEBHOOK_BODY,
  GROUP_ROBOT_KIND_OF_METHOD,
  GROUP_ROBOT_METHOD_OPTIONS,
  GROUP_ROBOT_SPECS,
  NOTIFY_CHANGE_SCENE_OPTIONS,
  NOTIFY_CONTENT_PARAM_GROUPS,
  NOTIFY_RUNTIME_SCENE_OPTIONS,
  PIPELINE_NOTIFY_METHOD_OPTIONS,
  PIPELINE_NOTIFY_TARGET_OPTIONS,
  PIPELINE_NOTIFY_TARGET_TYPE_OPTIONS,
  builtInTemplateOf,
  createNotifyRule,
  notifyMethodLabels,
} from '../../data/mockPipelineAdvancedConfig';
import type { GroupRobotKind, NotifyMethod, PipelineNotifyRule } from '../../data/mockPipelines';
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
 *   两处入口也不再各做一块只读汇总——汇总行与下方字段是同一份信息说两遍。
 * - 「模板同步配置」与「通知」同页：两者都是模板可下发的平台侧设置，
 *   放在一起才能讲清「模板一变，通知也跟着变」的关系。
 *
 * 通知块的形态（2026-12-01 按 PM「参考飞书开放平台事件订阅 / Webhook 配置」重做）：
 * - **一张通知 = 一个区块卡**，不是「大容器里排多行」。卡头一行读完「什么场景 / 叫什么 /
 *   发给谁」，卡体按**左标签 + 右控件**竖排字段——这是飞书开放平台配置表单的通行语言。
 * - **默认收起**：通知常配 3~8 条，全铺开会把模板同步推到第三屏；卡头已带摘要，不点开也知道配了什么。
 * - 添加走**通栏虚线块**，不用右上角小文字链——一块可点的区域比一行小链接更好找。
 * - **通知内容不再叠两个边框框**：内置模板降为字段内的一行只读灰字（它本就不可改，
 *   不配占一个边框容器），增补内容才是真正的输入项。
 * - 分区仍在：**继承自全局**（只读 + 可按场景单独开关）与**本流水线自定义**（可增删改）。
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

/** 左标签 + 右控件：卡体内所有字段共用同一档标签宽度，形成一条竖线 */
const NOTIFY_LABEL_COL = { flex: '88px' };
const NOTIFY_WRAPPER_COL = { flex: '1 1 auto' };

export function PipelineAdvancedConfigPanel({
  templateAutoSync,
  template,
  onOpenSourceDrawer,
}: PipelineAdvancedConfigPanelProps) {
  return (
    <>
      <TriggerConfigGroup onOpenSourceDrawer={onOpenSourceDrawer} />
      <TriggerScheduleGroup />
      <RuntimeConfigGroup />
      <NotifyConfigGroup />
      <TemplateSyncGroup templateAutoSync={templateAutoSync} template={template} />
    </>
  );
}

/* ── 以下分组按含义独立导出，配置页按新页签分别组合使用 ── */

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
 * 通知：一张通知一个区块卡，分**继承自全局**与**本流水线自定义**两个分区。
 *
 * 两份都是同一条 `notifyRules`（靠 `source` 区分），因此不存在「继承的改了但自定义没跟上」的两套状态。
 */
export function NotifyConfigGroup() {
  const form = Form.useFormInstance();

  return (
    <Form.List name="notifyRules">
      {(fields, { add, remove }) => {
        /* 按 source 把同一份列表分成两段渲染；source 建好即固定，不随填写变化 */
        const rows = fields.map((field) => ({
          field,
          rule: (form.getFieldValue(['notifyRules', field.name]) ?? {}) as Partial<PipelineNotifyRule>,
        }));
        const globalRows = rows.filter((row) => row.rule.source === 'global');
        const customRows = rows.filter((row) => row.rule.source !== 'global');

        return (
          <div className="pipeline-config__group">
            <h4 className="pipeline-config__group-title">通知</h4>

            {/* ── 分区一：继承自全局（只读 + 可单独开关） ── */}
            {globalRows.length > 0 && (
              <div className="pipeline-notify__section">
                <div className="pipeline-notify__section-head">
                  <LockOutlined className="pipeline-notify__section-icon" />
                  <span className="pipeline-notify__section-title">继承自全局</span>
                  <span className="pipeline-notify__section-hint">
                    由平台管理员在 one 通知设置中统一维护，不可修改，可单独关闭
                  </span>
                </div>
                <div className="pipeline-notify__cards">
                  {globalRows.map(({ field }) => (
                    <InheritedNotifyCard key={field.key} field={field} />
                  ))}
                </div>
              </div>
            )}

            {/* ── 分区二：本流水线自定义（可增删改） ── */}
            <div className="pipeline-notify__section">
              {globalRows.length > 0 && (
                <div className="pipeline-notify__section-head">
                  <span className="pipeline-notify__section-title">本流水线自定义</span>
                  <span className="pipeline-notify__section-hint">
                    仅对本条流水线生效，与继承项同时存在时各发各的
                  </span>
                </div>
              )}

              <div className="pipeline-notify__cards">
                {customRows.map(({ field }, position) => (
                  <NotifyRuleCard
                    key={field.key}
                    field={field}
                    position={position}
                    onRemove={() => remove(field.name)}
                  />
                ))}
              </div>

              {/* 添加走通栏虚线块：一块能点的区域比右上角一行小链接更好找 */}
              <button
                type="button"
                className="pipeline-notify__add"
                onClick={() => add(createNotifyRule(customRows.length + 1))}
              >
                <PlusOutlined />
                {customRows.length === 0 ? '添加第一条通知' : '添加通知'}
              </button>
            </div>
          </div>
        );
      }}
    </Form.List>
  );
}

/** 场景 → 徽标文案与色调。徽标宽度固定，让多张卡的名称左对齐成一条竖线 */
const SCENE_META: Record<string, { label: string; tone: 'danger' | 'success' | 'warning' | 'info' }> = {
  failed: { label: '失败', tone: 'danger' },
  success: { label: '成功', tone: 'success' },
  cancelled: { label: '取消', tone: 'warning' },
  skipped: { label: '跳过', tone: 'info' },
  edited: { label: '编辑', tone: 'info' },
  deleted: { label: '删除', tone: 'danger' },
  created: { label: '新建', tone: 'success' },
};

/** 场景徽标的展示文案：主场景 + 「+N」，完整场景名走 title */
function sceneBadgeOf(scenes: string[]): { text: string; full: string; tone: string } {
  const meta = scenes.map((scene) => SCENE_META[scene]).filter(Boolean);
  const primary = meta[0];
  const full = meta.map((item) => item.label).join('、') || '未设场景';
  return {
    text: primary ? (meta.length > 1 ? `${primary.label}+${meta.length - 1}` : primary.label) : '未设',
    full,
    tone: primary?.tone ?? 'info',
  };
}

/** 指定对象的展示名，用于卡头摘要（不点开也知道发给了谁） */
const TARGET_LABEL_MAP = new Map<string, string>();
PIPELINE_NOTIFY_TARGET_OPTIONS.forEach((group) => {
  (group.options ?? []).forEach((opt) => TARGET_LABEL_MAP.set(opt.value, opt.label));
});

/** 卡头「发给谁」摘要：操作人 / 通知到群 / 未指定 / 某个具体对象 / N 个对象 */
function summarizeTarget(rule?: { targetType?: string; targetIds?: string[] }): string {
  if (!rule) return '';
  if (rule.targetType === 'groupChat') return '通知到群';
  if (rule.targetType !== 'specified') return '触发本次运行的人';
  const ids = rule.targetIds ?? [];
  if (ids.length === 0) return '未选择对象';
  if (ids.length === 1) return TARGET_LABEL_MAP.get(ids[0]) ?? ids[0];
  const first = TARGET_LABEL_MAP.get(ids[0]) ?? ids[0];
  return `${first} 等 ${ids.length} 个对象`;
}

/** 通知对象的说明小字：说明放在字段下方（extra），不占控件宽度 */
const TARGET_TYPE_EXTRA: Record<string, string> = {
  triggerUser: '通知给触发本次运行的用户',
  specified: '从下方名单里选用户或用户组',
  /* 群机器人地址与通知方式一一对应（飞书 / 企微 / 通用 webhook 各是各的地址），
     所以「通知到群」只支持一种方式——切过来时会自动把多选收敛成一个 */
  groupChat: '通过群机器人发到群里。机器人地址与通知方式一一对应，因此通知到群只支持一种方式',
};

/** 场景分两组摊开：用户配通知时想的是「跑挂了要通知」还是「有人动了我的流水线要通知」 */
const RUNTIME_SCENE_VALUES = NOTIFY_RUNTIME_SCENE_OPTIONS.map((item) => item.value);
const CHANGE_SCENE_VALUES = NOTIFY_CHANGE_SCENE_OPTIONS.map((item) => item.value);

/**
 * 通知场景：两个 Checkbox.Group 叠两行、共用同一个 `scenes` 字段。
 *
 * 用 Checkbox 而不是 chip 按钮：chip 是「筛选器」的语言（视图切换那类），
 * 这里是**表单里的一组多选项**，勾选框才表意。两个组各自只负责自己那批取值，
 * 合并时把对方的现值原样带回来，不互相踩。
 */
function NotifySceneField({ fieldName, scenes }: { fieldName: number; scenes: string[] }) {
  const form = Form.useFormInstance();
  const path = ['notifyRules', fieldName, 'scenes'];

  const merge = (part: string[], partValues: string[]) => {
    const rest = scenes.filter((scene) => !part.includes(scene));
    form.setFieldValue(path, [...partValues, ...rest]);
  };

  return (
    <Form.Item label="通知场景" labelCol={NOTIFY_LABEL_COL} wrapperCol={NOTIFY_WRAPPER_COL}>
      <div className="pipeline-notify__scene-rows">
        <div className="pipeline-notify__scene-row">
          <span className="pipeline-notify__scene-prefix">运行态</span>
          <Checkbox.Group
            options={NOTIFY_RUNTIME_SCENE_OPTIONS}
            value={scenes.filter((scene) => RUNTIME_SCENE_VALUES.includes(scene))}
            onChange={(value) => merge(RUNTIME_SCENE_VALUES, value as string[])}
          />
        </div>
        <div className="pipeline-notify__scene-row">
          <span className="pipeline-notify__scene-prefix">变更态</span>
          <Checkbox.Group
            options={NOTIFY_CHANGE_SCENE_OPTIONS}
            value={scenes.filter((scene) => CHANGE_SCENE_VALUES.includes(scene))}
            onChange={(value) => merge(CHANGE_SCENE_VALUES, value as string[])}
          />
        </div>
      </div>
    </Form.Item>
  );
}

/**
 * 群机器人配置：**按通知方式换一套表单**。
 *
 * 三类机器人字段不同——飞书多一个签名密钥、通用 webhook 多请求体、企微只要地址。
 * 字段构成由 `GROUP_ROBOT_SPECS` 一处定义，组件只按开关渲染，不在 JSX 里写三份分支。
 */
function GroupRobotFields({ fieldName, kind }: { fieldName: number; kind: GroupRobotKind }) {
  const spec = GROUP_ROBOT_SPECS[kind];
  return (
    <>
      <Form.Item
        label={spec.hasSecret ? 'Webhook 地址' : '地址'}
        name={[fieldName, 'groupWebhook']}
        labelCol={NOTIFY_LABEL_COL}
        wrapperCol={NOTIFY_WRAPPER_COL}
        rules={[
          { required: true, message: `请填写${spec.addressLabel}` },
          { type: 'url', message: '请输入合法的地址（http/https 开头）' },
        ]}
        extra={spec.addressExtra}
      >
        <Input placeholder={spec.addressPlaceholder} allowClear />
      </Form.Item>

      {spec.hasSecret && (
        <Form.Item
          label="签名密钥"
          name={[fieldName, 'groupWebhookSecret']}
          labelCol={NOTIFY_LABEL_COL}
          wrapperCol={NOTIFY_WRAPPER_COL}
          tooltip="机器人开启「签名校验」时才需要填；未开启可留空"
        >
          <Input placeholder="机器人安全设置里的签名密钥" allowClear />
        </Form.Item>
      )}

      {spec.hasRequest && (
        <Form.Item
          label="请求体模板"
          name={[fieldName, 'groupWebhookBody']}
          labelCol={NOTIFY_LABEL_COL}
          wrapperCol={NOTIFY_WRAPPER_COL}
          tooltip="平台以 POST 调用回调地址，请求体按此模板渲染；可插入流水线参数"
        >
          <Input.TextArea placeholder={DEFAULT_WEBHOOK_BODY} autoSize={{ minRows: 4, maxRows: 8 }} />
        </Form.Item>
      )}
    </>
  );
}

/**
 * 通知内容：**内置模板固定不可选** + 用户增补 + 参数插入，**不做预览**。
 *
 * 「内置模板默认不占位」——它不可改，常驻展示只会跟增补输入框抢注意力、
 * 把卡体撑长。改成字段下方一个「查看内置模板」文字按钮，点了用 Popover 看，
 * 默认收起。按钮与「插入参数」同排：左边是「看系统给什么」，右边是「往里加什么」。
 */
function NotifyContentFields({ fieldName, scenes }: { fieldName: number; scenes: string[] }) {
  const form = Form.useFormInstance();
  const template = builtInTemplateOf(scenes);

  const insertParam = (param: string) => {
    const path = ['notifyRules', fieldName, 'content'];
    const current = (form.getFieldValue(path) as string | undefined) ?? '';
    const next = current ? `${current}${current.endsWith(' ') ? '' : ' '}${param}` : param;
    form.setFieldValue(path, next);
  };

  return (
    <Form.Item
      label="通知内容"
      labelCol={NOTIFY_LABEL_COL}
      wrapperCol={NOTIFY_WRAPPER_COL}
      className="pipeline-notify__content-item"
    >
      <Form.Item name={[fieldName, 'content']} noStyle>
        <Input.TextArea
          className="pipeline-notify__append"
          placeholder="在内置模板之后追加内容；可插入系统变量与流水线参数，不填则只发内置模板。"
          autoSize={{ minRows: 3, maxRows: 6 }}
        />
      </Form.Item>

      <div className="pipeline-notify__content-actions">
        <Popover
          trigger="click"
          placement="bottomLeft"
          title="内置模板（固定，不可修改）"
          content={<div className="pipeline-notify__builtin-text">{template}</div>}
        >
          <Button type="link" size="small" className="pipeline-notify__link-btn">
            查看内置模板
          </Button>
        </Popover>

        <Dropdown
          trigger={['click']}
          menu={{
            items: NOTIFY_CONTENT_PARAM_GROUPS.map((group) => ({
              key: group.label,
              type: 'group' as const,
              label: group.label,
              children: group.options.map((option) => ({
                key: option.value,
                label: `${option.label}  ${option.value}`,
              })),
            })),
            onClick: ({ key }) => insertParam(key),
          }}
        >
          <Button type="link" size="small" className="pipeline-notify__link-btn">
            插入参数
          </Button>
        </Dropdown>
      </div>
    </Form.Item>
  );
}

/**
 * 继承卡：**只读**——卡头没有展开箭头、卡体不存在、没有删除入口，只留一个开关。
 *
 * 与自定义卡的区别刻意做在「少了两样东西」上，而不是换一套卡样式：
 * 一眼能看出这批不归我改，但仍归我决定发不发。
 */
function InheritedNotifyCard({ field }: { field: { name: number; key: number } }) {
  /* 用 shouldUpdate + getFieldValue 而不是 useWatch：
     实测 useWatch 在这层取不到 Form.List 里的值，卡片会全渲染成「未设」 */
  return (
    <Form.Item
      noStyle
      shouldUpdate={(prev, next) => prev.notifyRules?.[field.name] !== next.notifyRules?.[field.name]}
    >
      {({ getFieldValue }) => {
        const rule = getFieldValue(['notifyRules', field.name]) as Partial<PipelineNotifyRule> | undefined;
        const badge = sceneBadgeOf(rule?.scenes ?? []);
        const isOff = rule?.enabled === false;
        const name = (rule?.name ?? '').trim() || '未命名通知';

        return (
          <div className={`pipeline-notify-card pipeline-notify-card--inherited${isOff ? ' is-off' : ''}`}>
            <div className="pipeline-notify-card__head pipeline-notify-card__head--static">
              <span
                className={`pipeline-notify__scene pipeline-notify__scene--${badge.tone}`}
                title={badge.full}
              >
                {badge.text}
              </span>
              <span className="pipeline-notify-card__title" title={name}>
                {name}
              </span>
              <span className="pipeline-notify-card__meta">
                {notifyMethodLabels(rule?.methods)} · {summarizeTarget(rule)}
              </span>
              <span className="pipeline-notify__inherit-tag">继承</span>
              <Form.Item
                name={[field.name, 'enabled']}
                valuePropName="checked"
                className="pipeline-notify__switch"
                noStyle
              >
                <Switch size="small" />
              </Form.Item>
            </div>
          </div>
        );
      }}
    </Form.Item>
  );
}

/**
 * 自定义通知卡：卡头（场景徽标 + 名称 + 方式·对象摘要 + 开关 + 折叠箭头）+ 卡体（左标签右控件竖排）。
 *
 * 默认收起：通知常配 3~8 条，全铺开会把「模板同步」推到第三屏；卡头已带摘要，不点开也知道配了什么。
 * 卡体字段顺序按用户填写的实际顺序排：叫什么 → 什么时候发 → 怎么发 → 发给谁 → 发什么内容。
 */
function NotifyRuleCard({
  field,
  position,
  onRemove,
}: {
  field: { name: number; key: number };
  position: number;
  onRemove: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const form = Form.useFormInstance();

  return (
    <Form.Item
      noStyle
      shouldUpdate={(prev, next) => prev.notifyRules?.[field.name] !== next.notifyRules?.[field.name]}
    >
      {({ getFieldValue }) => {
        const rule = getFieldValue(['notifyRules', field.name]) as
          | Partial<PipelineNotifyRule>
          | undefined;

        const scenes = rule?.scenes ?? [];
        const badge = sceneBadgeOf(scenes);
        const isGroupChat = rule?.targetType === 'groupChat';
        const robotKind: GroupRobotKind | undefined = isGroupChat
          ? rule?.groupRobotKind ?? GROUP_ROBOT_KIND_OF_METHOD[(rule?.methods ?? [])[0] as NotifyMethod]
          : undefined;

        const name = (rule?.name ?? '').trim();
        const title =
          name || (scenes[0] ? `${SCENE_META[scenes[0]]?.label ?? ''}通知` : `通知 ${position + 1}`);
        const isOff = rule?.enabled === false;

        return (
          <div
            className={`pipeline-notify-card${expanded ? ' is-expanded' : ''}${isOff ? ' is-off' : ''}`}
          >
            <div
              className="pipeline-notify-card__head"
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
                className={`pipeline-notify__scene pipeline-notify__scene--${badge.tone}`}
                title={badge.full}
              >
                {badge.text}
              </span>
              <span className="pipeline-notify-card__title" title={title}>
                {title}
              </span>
              {/* 摘要：不点开也知道「用什么发、发给谁」 */}
              <span className="pipeline-notify-card__meta">
                {notifyMethodLabels(rule?.methods)} · {summarizeTarget(rule)}
              </span>
              <Form.Item
                name={[field.name, 'enabled']}
                valuePropName="checked"
                className="pipeline-notify__switch"
                noStyle
              >
                <Switch size="small" onClick={(_, e) => e.stopPropagation()} />
              </Form.Item>
              <DownOutlined className={`pipeline-notify-card__arrow${expanded ? ' is-expanded' : ''}`} />
            </div>

            {expanded && (
              <div className="pipeline-notify-card__body">
                <Form.Item
                  label="通知名称"
                  name={[field.name, 'name']}
                  labelCol={NOTIFY_LABEL_COL}
                  wrapperCol={NOTIFY_WRAPPER_COL}
                  rules={[{ required: true, message: '请输入通知名称' }]}
                >
                  <Input placeholder={`通知 ${position + 1}`} />
                </Form.Item>

                <NotifySceneField fieldName={field.name} scenes={scenes} />

                {/* 通知到群时，通知方式收窄为三个群能力渠道且单选——一条群消息对应一个机器人 */}
                {isGroupChat ? (
                  <Form.Item
                    label="群机器人"
                    name={[field.name, 'methods']}
                    labelCol={NOTIFY_LABEL_COL}
                    wrapperCol={NOTIFY_WRAPPER_COL}
                    tooltip="机器人地址与通知方式一一对应（飞书 / 企微 / 通用 webhook 各是各的地址），所以只能选一种；站内信与邮件按人投递，不出现在群通知里"
                    rules={[{ required: true, message: '请选择群机器人类型' }]}
                    getValueProps={(value: NotifyMethod[] | undefined) => ({
                      value: Array.isArray(value) ? value[0] : value,
                    })}
                    normalize={(value: NotifyMethod | undefined) => (value ? [value] : [])}
                  >
                    <Radio.Group
                      options={GROUP_ROBOT_METHOD_OPTIONS.map((item) => ({
                        label: item.label,
                        value: item.value,
                      }))}
                    />
                  </Form.Item>
                ) : (
                  <Form.Item
                    label="通知方式"
                    name={[field.name, 'methods']}
                    labelCol={NOTIFY_LABEL_COL}
                    wrapperCol={NOTIFY_WRAPPER_COL}
                    tooltip="可多选：同一条通知可同时走几个渠道；通知到群请把通知对象改成「通知到群」"
                    rules={[{ required: true, message: '请至少选择一种通知方式' }]}
                  >
                    <Checkbox.Group
                      options={PIPELINE_NOTIFY_METHOD_OPTIONS.map((item) => ({
                        label: item.label,
                        value: item.value,
                      }))}
                    />
                  </Form.Item>
                )}

                {/* 通知对象不用 name 绑定，改手写 value/onChange：
                    切到 / 切出「通知到群」时要顺带归一通知方式，光靠字段绑定做不到 */}
                <Form.Item
                  label="通知对象"
                  labelCol={NOTIFY_LABEL_COL}
                  wrapperCol={NOTIFY_WRAPPER_COL}
                  extra={TARGET_TYPE_EXTRA[rule?.targetType ?? 'triggerUser']}
                >
                  <Select
                    value={rule?.targetType ?? 'triggerUser'}
                    options={PIPELINE_NOTIFY_TARGET_TYPE_OPTIONS}
                    onChange={(next: string) => {
                      const path = ['notifyRules', field.name];
                      const currentMethods = (rule?.methods ?? []) as NotifyMethod[];
                      if (next === 'groupChat') {
                        /* 通知到群只允许一种方式：从已选里挑出群能力的那一类，多选收敛成单选 */
                        const capable = currentMethods.filter(
                          (method) => GROUP_ROBOT_KIND_OF_METHOD[method],
                        );
                        form.setFieldValue([...path, 'methods'], capable.slice(0, 1));
                        form.setFieldValue(
                          [...path, 'groupRobotKind'],
                          capable[0] ? GROUP_ROBOT_KIND_OF_METHOD[capable[0]] : undefined,
                        );
                      } else if (rule?.targetType === 'groupChat') {
                        /* 从「通知到群」切回来：这一个方式是给群机器人选的，
                           按人投递要重新挑渠道，所以一并清掉（必填校验会提示重选） */
                        form.setFieldValue([...path, 'methods'], []);
                        form.setFieldValue([...path, 'groupRobotKind'], undefined);
                      }
                      form.setFieldValue([...path, 'targetType'], next);
                    }}
                  />
                </Form.Item>

                {/* 条件字段：跟着对象类型长出来，不留空控件 */}
                {rule?.targetType === 'specified' && (
                  <Form.Item
                    label="通知成员"
                    name={[field.name, 'targetIds']}
                    labelCol={NOTIFY_LABEL_COL}
                    wrapperCol={NOTIFY_WRAPPER_COL}
                    rules={[{ required: true, message: '请选择要通知的用户或用户组' }]}
                  >
                    <Select
                      mode="multiple"
                      placeholder="请选择用户或用户组"
                      options={PIPELINE_NOTIFY_TARGET_OPTIONS}
                      allowClear
                    />
                  </Form.Item>
                )}

                {isGroupChat && robotKind && <GroupRobotFields fieldName={field.name} kind={robotKind} />}

                <NotifyContentFields fieldName={field.name} scenes={scenes} />

                <div className="pipeline-notify-card__foot">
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
              {template.groupName} · 最近下发 {template.releasedAt}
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
