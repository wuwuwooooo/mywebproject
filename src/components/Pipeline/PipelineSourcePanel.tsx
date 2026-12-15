import { useEffect, useMemo, useState } from 'react';
import { Button, Checkbox, Collapse, Input, Select, Switch, Tooltip, Typography, message } from 'antd';
import {
  CheckCircleFilled,
  CloseOutlined,
  DeleteOutlined,
  DownOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  RightOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  DELIVERY_REF_OPTIONS,
  DELIVERY_SOURCE_KIND_LABEL,
  GERRIT_ACCOUNT_OPTIONS,
  GERRIT_ENDPOINT_OPTIONS,
  GERRIT_LABEL_OPTIONS,
  PIPELINE_SOURCE_KIND_META,
  SOURCE_BRANCH_OPTIONS,
  SOURCE_REF_OPTIONS,
  SOURCE_WEBHOOK_DOC_URL,
  canFollowRepoPermission,
  createDefaultTriggerConfig,
  createDefaultVoteConfig,
  getRules,
  getTriggerEvents,
  isCodeKind,
  isGerritKind,
  isNativeKind,
  isValidWorkspaceId,
  type DeliverySourceKind,
  type GerritVoteConfig,
  type PipelineSource,
  type PipelineSourceKind,
  type TriggerEventDef,
  type TriggerRuleDef,
  type TriggerRuleValue,
} from '../../data/mockPipelineSources';
import { SOURCE_ICONS } from './pipelineSourceIcons';
import '../../styles/pipelineSourceEdit.css';

/** 抽屉内常驻的源类型，其余收进「更多源」；Gerrit 是本期新增能力，前置到常驻位 */
const PRIMARY_KINDS: PipelineSourceKind[] = ['code', 'gitlab', 'gerrit', 'svn'];
const EXTRA_KINDS = (Object.keys(PIPELINE_SOURCE_KIND_META) as PipelineSourceKind[]).filter(
  (k) => !PRIMARY_KINDS.includes(k),
);

/** 具体对象的候选：交付源按产品 / 服务分开取，其它源沿用类型清单 */
function refOptionsOf(source: PipelineSource): string[] {
  if (source.kind === 'delivery') {
    return DELIVERY_REF_OPTIONS[source.deliveryKind ?? 'product'];
  }
  return SOURCE_REF_OPTIONS[source.kind];
}

/** 字段标签 + 可选的必填星号 / 说明 */
function FieldLabel({
  text,
  required,
  tip,
}: {
  text: string;
  required?: boolean;
  tip?: string;
}) {
  return (
    <span className="pipeline-source-edit__label">
      {required && <span className="pipeline-source-edit__required">*</span>}
      {text}
      {tip && (
        <Tooltip title={tip}>
          <QuestionCircleOutlined className="pipeline-source-edit__label-tip" />
        </Tooltip>
      )}
    </span>
  );
}

/**
 * 一条匹配规则（可增删的多行输入）。
 * 有 modeOptions 的规则左侧多一个匹配方式下拉（正则匹配/排除、精确/正则），
 * 两者拼成一体：下拉右圆角归零、输入框左圆角归零。
 */
function RuleList({
  rule,
  values,
  onChange,
}: {
  rule: TriggerRuleDef;
  values: TriggerRuleValue[];
  onChange: (next: TriggerRuleValue[]) => void;
}) {
  const patch = (index: number, next: Partial<TriggerRuleValue>) => {
    onChange(values.map((item, i) => (i === index ? { ...item, ...next } : item)));
  };

  return (
    <div className="pipeline-source-edit__rule">
      <div className="pipeline-source-edit__rule-head">
        <FieldLabel text={rule.label} tip={rule.tip} />
        <Button
          type="link"
          size="small"
          className="pipeline-source-edit__rule-add"
          onClick={() =>
            onChange([
              ...values,
              { mode: rule.modeOptions?.[0]?.value, pattern: '' },
            ])
          }
        >
          <PlusOutlined /> 添加
        </Button>
      </div>

      {values.length === 0 && (
        <p className="pipeline-source-edit__rule-empty">未添加规则，命中任意值都会触发</p>
      )}

      {values.map((value, index) => (
        <div key={index} className="pipeline-source-edit__rule-item">
          {rule.modeOptions && (
            <Select
              value={value.mode ?? rule.modeOptions[0].value}
              options={rule.modeOptions}
              onChange={(mode) => patch(index, { mode })}
              className="pipeline-source-edit__rule-mode"
              popupMatchSelectWidth={false}
            />
          )}
          <Input
            value={value.pattern}
            placeholder={rule.placeholder ?? '请输入匹配规则'}
            onChange={(e) => patch(index, { pattern: e.target.value })}
          />
          <Button
            type="text"
            size="small"
            icon={<CloseOutlined />}
            className="pipeline-source-edit__rule-delete"
            title="删除该规则"
            onClick={() => onChange(values.filter((_, i) => i !== index))}
          />
        </div>
      ))}
    </div>
  );
}

interface PipelineSourcePanelProps {
  /** 抽屉关闭回调 */
  onClose?: () => void;
  /** 当前流水线的全部源（受控）：一个源阶段下可并行挂多个源 */
  sources: PipelineSource[];
  onSourcesChange: (next: PipelineSource[]) => void;
  /** 打开时定位到哪个源；不传默认第一个 */
  initialSourceId?: string;
  /**
   * 仓库级流水线：源已固定为当前代码库。
   * 抽屉里不出现加源 / 删源 / 源切换，也不出现「源配置」（源类型、具体对象、默认分支），
   * 于是用户改不了源本身；仍可改的是**自动触发配置**与**工作目录**。
   */
  repoScoped?: boolean;
}

/**
 * 流水线源配置面板（0904 迭代）
 *
 * 结构：源阶段下可并行挂多个源，抽屉内按「源」切换编辑，每个源三块配置——
 *  1. 源配置：源类型 → 所属空间 → 具体对象 → 默认分支
 *  2. 自动触发配置：启用开关 + 触发事件（事件勾选后展开各自的匹配规则）
 *  3. 工作区配置：唯一标识（全局唯一），代码类源另有工作目录
 *
 * 全家桶产品（代码库 / 制品库 / 流水线 / 集成交付）开箱即可自动触发；
 * 第三方系统（GitLab / SVN / JFrog）需先在对方系统配好 Webhook，否则事件到不了本平台，
 * 因此这里给一条明确提示 + 配置文档入口，而不是让用户开了开关却等不到构建。
 */
export function PipelineSourcePanel({
  onClose,
  sources,
  onSourcesChange,
  initialSourceId,
  repoScoped,
}: PipelineSourcePanelProps) {
  const [selectedId, setSelectedId] = useState<string | undefined>(
    () => initialSourceId ?? sources[0]?.id,
  );
  /** 校验提示只在用户动过对应字段后出现，避免一打开就是红的 */
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialSourceId) setSelectedId(initialSourceId);
  }, [initialSourceId]);

  // 源被删空或当前源不存在时，回落到第一个
  const selected = useMemo(
    () => sources.find((s) => s.id === selectedId) ?? sources[0],
    [sources, selectedId],
  );

  useEffect(() => {
    if (selected && selected.id !== selectedId) setSelectedId(selected.id);
  }, [selected, selectedId]);

  useEffect(() => {
    setTouched({});
  }, [selected?.id]);

  if (!selected) return null;

  const meta = PIPELINE_SOURCE_KIND_META[selected.kind];
  const codeKind = isCodeKind(selected.kind);
  const nativeKind = isNativeKind(selected.kind);
  const gerritKind = isGerritKind(selected.kind);
  /** 交付源才需要区分产品 / 服务，其它源没有这一层 */
  const deliveryKind = selected.kind === 'delivery' ? selected.deliveryKind ?? 'product' : undefined;
  const events = getTriggerEvents(selected.kind);
  const vote: GerritVoteConfig = selected.vote ?? createDefaultVoteConfig(false);
  /** 「跟随代码库权限触发」只在代码库源且自动触发开启时才有意义 */
  const showFollowRepoPermission = canFollowRepoPermission(selected.kind, selected.trigger);

  const updateSelected = (patch: Partial<PipelineSource>) => {
    onSourcesChange(sources.map((s) => (s.id === selected.id ? { ...s, ...patch } : s)));
  };

  /* ── 源配置 ── */

  const changeKind = (kind: PipelineSourceKind) => {
    if (kind === selected.kind) return;
    // 换源类型等于换了一个源：对象、分支、触发规则都归属于旧类型，一并重置
    updateSelected({
      kind,
      refKey: '',
      displayName: '',
      defaultBranch: isCodeKind(kind) ? 'master' : undefined,
      trigger: createDefaultTriggerConfig(false),
      workspaceId: '',
      workspaceDir: isCodeKind(kind) ? './' : undefined,
      vote: isGerritKind(kind) ? createDefaultVoteConfig(false) : undefined,
      gerritEndpoint: undefined,
      /* 交付源先落一个默认种类，否则「产品 / 服务」这一层永远是空的 */
      deliveryKind: kind === 'delivery' ? 'product' : undefined,
    });
  };

  /** 交付源切换产品 / 服务：对象清单跟着换，原来选的那个属于另一侧，必须清掉 */
  const changeDeliveryKind = (deliveryKind: DeliverySourceKind) => {
    if (deliveryKind === selected.deliveryKind) return;
    updateSelected({ deliveryKind, refKey: '', displayName: '', workspaceId: '' });
  };

  const changeRefKey = (refKey: string) => {
    // 首次选对象时把唯一标识 / 工作目录按默认规则补齐；用户改过就不再覆盖
    const patch: Partial<PipelineSource> = { refKey, displayName: refKey };
    if (!selected.workspaceId) patch.workspaceId = refKey;
    if (codeKind && (!selected.workspaceDir || selected.workspaceDir === './')) {
      patch.workspaceDir = './';
    }
    updateSelected(patch);
  };

  /* ── 自动触发 ── */

  const updateTrigger = (updater: (prev: PipelineSource['trigger']) => PipelineSource['trigger']) => {
    updateSelected({ trigger: updater(selected.trigger) });
  };

  const toggleEvent = (event: TriggerEventDef) => {
    updateTrigger((prev) => {
      const nextEnabled = !prev.events[event.key];
      const nextRules = { ...prev.rules };
      // 关闭事件时保留已填规则：再次勾选能接着用，不必重填
      if (nextEnabled && !nextRules[event.rules[0]?.key]) {
        for (const rule of event.rules) nextRules[rule.key] = nextRules[rule.key] ?? [];
      }
      return { ...prev, events: { ...prev.events, [event.key]: nextEnabled }, rules: nextRules };
    });
  };

  const changeRules = (ruleKey: string, next: TriggerRuleValue[]) => {
    updateTrigger((prev) => ({ ...prev, rules: { ...prev.rules, [ruleKey]: next } }));
  };

  /* ── Gerrit 投票回写 ── */

  const updateVote = (patch: Partial<GerritVoteConfig>) => {
    updateSelected({ vote: { ...vote, ...patch } });
  };

  /* ── 工作区 ── */

  const idValue = selected.workspaceId.trim();
  const idError = !idValue
    ? '唯一标识不能为空'
    : !isValidWorkspaceId(idValue)
      ? '仅支持英文、数字、下划线和中划线'
      : sources.some((s) => s.id !== selected.id && s.workspaceId.trim() === idValue)
        ? '唯一标识已被其他源占用，请换一个'
        : null;
  const dirValue = selected.workspaceDir ?? '';
  const dirError = !codeKind
    ? null
    : !dirValue.trim()
      ? '工作目录不能为空'
      : dirValue.trim().startsWith('/')
        ? '请填写相对路径，不要以 / 开头'
        : null;

  const webhookUrl = `https://pipe.example.com/webhook/${idValue || 'source'}`;

  return (
    <div className="pipeline-source-edit">
      {/* ── 抽屉头部：标题 + 源数量 + 加源 / 删源 / 关闭（仓库级只保留关闭） ── */}
      <div className="pipeline-source-edit__header">
        <span className="pipeline-source-edit__title">
          编辑源信息
        </span>
        {!repoScoped && (
          <span className="pipeline-source-edit__count">{sources.length} 个源</span>
        )}
        <span className="pipeline-source-edit__header-actions">
          {!repoScoped && (
            <>
          <Tooltip title="再添加一个源（多个源并行拉取）">
            <Button
              type="text"
              size="small"
              icon={<PlusOutlined />}
              className="pipeline-source-edit__header-btn"
              onClick={() => {
                const id = `src-new-${Date.now()}`;
                const next: PipelineSource = {
                  id,
                  order: sources.length + 1,
                  kind: 'code',
                  displayName: '',
                  refKey: '',
                  defaultBranch: 'master',
                  trigger: createDefaultTriggerConfig(false),
                  workspaceId: '',
                  workspaceDir: './',
                };
                onSourcesChange([...sources, next]);
                setSelectedId(id);
              }}
            />
          </Tooltip>
          <Tooltip title={sources.length <= 1 ? '至少保留一个源' : '删除当前源'}>
            <Button
              type="text"
              size="small"
              icon={<DeleteOutlined />}
              disabled={sources.length <= 1}
              className="pipeline-source-edit__header-btn"
              onClick={() => {
                if (sources.length <= 1) return;
                onSourcesChange(sources.filter((s) => s.id !== selected.id));
                message.success('已删除当前源');
              }}
            />
          </Tooltip>
            </>
          )}
          <span className="pipeline-source-edit__header-divider" aria-hidden />
          <Tooltip title="关闭">
            <Button
              type="text"
              size="small"
              icon={<CloseOutlined />}
              className="pipeline-source-edit__header-btn"
              onClick={() => onClose?.()}
            />
          </Tooltip>
        </span>
      </div>

      {/* ── 源切换条：一个源阶段下并行挂的多个源，点一下切到那个源编辑 ──
          仓库级流水线只有一个固定源，不需要切换条 */}
      {!repoScoped && (
      <div className="pipeline-source-edit__tabs" role="tablist">
        {sources.map((source) => {
          const sourceMeta = PIPELINE_SOURCE_KIND_META[source.kind];
          const active = source.id === selected.id;
          return (
            <button
              key={source.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`pipeline-source-edit__tab${active ? ' is-active' : ''}`}
              onClick={() => setSelectedId(source.id)}
            >
              <span className="pipeline-source-edit__tab-icon">{SOURCE_ICONS[source.kind]}</span>
              <span className="pipeline-source-edit__tab-name" title={source.displayName || sourceMeta.label}>
                {source.displayName || `未命名${sourceMeta.label}`}
              </span>
            </button>
          );
        })}
      </div>
      )}

      <div className="pipeline-source-edit__body">
        <Collapse
          bordered={false}
          ghost
          defaultActiveKey={repoScoped ? ['trigger'] : ['source']}
          expandIconPlacement="end"
          expandIcon={({ isActive }) => (isActive ? <DownOutlined /> : <RightOutlined />)}
          className="pipeline-source-edit__collapse"
          items={[
            /* ══ 1. 源配置 ══ */
            {
              key: 'source',
              label: '源配置',
              children: (
                <>
                  <div className="pipeline-source-edit__field">
                    <FieldLabel text="源类型" required />
                    <div className="pipeline-source-edit__kind">
                      {PRIMARY_KINDS.map((kind) => {
                        const kindMeta = PIPELINE_SOURCE_KIND_META[kind];
                        const active = selected.kind === kind;
                        return (
                          <button
                            key={kind}
                            type="button"
                            className={`pipeline-source-edit__kind-chip${active ? ' is-active' : ''}`}
                            onClick={() => changeKind(kind)}
                          >
                            <span className="pipeline-source-edit__kind-icon">
                              {SOURCE_ICONS[kind]}
                            </span>
                            {kindMeta.label}
                            {active && <CheckCircleFilled className="pipeline-source-edit__kind-check" />}
                          </button>
                        );
                      })}
                      <Select
                        value={EXTRA_KINDS.includes(selected.kind) ? selected.kind : undefined}
                        placeholder="更多源"
                        popupMatchSelectWidth={false}
                        className="pipeline-source-edit__kind-more"
                        options={EXTRA_KINDS.map((kind) => ({
                          value: kind,
                          label: PIPELINE_SOURCE_KIND_META[kind].label,
                        }))}
                        onChange={(kind) => changeKind(kind as PipelineSourceKind)}
                      />
                    </div>
                  </div>

                  {gerritKind && (
                    <div className="pipeline-source-edit__field">
                      <FieldLabel
                        text="服务地址"
                        required
                        tip="Gerrit 站点的访问地址，决定项目列表与变更事件的来源"
                      />
                      <Select
                        value={selected.gerritEndpoint || undefined}
                        placeholder="请选择 Gerrit 服务地址"
                        options={GERRIT_ENDPOINT_OPTIONS.map((v) => ({ value: v, label: v }))}
                        onChange={(gerritEndpoint) => updateSelected({ gerritEndpoint })}
                        className="pipeline-source-edit__control"
                      />
                    </div>
                  )}

                  {(meta.category === 'code' || meta.category === 'artifact') && (
                    <div className="pipeline-source-edit__field">
                      <FieldLabel text="所属空间" tip="源所在的工作空间，决定可选的具体对象范围" />
                      <Select
                        value={selected.space || undefined}
                        placeholder="请选择所属空间"
                        options={
                          selected.space
                            ? [{ value: selected.space, label: selected.space }]
                            : [{ value: 'osc/osc-admin', label: 'osc/osc-admin' }]
                        }
                        onChange={(space) => updateSelected({ space })}
                        className="pipeline-source-edit__control"
                      />
                    </div>
                  )}

                  {/* 交付源先分「产品 / 服务」：这两类对象的版本不能互换，选错就是发错东西 */}
                  {deliveryKind && (
                    <div className="pipeline-source-edit__field">
                      <FieldLabel
                        text="交付对象"
                        required
                        tip="产品源只能选产品版本，服务源只能选服务版本，两者不可互换"
                      />
                      <Select
                        value={selected.deliveryKind ?? 'product'}
                        placeholder="请选择交付对象"
                        options={(Object.keys(DELIVERY_SOURCE_KIND_LABEL) as DeliverySourceKind[]).map(
                          (kind) => ({ value: kind, label: DELIVERY_SOURCE_KIND_LABEL[kind] }),
                        )}
                        onChange={(v) => changeDeliveryKind(v as DeliverySourceKind)}
                        className="pipeline-source-edit__control"
                      />
                    </div>
                  )}

                  <div className="pipeline-source-edit__field">
                    <FieldLabel text={meta.refLabel} required />
                    <Select
                      value={selected.refKey || undefined}
                      placeholder={`请选择${meta.refLabel}`}
                      showSearch
                      options={refOptionsOf(selected).map((v) => ({ value: v, label: v }))}
                      onChange={(v) => changeRefKey(v)}
                      className="pipeline-source-edit__control"
                    />
                  </div>

                  {codeKind && (
                    <div className="pipeline-source-edit__field">
                      <FieldLabel
                        text="默认分支"
                        required
                        tip="触发事件里未匹配到分支时，用这个分支的代码运行"
                      />
                      <Select
                        value={selected.defaultBranch || undefined}
                        placeholder="请选择默认分支"
                        options={SOURCE_BRANCH_OPTIONS.map((b) => ({ value: b, label: b }))}
                        onChange={(defaultBranch) => updateSelected({ defaultBranch })}
                        className="pipeline-source-edit__control"
                      />
                    </div>
                  )}
                </>
              ),
            },

            /* ══ 2. 自动触发配置 ══ */
            {
              key: 'trigger',
              label: '自动触发配置',
              children: (
                <>
                  <div className="pipeline-source-edit__field pipeline-source-edit__switch-row">
                    <FieldLabel text="启用自动触发" />
                    <Switch
                      checked={selected.trigger.enabled}
                      onChange={(enabled) => updateTrigger((prev) => ({ ...prev, enabled }))}
                    />
                  </div>

                  {!selected.trigger.enabled ? (
                    <p className="pipeline-source-edit__hint">
                      开启后，{meta.label}上的事件可自动触发本条流水线；关闭时只能手动运行。
                    </p>
                  ) : (
                    /*
                      全家桶源开启后不再给「保存后立即生效」的绿条：
                      这属于产品默认行为，说了也是废话，反而把下面的触发事件挤下去。
                      只有第三方源才需要提示——不配 Webhook 就等不到事件，那是真的要动手。
                    */
                    !nativeKind && (
                      <div className="pipeline-source-edit__notice is-warning">
                        <WarningOutlined className="pipeline-source-edit__notice-icon is-warning" />
                        <div>
                          <p className="pipeline-source-edit__notice-line">
                            {meta.label}属于第三方系统，事件不会自动送达。需先在 {meta.label} 项目里配置
                            Webhook 指向下方地址，保存本页后才能真正触发。
                          </p>
                          <div className="pipeline-source-edit__webhook">
                            <Typography.Text
                              className="pipeline-source-edit__webhook-url"
                              ellipsis={{ tooltip: webhookUrl }}
                            >
                              {webhookUrl}
                            </Typography.Text>
                            <Typography.Text
                              copyable={{ text: webhookUrl, tooltips: ['复制地址', '已复制'] }}
                              className="pipeline-source-edit__webhook-copy"
                            />
                          </div>
                          <a
                            href={SOURCE_WEBHOOK_DOC_URL}
                            target="_blank"
                            rel="noreferrer"
                            className="pipeline-source-edit__notice-link"
                          >
                            查看 {meta.label} Webhook 配置方式 →
                          </a>
                        </div>
                      </div>
                    )
                  )}

                  {selected.trigger.enabled && (
                    <div className="pipeline-source-edit__events">
                      <div className="pipeline-source-edit__events-head">
                        <FieldLabel text="触发事件" required tip="可多选；每个事件可单独设置匹配规则" />
                      </div>

                      {events.map((event) => {
                        const active = Boolean(selected.trigger.events[event.key]);
                        return (
                          <div key={event.key} className="pipeline-source-edit__event">
                            <Checkbox checked={active} onChange={() => toggleEvent(event)}>
                              <span className="pipeline-source-edit__event-label">
                                {event.label}
                                {event.tip && (
                                  <Tooltip title={event.tip}>
                                    <QuestionCircleOutlined className="pipeline-source-edit__label-tip" />
                                  </Tooltip>
                                )}
                              </span>
                            </Checkbox>

                            {active && (
                              <div className="pipeline-source-edit__event-rules">
                                {event.rules.map((rule) => (
                                  <RuleList
                                    key={rule.key}
                                    rule={rule}
                                    values={getRules(selected.trigger, rule)}
                                    onChange={(next) => changeRules(rule.key, next)}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/*
                    跟随代码库权限触发：收在触发事件区域下方。
                    它改的是「谁能触发」，属于自动触发的前置条件，
                    与上面「触发什么事件」是同一件事的两面，不能挪到工作区去配。
                  */}
                  {showFollowRepoPermission && (
                    <div className="pipeline-source-edit__follow">
                      <div className="pipeline-source-edit__switch-row">
                        <FieldLabel
                          text="跟随代码库权限触发"
                          tip="开启后忽略流水线的触发权限，谁能在这个代码库上提交 / 推分支，谁就能触发流水线"
                        />
                        <Switch
                          checked={Boolean(selected.trigger.followRepoPermission)}
                          onChange={(followRepoPermission) =>
                            updateTrigger((prev) => ({ ...prev, followRepoPermission }))
                          }
                        />
                      </div>
                      <p className="pipeline-source-edit__hint">
                        {selected.trigger.followRepoPermission
                          ? '已忽略流水线触发权限：代码库成员提交代码即可触发，无需在流水线里额外授权。'
                          : '当前按流水线的触发权限判定：无触发权限的成员提交代码不会触发流水线。'}
                      </p>
                    </div>
                  )}
                </>
              ),
            },

            /* ══ 3. 投票回写（仅 Gerrit 源） ══ */
            ...(gerritKind
              ? [
                  {
                    key: 'vote',
                    label: (
                      <span className="pipeline-source-edit__panel-label">
                        投票回写
                        <span className="pipeline-source-edit__new-badge">本期新增</span>
                      </span>
                    ),
                    children: (
                      <>
                        <div className="pipeline-source-edit__field pipeline-source-edit__switch-row">
                          <FieldLabel
                            text="启用投票回写"
                            tip="开启后，流水线跑完把结论投到变更的评审标签上，与人工评审共同决定能否合入"
                          />
                          <Switch
                            checked={vote.enabled}
                            onChange={(enabled) => updateVote({ enabled })}
                          />
                        </div>

                        {!vote.enabled ? (
                          <p className="pipeline-source-edit__hint">
                            关闭时流水线只做验证、不向评审单投票，合入判定完全由人工决定。
                          </p>
                        ) : (
                          <>
                            <div className="pipeline-source-edit__field">
                              <FieldLabel
                                text="投票账号"
                                required
                                tip="用哪个服务账号投票；该账号需在 Gerrit 项目里具备对应标签的投票权限"
                              />
                              <Select
                                value={vote.account || undefined}
                                placeholder="请选择投票账号"
                                options={GERRIT_ACCOUNT_OPTIONS.map((v) => ({ value: v, label: v }))}
                                onChange={(account) => updateVote({ account })}
                                className="pipeline-source-edit__control"
                              />
                            </div>

                            <div className="pipeline-source-edit__field">
                              <FieldLabel
                                text="评审标签"
                                required
                                tip="投票写到哪个标签上，默认 Verified；站点若改用自定义标签，需与 Gerrit 项目配置保持一致"
                              />
                              <Select
                                value={vote.label || undefined}
                                placeholder="请选择评审标签"
                                options={GERRIT_LABEL_OPTIONS.map((v) => ({ value: v, label: v }))}
                                onChange={(label) => updateVote({ label })}
                                className="pipeline-source-edit__control"
                              />
                            </div>

                            <div className="pipeline-source-edit__field pipeline-source-edit__switch-row">
                              <FieldLabel
                                text="失败时投负分"
                                tip="关闭后，失败只留评论不投票，由人工判断是否阻塞合入"
                              />
                              <Switch
                                checked={vote.voteNegativeOnFail}
                                onChange={(voteNegativeOnFail) => updateVote({ voteNegativeOnFail })}
                              />
                            </div>

                            <div className="pipeline-source-edit__field pipeline-source-edit__switch-row">
                              <FieldLabel
                                text="附带评论"
                                tip="投票时在变更上留一条评论，包含流水线名称与本次运行链接"
                              />
                              <Switch
                                checked={vote.withComment}
                                onChange={(withComment) => updateVote({ withComment })}
                              />
                            </div>

                            <div className="pipeline-source-edit__notice is-inline">
                              <InfoCircleOutlined className="pipeline-source-edit__notice-icon" />
                              <span>
                                运行被取消、超时或中断时一律不投票，保持标签原状，避免把没验证完的补丁集放行。
                              </span>
                            </div>
                          </>
                        )}
                      </>
                    ),
                  },
                ]
              : []),

            /* ══ 4. 工作区配置（仓库级流水线只留工作目录：源固定为一个，不存在重名问题） ══ */
            {
              key: 'workspace',
              label: repoScoped ? '工作目录' : '工作区配置',
              children: (
                <>
                  {!repoScoped && (
                  <div className="pipeline-source-edit__field">
                    <FieldLabel
                      text="唯一标识"
                      required
                      tip="该源在本条流水线内的唯一标识，插件里用 ${唯一标识} 引用它的工作区，不可与其他源重复"
                    />
                    <Input
                      value={selected.workspaceId}
                      placeholder="请输入唯一标识，如 pay-gateway"
                      status={touched.workspaceId && idError ? 'error' : ''}
                      onChange={(e) => {
                        setTouched((prev) => ({ ...prev, workspaceId: true }));
                        updateSelected({ workspaceId: e.target.value });
                      }}
                    />
                    {touched.workspaceId && idError && (
                      <p className="pipeline-source-edit__error">{idError}</p>
                    )}
                  </div>
                  )}

                  {repoScoped && !codeKind && (
                    <p className="pipeline-source-edit__hint">
                      仓库级流水线的源固定为当前代码库，这里只有自动触发与工作目录可改。
                    </p>
                  )}

                  {codeKind && (
                    <div className="pipeline-source-edit__field">
                      <FieldLabel
                        text="工作目录"
                        required
                        tip="代码拉取到工作区后所在的相对路径；填 ./ 表示仓库根目录，多源时用不同目录可避免互相覆盖"
                      />
                      <Input
                        value={dirValue}
                        placeholder="如 ./ 或 services/pay"
                        status={touched.workspaceDir && dirError ? 'error' : ''}
                        onChange={(e) => {
                          setTouched((prev) => ({ ...prev, workspaceDir: true }));
                          updateSelected({ workspaceDir: e.target.value });
                        }}
                      />
                      {touched.workspaceDir && dirError && (
                        <p className="pipeline-source-edit__error">{dirError}</p>
                      )}
                    </div>
                  )}

                  <p className="pipeline-source-edit__hint">
                    {codeKind
                      ? '任务是按工作区取代码的：同一流水线挂多个代码源时，唯一标识与工作目录都不能重复。'
                      : '任务是按工作区取制品的：唯一标识不能与其他源重复。'}
                  </p>
                </>
              ),
            },
          ].filter((section) => !repoScoped || section.key !== 'source')}
        />

        <p className="pipeline-source-edit__footnote">
          <InfoCircleOutlined /> 修改即时同步到画布上的源卡与 YAML 的 sources 段，保存后生效。
        </p>      </div>
    </div>
  );
}
