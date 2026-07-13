import type { PluginFormComponent } from '../data/mockPluginDevConfig';

export interface PluginPipelineYamlOptions {
  pluginIdentifier: string;
  pluginName: string;
  version: string;
  taskKey?: string;
  taskName?: string;
  components: PluginFormComponent[];
}

function normalizeVersion(version: string): string {
  const trimmed = version.trim();
  return trimmed.startsWith('v') ? trimmed : `v${trimmed}`;
}

function buildFieldComment(comp: PluginFormComponent): string {
  const hints: string[] = [];
  if (comp.description) hints.push(comp.description);
  if (comp.required) hints.push('必填');
  if (comp.secret) hints.push('密钥字段');
  if (comp.type === 'switch') hints.push('1: 开启, 0: 关闭');
  return hints.length > 0 ? ` # ${hints.join('，')}` : '';
}

function yamlScalar(value: string, comp: PluginFormComponent): string {
  if (value === '') return '""';
  if (comp.type === 'switch') {
    const on = value === '1' || value.toLowerCase() === 'true' || value === '开启';
    return on ? '1' : '0';
  }
  if (/^-?\d+(\.\d+)?$/.test(value) && comp.type !== 'textarea') {
    return value;
  }
  const escaped = value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${escaped}"`;
}

function buildWithBlock(components: PluginFormComponent[]): string[] {
  if (components.length === 0) {
    return ['    # 暂无表单参数，可在表单配置中添加组件'];
  }

  const lines: string[] = [];
  for (const comp of components) {
    const comment = buildFieldComment(comp);
    const value = comp.defaultValue?.trim() ?? '';

    if (comp.type === 'autoList') {
      lines.push(`    ${comp.name}:${comment}`);
      lines.push('      -');
      continue;
    }

    if (comp.type === 'codeScan') {
      lines.push(`    ${comp.name}:${comment}`);
      lines.push('      baselineEnabled: 0 # 1: 开启, 0: 关闭');
      lines.push('      scanLevel: 3 # 扫描级别');
      lines.push('      scanScheme:');
      lines.push('        scanType: 1 # 1: 全量扫描, 2: 增量扫描');
      continue;
    }

    lines.push(`    ${comp.name}: ${yamlScalar(value, comp)}${comment}`);
  }
  return lines;
}

/** 根据表单组件生成流水线编排中的插件 YAML 使用示例 */
export function generatePluginPipelineYaml(options: PluginPipelineYamlOptions): string {
  const identifier = options.pluginIdentifier.trim().toUpperCase();
  const version = normalizeVersion(options.version);
  const taskKey = options.taskKey ?? `${identifier}_1`;
  const taskName = options.taskName ?? options.pluginName;
  const withLines = buildWithBlock(options.components);

  const lines = [
    '# 任务唯一标识',
    `${taskKey}:`,
    '  # 任务名称',
    `  name: "${taskName.replace(/"/g, '\\"')}"`,
    '  # 插件唯一标识',
    `  plugin: ${identifier}@${version}`,
    '  # 参数配置',
    '  with:',
    ...withLines,
  ];

  return lines.join('\n');
}
