import { useEffect, useMemo, useState } from 'react';
import { Button, Empty, Input, Modal, Radio, Tabs, Tooltip, message } from 'antd';
import { DeleteOutlined, PlusOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import {
  PIPELINE_VARIABLE_OPTION_SOURCE_OPTIONS,
  createDefaultApiOptionsConfig,
  createEmptyVariableHeader,
  createEmptyVariableOption,
  type PipelineGlobalVariable,
  type PipelineVariableApiHeader,
  type PipelineVariableApiOptionsConfig,
  type PipelineVariableOption,
  type PipelineVariableOptionSource,
} from '../../data/mockPipelineGlobalVariables';
import {
  createOptionDraftBySource,
  fetchVariableOptionsFromApi,
  getValidManualOptions,
  sanitizeDefaultValueForOptions,
} from '../../utils/pipelineGlobalVariableUtils';
import { OPERATOR_PARAM_DOCS } from '../../data/optionConfig';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

interface OptionsDraft {
  optionSource: PipelineVariableOptionSource;
  options: PipelineVariableOption[];
  apiOptions: PipelineVariableApiOptionsConfig;
}

interface PipelineGlobalVariableOptionsModalProps {
  open: boolean;
  variable: PipelineGlobalVariable | null;
  onCancel: () => void;
  onConfirm: (patch: Partial<PipelineGlobalVariable>) => void;
}

type DebugResultTab = 'options' | 'response';

/** 选项示例默认最多展示条数 */
const PREVIEW_OPTION_LIMIT = 5;

function buildDraft(variable: PipelineGlobalVariable): OptionsDraft {
  const optionSource = variable.optionSource ?? 'manual';
  return {
    optionSource,
    options:
      variable.options && variable.options.length > 0
        ? variable.options.map((opt) => ({ ...opt }))
        : [createEmptyVariableOption()],
    apiOptions: createDefaultApiOptionsConfig({
      ...variable.apiOptions,
      fetchedOptions: variable.apiOptions?.fetchedOptions?.map((opt) => ({ ...opt })),
    }),
  };
}

export function PipelineGlobalVariableOptionsModal({
  open,
  variable,
  onCancel,
  onConfirm,
}: PipelineGlobalVariableOptionsModalProps) {
  const [draft, setDraft] = useState<OptionsDraft | null>(null);
  const [fetching, setFetching] = useState(false);
  /** 本次弹窗内是否已点击「调试」并展示结果区 */
  const [debugVisible, setDebugVisible] = useState(false);
  const [debugTab, setDebugTab] = useState<DebugResultTab>('options');
  const [responseBody, setResponseBody] = useState('');
  const [debugError, setDebugError] = useState<string | null>(null);

  useEffect(() => {
    if (open && variable) {
      setDraft(buildDraft(variable));
      setFetching(false);
      const hasFetched =
        (variable.optionSource ?? 'manual') === 'api' &&
        (variable.apiOptions?.fetchedOptions?.length ?? 0) > 0;
      setDebugVisible(hasFetched);
      setDebugTab('options');
      setResponseBody('');
      setDebugError(null);
    }
    if (!open) {
      setDraft(null);
      setDebugVisible(false);
      setDebugTab('options');
      setResponseBody('');
      setDebugError(null);
    }
  }, [open, variable]);

  const previewOptions = draft?.apiOptions.fetchedOptions ?? [];

  const canConfirm = useMemo(() => {
    if (!draft) return false;
    if (draft.optionSource === 'manual') {
      return getValidManualOptions(draft.options).length > 0;
    }
    return (
      Boolean(draft.apiOptions.url.trim()) &&
      Boolean(draft.apiOptions.labelPath.trim()) &&
      Boolean(draft.apiOptions.valuePath.trim()) &&
      (draft.apiOptions.fetchedOptions?.length ?? 0) > 0
    );
  }, [draft]);

  /** 调试仅需接口地址；提取规则可在查看响应后再补 */
  const canFetch = useMemo(() => {
    if (!draft || draft.optionSource !== 'api') return false;
    return Boolean(draft.apiOptions.url.trim());
  }, [draft]);

  if (!variable || !draft) {
    return (
      <Modal centered
        title="配置选项"
        open={open}
        onCancel={onCancel}
        footer={null}
        destroyOnHidden
        width={MODAL_WIDTH.form}
      />
    );
  }

  const resetDebugPanel = () => {
    setDebugVisible(false);
    setDebugTab('options');
    setResponseBody('');
    setDebugError(null);
  };

  const handleSourceChange = (optionSource: PipelineVariableOptionSource) => {
    const next = createOptionDraftBySource(optionSource, {
      options: draft.options,
      apiOptions: draft.apiOptions,
    });
    setDraft({
      optionSource: next.optionSource,
      options: next.options ?? [createEmptyVariableOption()],
      apiOptions: next.apiOptions ?? createDefaultApiOptionsConfig(),
    });
    if (optionSource === 'api' && (next.apiOptions?.fetchedOptions?.length ?? 0) > 0) {
      setDebugVisible(true);
      setDebugTab('options');
    } else {
      resetDebugPanel();
    }
  };

  const updateOption = (index: number, patch: Partial<PipelineVariableOption>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        options: prev.options.map((item, i) => (i === index ? { ...item, ...patch } : item)),
      };
    });
  };

  const addOption = () => {
    setDraft((prev) => {
      if (!prev) return prev;
      return { ...prev, options: [...prev.options, createEmptyVariableOption()] };
    });
  };

  const removeOption = (index: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = prev.options.filter((_, i) => i !== index);
      return {
        ...prev,
        options: next.length > 0 ? next : [createEmptyVariableOption()],
      };
    });
  };

  const patchApiOptions = (patch: Partial<PipelineVariableApiOptionsConfig>) => {
    if ('fetchedOptions' in patch && patch.fetchedOptions === undefined) {
      resetDebugPanel();
    }
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        apiOptions: { ...prev.apiOptions, ...patch },
      };
    });
  };

  /**
   * 请求头增删改。
   * 改请求头等于改请求内容，已拉到的选项就不再可信，所以一并清掉并收起调试结果区——
   * 否则用户会拿着「旧请求头拉回来的选项」去保存，看不出这次改动还没生效。
   */
  const patchHeaders = (next: PipelineVariableApiHeader[]) => {
    resetDebugPanel();
    setDraft((prev) =>
      prev ? { ...prev, apiOptions: { ...prev.apiOptions, headers: next, fetchedOptions: undefined } } : prev,
    );
  };

  const addHeader = () => {
    if (!draft) return;
    patchHeaders([...(draft.apiOptions.headers ?? []), createEmptyVariableHeader()]);
  };

  const updateHeader = (index: number, patch: Partial<PipelineVariableApiHeader>) => {
    if (!draft) return;
    patchHeaders(
      (draft.apiOptions.headers ?? []).map((header, i) =>
        i === index ? { ...header, ...patch } : header,
      ),
    );
  };

  const removeHeader = (index: number) => {
    if (!draft) return;
    patchHeaders((draft.apiOptions.headers ?? []).filter((_, i) => i !== index));
  };

  const handleFetch = async () => {
    setFetching(true);
    try {
      const result = await fetchVariableOptionsFromApi(draft.apiOptions);
      setDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          apiOptions: {
            ...prev.apiOptions,
            fetchedOptions: result.ok ? result.options : undefined,
          },
        };
      });
      setResponseBody(result.responseBody);
      setDebugError(result.ok ? null : (result.errorMessage ?? '调试失败'));
      setDebugVisible(true);
      setDebugTab(result.ok ? 'options' : 'response');

      if (result.ok) {
        message.success(
          `共获取${result.options.length}条，仅展示前${PREVIEW_OPTION_LIMIT}条`,
        );
      } else {
        message.warning(result.errorMessage ?? '调试未完全成功，请查看接口响应');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '调试失败';
      setDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          apiOptions: { ...prev.apiOptions, fetchedOptions: undefined },
        };
      });
      setResponseBody(
        JSON.stringify({ code: -1, message: msg, data: null }, null, 2),
      );
      setDebugError(msg);
      setDebugVisible(true);
      setDebugTab('response');
      message.error(msg);
    } finally {
      setFetching(false);
    }
  };

  const handleOk = () => {
    if (!canConfirm) return;

    if (draft.optionSource === 'manual') {
      const options = getValidManualOptions(draft.options);
      onConfirm({
        optionSource: 'manual',
        options,
        apiOptions: undefined,
        defaultValue: sanitizeDefaultValueForOptions(
          variable.type,
          variable.defaultValue,
          options,
        ),
      });
      return;
    }

    const fetched = draft.apiOptions.fetchedOptions ?? [];
    onConfirm({
      optionSource: 'api',
      options: undefined,
      apiOptions: { ...draft.apiOptions, fetchedOptions: fetched },
      defaultValue: sanitizeDefaultValueForOptions(variable.type, variable.defaultValue, fetched),
    });
  };

  return (
    <Modal centered
      title="配置选项"
      open={open}
      onCancel={onCancel}
      width={MODAL_WIDTH.form}
      destroyOnHidden
      className="pipeline-global-var-options-modal"
      footer={
        <div className="pipeline-global-var-options-modal__footer">
          <Button type="primary" disabled={!canConfirm} onClick={handleOk}>
            确定
          </Button>
        </div>
      }
    >
      <div className="pipeline-global-var-options-modal__body">
        <div className="pipeline-global-var-options-modal__field">
          <span className="pipeline-global-var-options-modal__label">配置方式</span>
          <Radio.Group
            value={draft.optionSource}
            options={PIPELINE_VARIABLE_OPTION_SOURCE_OPTIONS}
            onChange={(e) => handleSourceChange(e.target.value)}
          />
        </div>

        {draft.optionSource === 'manual' ? (
          <div className="pipeline-global-var-options-modal__manual">
            <div className="pipeline-global-var-options-modal__manual-head">
              <span>选项标题</span>
              <span>选项值</span>
              <span />
            </div>
            {draft.options.map((opt, index) => (
              <div key={index} className="pipeline-global-var-options-modal__manual-row">
                <Input
                  value={opt.label}
                  placeholder="请输入选项标题"
                  onChange={(e) => updateOption(index, { label: e.target.value })}
                />
                <Input
                  value={opt.value}
                  placeholder="请输入选项值"
                  onChange={(e) => updateOption(index, { value: e.target.value })}
                />
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  disabled={draft.options.length <= 1}
                  onClick={() => removeOption(index)}
                  aria-label="删除选项"
                />
              </div>
            ))}
            <Button type="dashed" icon={<PlusOutlined />} onClick={addOption} block>
              添加选项
            </Button>
          </div>
        ) : (
          <>
            <div className="pipeline-global-var-options-modal__field pipeline-global-var-options-modal__field--stack">
              <span className="pipeline-global-var-options-modal__label">
                <span className="pipeline-global-var-options-modal__required">*</span>
                接口地址
                <Tooltip title="填写可返回选项列表的 HTTP 接口地址，支持带查询参数">
                  <QuestionCircleOutlined className="pipeline-global-var-options-modal__help" />
                </Tooltip>
              </span>
              <Input
                value={draft.apiOptions.url}
                placeholder="请输入接口地址，如http://xxx/api?query=1"
                onChange={(e) =>
                  patchApiOptions({ url: e.target.value, fetchedOptions: undefined })
                }
              />
            </div>

            {/* iPipe-16644：接口取选项支持填写请求头（内网网关 / 开放平台鉴权）。
                值可用 ${参数名} 引用本流水线的全局参数，令牌不必写死在配置里。
                也可引用操作人身份参数，把「当前配置该任务的人」传给目标系统。 */}
            <div className="pipeline-global-var-options-modal__field pipeline-global-var-options-modal__field--stack">
              <span className="pipeline-global-var-options-modal__label">
                请求头
                <Tooltip
                  styles={{ root: { maxWidth: 460 } }}
                  title={
                    <div className="pipeline-global-var-options-modal__operator-tip">
                      <p>
                        可配置鉴权头等自定义请求头，支持通过 {'${}'} 方式引用本流水线的全局参数，
                        如 Authorization: Bearer {'${DEPLOY_TOKEN}'}；名称为空的行不会被发出。
                      </p>
                      <p>
                        需要把「当前配置该任务的人」传给目标系统时，直接在值里引用参数即可，
                        请求发出前会自动解析为配置人本人：
                      </p>
                      {OPERATOR_PARAM_DOCS.map((doc) => (
                        <p key={doc.param}>
                          <code>{doc.ref}</code>（{doc.label}）— {doc.hint}
                        </p>
                      ))}
                    </div>
                  }
                >
                  <QuestionCircleOutlined className="pipeline-global-var-options-modal__help" />
                </Tooltip>
              </span>
              <div className="pipeline-global-var-options-modal__headers">
                {(draft.apiOptions.headers ?? []).length === 0 && (
                  <p className="pipeline-global-var-options-modal__headers-empty">
                    暂无请求头。若接口在内网网关后需要鉴权，请点击下方按钮添加
                  </p>
                )}
                {(draft.apiOptions.headers ?? []).map((header, index) => (
                  <div key={index} className="pipeline-global-var-options-modal__header-row">
                    <Input
                      value={header.key}
                      placeholder="Header 名称，如 Authorization"
                      onChange={(e) => updateHeader(index, { key: e.target.value })}
                    />
                    <Input
                      value={header.value}
                      placeholder="Header 值，可用 ${参数名}"
                      onChange={(e) => updateHeader(index, { value: e.target.value })}
                    />
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => removeHeader(index)}
                      aria-label="删除请求头"
                    />
                  </div>
                ))}
                <Button type="dashed" icon={<PlusOutlined />} onClick={addHeader} block>
                  添加请求头
                </Button>
              </div>
            </div>

            <div className="pipeline-global-var-options-modal__field pipeline-global-var-options-modal__field--stack">
              <span className="pipeline-global-var-options-modal__label">
                <span className="pipeline-global-var-options-modal__required">*</span>
                提取规则
                <Tooltip title="从接口响应 JSON 中提取选项标题与选项值，表达式形如 $.data.list[*].value">
                  <QuestionCircleOutlined className="pipeline-global-var-options-modal__help" />
                </Tooltip>
              </span>
              <div className="pipeline-global-var-options-modal__extract">
                <div className="pipeline-global-var-options-modal__extract-row">
                  <span className="pipeline-global-var-options-modal__extract-label">选项标题</span>
                  <Input
                    value={draft.apiOptions.labelPath}
                    placeholder="请输入选项标题提取表达式，如$.data.list[*].label"
                    onChange={(e) =>
                      patchApiOptions({
                        labelPath: e.target.value,
                        fetchedOptions: undefined,
                      })
                    }
                  />
                </div>
                <div className="pipeline-global-var-options-modal__extract-row">
                  <span className="pipeline-global-var-options-modal__extract-label">选项值</span>
                  <Input
                    value={draft.apiOptions.valuePath}
                    placeholder="请输入选项值提取表达式，如$.data.list[*].value"
                    onChange={(e) =>
                      patchApiOptions({
                        valuePath: e.target.value,
                        fetchedOptions: undefined,
                      })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="pipeline-global-var-options-modal__fetch-row">
              <Button
                type="primary"
                ghost
                loading={fetching}
                disabled={!canFetch}
                onClick={() => void handleFetch()}
              >
                调试
              </Button>
            </div>

            {debugVisible && (
              <div className="pipeline-global-var-options-modal__debug">
                <Tabs
                  activeKey={debugTab}
                  onChange={(key) => setDebugTab(key as DebugResultTab)}
                  size="small"
                  items={[
                    {
                      key: 'options',
                      label: '选项示例',
                      children: (
                        <div className="pipeline-global-var-options-modal__preview">
                          <div className="pipeline-global-var-options-modal__preview-title">
                            <span className="pipeline-global-var-options-modal__preview-hint">
                              {previewOptions.length > PREVIEW_OPTION_LIMIT
                                ? `共获取${previewOptions.length}条，仅展示前${PREVIEW_OPTION_LIMIT}条`
                                : previewOptions.length > 0
                                  ? `共获取${previewOptions.length}条`
                                  : debugError
                                    ? debugError
                                    : '暂无解析结果，请检查提取规则后重新调试'}
                            </span>
                          </div>
                          <div className="pipeline-global-var-options-modal__preview-table">
                            <div className="pipeline-global-var-options-modal__preview-head">
                              <span>选项标题</span>
                              <span>选项值</span>
                            </div>
                            {previewOptions.length === 0 ? (
                              <div className="pipeline-global-var-options-modal__preview-empty">
                                <Empty
                                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                                  description="暂无数据"
                                />
                              </div>
                            ) : (
                              previewOptions.slice(0, PREVIEW_OPTION_LIMIT).map((opt, index) => (
                                <div
                                  key={`${opt.value}-${index}`}
                                  className="pipeline-global-var-options-modal__preview-row"
                                >
                                  <span title={opt.label}>{opt.label || '-'}</span>
                                  <span title={opt.value}>{opt.value}</span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      ),
                    },
                    {
                      key: 'response',
                      label: '接口响应',
                      children: (
                        <div className="pipeline-global-var-options-modal__response">
                          {debugError && (
                            <div className="pipeline-global-var-options-modal__response-error">
                              {debugError}
                            </div>
                          )}
                          <pre className="pipeline-global-var-options-modal__response-body">
                            {responseBody || '暂无响应体，请点击调试'}
                          </pre>
                        </div>
                      ),
                    },
                  ]}
                />
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
