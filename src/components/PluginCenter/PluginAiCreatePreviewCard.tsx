import { Tag } from 'antd';
import { BulbOutlined } from '@ant-design/icons';
import type { AiPluginBlueprint } from '../../utils/aiPluginGenerator';
import { PLUGIN_COMPONENT_TYPE_LABELS } from '../../data/pluginComponentLibrary';
import { PLUGIN_RUNTIME_CARDS } from '../../data/mockPluginDevConfig';
import { PLUGIN_CATEGORY_LABELS } from '../../data/mockPlugins';

interface PluginAiCreatePreviewCardProps {
  blueprint: AiPluginBlueprint;
}

export function PluginAiCreatePreviewCard({ blueprint }: PluginAiCreatePreviewCardProps) {
  const runtimeLabel =
    PLUGIN_RUNTIME_CARDS.find((c) => c.value === blueprint.runtime)?.title ?? blueprint.runtime;

  return (
    <div className="plugin-ai-create-preview">
      <p className="plugin-ai-create-preview__summary">{blueprint.summary}</p>

      <div className="plugin-ai-create__preview-grid">
        <div className="plugin-ai-create__preview-card">
          <div className="plugin-ai-create__preview-label">插件名称</div>
          <div className="plugin-ai-create__preview-value">{blueprint.name}</div>
        </div>
        <div className="plugin-ai-create__preview-card">
          <div className="plugin-ai-create__preview-label">插件标识</div>
          <div className="plugin-ai-create__preview-value">
            <code>{blueprint.identifier}</code>
          </div>
        </div>
        <div className="plugin-ai-create__preview-card">
          <div className="plugin-ai-create__preview-label">运行环境</div>
          <div className="plugin-ai-create__preview-value">{runtimeLabel}</div>
        </div>
        <div className="plugin-ai-create__preview-card">
          <div className="plugin-ai-create__preview-label">分类</div>
          <div className="plugin-ai-create__preview-value">
            {PLUGIN_CATEGORY_LABELS[blueprint.category]}
          </div>
        </div>
        <div className="plugin-ai-create__preview-card">
          <div className="plugin-ai-create__preview-label">表单组件</div>
          <div className="plugin-ai-create__preview-value">{blueprint.configComponents.length} 个</div>
        </div>
        <div className="plugin-ai-create__preview-card">
          <div className="plugin-ai-create__preview-label">执行步骤</div>
          <div className="plugin-ai-create__preview-value">{blueprint.steps.length} 个</div>
        </div>
      </div>

      <div className="plugin-ai-create__detail-section">
        <div className="plugin-ai-create__detail-title">表单组件</div>
        <ul className="plugin-ai-create__detail-list">
          {blueprint.configComponents.map((c) => (
            <li key={c.id}>
              <span className="plugin-ai-create__detail-name">{c.label}</span>
              <Tag>{PLUGIN_COMPONENT_TYPE_LABELS[c.type]}</Tag>
              {c.required && <Tag color="red">必填</Tag>}
              {c.secret && <Tag color="orange">密钥</Tag>}
            </li>
          ))}
        </ul>
      </div>

      <div className="plugin-ai-create__detail-section">
        <div className="plugin-ai-create__detail-title">执行步骤</div>
        <ul className="plugin-ai-create__detail-list">
          {blueprint.steps.map((s) => (
            <li key={s.id}>
              <span className="plugin-ai-create__detail-name">{s.name}</span>
              <Tag>{s.language}</Tag>
            </li>
          ))}
        </ul>
      </div>

      {blueprint.suggestions.length > 0 && (
        <div className="plugin-ai-create__tips">
          <BulbOutlined /> {blueprint.suggestions.join('；')}
        </div>
      )}
    </div>
  );
}
