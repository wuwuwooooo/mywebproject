import { Button, Input, Select, Tooltip } from 'antd';
import {
  AppstoreOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  SearchOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { useMemo } from 'react';
import type { PluginCategory } from '../../data/mockPlugins';
import { listEnabledDictionary } from '../../data/mockTaxonomies';
import { AiSparkIcon } from '../Shared/AiSparkIcon';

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

/**
 * 插件开放平台列表页的头部 + 工具条。
 *
 * 与凭证 / 模板 / 主机 / AI 知识库四张列表页同一套形态：
 *   标题行（标题 + 问号说明 + 右侧动作）→ 工具条（只有筛选 + 视图切换）。
 *
 * 三处口径修正：
 *   ① 标题原本写「插件开发平台」，而菜单项叫「插件开放平台」——同一处两个名字，
 *      统一按菜单（导航是唯一入口，用户认的是它）改成「插件开放平台」。
 *   ② 「AI 创建插件」原先用 RobotOutlined：机器人头像在 15px 下细节糊成一团，
 *      与线性图标并列明显发脏。改用家族 AI 入口图标 AiSparkIcon（四角星芒）。
 *   ③ 筛选控件不再挂 14px 行内文字标签——三个下拉的占位文案（全部所有者 /
 *      全部分类）本身已经在说明维度，加标签读起来像三组表单字段。
 */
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

  const hasActiveFilter = Boolean(developerFilter || categoryFilter || keyword.trim());

  return (
    <div className="plugin-center__header">
      <div className="plugin-center__header-top">
        <h2 className="plugin-center__title">
          插件开放平台
          <Tooltip
            placement="right"
            title="管理企业自研插件与插件版本。系统预置插件只读，可复制为企业自建后再改；插件版本需发布后才可被编排流水线引用。"
          >
            <QuestionCircleOutlined className="plugin-center__title-tip" />
          </Tooltip>
        </h2>
        <div className="plugin-center__header-actions">
          <Button icon={<AiSparkIcon size={14} />} onClick={onAiCreatePlugin}>
            AI 创建插件
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={onCreatePlugin}>
            创建企业自研插件
          </Button>
        </div>
      </div>

      <div className="plugin-center__filter-bar">
        <Input
          className="plugin-center__filter-search"
          placeholder="搜索插件名称或 Plugin ID"
          prefix={<SearchOutlined className="plugin-center__toolbar-icon" />}
          value={keyword}
          onChange={(e) => onKeywordChange(e.target.value)}
          allowClear
        />
        <Select
          className="plugin-center__filter-select"
          placeholder="全部所有者"
          allowClear
          value={developerFilter}
          onChange={onDeveloperFilterChange}
          options={developerOptions}
        />
        <Select
          className="plugin-center__filter-select"
          placeholder="全部分类"
          allowClear
          value={categoryFilter}
          onChange={onCategoryFilterChange}
          options={categoryOptions}
        />
        {hasActiveFilter && (
          <Button
            type="link"
            size="small"
            className="plugin-center__filter-reset"
            onClick={() => {
              onKeywordChange('');
              onDeveloperFilterChange(undefined);
              onCategoryFilterChange(undefined);
            }}
          >
            重置
          </Button>
        )}
        <div className="view-toggle plugin-center__view-toggle">
          <button
            type="button"
            className={viewMode === 'list' ? 'active' : undefined}
            onClick={() => onViewModeChange('list')}
            aria-label="列表视图"
            title="列表视图"
          >
            <UnorderedListOutlined />
          </button>
          <button
            type="button"
            className={viewMode === 'card' ? 'active' : undefined}
            onClick={() => onViewModeChange('card')}
            aria-label="卡片视图"
            title="卡片视图"
          >
            <AppstoreOutlined />
          </button>
        </div>
      </div>
    </div>
  );
}
