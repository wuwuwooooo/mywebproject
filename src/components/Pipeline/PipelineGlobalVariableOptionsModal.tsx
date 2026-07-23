import { useEffect, useMemo, useState } from 'react';
import { Button, Empty, Input, Modal, Radio, Tooltip, message } from 'antd';
import { DeleteOutlined, PlusOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import {
  PIPELINE_VARIABLE_OPTION_SOURCE_OPTIONS,
  createDefaultApiOptionsConfig,
  createEmptyVariableOption,
  type PipelineGlobalVariable,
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

/** 选项内容示例默认最多展示条数 */
const PREVIEW_OPTION_LIMIT = 5;

function buildDraft(variable: PipelineGlobalVariable): OptionsDraft {
  const optionSource = variable.optionSource ?? 'manual';
  return {
    optionSource,
    options:
      variable.options && variable.options.length > 0
        ? variable.options.map((opt) => ({ ...opt }))
        : [createEmptyVariableOption()],
    apiOptions: {
      ...createDefaultApiOptionsConfig(),
      ...variable.apiOptions,
      fetchedOptions: variable.apiOptions?.fetchedOptions?.map((opt) => ({ ...opt })),
    },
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
  /** 本次弹窗内是否已点击「调试」并成功展示示例表 */
  const [previewVisible, setPreviewVisible] = useState(false);

  useEffect(() => {
    if (open && variable) {
      setDraft(buildDraft(variable));
      setFetching(false);
      // 重新打开时：仅当接口模式且此前已有拉取结果时展示示例表
      setPreviewVisible(
        (variable.optionSource ?? 'manual') === 'api' &&
          (variable.apiOptions?.fetchedOptions?.length ?? 0) > 0,
      );
    }
    if (!open) {
      setDraft(null);
      setPreviewVisible(false);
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

  const canFetch = useMemo(() => {
    if (!draft || draft.optionSource !== 'api') return false;
    return (
      Boolean(draft.apiOptions.url.trim()) &&
      Boolean(draft.apiOptions.labelPath.trim()) &&
      Boolean(draft.apiOptions.valuePath.trim())
    );
  }, [draft]);

  if (!variable || !draft) {
    return (
      <Modal
        title="配置选项"
        open={open}
        onCancel={onCancel}
        footer={null}
        destroyOnClose
        width={640}
      />
    );
  }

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
    setPreviewVisible(
      optionSource === 'api' && (next.apiOptions?.fetchedOptions?.length ?? 0) > 0,
    );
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
      setPreviewVisible(false);
    }
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        apiOptions: { ...prev.apiOptions, ...patch },
      };
    });
  };

  const handleFetch = async () => {
    setFetching(true);
    try {
      const fetched = await fetchVariableOptionsFromApi(draft.apiOptions);
      setDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          apiOptions: { ...prev.apiOptions, fetchedOptions: fetched },
        };
      });
      setPreviewVisible(true);
      message.success(
        `共获取${fetched.length}条，仅展示前${PREVIEW_OPTION_LIMIT}条`,
      );
    } catch (err) {
      setPreviewVisible(false);
      message.error(err instanceof Error ? err.message : '调试失败');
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
    <Modal
      title="配置选项"
      open={open}
      onCancel={onCancel}
      width={640}
      destroyOnClose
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

            {previewVisible && (
              <div className="pipeline-global-var-options-modal__preview">
                <div className="pipeline-global-var-options-modal__preview-title">
                  <span className="pipeline-global-var-options-modal__label">选项内容示例</span>
                  <span className="pipeline-global-var-options-modal__preview-hint">
                    {previewOptions.length > PREVIEW_OPTION_LIMIT
                      ? `共获取${previewOptions.length}条，仅展示前${PREVIEW_OPTION_LIMIT}条`
                      : `共获取${previewOptions.length}条`}
                  </span>
                </div>
                <div className="pipeline-global-var-options-modal__preview-table">
                  <div className="pipeline-global-var-options-modal__preview-head">
                    <span>选项标题</span>
                    <span>选项值</span>
                  </div>
                  {previewOptions.length === 0 ? (
                    <div className="pipeline-global-var-options-modal__preview-empty">
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" />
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
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
