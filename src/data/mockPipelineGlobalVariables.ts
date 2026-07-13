/** 全局参数类型 */
export type PipelineGlobalVariableType = 'text' | 'textarea';

export interface PipelineGlobalVariable {
  id: string;
  name: string;
  type: PipelineGlobalVariableType;
  required: boolean;
  defaultValue: string;
  description: string;
  /** 是否加密存储；加密后默认值以 8 个 * 占位展示 */
  encrypted?: boolean;
}

export const PIPELINE_GLOBAL_VARIABLE_TYPE_LABELS: Record<PipelineGlobalVariableType, string> = {
  text: '文本',
  textarea: '多行文本',
};

export const PIPELINE_GLOBAL_VARIABLE_TYPE_OPTIONS = (
  Object.entries(PIPELINE_GLOBAL_VARIABLE_TYPE_LABELS) as [PipelineGlobalVariableType, string][]
).map(([value, label]) => ({ value, label }));

/** 加密参数的占位掩码 */
export const ENCRYPTED_VALUE_MASK = '********';

export const DEFAULT_PIPELINE_GLOBAL_VARIABLES: PipelineGlobalVariable[] = [
  {
    id: 'var-1',
    name: 'DEPLOY_TOKEN',
    type: 'text',
    required: true,
    defaultValue: 'sk-live-demo-token',
    description: '部署访问令牌',
    encrypted: true,
  },
  {
    id: 'var-2',
    name: 'BUILD_SCRIPT',
    type: 'textarea',
    required: false,
    defaultValue: '#!/bin/bash\necho "build"',
    description: '自定义构建脚本',
    encrypted: false,
  },
];

export function createPipelineGlobalVariable(
  partial?: Partial<PipelineGlobalVariable>,
): PipelineGlobalVariable {
  return {
    id: `var-${Date.now()}`,
    name: '',
    type: 'text',
    required: false,
    defaultValue: '',
    description: '',
    encrypted: false,
    ...partial,
  };
}
