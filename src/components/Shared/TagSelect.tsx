import { useEffect, useState } from 'react';
import { Select, Tag } from 'antd';
import {
  PIPELINE_TAG_SCOPE_LABEL,
  buildPipelineTagPickerGroups,
  getPipelineTag,
  subscribePipelineTags,
} from '../../data/mockPipelineTags';
import { PipelineTagChip } from './PipelineTagChip';

interface TagSelectProps {
  /** 标签 ID 列表 */
  value?: string[];
  onChange?: (value: string[]) => void;
  placeholder?: string;
}

/**
 * 流水线基础信息里的「标签」选择器。
 *
 * 与原先的自由输入 `Select mode="tags"` 的关键差别：**只能选、不能建**。
 * 标签是跨流水线共享的分类字典，允许就地新建会让同一含义出现多种写法
 * （「Java」「java」「JAVA 构建」），筛选和统计随即失效；新增入口收敛到
 * 产品配置 → 流水线标签，这里只负责选用。
 *
 * 已选标签用带色胶囊回显（与列表上的展示同一套形态），让人一眼看出
 * 这条流水线在列表里会呈现成什么样子。
 */
export function TagSelect({ value, onChange, placeholder }: TagSelectProps) {
  const [version, setVersion] = useState(0);

  useEffect(() => subscribePipelineTags(() => setVersion((v) => v + 1)), []);

  const selectedIds = value ?? [];

  /* 列表很短且要在「已选中的停用项」上做例外判断，直接在渲染期算，不做 memo */
  void version;
  const groups = buildPipelineTagPickerGroups(selectedIds);

  return (
    <Select
      mode="multiple"
      allowClear
      showSearch
      optionFilterProp="label"
      placeholder={placeholder ?? '从标签库中选择'}
      value={selectedIds}
      onChange={(next: string[]) => onChange?.(next)}
      options={groups}
      maxTagCount="responsive"
      tagRender={({ value: tagId, closable, onClose }) => {
        const tag = getPipelineTag(tagId as string);
        if (!tag) return <></>;
        return (
          <span className="pipeline-config__tag-selected">
            <PipelineTagChip tag={tag} size="compact" />
            {closable ? (
              <button
                type="button"
                className="pipeline-config__tag-selected-close"
                aria-label={`移除 ${tag.name}`}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onClose();
                }}
              >
                ×
              </button>
            ) : null}
          </span>
        );
      }}
      notFoundContent={
        <span style={{ color: 'var(--pipe-text-quaternary)', fontSize: 12 }}>
          标签库还没有标签，请先到「产品配置 → 流水线标签」新建
        </span>
      }
      dropdownRender={(menu) => (
        <>
          {menu}
          {/* 提示放在下拉里而非控件下方：配置面板只留「标题 + 控件」，不做解释性小字 */}
          <div className="pipeline-config__tag-select-footer">
            标签统一在「产品配置 → 流水线标签」维护
            <Tag bordered={false} className="pipeline-config__tag-select-footer-tag">
              {PIPELINE_TAG_SCOPE_LABEL.enterprise} / {PIPELINE_TAG_SCOPE_LABEL.space}
            </Tag>
          </div>
        </>
      )}
    />
  );
}
