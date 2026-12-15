import { useState } from 'react';
import { Button, Input, Segmented, Select, Switch, Tooltip, message } from 'antd';
import {
  CopyOutlined,
  DownOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  RightOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  ENCRYPTED_VALUE_MASK,
  PIPELINE_BUILTIN_SOURCE_DESC,
  PIPELINE_BUILTIN_SOURCE_LABELS,
  PIPELINE_BUILTIN_SOURCE_ORDER,
  PIPELINE_BUILTIN_TIMING_HINTS,
  PIPELINE_BUILTIN_TIMING_MARKS,
  PIPELINE_BUILTIN_VARIABLES,
  PIPELINE_GLOBAL_VARIABLE_TYPE_OPTIONS,
  createPipelineGlobalVariable,
  type PipelineBuiltinSource,
  type PipelineBuiltinTiming,
  type PipelineGlobalVariable,
  type PipelineGlobalVariableType,
} from '../../data/mockPipelineGlobalVariables';
import {
  getVariableDisplayValue,
  isCredentialVariableType,
  isSelectVariableType,
  normalizeVariableEncryption,
  parseMultiSelectDefaultValue,
  resolveVariableOptions,
  stringifyMultiSelectDefaultValue,
  supportsVariableEncryption,
} from '../../utils/pipelineGlobalVariableUtils';
import { PipelineGlobalVariableOptionsModal } from './PipelineGlobalVariableOptionsModal';
import { ParamPriorityChain } from '../Shared/ParamPriorityChain';
import { CredentialVariableSelect } from './CredentialVariableSelect';

/**
 * 参数分两类，各自来源不同，所以分页签而不是挤在一页：
 * - 全局参数：用户在这里定义，可增删改，可勾选为运行参数
 * - 系统参数：平台每次构建注入，只读，不参与同名覆盖（`pipeline.` 是保留前缀，与自定义参数不同名）
 *
 * 原先还有第三个「资源参数」页签（凭证 / 主机 / 板载的 ${标识} 引用说明）。
 * 本迭代先从原型下线：新参数体系里凭证要与系统参数同构，写成
 * `pipeline.credential.<标识>`，届时连同主机、板载一起按新体系重做；
 * 现在留着一份旧写法（单花括号 ${CREDEN_xxx}）反而会把两套口径摆在同一页上。
 */
type ParamTabKey = 'pipeline' | 'system';

/**
 * pipeline 是系统参数的保留前缀：自定义参数占用即拒绝。
 * 放在这里而不是数据文件里，是因为它约束的是「自定义参数能不能叫这个名字」，
 * 属于页面的输入校验，不是系统参数自身的定义。
 */
const PIPELINE_PARAM_RESERVED_PREFIX = /^pipeline(\.|$)/i;

/**
 * 复制参数名。复制的是完整引用写法（含 `${{}}`），省去用户自己补括号。
 *
 * 内网 http 访问下 clipboard API 不可用（非安全上下文），与凭证管理页一样
 * 走 textarea + execCommand 兜底，保证点了就有反馈。
 */
async function copyParamName(name: string) {
  const text = `\${{${name}}}`;
  try {
    await navigator.clipboard.writeText(text);
    message.success(`已复制 ${name}`);
    return;
  } catch {
    /* 落到下面的兜底 */
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    if (ok) {
      message.success(`已复制 ${name}`);
      return;
    }
    throw new Error('execCommand failed');
  } catch {
    message.info(`引用写法：${text}`);
  }
}

interface PipelineGlobalVariablesProps {
  value: PipelineGlobalVariable[];
  onChange: (variables: PipelineGlobalVariable[]) => void;
  /**
   * 只读：配置方式为 YAML 时，参数以 YAML 的 variables 段为准。
   * 此时仍要能看到参数定义（否则用户不知道有哪些参数可用），但不允许在这里改 ——
   * 改了也不会写进 YAML，属于「看起来能改、保存后消失」的欺骗性交互。
   * 只影响「全局参数」页签；系统参数本就不由 YAML 定义。
   */
  readOnly?: boolean;
}

export function PipelineGlobalVariables({
  value,
  onChange,
  readOnly = false,
}: PipelineGlobalVariablesProps) {
  const [editingDefaultId, setEditingDefaultId] = useState<string | null>(null);
  const [optionsEditingId, setOptionsEditingId] = useState<string | null>(null);
  /* 默认停在最常用的「全局参数」——另外两个页签基本只读，不需要先看到 */
  const [activeTab, setActiveTab] = useState<ParamTabKey>('pipeline');
  /** 系统参数页的模糊查询关键词 */
  const [systemKeyword, setSystemKeyword] = useState('');
  /**
   * 折叠状态。默认像表一样全部展开 —— 用户进这一页多半是来查某一条，
   * 先折起来会多一次点击。搜索时若命中项藏在折叠段里，自动展开（见下方渲染）。
   */
  const [collapsedSources, setCollapsedSources] = useState<PipelineBuiltinSource[]>([]);

  const toggleSource = (source: PipelineBuiltinSource) => {
    setCollapsedSources((prev) =>
      prev.includes(source) ? prev.filter((item) => item !== source) : [...prev, source],
    );
  };

  const updateVariable = (id: string, patch: Partial<PipelineGlobalVariable>) => {
    onChange(
      value.map((item) => {
        if (item.id !== id) return item;
        return normalizeVariableEncryption({ ...item, ...patch });
      }),
    );
  };

  const removeVariable = (id: string) => {
    onChange(value.filter((item) => item.id !== id));
  };

  const handleAdd = () => {
    onChange([...value, createPipelineGlobalVariable()]);
  };

  const handleTypeChange = (id: string, type: PipelineGlobalVariableType) => {
    if (isCredentialVariableType(type)) {
      /**
       * 切到凭证：默认值换成凭证标识，加密开关必须关掉。
       * 原默认值（比如一段脚本）不能留——留着会让任务引用到一个既不是凭证、
       * 也不是脚本的怪值，比清空更难排查。
       */
      updateVariable(id, {
        type,
        defaultValue: '',
        encrypted: false,
        optionSource: undefined,
        options: undefined,
        apiOptions: undefined,
      });
      return;
    }
    if (isSelectVariableType(type)) {
      updateVariable(id, {
        type,
        defaultValue: '',
        encrypted: false,
        optionSource: 'manual',
        options: [{ label: '', value: '' }],
        apiOptions: undefined,
      });
      return;
    }
    updateVariable(id, {
      type,
      optionSource: undefined,
      options: undefined,
      apiOptions: undefined,
    });
  };

  const toggleEncryption = (variable: PipelineGlobalVariable) => {
    updateVariable(variable.id, { encrypted: !variable.encrypted });
  };

  const optionsEditingVariable =
    optionsEditingId == null ? null : (value.find((item) => item.id === optionsEditingId) ?? null);

  const getConfiguredOptionCount = (variable: PipelineGlobalVariable) =>
    resolveVariableOptions(variable).length;

  const renderDefaultValue = (variable: PipelineGlobalVariable) => {
    /**
     * 凭证参数：值是指向凭证中心的一条引用，不是自由文本。
     *
     * 这里只能选凭证、不能写参数引用（`showOnlyCredentials`）—— 参数的默认值就是
     * 「这条流水线默认指向哪条凭证」，在这里再套一层参数引用会变成引用套引用。
     * 候选只给空间与企业凭证：个人凭证进了默认值，等于把某一个人的账号写进了
     * 一条可能被全组共用的流水线配置。
     */
    if (isCredentialVariableType(variable.type)) {
      return (
        <CredentialVariableSelect
          value={variable.defaultValue}
          disabled={readOnly}
          scene="authoring"
          showOnlyCredentials
          onChange={(next) => updateVariable(variable.id, { defaultValue: next })}
        />
      );
    }

    if (isSelectVariableType(variable.type)) {
      const selectOptions = resolveVariableOptions(variable).map((opt) => ({
        value: opt.value,
        label: opt.label || opt.value,
      }));
      const placeholder =
        selectOptions.length === 0
          ? variable.optionSource === 'api'
            ? '请先调试获取选项'
            : '请先配置选项'
          : '请选择默认值';

      if (variable.type === 'multiSelect') {
        return (
          <Select
            mode="multiple"
            allowClear
            disabled={readOnly}
            placeholder={placeholder}
            options={selectOptions}
            value={parseMultiSelectDefaultValue(variable.defaultValue)}
            onChange={(vals) =>
              updateVariable(variable.id, {
                defaultValue: stringifyMultiSelectDefaultValue(vals),
              })
            }
            maxTagCount="responsive"
          />
        );
      }

      return (
        <Select
          allowClear
          disabled={readOnly}
          placeholder={placeholder}
          options={selectOptions}
          value={variable.defaultValue || undefined}
          onChange={(val) => updateVariable(variable.id, { defaultValue: val ?? '' })}
        />
      );
    }

    const encryptable = supportsVariableEncryption(variable.type);
    const isEditingDefault = editingDefaultId === variable.id;
    const displayValue =
      variable.encrypted && !isEditingDefault
        ? getVariableDisplayValue(variable)
        : variable.defaultValue;
    const placeholder =
      encryptable && variable.encrypted && !variable.defaultValue
        ? ENCRYPTED_VALUE_MASK
        : '请输入默认值';

    if (variable.type === 'textarea') {
      return (
        <Input.TextArea
          value={displayValue}
          disabled={readOnly}
          placeholder={placeholder}
          // 表格内保持单行高度，聚焦输入后再向下展开，避免整行被撑高破坏同排同高
          autoSize={{ minRows: 1, maxRows: 4 }}
          className="pipeline-global-variables__textarea"
          onChange={(e) => updateVariable(variable.id, { defaultValue: e.target.value })}
          onFocus={() => setEditingDefaultId(variable.id)}
          onBlur={() => setEditingDefaultId((current) => (current === variable.id ? null : current))}
        />
      );
    }

    return (
      <Input
        value={displayValue}
        disabled={readOnly}
        placeholder={placeholder}
        onChange={(e) => updateVariable(variable.id, { defaultValue: e.target.value })}
        onFocus={() => setEditingDefaultId(variable.id)}
        onBlur={() => setEditingDefaultId((current) => (current === variable.id ? null : current))}
      />
    );
  };

  const pipelineTab = (
    <div className="pipeline-param-design__pane">
      <div
        className={`pipeline-global-variables__table${
          readOnly ? ' pipeline-global-variables__table--readonly' : ''
        }`}
      >
        <div className="pipeline-global-variables__head">
          <span className="pipeline-global-variables__col pipeline-global-variables__col--name">
            参数名称
          </span>
          <span className="pipeline-global-variables__col pipeline-global-variables__col--default">
            默认值
          </span>
          <span className="pipeline-global-variables__col pipeline-global-variables__col--type">
            类型
          </span>
          <span className="pipeline-global-variables__col pipeline-global-variables__col--required">
            必填
          </span>
          <span
            className="pipeline-global-variables__col pipeline-global-variables__col--runtime"
            title="勾选后可在执行流水线时覆盖该参数的值"
          >
            运行参数
          </span>
          <span className="pipeline-global-variables__col pipeline-global-variables__col--desc">
            描述
          </span>
          <span className="pipeline-global-variables__col pipeline-global-variables__col--action">
            操作
          </span>
        </div>

        {value.length === 0 && (
          <div className="pipeline-global-variables__empty">
            {readOnly
              ? '当前流水线未定义参数'
              : '还没有参数，点击右上角「新增参数」开始定义'}
          </div>
        )}

        {value.map((variable) => {
          const encryptable = supportsVariableEncryption(variable.type);
          const isSelect = isSelectVariableType(variable.type);
          const optionCount = getConfiguredOptionCount(variable);

          return (
            <div key={variable.id} className="pipeline-global-variables__row">
              <div className="pipeline-global-variables__col pipeline-global-variables__col--name">
                <Input
                  value={variable.name}
                  disabled={readOnly}
                  placeholder="请输入参数名称"
                  status={
                    PIPELINE_PARAM_RESERVED_PREFIX.test(variable.name.trim()) ? 'error' : undefined
                  }
                  onChange={(e) => updateVariable(variable.id, { name: e.target.value })}
                />
                {PIPELINE_PARAM_RESERVED_PREFIX.test(variable.name.trim()) && (
                  <span className="pipeline-global-variables__name-error">
                    pipeline 是系统参数的保留前缀，自定义参数请用裸名
                  </span>
                )}
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--default">
                {renderDefaultValue(variable)}
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--type">
                <div className="pipeline-global-variables__type-cell">
                  <Select
                    value={variable.type}
                    disabled={readOnly}
                    options={PIPELINE_GLOBAL_VARIABLE_TYPE_OPTIONS}
                    onChange={(type) => handleTypeChange(variable.id, type)}
                  />
                  {encryptable && !readOnly && (
                    <Tooltip title={variable.encrypted ? '取消加密' : '加密参数'}>
                      <button
                        type="button"
                        className={`pipeline-global-variables__encrypt-btn${
                          variable.encrypted
                            ? ' pipeline-global-variables__encrypt-btn--active'
                            : ''
                        }`}
                        onClick={() => toggleEncryption(variable)}
                        aria-label={variable.encrypted ? '取消加密' : '加密参数'}
                      >
                        {variable.encrypted ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                      </button>
                    </Tooltip>
                  )}
                </div>
                {isSelect && !readOnly && (
                  <Button
                    type="link"
                    className="pipeline-global-variables__options-btn"
                    onClick={() => setOptionsEditingId(variable.id)}
                  >
                    配置选项{optionCount > 0 ? `(${optionCount})` : ''}
                  </Button>
                )}
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--required">
                <Switch
                  checked={variable.required}
                  disabled={readOnly}
                  onChange={(required) => updateVariable(variable.id, { required })}
                />
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--runtime">
                {/*
                  凭证参数固定为可覆盖、不给关闭。
                  它存在的意义就是「编排人配默认账号、执行人换自己的账号」，
                  关掉这个开关等于把个人凭证唯一的使用路径堵死。
                  这里渲染成置灰的开启态，而不是直接抹掉这一列 —— 抹掉会让人以为
                  这一格「没有这个概念」，置灰才能表达「有，但不允许关」。
                */}
                {isCredentialVariableType(variable.type) ? (
                  <Tooltip title="凭证参数始终可在运行时覆盖，不支持关闭">
                    <Switch checked disabled />
                  </Tooltip>
                ) : (
                  <Switch
                    checked={Boolean(variable.runtimeParam)}
                    disabled={readOnly}
                    onChange={(runtimeParam) => updateVariable(variable.id, { runtimeParam })}
                  />
                )}
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--desc">
                <Input
                  value={variable.description}
                  disabled={readOnly}
                  placeholder="请输入描述"
                  onChange={(e) => updateVariable(variable.id, { description: e.target.value })}
                />
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--action">
                {!readOnly && (
                  <Button type="link" danger onClick={() => removeVariable(variable.id)}>
                    删除
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  /*
   * 系统参数的模糊查询：名称、含义、示例值、适用范围四列都参与匹配，
   * 用户多半是记个大概（「镜像」「commit」「触发人」）来搜，只匹名称会漏。
   * 大小写不敏感；空格切词，多个词按「都要命中」判定，避免 `pipeline image` 这类
   * 跨字段输入被整串当成一个词而永远搜不到。
   */
  const systemMatches = (() => {
    const raw = systemKeyword.trim().toLowerCase();
    if (!raw) return PIPELINE_BUILTIN_VARIABLES;
    const terms = raw.split(/\s+/).filter(Boolean);
    return PIPELINE_BUILTIN_VARIABLES.filter((item) => {
      const haystack = [
        item.name,
        item.description,
        item.example,
        item.scope ?? '',
        PIPELINE_BUILTIN_SOURCE_LABELS[item.source],
      ]
        .join(' ')
        .toLowerCase();
      return terms.every((t) => haystack.includes(t));
    });
  })();

  const systemTab = (
    <div className="pipeline-param-design__pane">
      {/* 搜索结果为空时不给一整块空表格，给一句能指导下一步的话 */}
      <div className="pipeline-param-design__search">
        <Input
          allowClear
          value={systemKeyword}
          prefix={<SearchOutlined className="pipeline-param-design__search-icon" />}
          placeholder="搜索参数名、含义或取值"
          onChange={(e) => setSystemKeyword(e.target.value)}
        />
        {systemKeyword.trim() && (
          <span className="pipeline-param-design__search-count">
            命中 {systemMatches.length} 条
          </span>
        )}
      </div>

      <div className="pipeline-param-design__table">
        <div className="pipeline-param-design__table-row pipeline-param-design__table-row--head pipeline-param-design__table-row--builtin">
          <span>参数名</span>
          <span>含义</span>
          <span>取值示例</span>
        </div>
        {systemMatches.length === 0 && (
          <div className="pipeline-param-design__table-empty">
            没有匹配的参数，换个关键词试试
          </div>
        )}
        {PIPELINE_BUILTIN_SOURCE_ORDER.map((source) => {
          const items = systemMatches.filter((item) => item.source === source);
          if (items.length === 0) return null;
          /* 搜索时命中的段强制展开：否则用户搜到了却看不见，还得先猜在哪个折叠段里 */
          const searching = Boolean(systemKeyword.trim());
          const collapsed = !searching && collapsedSources.includes(source);
          /*
           * 时机在一段内是统一的（同一来源的产出时机只有一档），所以标在段标题上，
           * 不逐行重复 —— 每行都挂一个「② 启动时就绪」会把关键信息稀释成噪声。
           */
          const timing = items[0].timing as PipelineBuiltinTiming;
          return (
            <div key={source} className="pipeline-param-design__group">
              <button
                type="button"
                className="pipeline-param-design__group-title pipeline-param-design__group-title--source"
                aria-expanded={!collapsed}
                disabled={searching}
                onClick={() => toggleSource(source)}
              >
                <span className="pipeline-param-design__group-caret">
                  {collapsed ? <RightOutlined /> : <DownOutlined />}
                </span>
                <span className="pipeline-param-design__group-name">
                  pipeline.{source}
                  <span className="pipeline-param-design__group-label">
                    {PIPELINE_BUILTIN_SOURCE_LABELS[source]}
                  </span>
                </span>
                <Tooltip title={PIPELINE_BUILTIN_TIMING_HINTS[timing]} mouseEnterDelay={0.3}>
                  <span
                    className={`pipeline-param-design__timing pipeline-param-design__timing--${timing}`}
                  >
                    {PIPELINE_BUILTIN_TIMING_MARKS[timing]}
                  </span>
                </Tooltip>
                <span className="pipeline-param-design__group-desc">
                  {PIPELINE_BUILTIN_SOURCE_DESC[source]}
                </span>
                <span className="pipeline-param-design__group-count">{items.length}</span>
              </button>
              {!collapsed &&
                items.map((item) => (
                  <div
                    key={item.name}
                    className="pipeline-param-design__table-row pipeline-param-design__table-row--builtin"
                  >
                    <span className="pipeline-param-design__cell-name-wrap">
                      <span className="mono pipeline-param-design__cell-name">{item.name}</span>
                      {/* 复制的是完整引用写法（含 ${{}}），省去用户自己补括号 */}
                      <Tooltip title="复制引用写法">
                        <button
                          type="button"
                          className="pipeline-param-design__copy-btn"
                          aria-label={`复制 ${item.name}`}
                          onClick={() => copyParamName(item.name)}
                        >
                          <CopyOutlined />
                        </button>
                      </Tooltip>
                    </span>
                    <span className="pipeline-param-design__cell-desc">
                      {item.description}
                      {item.scope && (
                        <span className="pipeline-param-design__cell-scope">{item.scope}</span>
                      )}
                    </span>
                    <span className="mono pipeline-param-design__cell-example">{item.example}</span>
                  </div>
                ))}
            </div>
          );
        })}
      </div>
      <p className="pipeline-param-design__hint">
        系统参数只读，不参与同名覆盖。时机：① 创建时确定；② 触发时填充，任务开始前已就绪；
        ③ 插件结束时写入。源标识取源配置里的工作区唯一标识（如 CODE_A）。
      </p>
    </div>
  );

  return (
    <div
      className={`pipeline-global-variables${
        readOnly ? ' pipeline-global-variables--readonly' : ''
      }`}
    >
      {/* YAML 模式下全局参数以 YAML 为准，这里改成只读展示，避免「能改但保存不生效」 */}
      {readOnly && (
        <p className="pipeline-config__yaml-hint pipeline-config__yaml-hint--top">
          当前配置方式为 YAML，全局参数以 YAML 脚本中的 variables 段为准，此处只读；系统参数不受配置方式影响。切回图形化可编辑
        </p>
      )}

      {/*
        提示只讲两件事：怎么写、同名怎么取值。系统参数为什么不参与覆盖不再展开论证 ——
        它不出现在这条链上，本身就说明了结论，多写一段反而让提示变成长文。
      */}
      <div className="pipeline-param-design__intro">
        <InfoCircleOutlined className="pipeline-param-design__intro-icon" />
        <div className="pipeline-param-design__intro-text">
          <p>
            在流水线中，参数统一通过 <code>{'${{}}'}</code> 双花括号方式引用；自定义参数同名时的取值优先级：<ParamPriorityChain />；
            勾选「运行参数」的参数可在每次执行时覆盖，其余只用这里的默认值。
          </p>
        </div>
      </div>

      {/* 分类切换用分段控件而不是二级页签：外层页签已经是一排下划线，
          里面再来一排下划线会分不清层级。分段控件是「同一页里的筛选」语义，
          与上方「我跳到哪个页」天然不同。右侧放该分类的主操作。 */}
      <div className="pipeline-param-design__toolbar">
        <Segmented
          className="pipeline-param-design__switch"
          value={activeTab}
          onChange={(key) => setActiveTab(key as ParamTabKey)}
          options={[
            {
              value: 'pipeline',
              label: (
                <span className="pipeline-param-design__switch-item">
                  全局参数
                  <span className="pipeline-param-design__switch-count">{value.length}</span>
                </span>
              ),
            },
            {
              value: 'system',
              label: (
                <span className="pipeline-param-design__switch-item">
                  系统参数
                  <span className="pipeline-param-design__switch-count">
                    {PIPELINE_BUILTIN_VARIABLES.length}
                  </span>
                </span>
              ),
            },
          ]}
        />

        {/* 只有全局参数可增删，系统参数页是只读清单，不给主操作 */}
        {activeTab === 'pipeline' && !readOnly && (
          <Button type="text" icon={<PlusOutlined />} onClick={handleAdd}>
            新增参数
          </Button>
        )}
      </div>

      {activeTab === 'pipeline' && pipelineTab}
      {activeTab === 'system' && systemTab}

      <PipelineGlobalVariableOptionsModal
        open={optionsEditingId != null}
        variable={optionsEditingVariable}
        onCancel={() => setOptionsEditingId(null)}
        onConfirm={(patch) => {
          if (optionsEditingId) {
            updateVariable(optionsEditingId, patch);
          }
          setOptionsEditingId(null);
        }}
      />
    </div>
  );
}
