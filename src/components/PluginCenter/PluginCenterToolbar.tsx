import { Button, Input, Select } from 'antd';
import {
  AppstoreOutlined,
  PlusOutlined,
  RobotOutlined,
  SearchOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { useMemo } from 'react';
import type { PluginCategory } from '../../data/mockPlugins';
import { listEnabledDictionary } from '../../data/mockTaxonomies';

export type PluginViewMode = 'card' | 'list';

interface PluginCenterToolbarProps {
  keyword: string;
  onKeywordChange: (value: string) => void;
  developerFilter: string | undefined;
  onDeveloperFilterChange: (value: string | undefined) => void;
  developerOptions: { label: string; value: string }[];
  categoryFilter: PluginCategory | undefined;
  onCategoryFilterChange: (value: PluginCategory | undefined) => void;
  viewMode: PluginViewMode;
  onViewModeChange: (mode: PluginViewMode) => void;
  onCreatePlugin: () => void;
  onAiCreatePlugin: () => void;
}

export function PluginCenterToolbar({
  keyword,
  onKeywordChange,
  developerFilter,
  onDeveloperFilterChange,
  developerOptions,
  categoryFilter,
  onCategoryFilterChange,
  viewMode,
  onViewModeChange,
  onCreatePlugin,
  onAiCreatePlugin,
}: PluginCenterToolbarProps) {
  /* 分类选项取自分类字典：运营在系统设置里新增的分类，这里即时可选，不再各处各维护一份 */
  const categoryOptions = useMemo(
    () =>
      listEnabledDictionary('pluginCategory').map((item) => ({
        value: item.code,
        label: item.name,
      })),
    [],
  );

  return (
    <div className="plugin-center__header">
      <div className="plugin-center__header-top">
        <h2 className="plugin-center__title">插件开发平台</h2>
        <div className="plugin-center__header-actions">
          <Button icon={<RobotOutlined />} onClick={onAiCreatePlugin}>
            AI 创建插件
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={onCreatePlugin}>
            创建企业自研插件
          </Button>
        </div>
      </div>

      <div className="plugin-center__filter-bar">
        <div className="plugin-center__filter-item">
          <span className="plugin-center__filter-label">开发者</span>
          <Select
            className="plugin-center__filter-select"
            placeholder="不限"
            allowClear
            value={developerFilter}
            onChange={onDeveloperFilterChange}
            options={developerOptions}
          />
        </div>
        <div className="plugin-center__filter-item">
          <span className="plugin-center__filter-label">插件分类</span>
          <Select
            className="plugin-center__filter-select"
            placeholder="不限"
            allowClear
            value={categoryFilter}
            onChange={onCategoryFilterChange}
            options={categoryOptions}
          />
        </div>
        <Input
          className="plugin-center__filter-search"
          placeholder="搜索插件名称或 Plugin ID"
          prefix={<SearchOutlined className="plugin-center__toolbar-icon" />}
          value={keyword}
          onChange={(e) => onKeywordChange(e.target.value)}
          allowClear
        />
        <div className="plugin-center__view-toggle">
          <button
            type="button"
            className={`plugin-center__view-btn${viewMode === 'list' ? ' plugin-center__view-btn--active' : ''}`}
            onClick={() => onViewModeChange('list')}
            aria-label="列表视图"
          >
            <UnorderedListOutlined />
          </button>
          <button
            type="button"
            className={`plugin-center__view-btn${viewMode === 'card' ? ' plugin-center__view-btn--active' : ''}`}
            onClick={() => onViewModeChange('card')}
            aria-label="卡片视图"
          >
            <AppstoreOutlined />
          </button>
        </div>
      </div>
    </div>
  );
}
