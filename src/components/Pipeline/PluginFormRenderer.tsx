import { useMemo } from 'react';
import { Alert, Input, Radio, Select, Switch } from 'antd';
import type {
  PluginFormComponent,
  PluginFormKeyValueEntry,
  PluginFormValue,
  PluginFormValues,
} from '../../data/mockPluginDevConfig';
import { KEY_VALUE_KEY_PATTERN } from '../../data/mockPluginDevConfig';
import {
  getValidOptionItems,
  parseParamOptions,
  type OptionConfig,
} from '../../data/optionConfig';
import { getRuntimeParamValue } from '../../data/mockPluginRuntimeParams';
import {
  formatRancherClusterLabel,
  RANCHER_CLUSTER_STATE_LABELS,
  type RancherCluster,
} from '../../data/rancherDeploy';
import type { PipelineGlobalVariable } from '../../data/mockPipelineGlobalVariables';
import { credentialExists } from '../../data/mockCredentials';
import { inspectCredentialInput } from '../../utils/pipelineGlobalVariableUtils';
import { KeyValueEditor, type KeyValueRowIssue } from './KeyValueEditor';
import { CredentialVariableSelect } from './CredentialVariableSelect';

export type { KeyValueRowIssue };

/**
 * 插件表单运行时渲染器。
 *
 * 插件开放平台里，插件开发者用 `configComponents` 定义「使用者配置这个插件时要填哪些字段」。
 * 流水线编排里选中一个插件初始化任务后，就要把这份定义原样渲染成可填表单 ——
 * 这是「插件即任务模板」的关键：表单由插件决定，平台只负责渲染与取值。
 *
 * 只渲染 `pages: ['config']` 里可编辑的组件类型；结果页组件（title / customHtml / report 等）
 * 属于运行后展示，不该出现在任务配置里。
 */

/**
 * 表单值与类型定义在数据层（`mockPluginDevConfig`），这里转出去保持既有引用不变。
 * 放在数据层是为了让任务模型 `OrchestrationTask.pluginFormValues` 与渲染器引用同一份类型。
 */
export type { PluginFormValue, PluginFormValues, PluginFormKeyValueEntry };

interface PluginFormRendererProps {
  components: PluginFormComponent[];
  values: PluginFormValues;
  onChange: (name: string, value: PluginFormValue) => void;
  /** 只读（如 YAML 方式下查看任务） */
  readOnly?: boolean;
  /**
   * 当前编排人的可部署集群候选。
   *
   * 由页面按登录身份拉取后传进来 —— 渲染器不自己去取，避免同一个页面
   * 渲染多个任务时各取一份、候选还互相不一致。
   */
  rancherClusters?: RancherCluster[];
  /** 集群候选为空（该编排人一个集群都没有）时的额外说明 */
  rancherEmptyText?: string;
  /**
   * 当前流水线的全局参数。
   *
   * 凭证组件要用它两件事：一是把「凭证类型参数」作为可引用项列进下拉，
   * 二是判断用户写进来的参数引用是不是凭证类型 —— 引用了文本参数要当场说明。
   * 不传时凭证组件退化为「只能选凭证」，不会误把任意字符串当成参数。
   */
  globalVariables?: PipelineGlobalVariable[];
}

/** 表单里不出现的组件类型（结果展示 / 布局占位） */
const NON_EDITABLE_TYPES = new Set([
  'title',
  'text',
  'customHtml',
  'report',
  'artifact',
  'table',
  'approval',
]);

/**
 * 解析选项配置为下拉候选项。
 * - manual：直接用录入的选项
 * - param：取运行上下文里该参数的值（JSON 数组，元素「标题:值」）
 * - api：原型不发真实请求，回落到已拉取的缓存选项
 */
function resolveOptions(config: OptionConfig | undefined) {
  if (!config) return [];
  if (config.source === 'manual') {
    return getValidOptionItems(config.options).map((o) => ({ label: o.label, value: o.value }));
  }
  if (config.source === 'param') {
    const parsed = parseParamOptions(getRuntimeParamValue(config.param.paramName));
    return parsed.options.map((o) => ({ label: o.label, value: o.value }));
  }
  return (config.remote.fetchedOptions ?? []).map((o) => ({
    label: o.label,
    value: o.value,
  }));
}

/* ==========================================================================
   iPipe-16645：参数键值对（keyValue）组件的取值与校验
   ========================================================================== */

/** 取键值对组件的当前行（值不是数组时一律当作空，避免拿到 undefined 报错） */
export function getKeyValueEntries(
  values: PluginFormValues,
  name: string,
): PluginFormKeyValueEntry[] {
  const value = values[name];
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is PluginFormKeyValueEntry => typeof item === 'object' && item !== null,
  );
}

/** 一行的校验结果类型定义在共用的 `KeyValueEditor` 里，这里转出去保持既有引用不变 */

/**
 * 逐行校验触发参数。
 *
 * 这里刻意只做**配置态能判定**的校验：参数名合法性与重复、参数值是否为空。
 * 至于「参数值里引用的变量在下游存不存在」属于运行态的事——下游流水线自带源系统参数，
 * 平台无法在保存时预知，因此不在这里拦，放到运行详情里展示实际传入值。
 */
export function validateKeyValueRows(
  component: PluginFormComponent,
  entries: PluginFormKeyValueEntry[],
): KeyValueRowIssue[] {
  const cfg = component.keyValue ?? {};
  const keyLabel = cfg.keyLabel ?? '参数名';
  const valueLabel = cfg.valueLabel ?? '参数值';
  const seen = new Map<string, number>();

  return entries.map((entry, index) => {
    const issue: KeyValueRowIssue = {};
    const key = entry.key.trim();

    if (!key) {
      issue.key = `请填写${keyLabel}`;
    } else if (!KEY_VALUE_KEY_PATTERN.test(key)) {
      issue.key = `${keyLabel}需${cfg.keyRule ?? '以字母开头，可包含字母、数字与下划线'}`;
    } else if (!cfg.allowDuplicateKey) {
      const firstIndex = seen.get(key);
      if (firstIndex !== undefined) {
        issue.key = `与第 ${firstIndex + 1} 行重复`;
      } else {
        seen.set(key, index);
      }
    }

    if (!entry.value.trim()) issue.value = `请填写${valueLabel}`;
    return issue;
  });
}

/** 任一行有问题即视为该字段未填好 */
export function hasKeyValueIssue(issues: KeyValueRowIssue[]): boolean {
  return issues.some((issue) => Boolean(issue.key || issue.value));
}

/** 把任意表单值压成可比较的纯文本（键值对取所有 key），供条件显隐判断 */
function toPlainText(value: PluginFormValue | undefined): string {
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === 'string' ? item : item && typeof item === 'object' ? item.key : '',
      )
      .join(',');
  }
  return String(value ?? '');
}

/** 判断字段当前是否应显示（支持 displayField 条件显隐） */
function isVisible(component: PluginFormComponent, values: PluginFormValues): boolean {
  if (!component.displayField) return true;
  const actual = values[component.displayField];
  const compare = component.displayValue ?? '';
  const operator = component.displayOperator ?? 'eq';

  const actualText = toPlainText(actual);
  switch (operator) {
    case 'ne':
      return actualText !== compare;
    case 'contains':
      return actualText.includes(compare);
    case 'empty':
      return actualText === '';
    case 'notEmpty':
      return actualText !== '';
    default:
      return actualText === compare;
  }
}

function renderControl(
  component: PluginFormComponent,
  values: PluginFormValues,
  onChange: PluginFormRendererProps['onChange'],
  readOnly?: boolean,
  rancherClusters?: RancherCluster[],
  globalVariables?: PipelineGlobalVariable[],
) {
  const value = values[component.name];
  const options = resolveOptions(component.optionConfig);
  const disabled = readOnly || component.type === 'qualityGate';

  switch (component.type) {
    /**
     * Rancher 集群选择器：候选由平台按当前编排人权限拉取。
     * 候选为空时不出空下拉，而是给一条明确说明 —— 空下拉没法让人判断
     * 是「没有集群」还是「接口没返回」。
     */
    case 'rancherCluster': {
      const clusters = rancherClusters ?? [];
      if (clusters.length === 0) {
        return (
          <Alert
            type="warning"
            showIcon
            className="plugin-form__rancher-alert"
            message="当前账号在 Rancher 上没有可部署的集群"
            description="集群候选按你的 Rancher 权限拉取。请联系 Rancher 管理员为你的账号授予集群访问权限后再配置本任务。"
          />
        );
      }
      return (
        <Select
          value={typeof value === 'string' ? value || undefined : undefined}
          placeholder="请选择集群"
          disabled={disabled}
          showSearch
          optionFilterProp="label"
          options={clusters.map((cluster) => ({
            value: cluster.rancherId,
            label:
              cluster.state === 'active'
                ? formatRancherClusterLabel(cluster)
                : `${formatRancherClusterLabel(cluster)} · ${RANCHER_CLUSTER_STATE_LABELS[cluster.state]}`,
            /* 不可用集群仍可选中：编排时要能表达「就部到这个集群」，
               真正拦住的是运行期，编排期只做提示 */
            disabled: cluster.state === 'unavailable',
          }))}
          onChange={(next) => onChange(component.name, next)}
          notFoundContent="无匹配集群"
        />
      );
    }

    case 'textarea':
    case 'commandEditor':
      return (
        <Input.TextArea
          value={typeof value === 'string' ? value : ''}
          placeholder={component.placeholder}
          autoSize={{ minRows: component.type === 'commandEditor' ? 4 : 3, maxRows: 10 }}
          disabled={disabled}
          className={component.type === 'commandEditor' ? 'mono' : undefined}
          onChange={(e) => onChange(component.name, e.target.value)}
        />
      );

    case 'select':
    case 'remoteSelect':
      return (
        <Select
          mode={component.multiple ? 'multiple' : undefined}
          value={
            component.multiple
              ? Array.isArray(value)
                ? value
                : []
              : typeof value === 'string'
                ? value || undefined
                : undefined
          }
          placeholder={component.placeholder ?? '请选择'}
          options={options}
          disabled={disabled}
          onChange={(next) => onChange(component.name, next)}
        />
      );

    case 'radio':
      return (
        <Radio.Group
          value={typeof value === 'string' ? value : undefined}
          options={options}
          disabled={disabled}
          onChange={(e) => onChange(component.name, e.target.value)}
        />
      );

    case 'checkbox':
      return (
        <Select
          mode="multiple"
          value={Array.isArray(value) ? value : []}
          placeholder={component.placeholder ?? '请选择'}
          options={options}
          disabled={disabled}
          onChange={(next) => onChange(component.name, next)}
        />
      );

    case 'switch':
      return (
        <Switch
          checked={value === true}
          disabled={readOnly}
          onChange={(checked) => onChange(component.name, checked)}
        />
      );

    case 'keyValue': {
      /**
       * 参数键值对交给家族共用件 `KeyValueEditor` 渲染 —— 与后置调用的「请求参数」
       * 是同一类对象（skill D1：一个组件传参，绝不各写一份）。
       * 这里只负责两件插件表单特有的事：把组件的配置翻译成展示参数、把行级校验结果传下去。
       */
      const cfg = component.keyValue ?? {};
      const entries = getKeyValueEntries(values, component.name);

      return (
        <KeyValueEditor
          value={entries}
          rowIssues={validateKeyValueRows(component, entries)}
          keyLabel={cfg.keyLabel ?? '参数名'}
          valueLabel={cfg.valueLabel ?? '参数值'}
          keyPlaceholder={cfg.keyPlaceholder}
          valuePlaceholder={cfg.valuePlaceholder}
          variableHint={cfg.variableHint}
          emptyText={cfg.emptyText}
          maxItems={cfg.maxItems}
          /* 触发参数的键名例子（BRANCH）配着较长占位文案，键列放宽到 200 */
          keyWidth={200}
          disabled={disabled}
          onChange={(next) => onChange(component.name, next)}
        />
      );
    }

    case 'credential': {
      /**
       * 凭证字段：只引用标识或参数，永远不在这里填明文，真实内容由平台在运行时注入。
       *
       * 同一个输入框两用 —— 选一条凭证落成「固定凭证」（运行不可换），
       * 写 ${{参数名}} 落成「引用凭证类型参数」（运行可换成本人个人凭证）。
       * 候选给空间 / 企业再加本人个人凭证：别人的个人凭证不进下拉
       * （按需求口径，手写他人的个人凭证标识不拦截，真正拦在运行期）。
       */
      return (
        <CredentialVariableSelect
          value={typeof value === 'string' ? value : ''}
          disabled={disabled}
          placeholder={component.placeholder}
          scene="authoring"
          credentialVariables={(globalVariables ?? []).filter(
            (item) => item.type === 'credential' && item.name.trim(),
          )}
          onChange={(next) => onChange(component.name, next)}
        />
      );
    }

    default:
      // input / repoUrl / artifactRepo / privateRepo / fileUpload 等一律按单行文本处理
      return (
        <Input
          value={typeof value === 'string' ? value : ''}
          placeholder={component.placeholder}
          disabled={disabled}
          onChange={(e) => onChange(component.name, e.target.value)}
        />
      );
  }
}

export function PluginFormRenderer({
  components,
  values,
  onChange,
  readOnly,
  rancherClusters,
  rancherEmptyText,
  globalVariables,
}: PluginFormRendererProps) {
  const visibleComponents = useMemo(
    () =>
      components.filter(
        (c) => !NON_EDITABLE_TYPES.has(c.type) && isVisible(c, values),
      ),
    [components, values],
  );

  if (visibleComponents.length === 0) {
    return (
      <p className="plugin-form__empty">
        该插件未定义可配置字段，选择后即可直接使用
      </p>
    );
  }

  return (
    <div className="plugin-form">
      {visibleComponents.map((component) => (
        <div key={component.id} className="plugin-form__field">
          <label className="plugin-form__label" htmlFor={`pf-${component.name}`}>
            {component.label}
            {component.required && <span className="plugin-form__required">*</span>}
          </label>
          {renderControl(component, values, onChange, readOnly, rancherClusters, globalVariables)}
          {component.type === 'rancherCluster' && (rancherClusters?.length ?? 0) > 0 && (
            <p className="plugin-form__desc">
              {rancherEmptyText ?? '集群候选按你的 Rancher 权限拉取，只列出你有权访问的集群。'}
            </p>
          )}
          {component.description && (
            <p className="plugin-form__desc">{component.description}</p>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * 按插件表单定义生成初始值：优先用组件默认值，没有则给空。
 * 多选组件给空数组，开关给布尔，其余给空串 —— 保证受控组件不会 undefined 警告。
 */
export function buildInitialFormValues(components: PluginFormComponent[]): PluginFormValues {
  const values: PluginFormValues = {};
  for (const component of components) {
    switch (component.type) {
      case 'switch':
        values[component.name] = component.defaultValue === 'true';
        break;
      case 'keyValue':
        // 键值对是列表，初始必须是数组而不是空串，否则取值与 YAML 序列化都会拿到错类型
        values[component.name] = [];
        break;
      case 'select':
      case 'checkbox':
        values[component.name] = component.multiple
          ? (component.defaultValues ?? [])
          : (component.defaultValue ?? '');
        break;
      default:
        values[component.name] = component.defaultValue ?? '';
    }
  }
  return values;
}

/** 是否有必填字段未填（供任务面板做配置校验提示） */
export function findMissingRequired(
  components: PluginFormComponent[],
  values: PluginFormValues,
  globalVariables?: PipelineGlobalVariable[],
): string[] {
  return components
    .filter((c) => !NON_EDITABLE_TYPES.has(c.type) && c.required && isVisible(c, values))
    .filter((c) => {
      const value = values[c.name];
      /**
       * 键值对：光有一行不算填好——行内 key / value 为空、key 非法或重复都算缺。
       * 与选择器「选了就算填了」的判定不同，这里必须落到行级校验。
       */
      if (c.type === 'keyValue') {
        const entries = Array.isArray(value)
          ? (value as PluginFormKeyValueEntry[]).filter(
              (entry) => entry && typeof entry === 'object',
            )
          : [];
        if (entries.length === 0) return true;
        return hasKeyValueIssue(validateKeyValueRows(c, entries));
      }
      if (Array.isArray(value)) return value.length === 0;
      if (typeof value === 'boolean') return false;
      const text = String(value ?? '').trim();
      if (!text) return true;
      /**
       * 凭证字段：写了内容但写法不成立（引用了不存在的参数、引用了非凭证参数、
       * 标识在凭证管理里查不到）也算没填好。这类问题等到运行时才暴露，
       * 代价是一次白跑的流水线，配置期就该点出来。
       *
       * 没有参数清单时不做这条判断：无从知道那串是不是参数名，
       * 按「参数不存在」报出来只会误伤（run 弹窗等只读场景不传这个参数）。
       */
      if (c.type === 'credential' && globalVariables) {
        return (
          inspectCredentialInput(text, globalVariables, credentialExists).error !== undefined
        );
      }
      return false;
    })
    .map((c) => c.label);
}
