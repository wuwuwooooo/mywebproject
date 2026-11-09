import { useMemo } from 'react';
import { Input, Radio, Select, Switch } from 'antd';
import type { PluginFormComponent } from '../../data/mockPluginDevConfig';
import {
  getValidOptionItems,
  parseParamOptions,
  type OptionConfig,
} from '../../data/optionConfig';
import { getRuntimeParamValue } from '../../data/mockPluginRuntimeParams';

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

/** 组件值：单选/输入类是字符串，多选类是数组，开关是布尔 */
export type PluginFormValue = string | string[] | boolean;
export type PluginFormValues = Record<string, PluginFormValue>;

interface PluginFormRendererProps {
  components: PluginFormComponent[];
  values: PluginFormValues;
  onChange: (name: string, value: PluginFormValue) => void;
  /** 只读（如 YAML 方式下查看任务） */
  readOnly?: boolean;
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

/** 判断字段当前是否应显示（支持 displayField 条件显隐） */
function isVisible(component: PluginFormComponent, values: PluginFormValues): boolean {
  if (!component.displayField) return true;
  const actual = values[component.displayField];
  const compare = component.displayValue ?? '';
  const operator = component.displayOperator ?? 'eq';

  const actualText = Array.isArray(actual) ? actual.join(',') : String(actual ?? '');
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
) {
  const value = values[component.name];
  const options = resolveOptions(component.optionConfig);
  const disabled = readOnly || component.type === 'qualityGate';

  switch (component.type) {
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

    case 'credential': {
      // 凭证只引用名称，不在这里填明文；真实值由平台在运行时注入
      return (
        <Input
          value={typeof value === 'string' ? value : ''}
          placeholder={component.placeholder ?? '请选择凭证'}
          disabled={disabled}
          onChange={(e) => onChange(component.name, e.target.value)}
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
          {renderControl(component, values, onChange, readOnly)}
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
): string[] {
  return components
    .filter((c) => !NON_EDITABLE_TYPES.has(c.type) && c.required && isVisible(c, values))
    .filter((c) => {
      const value = values[c.name];
      if (Array.isArray(value)) return value.length === 0;
      if (typeof value === 'boolean') return false;
      return !String(value ?? '').trim();
    })
    .map((c) => c.label);
}
