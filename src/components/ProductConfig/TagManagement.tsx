import { useMemo, useState } from 'react';
import {
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Segmented,
  Select,
  Table,
  Tooltip,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { InfoCircleOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import {
  PIPELINE_TAG_COLORS,
  PIPELINE_TAG_SCOPES,
  PIPELINE_TAG_SCOPE_DESC,
  PIPELINE_TAG_SCOPE_LABEL,
  PIPELINE_TAG_SCOPE_OWNER,
  addPipelineTag,
  countPipelineTagUsage,
  deletePipelineTag,
  isPipelineTagNameTaken,
  listPipelineTagReferences,
  listPipelineTags,
  updatePipelineTag,
  type PipelineTag,
  type PipelineTagScope,
} from '../../data/mockPipelineTags';
import { PipelineTagChip } from '../Shared/PipelineTagChip';
import '../../styles/tagManagement.css';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

type ScopeFilter = 'all' | PipelineTagScope;

const SCOPE_TAG_CLASS: Record<PipelineTagScope, string> = {
  enterprise: 'tag-management__scope-tag--enterprise',
  space: 'tag-management__scope-tag--space',
};

interface TagFormValues {
  name: string;
  scope: PipelineTagScope;
  color: string;
  description: string;
}

/**
 * 标签管理（系统设置 → 分类与标签 → 流水线标签）
 *
 * 定位：标签是流水线的**受控字典**，不在这里维护的标签无法在流水线基础信息里使用。
 * 页面本身只有「企业 / 空间」两个级别切换 + 一张表 + 新增/编辑弹窗，
 * 不做卡片容器、不做二级侧栏 —— 标签是纯属性型资源，没有树形归属。
 *
 * embedded：作为「分类与标签」页签内容渲染，省掉自身标题与内边距，避免和外层页签重复。
 */
export function TagManagement({ embedded = false }: { embedded?: boolean }) {
  const [tags, setTags] = useState<PipelineTag[]>(() => listPipelineTags());
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [keyword, setKeyword] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<PipelineTag | null>(null);
  const [defaultScope, setDefaultScope] = useState<PipelineTagScope>('enterprise');
  const [form] = Form.useForm<TagFormValues>();

  const refresh = () => setTags(listPipelineTags());

  const counts = useMemo(() => {
    const all = tags.length;
    const enterprise = tags.filter((tag) => tag.scope === 'enterprise').length;
    return { all, enterprise, space: all - enterprise };
  }, [tags]);

  const scopedTags = useMemo(
    () => (scopeFilter === 'all' ? tags : tags.filter((tag) => tag.scope === scopeFilter)),
    [tags, scopeFilter],
  );

  const filteredTags = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return scopedTags;
    return scopedTags.filter(
      (tag) =>
        tag.name.toLowerCase().includes(q) || tag.description.toLowerCase().includes(q),
    );
  }, [scopedTags, keyword]);

  const openCreate = () => {
    setEditingTag(null);
    setDefaultScope(scopeFilter === 'all' ? 'enterprise' : scopeFilter);
    setFormOpen(true);
  };

  const openEdit = (tag: PipelineTag) => {
    setEditingTag(tag);
    setDefaultScope(tag.scope);
    setFormOpen(true);
  };

  const handleSubmit = (values: TagFormValues) => {
    if (isPipelineTagNameTaken(values.name, editingTag?.id)) {
      message.error(`标签「${values.name.trim()}」已存在，请换一个名称`);
      return;
    }

    if (editingTag) {
      updatePipelineTag(editingTag.id, values);
      message.success('标签已更新，引用它的流水线展示同步生效');
    } else {
      addPipelineTag(values);
      message.success('标签已创建，可在流水线基础信息中选用');
    }
    setFormOpen(false);
    setEditingTag(null);
    setCurrentPage(1);
    refresh();
  };

  const handleDelete = (tag: PipelineTag) => {
    const usage = countPipelineTagUsage(tag.id);
    const references = listPipelineTagReferences(tag.id);

    Modal.confirm({
      title: usage > 0 ? '该标签正被流水线引用' : '确认删除该标签？',
      icon: null,
      width: 520,
      content:
        usage > 0 ? (
          <div className="tag-management__delete-confirm">
            <p>
              「{tag.name}」已被 <b>{usage}</b> 条流水线引用：
            </p>
            <ul>
              {references.slice(0, 4).map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
            {references.length > 4 && <p>另有 {references.length - 4} 条未展示。</p>}
            <p className="tag-management__delete-confirm-note">
              标签被引用时不可删除。请先在对应流水线的「基础配置 → 标签」中移除，再回来删除。
            </p>
          </div>
        ) : (
          <p>删除后「{tag.name}」将从标签库中移除，流水线的基础信息里不再出现该选项，此操作不可恢复。</p>
        ),
      okText: usage > 0 ? '筛选查看' : '确认删除',
      okType: usage > 0 ? 'default' : 'danger',
      okButtonProps: usage > 0 ? { disabled: false } : undefined,
      cancelText: usage > 0 ? '关闭' : '取消',
      onOk: () => {
        if (usage > 0) {
          // 被引用时不是「确认删除」，而是把用户引到引用列表所在行
          setKeyword(tag.name);
          setScopeFilter(tag.scope);
          message.info(`已筛选出「${tag.name}」，可到对应流水线移除该标签`);
          return;
        }
        deletePipelineTag(tag.id);
        message.success('标签已删除');
        refresh();
      },
    });
  };

  const columns: ColumnsType<PipelineTag> = [
    {
      title: '标签名称',
      dataIndex: 'name',
      width: 220,
      render: (_, record) => (
        <div className="tag-management__name-cell">
          <PipelineTagChip tag={record} />
          {record.description ? (
            <span className="tag-management__desc" title={record.description}>
              {record.description}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      title: '级别',
      dataIndex: 'scope',
      width: 100,
      render: (scope: PipelineTagScope) => (
        <span className={`tag-management__scope-tag ${SCOPE_TAG_CLASS[scope]}`}>
          {PIPELINE_TAG_SCOPE_LABEL[scope]}
        </span>
      ),
    },
    {
      title: '可引用范围',
      dataIndex: 'scope',
      key: 'scopeRange',
      width: 180,
      render: (scope: PipelineTagScope) => (
        <span className="tag-management__muted">
          {scope === 'enterprise' ? '全部空间' : '仅本空间'}
        </span>
      ),
    },
    {
      title: '引用流水线',
      dataIndex: 'usage',
      width: 110,
      render: (_, record) => {
        const usage = countPipelineTagUsage(record.id);
        return usage > 0 ? (
          <span className="tag-management__usage">{usage} 条</span>
        ) : (
          <span className="tag-management__muted">未引用</span>
        );
      },
    },
    {
      title: '维护人',
      dataIndex: 'createdBy',
      width: 110,
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      width: 170,
    },
    {
      title: '操作',
      key: 'actions',
      width: 110,
      fixed: 'right',
      render: (_, record) => (
        <div className="tag-management__actions">
          <Button type="link" size="small" onClick={() => openEdit(record)}>
            编辑
          </Button>
          <Button type="link" size="small" danger onClick={() => handleDelete(record)}>
            删除
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className={`tag-management${embedded ? ' tag-management--embedded' : ''}`}>
      <div className="tag-management__panel">
        <div className="tag-management__header">
          <div className="tag-management__title-row">
            {embedded ? (
              <p className="tag-management__intro tag-management__intro--embedded">
                标签分两级：<b>企业标签</b>全企业所有空间可用，由企业管理员统一维护；
                <b>空间标签</b>仅当前空间可用，用于本空间的团队分工与场景划分。
                流水线基础信息里的「标签」字段只能从这里选用，不能直接输入新标签。
              </p>
            ) : (
              <h2 className="tag-management__title">
                标签管理
                <Tooltip title="这里定义的标签是流水线标签的唯一来源：只有在此维护的标签，才能被流水线基础信息选用，从而保证筛选、统计口径一致。">
                  <InfoCircleOutlined className="tag-management__title-tip" />
                </Tooltip>
              </h2>
            )}
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              新建标签
            </Button>
          </div>
          {embedded ? null : (
            <p className="tag-management__intro">
              标签分两级：<b>企业标签</b>全企业所有空间可用，由企业管理员统一维护；
              <b>空间标签</b>仅当前空间可用，用于本空间的团队分工与场景划分。
              流水线基础信息里的「标签」字段只能从这里选用，不能直接输入新标签。
            </p>
          )}
        </div>

        <div className="tag-management__scope-bar">
          <Segmented
            value={scopeFilter}
            onChange={(value) => {
              setScopeFilter(value as ScopeFilter);
              setCurrentPage(1);
            }}
            options={[
              { label: `全部 ${counts.all}`, value: 'all' },
              ...PIPELINE_TAG_SCOPES.map((scope) => ({
                label: `${PIPELINE_TAG_SCOPE_LABEL[scope]} ${counts[scope]}`,
                value: scope,
              })),
            ]}
          />
        </div>

        {scopeFilter !== 'all' ? (
          <div className="tag-management__scope-hint">
            <span>{PIPELINE_TAG_SCOPE_DESC[scopeFilter]}</span>
            <span className="tag-management__scope-hint-owner">
              维护人：{PIPELINE_TAG_SCOPE_OWNER[scopeFilter]}
            </span>
          </div>
        ) : null}

        <div className="tag-management__toolbar">
          <div className="tag-management__filters">
            <Input
              className="tag-management__search"
              placeholder="搜索标签名称或用途说明"
              prefix={<SearchOutlined className="tag-management__search-icon" />}
              value={keyword}
              allowClear
              onChange={(e) => {
                setKeyword(e.target.value);
                setCurrentPage(1);
              }}
            />
            {keyword ? (
              <Button
                type="link"
                onClick={() => {
                  setKeyword('');
                  setCurrentPage(1);
                }}
              >
                重置
              </Button>
            ) : null}
          </div>
        </div>

        <Table
          rowKey="id"
          size="middle"
          columns={columns}
          dataSource={filteredTags}
          className="tag-management__table"
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={keyword ? '未找到匹配的标签' : '暂无标签，点击「新建标签」开始维护'}
              />
            ),
          }}
          pagination={{
            current: currentPage,
            pageSize,
            total: filteredTags.length,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
          scroll={{ x: 1000 }}
        />
      </div>

      <Modal centered
        open={formOpen}
        title={editingTag ? '编辑标签' : '新建标签'}
        width={MODAL_WIDTH.form}
        okText={editingTag ? '保存' : '创建'}
        cancelText="取消"
        onCancel={() => {
          setFormOpen(false);
          setEditingTag(null);
        }}
        onOk={() => void form.submit()}
        destroyOnHidden
        afterOpenChange={(open) => {
          if (!open) return;
          form.setFieldsValue({
            name: editingTag?.name ?? '',
            scope: editingTag?.scope ?? defaultScope,
            color: editingTag?.color ?? 'gray',
            description: editingTag?.description ?? '',
          });
        }}
      >
        <Form<TagFormValues>
          form={form}
          layout="vertical"
          className="tag-management__form"
          onFinish={handleSubmit}
        >
          <Form.Item
            label="标签名称"
            name="name"
            rules={[
              { required: true, message: '请输入标签名称' },
              { max: 12, message: '标签名称不超过 12 个字，列表里才不会被截断' },
            ]}
          >
            <Input placeholder="如：Java、夜间构建" />
          </Form.Item>

          <Form.Item
            label="标签级别"
            name="scope"
            tooltip="企业级全空间可用；空间级仅本空间可用。级别创建后不可修改，避免已引用它的流水线突然失效。"
          >
            <Select
              disabled={Boolean(editingTag)}
              options={PIPELINE_TAG_SCOPES.map((scope) => ({
                label: `${PIPELINE_TAG_SCOPE_LABEL[scope]}标签`,
                value: scope,
              }))}
            />
          </Form.Item>

          <Form.Item
            label="标签颜色"
            name="color"
            tooltip="颜色只用于列表里区分语义，不代表状态；建议同一类标签用同一色系。"
          >
            <Select
              options={PIPELINE_TAG_COLORS.map((color) => ({
                value: color.key,
                label: (
                  <span className="tag-management__color-option">
                    <span
                      className="tag-management__color-dot"
                      style={{ background: color.bg, borderColor: color.text }}
                    />
                    {color.label}
                  </span>
                ),
              }))}
            />
          </Form.Item>

          <Form.Item
            label="用途说明"
            name="description"
            tooltip="说明这个标签该贴在哪类流水线上，是给同事看的选用依据。"
            rules={[{ max: 60, message: '用途说明不超过 60 个字' }]}
          >
            <Input.TextArea
              rows={2}
              placeholder="如：主要开发语言为 Java 的流水线，跨空间统一口径"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
