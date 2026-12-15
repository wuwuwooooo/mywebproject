import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Empty, Modal, Radio, Select, Spin, Tooltip } from 'antd';
import { QuestionCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import type { PluginFormComponent } from '../../data/mockPluginDevConfig';
import {
  getValidOptionItems,
  parseParamOptions,
  type OptionItem,
  type ParamOptionParseResult,
} from '../../data/optionConfig';
import { getRuntimeParamValue } from '../../data/mockPluginRuntimeParams';
import { fetchRemoteOptions } from '../../utils/optionConfigUtils';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

type ApiState = 'loading' | 'success' | 'error' | 'empty';

interface PluginSelectRuntimePreviewProps {
  open: boolean;
  components: PluginFormComponent[];
  onClose: () => void;
}

type FieldValue = string | string[] | undefined;

/**
 * 1010 迭代演示：使用者视角填写插件表单中的选择器
 * —— 单选 / 多选、手动录入 / 调用接口获取，以及接口的加载中 / 失败 / 空列表三种状态
 */
export function PluginSelectRuntimePreview({
  open,
  components,
  onClose,
}: PluginSelectRuntimePreviewProps) {
  const selectors = useMemo(
    () => components.filter((c) => c.type === 'select'),
    [components],
  );

  const [values, setValues] = useState<Record<string, FieldValue>>({});
  const [apiState, setApiState] = useState<ApiState>('loading');
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  /** 开启远程检索的组件：按关键字查回来的候选项 */
  const [searchOptions, setSearchOptions] = useState<Record<string, OptionItem[]>>({});
  const [searching, setSearching] = useState<Record<string, boolean>>({});
  const searchTimers = useRef<Record<string, number>>({});

  const hasApiSelector = selectors.some((c) => (c.optionConfig?.source ?? 'manual') === 'api');

  useEffect(() => {
    if (!open) return;
    setApiState('loading');
    setErrors({});
    setSubmitted(false);
    setSearchOptions(
      Object.fromEntries(
        selectors
          .filter((c) => c.optionConfig?.remote.searchEnabled)
          .map((c) => [c.name, c.optionConfig?.remote.fetchedOptions ?? []]),
      ),
    );
    setSearching({});
    setValues(
      Object.fromEntries(
        selectors.map((c) => [
          c.name,
          c.multiple ? (c.defaultValues ?? []) : c.defaultValue || undefined,
        ]),
      ),
    );
  }, [open, selectors]);

  /** 模拟接口拉取的耗时 */
  useEffect(() => {
    if (!open || apiState !== 'loading') return;
    const timer = window.setTimeout(() => setApiState('success'), 900);
    return () => window.clearTimeout(timer);
  }, [open, apiState]);

  /** 引用参数的来源：解析参数值（JSON 数组）作为候选项 */
  const resolveParamOptions = (comp: PluginFormComponent): ParamOptionParseResult =>
    parseParamOptions(getRuntimeParamValue(comp.optionConfig?.param.paramName ?? ''));

  const resolveOptions = (comp: PluginFormComponent): OptionItem[] => {
    const config = comp.optionConfig;
    if (!config) return [];
    if (config.source === 'manual') return getValidOptionItems(config.options);
    if (config.source === 'param') {
      return resolveParamOptions(comp).options;
    }
    return config.remote.fetchedOptions ?? [];
  };

  const runtimeOptions = (comp: PluginFormComponent): OptionItem[] => {
    if ((comp.optionConfig?.source ?? 'manual') !== 'api') return resolveOptions(comp);
    return apiState === 'success' ? (comp.optionConfig?.remote.fetchedOptions ?? []) : [];
  };

  const handleSubmit = () => {
    const nextErrors: Record<string, boolean> = {};
    selectors.forEach((comp) => {
      if (!comp.required) return;
      const value = values[comp.name];
      const isEmpty = comp.multiple
        ? !Array.isArray(value) || value.length === 0
        : !value || (typeof value === 'string' && value.trim() === '');
      if (isEmpty) nextErrors[comp.name] = true;
    });
    setErrors(nextErrors);
    setSubmitted(Object.keys(nextErrors).length === 0);
  };

  const runtimeParams = useMemo(() => {
    const out: Record<string, unknown> = {};
    selectors.forEach((comp) => {
      const value = values[comp.name];
      if (comp.multiple) {
        out[comp.name] = Array.isArray(value) ? value : [];
      } else {
        out[comp.name] = typeof value === 'string' && value ? value : '';
      }
    });
    return out;
  }, [selectors, values]);

  /** 开启远程检索的组件：使用者输入的关键字交给「接口」做筛选 */
  const handleSearch = (comp: PluginFormComponent, keyword: string) => {
    const config = comp.optionConfig?.remote;
    if (!config) return;
    window.clearTimeout(searchTimers.current[comp.name]);
    setSearching((prev) => ({ ...prev, [comp.name]: true }));
    searchTimers.current[comp.name] = window.setTimeout(async () => {
      const result = await fetchRemoteOptions(config, keyword);
      setSearchOptions((prev) => ({ ...prev, [comp.name]: result.ok ? result.options : [] }));
      setSearching((prev) => ({ ...prev, [comp.name]: false }));
    }, 300);
  };

  const renderControl = (comp: PluginFormComponent) => {
    const isApi = (comp.optionConfig?.source ?? 'manual') === 'api';
    const searchable = isApi && (comp.optionConfig?.remote.searchEnabled ?? false);
    const commonProps = {
      style: { width: '100%' },
      placeholder: comp.placeholder
        ? comp.placeholder
        : searchable
          ? '请输入关键字搜索'
          : comp.multiple
            ? '请选择（可多选）'
            : '请选择',
    };

    if (isApi && apiState === 'loading') {
      return (
        <div className="plugin-select-preview__state">
          <Spin size="small" />
          <span>正在从接口加载选项…</span>
        </div>
      );
    }

    if (isApi && apiState === 'error') {
      return (
        <div className="plugin-select-preview__state plugin-select-preview__state--error">
          <span>选项加载失败，请检查接口配置</span>
          <Button
            type="link"
            size="small"
            icon={<ReloadOutlined />}
            onClick={() => setApiState('loading')}
          >
            重试
          </Button>
        </div>
      );
    }

    if (isApi && apiState === 'empty') {
      return <div className="plugin-select-preview__state">接口返回的选项为空，请联系插件开发者</div>;
    }

    const options = (searchable ? (searchOptions[comp.name] ?? []) : runtimeOptions(comp)).map(
      (opt) => ({
        value: opt.value,
        label: opt.label || opt.value,
      }),
    );

    /* 引用参数的来源：参数值不可用或解析不到候选项时给出明确提示，而不是给一个空下拉 */
    if (!isApi && (comp.optionConfig?.source ?? 'manual') === 'param') {
      const paramName = comp.optionConfig?.param.paramName || '（未配置）';
      const parsed = resolveParamOptions(comp);
      if (parsed.invalid) {
        return (
          <div className="plugin-select-preview__state plugin-select-preview__state--error">
            参数 {paramName} 的值不是合法的 JSON 数组
          </div>
        );
      }
      if (parsed.options.length === 0) {
        return <div className="plugin-select-preview__state">参数 {paramName} 未解析到候选项</div>;
      }
    }

    const searchProps = searchable
      ? {
          showSearch: true,
          filterOption: false as const,
          onSearch: (keyword: string) => handleSearch(comp, keyword),
          loading: searching[comp.name],
          notFoundContent: searching[comp.name] ? '检索中…' : '没有匹配的选项',
        }
      : {};

    if (comp.multiple) {
      return (
        <Select
          {...commonProps}
          {...searchProps}
          mode="multiple"
          allowClear
          value={(values[comp.name] as string[]) ?? []}
          options={options}
          onChange={(v) => {
            setValues((prev) => ({ ...prev, [comp.name]: v }));
            setErrors((prev) => ({ ...prev, [comp.name]: false }));
          }}
        />
      );
    }

    return (
      <Select
        {...commonProps}
        {...searchProps}
        allowClear
        value={(values[comp.name] as string) || undefined}
        options={options}
        onChange={(v) => {
          setValues((prev) => ({ ...prev, [comp.name]: v }));
          setErrors((prev) => ({ ...prev, [comp.name]: false }));
        }}
      />
    );
  };

  return (
    <Modal centered
      title="使用者填写效果预览"
      open={open}
      onCancel={onClose}
      width={MODAL_WIDTH.form}
      destroyOnHidden
      footer={
        <div className="plugin-select-preview__footer">
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" onClick={handleSubmit}>
            确定
          </Button>
        </div>
      }
    >
      {selectors.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="当前表单还没有选择器组件，先在画布中添加一个吧"
        />
      ) : (
        <div className="plugin-select-preview">
          <div className="plugin-select-preview__hint">
            以下为使用者配置流水线任务时看到的表单；选择器组件按开发者的配置渲染为单选 / 多选。
          </div>

          {hasApiSelector && (
            <div className="plugin-select-preview__apistate">
              <span className="plugin-select-preview__apistate-label">接口状态演示</span>
              <Radio.Group
                size="small"
                value={apiState}
                onChange={(e) => setApiState(e.target.value as ApiState)}
                options={[
                  { value: 'loading', label: '加载中' },
                  { value: 'success', label: '获取成功' },
                  { value: 'error', label: '加载失败' },
                  { value: 'empty', label: '空列表' },
                ]}
                optionType="button"
              />
            </div>
          )}

          {selectors.map((comp) => (
            <div className="plugin-select-preview__field" key={comp.id}>
              <label className="plugin-select-preview__label">
                {comp.required && <span className="plugin-dev__form-preview-required">*</span>}
                {comp.label || comp.name}
                {comp.description && (
                  <Tooltip title={comp.description}>
                    <QuestionCircleOutlined className="plugin-dev__form-preview-help" />
                  </Tooltip>
                )}
              </label>
              {renderControl(comp)}
              {errors[comp.name] && (
                <div className="plugin-select-preview__error">该项为必填项</div>
              )}
            </div>
          ))}

          {submitted && (
            <div className="plugin-select-preview__result">
              <div className="plugin-select-preview__result-title">插件脚本读取到的参数</div>
              <pre className="plugin-select-preview__result-body">
                {JSON.stringify(runtimeParams, null, 2)}
              </pre>
              <div className="plugin-select-preview__result-hint">
                多选组件以数组形式传入，脚本中按数组使用。
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
