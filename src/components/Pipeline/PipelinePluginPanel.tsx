import { useMemo, useState } from 'react';
import { Input, message } from 'antd';
import { CloseOutlined, SearchOutlined } from '@ant-design/icons';
import {
  PIPELINE_PLUGIN_CATALOG,
  PIPELINE_PLUGIN_CATEGORIES,
  type PipelinePluginCatalogItem,
  type PipelinePluginCategoryKey,
} from '../../data/mockPipelinePluginCatalog';

interface PipelinePluginPanelProps {
  open: boolean;
  onClose: () => void;
  onSelectPlugin?: (plugin: PipelinePluginCatalogItem) => void;
}

export function PipelinePluginPanel({ open, onClose, onSelectPlugin }: PipelinePluginPanelProps) {
  const [keyword, setKeyword] = useState('');
  const [activeCategory, setActiveCategory] = useState<PipelinePluginCategoryKey>('security');

  const filtered = useMemo(() => {
    let result = PIPELINE_PLUGIN_CATALOG.filter((p) => p.category === activeCategory);
    if (keyword.trim()) {
      const kw = keyword.trim().toLowerCase();
      result = result.filter(
        (p) => p.name.toLowerCase().includes(kw) || p.identifier.toLowerCase().includes(kw),
      );
    }
    return result;
  }, [activeCategory, keyword]);

  const handlePluginClick = async (plugin: PipelinePluginCatalogItem) => {
    onSelectPlugin?.(plugin);
    try {
      await navigator.clipboard.writeText(plugin.yamlExample);
      message.success(`已复制「${plugin.name}」示例代码`);
    } catch {
      message.info(`已选择「${plugin.name}」`);
    }
  };

  if (!open) return null;

  return (
    <aside className="pipeline-plugin-panel">
      <div className="pipeline-plugin-panel__header">
        <CloseOutlined className="pipeline-plugin-panel__close" onClick={onClose} />
        <span className="pipeline-plugin-panel__title">选择插件</span>
      </div>

      <div className="pipeline-plugin-panel__search">
        <Input
          placeholder="请输入插件名称"
          suffix={<SearchOutlined style={{ color: 'var(--pipe-text-tertiary)' }} />}
          allowClear
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
      </div>

      <div className="pipeline-plugin-panel__body">
        <nav className="pipeline-plugin-panel__categories">
          {PIPELINE_PLUGIN_CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              className={`pipeline-plugin-panel__category${activeCategory === cat.key ? ' pipeline-plugin-panel__category--active' : ''}`}
              onClick={() => setActiveCategory(cat.key)}
            >
              {cat.label}
            </button>
          ))}
        </nav>

        <div className="pipeline-plugin-panel__grid">
          {filtered.map((plugin) => (
            <div
              key={plugin.id}
              className="pipeline-plugin-panel__card"
              onClick={() => handlePluginClick(plugin)}
            >
              <div
                className="pipeline-plugin-panel__card-icon"
                style={{ backgroundColor: plugin.iconColor }}
              >
                {plugin.iconText}
              </div>
              <div className="pipeline-plugin-panel__card-body">
                <div className="pipeline-plugin-panel__card-name">{plugin.name}</div>
                <div className="pipeline-plugin-panel__card-desc">{plugin.description}</div>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="pipeline-plugin-panel__empty">暂无匹配插件</div>
          )}
        </div>
      </div>
    </aside>
  );
}
