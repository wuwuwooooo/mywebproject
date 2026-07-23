import { useState } from 'react';
import { Button, Input, Select, Switch, Tooltip } from 'antd';
import {
  EyeInvisibleOutlined,
  EyeOutlined,
  HolderOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  ENCRYPTED_VALUE_MASK,
  PIPELINE_GLOBAL_VARIABLE_TYPE_OPTIONS,
  createPipelineGlobalVariable,
  type PipelineGlobalVariable,
  type PipelineGlobalVariableType,
} from '../../data/mockPipelineGlobalVariables';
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

interface PipelineGlobalVariablesProps {
  value: PipelineGlobalVariable[];
  onChange: (variables: PipelineGlobalVariable[]) => void;
}

export function PipelineGlobalVariables({ value, onChange }: PipelineGlobalVariablesProps) {
  const [editingDefaultId, setEditingDefaultId] = useState<string | null>(null);
  const [optionsEditingId, setOptionsEditingId] = useState<string | null>(null);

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
          placeholder={placeholder}
          autoSize={{ minRows: 2, maxRows: 4 }}
          onChange={(e) => updateVariable(variable.id, { defaultValue: e.target.value })}
          onFocus={() => setEditingDefaultId(variable.id)}
          onBlur={() => setEditingDefaultId((current) => (current === variable.id ? null : current))}
        />
      );
    }

    return (
      <Input
        value={displayValue}
        placeholder={placeholder}
        onChange={(e) => updateVariable(variable.id, { defaultValue: e.target.value })}
        onFocus={() => setEditingDefaultId(variable.id)}
        onBlur={() => setEditingDefaultId((current) => (current === variable.id ? null : current))}
      />
    );
  };

  return (
    <div className="pipeline-global-variables">
      <div className="pipeline-global-variables__table">
        <div className="pipeline-global-variables__head">
          <span className="pipeline-global-variables__col pipeline-global-variables__col--drag" />
          <span className="pipeline-global-variables__col pipeline-global-variables__col--name">
            参数名称
          </span>
          <span className="pipeline-global-variables__col pipeline-global-variables__col--type">
            类型
          </span>
          <span className="pipeline-global-variables__col pipeline-global-variables__col--required">
            必填
          </span>
          <span className="pipeline-global-variables__col pipeline-global-variables__col--default">
            默认值
          </span>
          <span className="pipeline-global-variables__col pipeline-global-variables__col--desc">
            描述
          </span>
          <span className="pipeline-global-variables__col pipeline-global-variables__col--action">
            操作
          </span>
        </div>

        {value.map((variable) => {
          const encryptable = supportsVariableEncryption(variable.type);
          const isSelect = isSelectVariableType(variable.type);
          const optionCount = getConfiguredOptionCount(variable);

          return (
            <div key={variable.id} className="pipeline-global-variables__row">
              <div className="pipeline-global-variables__col pipeline-global-variables__col--drag">
                <HolderOutlined className="pipeline-global-variables__drag" />
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--name">
                <Input
                  value={variable.name}
                  placeholder="请输入参数名称"
                  onChange={(e) => updateVariable(variable.id, { name: e.target.value })}
                />
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--type">
                <div className="pipeline-global-variables__type-cell">
                  <Select
                    value={variable.type}
                    options={PIPELINE_GLOBAL_VARIABLE_TYPE_OPTIONS}
                    onChange={(type) => handleTypeChange(variable.id, type)}
                  />
                  {encryptable && (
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
                  {isSelect && (
                    <Button
                      type="link"
                      className="pipeline-global-variables__options-btn"
                      onClick={() => setOptionsEditingId(variable.id)}
                    >
                      配置选项{optionCount > 0 ? `(${optionCount})` : ''}
                    </Button>
                  )}
                </div>
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--required">
                <Switch
                  checked={variable.required}
                  onChange={(required) => updateVariable(variable.id, { required })}
                />
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--default">
                {renderDefaultValue(variable)}
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--desc">
                <Input
                  value={variable.description}
                  placeholder="请输入描述"
                  onChange={(e) => updateVariable(variable.id, { description: e.target.value })}
                />
              </div>

              <div className="pipeline-global-variables__col pipeline-global-variables__col--action">
                <Button type="link" danger onClick={() => removeVariable(variable.id)}>
                  删除
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <Button
        type="dashed"
        icon={<PlusOutlined />}
        className="pipeline-global-variables__add"
        onClick={handleAdd}
      >
        新建全局参数
      </Button>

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
