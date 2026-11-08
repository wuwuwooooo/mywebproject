import { useMemo, useState } from 'react';
import { Input, Modal } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import {
  PIPELINE_TEMPLATES,
  countTemplateTasks,
  type PipelineTemplate,
} from '../../data/mockPipelineTemplates';

interface PipelineTemplateSelectModalProps {
  open: boolean;
  onCancel: () => void;
  /** 选定模板：回传模板，由调用方落地成编排草稿 */
  onSelect: (template: PipelineTemplate) => void;
}

type ScopeFilter = 'all' | 'builtin' | 'enterprise';

const SCOPE_FILTERS: { key: ScopeFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'builtin', label: '产品内置' },
  { key: 'enterprise', label: '企业自建' },
];

/**
 * 模板选择弹窗。
 *
 * 形态选择：一屏横向铺开的卡片列表，而不是「左侧分类树 + 右侧列表」。
 * 模板数量在几十个量级、且用户挑模板时看的是「里面有什么任务」，
 * 分类树只会把可用宽度压掉一半，卡片反而挤成两行字。
 *
 * 卡片只讲三件事：叫什么（名称 + 版本）、解决什么场景（一句话）、
 * 里面有几件事（阶段数 / 任务数）——第三条决定用户改多少，是最影响选择的量。
 */
export function PipelineTemplateSelectModal({
  open,
  onCancel,
  onSelect,
}: PipelineTemplateSelectModalProps) {
  const [keyword, setKeyword] = useState('');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return PIPELINE_TEMPLATES.filter((tpl) => {
      if (scope !== 'all' && tpl.scope !== scope) return false;
      if (!kw) return true;
      return (
        tpl.name.toLowerCase().includes(kw) ||
        tpl.description.toLowerCase().includes(kw) ||
        tpl.tags.some((tag) => tag.toLowerCase().includes(kw))
      );
    });
  }, [keyword, scope]);

  const selected = filtered.find((tpl) => tpl.id === selectedId);

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      title="使用模板创建流水线"
      width={760}
      okText={selected ? `用「${selected.name}」创建` : '创建'}
      okButtonProps={{ disabled: !selected }}
      onOk={() => {
        if (selected) onSelect(selected);
      }}
      destroyOnHidden
      className="pipeline-tpl-modal"
      afterClose={() => {
        setKeyword('');
        setScope('all');
        setSelectedId(null);
      }}
    >
      <div className="pipeline-tpl-modal__toolbar">
        <div className="pipeline-tpl-modal__scopes">
          {SCOPE_FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`pipeline-tpl-modal__scope${scope === item.key ? ' is-active' : ''}`}
              onClick={() => setScope(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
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
            没有匹配的模板
            <span className="pipeline-tpl-modal__empty-hint">
              换个关键词，或直接用「新建流水线」从空白开始
            </span>
          </div>
        ) : (
          filtered.map((tpl) => {
            const taskCount = countTemplateTasks(tpl);
            const isActive = tpl.id === selectedId;
            return (
              <button
                key={tpl.id}
                type="button"
                className={`pipeline-tpl-card${isActive ? ' is-active' : ''}`}
                onClick={() => setSelectedId(tpl.id)}
                aria-pressed={isActive}
              >
                <div className="pipeline-tpl-card__head">
                  <span className="pipeline-tpl-card__name" title={tpl.name}>
                    {tpl.name}
                  </span>
                  <span className="pipeline-tpl-card__version">v{tpl.version}</span>
                </div>
                <p className="pipeline-tpl-card__desc">{tpl.description}</p>
                <div className="pipeline-tpl-card__footer">
                  <span className="pipeline-tpl-card__stat">
                    {tpl.orchestration.length} 个阶段 · {taskCount} 个任务
                  </span>
                  <span className="pipeline-tpl-card__tags">
                    {tpl.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="pipeline-tpl-card__tag">
                        {tag}
                      </span>
                    ))}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </Modal>
  );
}
