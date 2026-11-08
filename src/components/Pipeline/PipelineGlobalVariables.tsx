import { useState } from 'react';
import { Button, Input, Segmented, Select, Switch, Tooltip, message } from 'antd';
import {
  CopyOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  InfoCircleOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  ENCRYPTED_VALUE_MASK,
  PIPELINE_BUILTIN_VARIABLES,
  PIPELINE_GLOBAL_VARIABLE_TYPE_OPTIONS,
  createPipelineGlobalVariable,
  type PipelineGlobalVariable,
  type PipelineGlobalVariableType,
} from '../../data/mockPipelineGlobalVariables';
import {
  PIPELINE_RESOURCE_REF_DOCS,
  PIPELINE_RESOURCE_REF_HINT,
} from '../../data/pipelineResourceRefs';
import {
  getVariableDisplayValue,
  isSelectVariableType,
  normalizeVariableEncryption,
  parseMultiSelectDefaultValue,
  resolveVariableOptions,
  stringifyMultiSelectDefaultValue,
  supportsVariableEncryption,
} from '../../utils/pipelineGlobalVariableUtils';
import { PipelineGlobalVariableOptionsModal } from './PipelineGlobalVariableOptionsModal';

/**
 * 参数分三类，各自来源不同，所以分页签而不是挤在一页：
 * - 流水线参数：用户在这里定义，可增删改，可勾选为运行参数
 * - 系统参数：平台每次构建注入，只读
 * - 资源参数：凭证 / 主机 / 板载，在各自的管理页维护，这里只说明引用写法
 */
type ParamTabKey = 'pipeline' | 'system' | 'resource';

interface PipelineGlobalVariablesProps {
  value: PipelineGlobalVariable[];
  onChange: (variables: PipelineGlobalVariable[]) => void;
  /**
   * 只读：配置方式为 YAML 时，参数以 YAML 的 variables 段为准。
   * 此时仍要能看到参数定义（否则用户不知道有哪些参数可用），但不允许在这里改 ——
   * 改了也不会写进 YAML，属于「看起来能改、保存后消失」的欺骗性交互。
   * 只影响「流水线参数」页签；系统参数与资源参数本就不由 YAML 定义。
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
  /* 默认停在最常用的「流水线参数」——另外两个页签基本只读，不需要先看到 */
  const [activeTab, setActiveTab] = useState<ParamTabKey>('pipeline');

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

  /** 复制引用写法，方便直接贴进任务脚本 */
  const handleCopyRef = async (pattern: string) => {
    try {
      await navigator.clipboard.writeText(pattern);
      message.success(`已复制 ${pattern}`);
    } catch {
      message.info(`引用写法：${pattern}`);
    }
  };

  const handleTypeChange = (id: string, type: PipelineGlobalVariableType) => {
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
                  onChange={(e) => updateVariable(variable.id, { name: e.target.value })}
                />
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
                <Switch
                  checked={Boolean(variable.runtimeParam)}
                  disabled={readOnly}
                  onChange={(runtimeParam) => updateVariable(variable.id, { runtimeParam })}
                />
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

      {/* 加密边界说明 */}
      <p className="pipeline-param-design__note">
        加密参数的边界：加密值加密落库、接口不返回内容、日志中自动脱敏。任务里只能以引用方式使用，任何一环都不把明文交出去。需要更新时重新输入，不做「查看原值再改」。
      </p>
    </div>
  );

  const systemTab = (
    <div className="pipeline-param-design__pane">
      <div className="pipeline-param-design__table">
        <div className="pipeline-param-design__table-row pipeline-param-design__table-row--head pipeline-param-design__table-row--builtin">
          <span>变量名</span>
          <span>说明</span>
          <span>示例值</span>
        </div>
        {PIPELINE_BUILTIN_VARIABLES.map((item) => (
          <div
            key={item.name}
            className="pipeline-param-design__table-row pipeline-param-design__table-row--builtin"
          >
            <span className="mono pipeline-param-design__cell-name">{item.name}</span>
            <span className="pipeline-param-design__cell-desc">{item.description}</span>
            <span className="mono pipeline-param-design__cell-example">{item.example}</span>
          </div>
        ))}
      </div>
      <p className="pipeline-param-design__hint">
        内置参数由平台在每次构建时注入，不可修改或删除。若自定义参数与内置参数同名，运行时以自定义参数为准。
      </p>
    </div>
  );

  const resourceTab = (
    <div className="pipeline-param-design__pane">
      <div className="pipeline-param-design__table">
        <div className="pipeline-param-design__table-row pipeline-param-design__table-row--head pipeline-param-design__table-row--resource">
          <span>资源类型</span>
          <span>引用写法</span>
          <span>运行时行为</span>
        </div>
        {PIPELINE_RESOURCE_REF_DOCS.map((item) => (
          <div
            key={item.kind}
            className="pipeline-param-design__table-row pipeline-param-design__table-row--resource"
          >
            <span className="pipeline-param-design__cell-name">{item.kind}</span>
            <div className="pipeline-param-design__resource-cell">
              <button
                type="button"
                className="pipeline-param-design__ref-code"
                title="点击复制引用写法"
                onClick={() => void handleCopyRef(item.pattern)}
              >
                {item.pattern}
                <CopyOutlined className="pipeline-param-design__ref-code-copy" />
              </button>
              <span className="pipeline-param-design__ref-example">如 {item.example}</span>
            </div>
            <span className="pipeline-param-design__cell-desc">{item.behavior}</span>
          </div>
        ))}
      </div>
      <p className="pipeline-param-design__hint">{PIPELINE_RESOURCE_REF_HINT}</p>
    </div>
  );

  return (
    <div
      className={`pipeline-global-variables${
        readOnly ? ' pipeline-global-variables--readonly' : ''
      }`}
    >
      {/* YAML 模式下流水线参数以 YAML 为准，这里改成只读展示，避免「能改但保存不生效」 */}
      {readOnly && (
        <p className="pipeline-config__yaml-hint pipeline-config__yaml-hint--top">
          当前配置方式为 YAML，流水线参数以 YAML 脚本中的 variables 段为准，此处只读；系统参数与资源参数不受配置方式影响。切回图形化可编辑
        </p>
      )}

      {/* 三块内容的来源不同，说明只讲它们共同的引用语法与优先级 */}
      <div className="pipeline-param-design__intro">
        <InfoCircleOutlined className="pipeline-param-design__intro-icon" />
        <div className="pipeline-param-design__intro-text">
          参数在任务脚本中以 <code>$VAR</code> 或 <code>${'{VAR}'}</code> 引用，由平台在执行时解析。同名时的取值优先级：
          <strong>运行时覆盖值</strong> &gt; <strong>流水线参数</strong> &gt; <strong>系统参数</strong>。
          勾选「运行参数」的参数，可在每次执行流水线时按需覆盖，不勾选的仅能使用这里的默认值。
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
                  流水线参数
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
            {
              value: 'resource',
              label: (
                <span className="pipeline-param-design__switch-item">
                  资源参数
                  <span className="pipeline-param-design__switch-count">
                    {PIPELINE_RESOURCE_REF_DOCS.length}
                  </span>
                </span>
              ),
            },
          ]}
        />

        {/* 只有流水线参数可增删，其余两页是只读清单，不给主操作 */}
        {activeTab === 'pipeline' && !readOnly && (
          <Button type="text" icon={<PlusOutlined />} onClick={handleAdd}>
            新增参数
          </Button>
        )}
      </div>

      {activeTab === 'pipeline' && pipelineTab}
      {activeTab === 'system' && systemTab}
      {activeTab === 'resource' && resourceTab}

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
