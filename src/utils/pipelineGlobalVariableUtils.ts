import {
  ENCRYPTED_VALUE_MASK,
  type PipelineGlobalVariable,
  type PipelineGlobalVariableType,
} from '../data/mockPipelineGlobalVariables';

/** 支持加密的参数类型 */
export function supportsVariableEncryption(type: PipelineGlobalVariableType): boolean {
  return type === 'text' || type === 'textarea';
}

/** 加密参数的展示值 */
export function getVariableDisplayValue(variable: PipelineGlobalVariable): string {
  if (variable.encrypted && variable.defaultValue) {
    return ENCRYPTED_VALUE_MASK;
  }
  return variable.defaultValue;
}

/** 类型切换时清理不支持的加密状态 */
export function normalizeVariableEncryption(
  variable: PipelineGlobalVariable,
): PipelineGlobalVariable {
  if (!supportsVariableEncryption(variable.type) && variable.encrypted) {
    return { ...variable, encrypted: false };
  }
  return variable;
}
