import { useMemo, useState } from 'react';
import { Button, Empty, Form, Input, Radio, Select, Tabs, Tooltip, message } from 'antd';
import { DeleteOutlined, PlusOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import {
  OPERATOR_PARAM_DOCS,
  DEFAULT_OPTION_TIMEOUT,
  OPTION_PREVIEW_LIMIT,
  OPTION_REQUEST_METHOD_OPTIONS,
  OPTION_SOURCE_OPTIONS,
  createEmptyHeader,
  createEmptyOptionItem,
  getValidOptionItems,
  switchOptionSource,
  type OptionConfig,
  type OptionItem,
  type OptionSource,
  type RemoteOptionConfig,
} from '../../data/optionConfig';
import { describeDebugOptions, fetchRemoteOptions } from '../../utils/optionConfigUtils';

interface OptionConfigEditorProps {
  value: OptionConfig;
  onChange: (next: OptionConfig) => void;
  readonly?: boolean;
  /** 接口地址占位提示，宿主可覆盖（全局参数 / 插件选择器场景不同） */
  urlPlaceholder?: string;
  /** 接口地址的帮助说明，宿主可覆盖 */
  urlHint?: string;
  /** 是否展示请求超时配置，默认展示 */
  showTimeout?: boolean;
  /** 配置方式这一项的标题，宿主可改（如插件选择器里叫「选项配置方式」） */
  sourceLabel?: string;
  /**
   * 配置方式开关的展示方式。
   * hidden：宿主已用自己的入口控制来源，此处只渲染对应子表单
   */
  sourceSwitcher?: 'inline' | 'hidden';
  /**
   * 需要隐藏的来源项（不渲染对应 Radio），用于某处宿主暂不支持某来源时只隐藏入口、保留其余复用逻辑。
   * 注意：仅影响 UI 选择入口；若存量数据 source 已是被隐藏项，仍按原逻辑渲染对应子表单。
   */
  hiddenSources?: OptionSource[];
}

type DebugResultTab = 'options' | 'response';

/**
 * 通用「选项配置」编辑器
 * 手动录入 / 调用接口获取两种方式、提取规则与调试，三处宿主共用一套交互
 */
export function OptionConfigEditor({
  value,
  onChange,
  readonly,
  urlPlaceholder = '请输入接口地址，如 http://xxx/api?query=1',
  urlHint = '填写可返回选项列表的 HTTP 接口地址；支持通过 ${} 方式引用上级参数',
  showTimeout = true,
  sourceLabel = '配置方式',
  sourceSwitcher = 'inline',
  hiddenSources,
}: OptionConfigEditorProps) {
  const [fetching, setFetching] = useState(false);
  /** 本次编辑内是否已展示调试结果区 */
  const [debugVisible, setDebugVisible] = useState(false);
  const [debugTab, setDebugTab] = useState<DebugResultTab>('options');
  const [responseBody, setResponseBody] = useState('');
  const [debugError, setDebugError] = useState<string | null>(null);

  const remote = value.remote;
  const previewOptions = remote.fetchedOptions ?? [];

  const canFetch = useMemo(() => Boolean(remote.url.trim()), [remote.url]);

  const patch = (p: Partial<OptionConfig>) => {
    if (readonly) return;
    onChange({ ...value, ...p });
  };

  const patchRemote = (p: Partial<RemoteOptionConfig>) => {
    if (readonly) return;
    onChange({ ...value, remote: { ...remote, ...p } });
  };

  /** 接口地址 / 提取规则变化后，旧调试结果立即失效 */
  const patchRemoteAndInvalidate = (p: Partial<RemoteOptionConfig>) => {
    if ('fetchedOptions' in p && p.fetchedOptions === undefined) {
      setDebugVisible(false);
      setDebugTab('options');
      setResponseBody('');
      setDebugError(null);
    }
    patchRemote(p);
  };

  const handleSourceChange = (source: OptionSource) => {
    const next = switchOptionSource(value, source);
    onChange(next);
    setDebugVisible(false);
    setDebugTab('options');
    setResponseBody('');
    setDebugError(null);
  };

  const updateOption = (index: number, p: Partial<OptionItem>) => {
    patch({ options: value.options.map((opt, i) => (i === index ? { ...opt, ...p } : opt)) });
  };

  const addOption = () => patch({ options: [...value.options, createEmptyOptionItem()] });

  const removeOption = (index: number) => {
    const next = value.options.filter((_, i) => i !== index);
    patch({ options: next.length > 0 ? next : [createEmptyOptionItem()] });
  };

  const updateHeader = (index: number, p: { key?: string; value?: string }) => {
    patchRemote({
      headers: remote.headers.map((h, i) => (i === index ? { ...h, ...p } : h)),
    });
  };

  const addHeader = () => patchRemote({ headers: [...remote.headers, createEmptyHeader()] });

  const removeHeader = (index: number) =>
    patchRemote({ headers: remote.headers.filter((_, i) => i !== index) });

  const handleFetch = async () => {
    setFetching(true);
    try {
      const result = await fetchRemoteOptions(remote);
      patchRemote({ fetchedOptions: result.ok ? result.options : undefined });
      setResponseBody(result.responseBody);
      setDebugError(result.ok ? null : (result.errorMessage ?? '调试失败'));
      setDebugVisible(true);
      setDebugTab(result.ok ? 'options' : 'response');
      if (result.ok) {
        message.success(describeDebugOptions(result.options));
      } else {
        message.warning(result.errorMessage ?? '调试未完全成功，请查看接口响应');
      }
    } finally {
      setFetching(false);
    }
  };

  return (    <div className="option-config">
      <Form layout="vertical" component={false} disabled={readonly}>
        {sourceSwitcher === 'inline' && (
          <div className="option-config__field">
            <span className="option-config__field-label">
              <span className="option-config__required">*</span>
              {sourceLabel}
            </span>
            <Radio.Group
              value={value.source}
              onChange={(e) => handleSourceChange(e.target.value as OptionSource)}
            >
              {OPTION_SOURCE_OPTIONS.filter(
                (opt) => !hiddenSources?.includes(opt.value),
              ).map((opt) => (
                <Radio key={opt.value} value={opt.value}>
                  {opt.label}
                </Radio>
              ))}
            </Radio.Group>
          </div>
        )}

        {value.source === 'manual' ? (
          <div className="option-config__manual">
            <div className="option-config__manual-head">
              <span>选项标题</span>
              <span>选项值</span>
              <span />
            </div>
            {value.options.map((opt, index) => (
              <div key={`opt-${index}`} className="option-config__manual-row">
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
                  disabled={value.options.length <= 1}
                  onClick={() => removeOption(index)}
                  aria-label="删除选项"
                />
              </div>
            ))}
            <Button type="dashed" icon={<PlusOutlined />} onClick={addOption} block>
              添加选项
            </Button>
          </div>
        ) : value.source === 'api' ? (
          <>
            <div className="option-config__field option-config__field--stack">
              <span className="option-config__field-label">
                <span className="option-config__required">*</span>
                接口地址
                <Tooltip title={urlHint}>
                  <QuestionCircleOutlined className="option-config__help" />
                </Tooltip>
              </span>
              <Input
                value={remote.url}
                placeholder={urlPlaceholder}
                addonBefore={
                  <Select
                    className="option-config__method-select"
                    variant="borderless"
                    disabled={readonly}
                    value={remote.method}
                    options={OPTION_REQUEST_METHOD_OPTIONS}
                    popupMatchSelectWidth={false}
                    onChange={(method) =>
                      patchRemoteAndInvalidate({ method, fetchedOptions: undefined })
                    }
                  />
                }
                onChange={(e) =>
                  patchRemoteAndInvalidate({ url: e.target.value, fetchedOptions: undefined })
                }
              />
            </div>

            <div className="option-config__field option-config__field--stack">
              <div className="option-config__field-head">
                <span className="option-config__field-label">
                  请求头
                  <Tooltip
                    styles={{ root: { maxWidth: 460 } }}
                    title={
                      <div className="option-config__operator-tip">
                        <p>可配置鉴权头等自定义请求头，支持通过 {'${}'} 方式引用凭证与参数。</p>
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
                    <QuestionCircleOutlined className="option-config__help" />
                  </Tooltip>
                </span>
                <div className="option-config__field-actions">
                  <Button
                    type="link"
                    size="small"
                    className="option-config__field-add"
                    onClick={addHeader}
                  >
                    <PlusOutlined /> 添加
                  </Button>
                </div>
              </div>
              <div className="option-config__kv">
                {remote.headers.map((header, index) => (
                  <div key={`header-${index}`} className="option-config__kv-row">
                    <Input
                      value={header.key}
                      placeholder="Header 名称"
                      onChange={(e) => updateHeader(index, { key: e.target.value })}
                    />
                    <Input
                      value={header.value}
                      placeholder="Header 值"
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
              </div>
            </div>

            {remote.method !== 'GET' && (
              <div className="option-config__field option-config__field--stack">
                <span className="option-config__field-label">
                  请求体
                  <Tooltip title="JSON 文本，支持通过 ${} 方式引用上级参数">
                    <QuestionCircleOutlined className="option-config__help" />
                  </Tooltip>
                </span>
                <Input.TextArea
                  value={remote.body}
                  rows={3}
                  spellCheck={false}
                  disabled={readonly}
                  placeholder="请输入请求体 JSON"
                  onChange={(e) => patchRemoteAndInvalidate({ body: e.target.value })}
                />
              </div>
            )}

            <div className="option-config__field option-config__field--stack">
              <span className="option-config__field-label">
                <span className="option-config__required">*</span>
                提取规则
                <Tooltip title="从接口响应 JSON 中提取选项标题与选项值，支持 jsonPath 表达式">
                  <QuestionCircleOutlined className="option-config__help" />
                </Tooltip>
              </span>
              <div className="option-config__extract">
                <div className="option-config__extract-row">
                  <span className="option-config__extract-label">选项标题</span>
                  <Input
                    value={remote.labelPath}
                    placeholder="请输入选项标题提取表达式，如$.data.list[*].label"
                    onChange={(e) =>
                      patchRemoteAndInvalidate({
                        labelPath: e.target.value,
                        fetchedOptions: undefined,
                      })
                    }
                  />
                </div>
                <div className="option-config__extract-row">
                  <span className="option-config__extract-label">选项值</span>
                  <Input
                    value={remote.valuePath}
                    placeholder="请输入选项值提取表达式，如$.data.list[*].value"
                    onChange={(e) =>
                      patchRemoteAndInvalidate({
                        valuePath: e.target.value,
                        fetchedOptions: undefined,
                      })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="option-config__field option-config__field--stack">
              <span className="option-config__field-label">
                搜索配置
                <Tooltip title="接口支持按关键字检索时填写；填写后平台把使用者在选择器中输入的关键字作为查询参数拼在接口地址后，由接口筛选候选项。留空表示不开启关键字检索。">
                  <QuestionCircleOutlined className="option-config__help" />
                </Tooltip>
              </span>
              <Input
                value={remote.searchEnabled ? remote.searchKey : ''}
                placeholder="请输入接收关键字的参数名，如 keyword"
                onChange={(e) => {
                  const v = e.target.value;
                  patchRemoteAndInvalidate({
                    searchEnabled: v.trim() !== '',
                    searchKey: v,
                    fetchedOptions: undefined,
                  });
                }}
              />
            </div>

            {showTimeout && (
              <div className="option-config__field">
                <span className="option-config__field-label">
                  请求超时
                  <Tooltip title="接口请求超时时间，超时后表单提示加载失败并允许重试">
                    <QuestionCircleOutlined className="option-config__help" />
                  </Tooltip>
                </span>
                <Input
                  type="number"
                  style={{ width: 140 }}
                  value={remote.timeout || DEFAULT_OPTION_TIMEOUT}
                  addonAfter="秒"
                  onChange={(e) => patchRemote({ timeout: Number(e.target.value) || 0 })}
                />
              </div>
            )}

            <div className="option-config__debug-actions">
              <Tooltip title="调试仅用于验证配置，选项内容不随配置保存；使用时重新请求接口获取最新值">
                <Button
                  type="primary"
                  ghost
                  loading={fetching}
                  disabled={!canFetch || readonly}
                  onClick={() => void handleFetch()}
                >
                  调试
                </Button>
              </Tooltip>
            </div>

            {debugVisible && (
              <div className="option-config__debug">
                <Tabs
                  activeKey={debugTab}
                  onChange={(key) => setDebugTab(key as DebugResultTab)}
                  size="small"
                  items={[
                    {
                      key: 'options',
                      label: '选项示例',
                      children: (
                        <div className="option-config__preview">
                          <div className="option-config__preview-hint">
                            {previewOptions.length > 0
                              ? describeDebugOptions(previewOptions)
                              : (debugError ?? '暂无解析结果，请检查提取规则后重新调试')}
                          </div>
                          <div className="option-config__preview-table">
                            <div className="option-config__preview-head">
                              <span>选项标题</span>
                              <span>选项值</span>
                            </div>
                            {previewOptions.length === 0 ? (
                              <div className="option-config__preview-empty">
                                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" />
                              </div>
                            ) : (
                              previewOptions
                                .slice(0, OPTION_PREVIEW_LIMIT)
                                .map((opt, index) => (
                                  <div
                                    key={`${opt.value}-${index}`}
                                    className="option-config__preview-row"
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
                        <div className="option-config__response">
                          {debugError && (
                            <div className="option-config__response-error">{debugError}</div>
                          )}
                          <pre className="option-config__response-body">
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
        ) : (
          <div className="option-config__field option-config__field--stack">
            <span className="option-config__field-label">
              <span className="option-config__required">*</span>
              参数名
              <Tooltip title="参数值需为 JSON 数组，例如 [&quot;a:b&quot;,&quot;x:y&quot;] 会解析出标题 a 值b、标题 x 值 y 两个选项；元素不含冒号时标题与值相同。可使用流水线系统/自定义参数、步骤配置产出参数、表单组件上下文">
                <QuestionCircleOutlined className="option-config__help" />
              </Tooltip>
            </span>
            <Input
              value={value.param.paramName}
              placeholder="请输入参数名，如 imagelist"
              onChange={(e) => patch({ param: { ...value.param, paramName: e.target.value } })}
            />
          </div>
        )}
      </Form>
    </div>
  );
}

/** 供宿主复用的有效性判断：手动录入时至少一个有效选项，接口获取时地址 + 提取规则完整，引用参数时参数名必填 */
export function isOptionConfigValid(config: OptionConfig): boolean {
  if (config.source === 'manual') {
    return getValidOptionItems(config.options).length > 0;
  }
  if (config.source === 'param') {
    return Boolean(config.param.paramName.trim());
  }
  return (
    Boolean(config.remote.url.trim()) &&
    Boolean(config.remote.labelPath.trim()) &&
    Boolean(config.remote.valuePath.trim())
  );
}
