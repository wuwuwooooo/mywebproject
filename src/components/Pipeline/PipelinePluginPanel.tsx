import { useMemo, useState } from 'react';
import { App, Input } from 'antd';
import { CloseOutlined, SearchOutlined } from '@ant-design/icons';
import {
  PIPELINE_PLUGIN_CATEGORIES,
  listOrchestrationPlugins,
  type PipelinePluginCatalogItem,
  type PipelinePluginCategoryKey,
} from '../../data/mockPipelinePluginCatalog';

interface PipelinePluginPanelProps {
  open: boolean;
  onClose: () => void;
  /**
   * 选中某个插件，用来「初始化」一个新任务。
   * 与旧版的「复制示例 YAML」不同：选中即建任务，任务配置由该插件的表单定义驱动。
   */
  onSelectPlugin?: (plugin: PipelinePluginCatalogItem) => void;
}

/**
 * 选择插件面板。
 *
 * 在编排页点「新建任务」时打开：任务的初始形态由插件决定，
 * 所以第一步必须选插件——选中后新任务以该插件为模板初始化，
 * 再打开右侧任务配置面板填表单。
 *
 * 同时支持传入关键字检索与分类筛选；同一插件有多个可选版本时，
 * 通过卡片右侧的版本下拉切换，选中即用该版本初始化任务。
 */
export function PipelinePluginPanel({ open, onClose, onSelectPlugin }: PipelinePluginPanelProps) {
  const { message } = App.useApp();
  const [keyword, setKeyword] = useState('');
  const [activeCategory, setActiveCategory] = useState<PipelinePluginCategoryKey | 'all'>('all');

  const catalog = useMemo(() => listOrchestrationPlugins(), []);

  const filtered = useMemo(() => {
    let result = catalog;
    if (activeCategory !== 'all') {
      result = result.filter((p) => p.category === activeCategory);
    }
    if (keyword.trim()) {
      const kw = keyword.trim().toLowerCase();
      result = result.filter(
        (p) => p.name.toLowerCase().includes(kw) || p.identifier.toLowerCase().includes(kw),
      );
    }
    return result;
  }, [activeCategory, catalog, keyword]);

  const handlePluginClick = (plugin: PipelinePluginCatalogItem) => {
    onSelectPlugin?.(plugin);
    message.success(
      plugin.isTest
        ? `已用「${plugin.name}」创建任务（测试版本）`
        : `已用「${plugin.name}」创建任务`,
    );
    onClose();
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
          <button
            type="button"
            className={`pipeline-plugin-panel__category${activeCategory === 'all' ? ' pipeline-plugin-panel__category--active' : ''}`}
            onClick={() => setActiveCategory('all')}
          >
            全部
          </button>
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
            <button
              key={plugin.id}
              type="button"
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
                <div className="pipeline-plugin-panel__card-name">
                  <span>{plugin.name}</span>
                  {plugin.isTest && (
                    <span className="pipeline-plugin-panel__test-tag">测试</span>
                  )}
                </div>
                <div className="pipeline-plugin-panel__card-desc">
                  {plugin.version ? `v${plugin.version} · ${plugin.description}` : plugin.description}
                </div>
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="pipeline-plugin-panel__empty">暂无匹配插件</div>
          )}
        </div>
      </div>
    </aside>
  );
}
