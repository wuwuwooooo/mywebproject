import { useEffect, useMemo, useState } from 'react';
import { Input, Modal, message } from 'antd';
import { SearchOutlined, StarFilled, StarOutlined } from '@ant-design/icons';
import {
  countTemplateTasks,
  isTemplateFavorite,
  listFavoriteTemplates,
  listPipelineTemplates,
  subscribePipelineTemplates,
  subscribeTemplateFavorites,
  toggleTemplateFavorite,
  type PipelineTemplate,
} from '../../data/mockPipelineTemplates';
import {
  buildTemplateCategoryNav,
  getTemplateCategoryCode,
  subscribeDictionaries,
} from '../../data/mockTaxonomies';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import { usePipelineCreateKinds } from '../../utils/pipelineCreatePolicyStore';
import { TemplateDetailDrawer } from '../ProductConfig/TemplateDetailDrawer';

interface PipelineTemplateSelectModalProps {
  open: boolean;
  onCancel: () => void;
  /** 选定模板：回传模板，由调用方落地成编排草稿 */
  onSelect: (template: PipelineTemplate) => void;
  /**
   * 打开时预选的模板 ID（可选）。
   * 模板管理页的「从模板创建」是从某一行进来的，预选那一行少一次重复选择；
   * 不传时保持原行为（打开后不预选）。
   */
  initialTemplateId?: string;
}

/** 树上的选中节点：'all' 全部 / 'fav' 我收藏的 / 一级分类 id / 二级分类编码 */
type CategoryNodeKey = string;

const ALL_NODE = 'all';
const FAV_NODE = 'fav';

/**
 * 使用模板创建流水线 —— 模板选择弹窗。
 *
 * 布局：**左侧分类树 + 右侧模板卡片列表**。分类树放左边，与产品里其它
 * 「左导航 + 右内容」的页面（流水线列表的花名册、主机管理）保持同一手法：
 * 先确定在哪一类里挑，再看这一类里有哪些模板，视线从左到右走一遍就够。
 *
 * 分类树的数据来自「系统设置 → 分类管理 → 模板分类」，两级：
 * - 第一级固定（语言模板 / 场景模板），二级可自定义（Java、Node.js 等）；
 * - 顶部另有「全部模板」与「我收藏的」两个视图节点。
 * 分类在这里只读，维护入口在分类管理页，本弹窗不产生第二份分类。
 *
 * 每张卡支持**收藏**与**预览**：收藏是用户级关系，预览复用模板详情抽屉，
 * 不用「点了就选中」的隐式预览 —— 预览是看清楚再决定，不能替用户下决定。
 */
export function PipelineTemplateSelectModal({
  open,
  onCancel,
  onSelect,
  initialTemplateId,
}: PipelineTemplateSelectModalProps) {
  const [keyword, setKeyword] = useState('');
  const [nodeKey, setNodeKey] = useState<CategoryNodeKey>(ALL_NODE);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<PipelineTemplate | null>(null);
  /** 分类字典与收藏的变化版本号：两者都会改动树的内容或角标 */
  const [version, setVersion] = useState(0);
  /** 「新建空白」被企业策略关掉时，空态不能再把用户引向那个不存在的入口 */
  const allowBlankCreate = usePipelineCreateKinds().includes('blank');

  useEffect(() => subscribeDictionaries(() => setVersion((v) => v + 1)), []);
  useEffect(() => subscribeTemplateFavorites(() => setVersion((v) => v + 1)), []);
  /* 模板库本身也会变（新建 / 导入 / 删除 / 启停）：不订阅就会看到一份过时的清单 */
  useEffect(() => subscribePipelineTemplates(() => setVersion((v) => v + 1)), []);

  const templates = useMemo(() => {
    void version;
    return listPipelineTemplates();
  }, [version]);

  const nav = useMemo(() => {
    void version;
    return buildTemplateCategoryNav();
  }, [version]);

  const favorites = useMemo(() => {
    void version;
    return listFavoriteTemplates();
  }, [version]);

  // 组件不会被卸载（只是 hidden），所以预选要在每次打开时同步一次
  useEffect(() => {
    if (open) setSelectedId(initialTemplateId ?? null);
  }, [open, initialTemplateId]);

  /**
   * 当前节点筛出的模板。
   *
   * 搜索时跨分类查：用户输入关键词就是想知道「有没有」，不该再被当前分类挡住；
   * 但「我收藏的」例外 —— 那个节点的语义就是「我收藏的里面有没有」，搜到收藏之外没有意义。
   */
  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();

    if (nodeKey === FAV_NODE) {
      if (!kw) return favorites;
      return favorites.filter(
        (tpl) => tpl.name.toLowerCase().includes(kw) || tpl.description.toLowerCase().includes(kw),
      );
    }

    if (kw) {
      return templates.filter(
        (tpl) => tpl.name.toLowerCase().includes(kw) || tpl.description.toLowerCase().includes(kw),
      );
    }

    if (nodeKey === ALL_NODE) return templates;

    /* 一级分类节点：其二级编码从 nav 里取，命中其中任意一个即为该大类下的模板 */
    const root = nav.find((group) => group.id === nodeKey);
    if (root) {
      return templates.filter((tpl) =>
        root.children.some((child) => child.code === getTemplateCategoryCode(tpl.id)),
      );
    }
    /* 二级分类节点：直接按编码匹配 */
    return templates.filter((tpl) => getTemplateCategoryCode(tpl.id) === nodeKey);
  }, [keyword, nodeKey, nav, favorites, templates]);

  const selected = filtered.find((tpl) => tpl.id === selectedId);

  /* 一切换分类就清掉已选：选中的模板可能已被筛出视野，留着会让「创建」按钮
     指向一个用户看不见的模板 */
  const switchNode = (key: CategoryNodeKey) => {
    setNodeKey(key);
    setSelectedId(null);
  };

  const handleToggleFavorite = (tpl: PipelineTemplate) => {
    const on = toggleTemplateFavorite(tpl.id);
    message.success(on ? `已收藏「${tpl.name}」` : `已取消收藏「${tpl.name}」`);
  };

  return (
    <>
      <Modal centered
        open={open}
        onCancel={onCancel}
        title="使用模板创建流水线"
        width={MODAL_WIDTH.complexForm}
        okText={selected ? `用「${selected.name}」创建` : '创建'}
        okButtonProps={{ disabled: !selected }}
        onOk={() => {
          if (selected) onSelect(selected);
        }}
        destroyOnHidden
        className="pipeline-tpl-modal"
        afterClose={() => {
          setKeyword('');
          setNodeKey(ALL_NODE);
          setSelectedId(null);
        }}
      >
        <div className="pipeline-tpl-modal__body">
          {/* 左：分类树。「全部」与「我收藏的」在最前，然后是系统固定的两个一级分类 */}
          <nav className="pipeline-tpl-modal__tree">
            <button
              type="button"
              className={`pipeline-tpl-modal__node pipeline-tpl-modal__node--root${nodeKey === ALL_NODE ? ' is-active' : ''}`}
              onClick={() => switchNode(ALL_NODE)}
            >
              全部模板
              <span className="pipeline-tpl-modal__node-count">{templates.length}</span>
            </button>
            <button
              type="button"
              className={`pipeline-tpl-modal__node pipeline-tpl-modal__node--root${nodeKey === FAV_NODE ? ' is-active' : ''}`}
              onClick={() => switchNode(FAV_NODE)}
            >
              我收藏的
              <span className="pipeline-tpl-modal__node-count">{favorites.length}</span>
            </button>

            {nav.map((group) => {
              /* 分组与其下二级都带模板数：没有数字时用户只能逐个点进去才能发现「这里没有模板」，
                 分类树变成了盲盒 */
              const countOfCode = (code: string) =>
                templates.filter((tpl) => getTemplateCategoryCode(tpl.id) === code).length;
              const groupCount = group.children.reduce((sum, child) => sum + countOfCode(child.code), 0);
              return (
                <div key={group.id} className="pipeline-tpl-modal__group">
                  <button
                    type="button"
                    className={`pipeline-tpl-modal__node${nodeKey === group.id ? ' is-active' : ''}`}
                    onClick={() => switchNode(group.id)}
                  >
                    {group.name}
                    <span className="pipeline-tpl-modal__node-count">{groupCount}</span>
                  </button>
                  <div className="pipeline-tpl-modal__children">
                    {group.children.map((child) => (
                      <button
                        key={child.code}
                        type="button"
                        className={`pipeline-tpl-modal__node pipeline-tpl-modal__node--leaf${nodeKey === child.code ? ' is-active' : ''}`}
                        onClick={() => switchNode(child.code)}
                      >
                        {child.name}
                        <span className="pipeline-tpl-modal__node-count">{countOfCode(child.code)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </nav>

          {/* 右：模板卡片。列表本身可滚动，分类树固定不跟着滚 */}
          <div className="pipeline-tpl-modal__main">
            <div className="pipeline-tpl-modal__toolbar">
              <Input
                className="pipeline-tpl-modal__search"
                allowClear
                placeholder="搜索模板名称、场景或技术栈"
                prefix={<SearchOutlined className="pipeline-tpl-modal__search-icon" />}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>

            <div className="pipeline-tpl-modal__list">
              {filtered.length === 0 ? (
                <div className="pipeline-tpl-modal__empty">
                  {nodeKey === FAV_NODE ? '还没有收藏的模板' : '没有匹配的模板'}
                  <span className="pipeline-tpl-modal__empty-hint">
                    {nodeKey === FAV_NODE
                      ? '在模板卡片上点星标即可收藏，收藏后集中在这里找'
                      : allowBlankCreate
                        ? '换个关键词或切换左侧分类，也可以直接用「新建流水线」从空白开始'
                        : '换个关键词或切换左侧分类；当前企业只允许通过模板创建流水线'}
                  </span>
                </div>
              ) : (
                filtered.map((tpl) => {
                  const taskCount = countTemplateTasks(tpl);
                  const isActive = tpl.id === selectedId;
                  const favored = isTemplateFavorite(tpl.id);
                  return (
                    <div
                      key={tpl.id}
                      className={`pipeline-tpl-card${isActive ? ' is-active' : ''}`}
                    >
                      {/* 整卡点击 = 选中（可创建）；预览与收藏是卡上的独立动作 */}
                      <button
                        type="button"
                        className="pipeline-tpl-card__hit"
                        onClick={() => setSelectedId(tpl.id)}
                        aria-pressed={isActive}
                      >
                        <span className="pipeline-tpl-card__head">
                          <span className="pipeline-tpl-card__name" title={tpl.name}>
                            {tpl.name}
                          </span>
                        </span>
                        <span className="pipeline-tpl-card__desc">{tpl.description}</span>
                        <span className="pipeline-tpl-card__footer">
                          <span className="pipeline-tpl-card__stat">
                            {tpl.orchestration.length} 个阶段 · {taskCount} 个任务
                          </span>
                        </span>
                      </button>

                      <div className="pipeline-tpl-card__actions">
                        <button
                          type="button"
                          className="pipeline-tpl-card__action"
                          onClick={() => setPreviewTemplate(tpl)}
                        >
                          预览
                        </button>
                        <button
                          type="button"
                          className={`pipeline-tpl-card__star${favored ? ' is-on' : ''}`}
                          aria-label={favored ? '取消收藏' : '收藏'}
                          aria-pressed={favored}
                          title={favored ? '取消收藏' : '收藏'}
                          onClick={() => handleToggleFavorite(tpl)}
                        >
                          {favored ? <StarFilled /> : <StarOutlined />}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>
      </Modal>

      {/* 预览：复用模板管理页的详情抽屉，不为弹窗另造一套「简版详情」 */}
      <TemplateDetailDrawer
        template={previewTemplate}
        onClose={() => setPreviewTemplate(null)}
      />
    </>
  );
}
