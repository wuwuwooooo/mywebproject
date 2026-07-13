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
  normalizeVariableEncryption,
  supportsVariableEncryption,
} from '../../utils/pipelineGlobalVariableUtils';

interface PipelineGlobalVariablesProps {
  value: PipelineGlobalVariable[];
  onChange: (variables: PipelineGlobalVariable[]) => void;
}

export function PipelineGlobalVariables({ value, onChange }: PipelineGlobalVariablesProps) {
  const [editingDefaultId, setEditingDefaultId] = useState<string | null>(null);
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
    updateVariable(id, { type });
  };

  const toggleEncryption = (variable: PipelineGlobalVariable) => {
    updateVariable(variable.id, { encrypted: !variable.encrypted });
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
          const isEditingDefault = editingDefaultId === variable.id;
          const displayValue =
            variable.encrypted && !isEditingDefault
              ? getVariableDisplayValue(variable)
              : variable.defaultValue;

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
                          variable.encrypted ? ' pipeline-global-variables__encrypt-btn--active' : ''
                        }`}
                        onClick={() => toggleEncryption(variable)}
                        aria-label={variable.encrypted ? '取消加密' : '加密参数'}
                      >
                        {variable.encrypted ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                      </button>
                    </Tooltip>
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
                {variable.type === 'textarea' ? (
                  <Input.TextArea
                    value={displayValue}
                    placeholder={
                      variable.encrypted && !variable.defaultValue ? ENCRYPTED_VALUE_MASK : '请输入默认值'
                    }
                    autoSize={{ minRows: 2, maxRows: 4 }}
                    onChange={(e) => updateVariable(variable.id, { defaultValue: e.target.value })}
                    onFocus={() => setEditingDefaultId(variable.id)}
                    onBlur={() => setEditingDefaultId((current) => (current === variable.id ? null : current))}
                  />
                ) : (
                  <Input
                    value={displayValue}
                    placeholder={
                      variable.encrypted && !variable.defaultValue ? ENCRYPTED_VALUE_MASK : '请输入默认值'
                    }
                    onChange={(e) => updateVariable(variable.id, { defaultValue: e.target.value })}
                    onFocus={() => setEditingDefaultId(variable.id)}
                    onBlur={() => setEditingDefaultId((current) => (current === variable.id ? null : current))}
                  />
                )}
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
    </div>
  );
}
