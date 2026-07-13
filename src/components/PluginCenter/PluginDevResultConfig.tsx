import { useMemo, useState } from 'react';
import { Button } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { PluginFormComponent, PluginResultTab } from '../../data/mockPluginDevConfig';
import { PluginDevComponentPanel } from './PluginDevComponentPanel';

interface PluginDevResultConfigProps {
  tabs: PluginResultTab[];
  components: PluginFormComponent[];
  onTabsChange: (tabs: PluginResultTab[]) => void;
  onComponentsChange: (components: PluginFormComponent[]) => void;
}

export function PluginDevResultConfig({
  tabs,
  components,
  onTabsChange,
  onComponentsChange,
}: PluginDevResultConfigProps) {
  const [activeTabId, setActiveTabId] = useState(tabs[0]?.id ?? 'task_detail');
  const [selectedId, setSelectedId] = useState<string | null>(components[0]?.id ?? null);

  const selected = useMemo(
    () => components.find((c) => c.id === selectedId) ?? null,
    [components, selectedId],
  );

  const handleUpdate = (updated: PluginFormComponent) => {
    onComponentsChange(components.map((c) => (c.id === updated.id ? updated : c)));
  };

  const renderPreviewItem = (comp: PluginFormComponent) => {
    if (comp.type === 'title') {
      return <div className="plugin-dev__result-title">{comp.label}</div>;
    }
    if (comp.type === 'text') {
      const text = comp.defaultValue?.replace(/\$\{(\w+)\}/g, '--') ?? '--';
      return <div className="plugin-dev__result-text">{comp.label}： {text}</div>;
    }
    return <div className="plugin-dev__result-text">{comp.label}</div>;
  };

  return (
    <div className="plugin-dev__split-layout">
      <div className="plugin-dev__canvas">
        <div className="plugin-dev__result-tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              disabled={tab.builtin && tab.id !== 'task_detail'}
              className={`plugin-dev__result-tab${
                activeTabId === tab.id ? ' plugin-dev__result-tab--active' : ''
              }${tab.builtin && tab.id !== 'task_detail' ? ' plugin-dev__result-tab--disabled' : ''}`}
              onClick={() => !tab.builtin || tab.id === 'task_detail' ? setActiveTabId(tab.id) : undefined}
            >
              {tab.label}
            </button>
          ))}
          <button
            type="button"
            className="plugin-dev__result-tab-add"
            onClick={() =>
              onTabsChange([
                ...tabs,
                { id: `tab_${Date.now()}`, label: '自定义页签' },
              ])
            }
          >
            + 添加页签
          </button>
        </div>

        <div className="plugin-dev__canvas-inner plugin-dev__canvas-inner--result">
          {activeTabId === 'task_detail' ? (
            <>
              {components.map((comp) => (
                <button
                  key={comp.id}
                  type="button"
                  className={`plugin-dev__result-preview-item${
                    comp.id === selectedId ? ' plugin-dev__result-preview-item--active' : ''
                  }`}
                  onClick={() => setSelectedId(comp.id)}
                >
                  {renderPreviewItem(comp)}
                </button>
              ))}
              <Button type="dashed" block icon={<PlusOutlined />} className="plugin-dev__canvas-add">
                添加组件
              </Button>
            </>
          ) : (
            <div className="plugin-dev__result-tab-placeholder">
              {tabs.find((t) => t.id === activeTabId)?.label} 页签内容
            </div>
          )}
        </div>
      </div>
      <PluginDevComponentPanel component={selected} onChange={handleUpdate} />
    </div>
  );
}
