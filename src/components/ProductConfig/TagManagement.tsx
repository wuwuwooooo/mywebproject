import { useMemo, useState } from 'react';
import {
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Segmented,
  Select,
  Switch,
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
  setPipelineTagEnabled,
  updatePipelineTag,
  type PipelineTag,
  type PipelineTagScope,
} from '../../data/mockPipelineTags';
import { PipelineTagChip } from '../Shared/PipelineTagChip';
import '../../styles/tagManagement.css';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

type ScopeFilter = 'all' | PipelineTagScope;
type StatusFilter = 'all' | 'enabled' | 'disabled';

/** 页面作用域：product = 产品设置；space = 空间设置（企业标签只读，只能建空间标签） */
export type TagPageScope = 'product' | 'space';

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

interface TagManagementProps {
  pageScope?: TagPageScope;
}

/**
 * 流水线标签（系统设置 → 流水线标签）
 *
 * 定位：标签是流水线的**受控字典**，不在这里维护的标签无法在流水线基础信息里使用。
 * 页面本身只有「企业 / 空间」两个级别切换 + 一张表 + 新增/编辑弹窗，
 * 不做卡片容器、不做二级侧栏 —— 标签是纯属性型资源，没有树形归属。
 *
 * 与「分类管理」是平级菜单而不是同页页签：分类决定分组与筛选（受控字典 + 层级），
 * 标签是流水线自身的属性（带企业 / 空间级别），两者的维护人和使用场景都不同。
 *
 * 空间作用域（空间设置 → 流水线标签）：企业标签由企业管理员统一维护，
 * 这里只读；新建/编辑都只能落空间标签，仅本空间流水线可用。
 */
export function TagManagement({ pageScope = 'product' }: TagManagementProps = {}) {
  const isSpaceScope = pageScope === 'space';
  const [tags, setTags] = useState<PipelineTag[]>(() => listPipelineTags());
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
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

  /**
   * 状态计数在**当前级别范围**内算，而不是全量。
   * 否则切到「空间」后会出现「启用 8」但列表只有 2 条的错觉。
   */
  const statusCounts = useMemo(() => {
    const enabled = scopedTags.filter((tag) => tag.enabled).length;
    return { all: scopedTags.length, enabled, disabled: scopedTags.length - enabled };
  }, [scopedTags]);

  const filteredTags = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const byStatus =
      statusFilter === 'all'
        ? scopedTags
        : scopedTags.filter((tag) => tag.enabled === (statusFilter === 'enabled'));

    if (!q) return byStatus;
    return byStatus.filter(
      (tag) =>
        tag.name.toLowerCase().includes(q) || tag.description.toLowerCase().includes(q),
    );
  }, [scopedTags, statusFilter, keyword]);

  /**
   * 工具栏里是否有筛选条件在生效（决定「重置」显示与空态文案）。
   *
   * 只算工具栏里的搜索与状态：级别是上方 Segmented 的事，有自己的显隐与提示，
   * 把它算进来会让「重置」顺手把级别也清掉，用户没预期这一步。
   */
  const hasActiveFilter = Boolean(keyword.trim()) || statusFilter !== 'all';

  const openCreate = () => {
    setEditingTag(null);
    /* 空间设置下只能建空间标签 */
    setDefaultScope(isSpaceScope ? 'space' : scopeFilter === 'all' ? 'enterprise' : scopeFilter);
    setFormOpen(true);
  };

  const openEdit = (tag: PipelineTag) => {
    /* 空间设置下的企业标签只读，维护入口在产品设置 */
    if (isSpaceScope && tag.scope === 'enterprise') {
      message.info(`「${tag.name}」是企业标签，由企业管理员在产品设置 → 流水线标签中维护`);
      return;
    }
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

  /**
   * 启用 / 停用。
   *
   * 开关一点即生效，不做二次确认：停用是可逆的轻操作，
   * 且「有引用也能停用」正是它存在的理由——停用不影响存量流水线，
   * 再弹一次框只会让这个日常开关变成负担。状态列本身就是结果反馈。
   */
  const handleToggle = (tag: PipelineTag, enabled: boolean) => {
    /* 空间设置下的企业标签只读 */
    if (isSpaceScope && tag.scope === 'enterprise') {
      message.info(`「${tag.name}」是企业标签，由企业管理员在产品设置 → 流水线标签中维护`);
      return;
    }

    setPipelineTagEnabled(tag.id, enabled);
    message.success(
      enabled
        ? `已启用「${tag.name}」，流水线标签下拉中可重新选用`
        : `已停用「${tag.name}」，新建时不再可选，已引用它的流水线不受影响`,
    );
    refresh();
  };

  const handleDelete = (tag: PipelineTag) => {
    /* 空间设置下的企业标签不可删除 */
    if (isSpaceScope && tag.scope === 'enterprise') {
      message.info(`「${tag.name}」是企业标签，由企业管理员在产品设置 → 流水线标签中维护`);
      return;
    }
    const usage = countPipelineTagUsage(tag.id);

    /* 有引用时不可删除，只能停用。停用的入口在「状态」列，这里只说明原因并关掉，
       不重复给一个停用按钮——同一个动作在两处出现，反而让人以为删除和停用是一回事 */
    if (usage > 0) {
      const references = listPipelineTagReferences(tag.id);
      Modal.confirm({
        title: `「${tag.name}」正被引用，无法删除`,
        icon: null,
        width: MODAL_WIDTH.confirmList,
        okText: '知道了',
        cancelText: '关闭',
        content: (
          <div className="tag-management__confirm">
            <p>
              该标签已被 <b>{usage}</b> 条流水线引用：
            </p>
            <ul>
              {references.slice(0, 4).map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
            {references.length > 4 && <p>另有 {references.length - 4} 条未展示。</p>}
            <p className="tag-management__confirm-note">
              有引用时不可删除，删除会让这些流水线的标签变成空值。可在「状态」列停用：
              {tag.enabled
                ? '停用只影响新建时不再可选，已引用它的流水线展示与行为完全不变。'
                : '该标签现已停用，新建时已不再可选。'}
            </p>
          </div>
        ),
      });
      return;
    }

    Modal.confirm({
      title: '确认删除该标签？',
      icon: null,
      width: MODAL_WIDTH.confirm,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      content: (
        <p>
          删除后「{tag.name}」将从标签库中移除，流水线的基础信息里不再出现该选项，此操作不可恢复。
        </p>
      ),
      onOk: () => {
        if (!deletePipelineTag(tag.id)) {
          message.warning(`「${tag.name}」已被流水线引用，只能停用，不能删除`);
          refresh();
          return;
        }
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
      title: '状态',
      dataIndex: 'enabled',
      width: 96,
      render: (_, record) => {
        /* 空间设置下的企业标签只读，不给开关 */
        if (isSpaceScope && record.scope === 'enterprise') {
          return (
            <span
              className={record.enabled ? 'tag-management__status-on' : 'tag-management__muted'}
            >
              {record.enabled ? '启用' : '停用'}
            </span>
          );
        }
        return (
          <span className="tag-management__status">
            <Switch
              size="small"
              checked={record.enabled}
              onChange={(checked) => handleToggle(record, checked)}
            />
            <span
              className={record.enabled ? 'tag-management__status-on' : 'tag-management__muted'}
            >
              {record.enabled ? '启用' : '停用'}
            </span>
          </span>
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
      width: 120,
      fixed: 'right',
      render: (_, record) => {
        /* 空间设置下的企业标签只读 */
        if (isSpaceScope && record.scope === 'enterprise') {
          return (
            <Tooltip title="企业标签由企业管理员在产品设置 → 流水线标签中维护">
              <span className="tag-management__muted">只读</span>
            </Tooltip>
          );
        }
        const usage = countPipelineTagUsage(record.id);
        return (
          <div className="tag-management__actions">
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              编辑
            </Button>
            <Tooltip
              title={
                usage > 0
                  ? `已被 ${usage} 条流水线引用，不可删除。可改为停用，让新建时不再可选。`
                  : undefined
              }
            >
              <Button type="link" size="small" danger onClick={() => handleDelete(record)}>
                删除
              </Button>
            </Tooltip>
          </div>
        );
      },
    },
  ];

  return (
    <div className="tag-management">
      <div className="tag-management__panel">
        <div className="tag-management__header">
          <div className="tag-management__title-row">
            <h2 className="tag-management__title">
              流水线标签
              <Tooltip title="这里定义的标签是流水线标签的唯一来源：只有在此维护的标签，才能被流水线基础信息选用，从而保证筛选、统计口径一致。">
                <InfoCircleOutlined className="tag-management__title-tip" />
              </Tooltip>
            </h2>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              新建标签
            </Button>
          </div>
          <p className="tag-management__intro">
            {isSpaceScope ? (
              <>
                本页是当前空间的流水线标签：<b>企业标签</b>由企业管理员统一维护，这里只读；
                <b>空间标签</b>由本空间管理员维护，仅当前空间可用。
                流水线基础信息里的「标签」字段只能从这里选用，不能直接输入新标签。
              </>
            ) : (
              <>
                标签分两级：<b>企业标签</b>全企业所有空间可用，由企业管理员统一维护；
                <b>空间标签</b>仅当前空间可用，用于本空间的团队分工与场景划分。
                流水线基础信息里的「标签」字段只能从这里选用，不能直接输入新标签。
              </>
            )}
            <br />
            停用后新建流水线时不再可选，已被引用的流水线展示与行为不变；
            <b>有引用的标签只能停用、不能删除</b>。
          </p>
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
            <Select
              className="tag-management__status-filter"
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value as StatusFilter);
                setCurrentPage(1);
              }}
              options={[
                { label: `全部状态 ${statusCounts.all}`, value: 'all' },
                { label: `启用 ${statusCounts.enabled}`, value: 'enabled' },
                { label: `停用 ${statusCounts.disabled}`, value: 'disabled' },
              ]}
            />
            {hasActiveFilter ? (
              <Button
                type="link"
                onClick={() => {
                  setKeyword('');
                  setStatusFilter('all');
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
                description={
                  hasActiveFilter || scopeFilter !== 'all'
                    ? '当前筛选条件下没有标签'
                    : '暂无标签，点击「新建标签」开始维护'
                }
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
          scroll={{ x: 1110 }}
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
              disabled={Boolean(editingTag) || isSpaceScope}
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
