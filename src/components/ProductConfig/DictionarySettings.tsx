import { useMemo, useState } from 'react';
import {
  Button,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popover,
  Select,
  Switch,
  Table,
  Tabs,
  Tooltip,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { InfoCircleOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import {
  DICTIONARY_META,
  addDictionaryItem,
  buildDictionaryTree,
  countDictionaryDescendants,
  countDictionaryRefs,
  deleteDictionaryItem,
  dictionaryDescendantIds,
  isDictionaryCodeTaken,
  isDictionaryNameTaken,
  listDictionary,
  listDictionaryRefs,
  pipelineGroupNamesOf,
  setDictionaryItemEnabled,
  updateDictionaryItem,
  type DictionaryItem,
  type DictionaryKind,
  type DictionaryTreeRow,
} from '../../data/mockTaxonomies';
import { TagManagement } from './TagManagement';
import '../../styles/dictionarySettings.css';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

interface DictionaryFormValues {
  name: string;
  /** 主机分类不手工填编码（系统生成），因此可能为空 */
  code?: string;
  description: string;
  sort: number;
  /** 仅主机分类：上级分类 id；不选 = 顶层 */
  parentId?: string;
}

/**
 * 分类与标签（系统设置 → 分类与标签）
 *
 * 定位：四类「可选值」的**唯一维护入口**。插件分类 / 主机分类 / 模板分类是受控字典，
 * 流水线标签是带级别的标签库；四者在各模块只被「选用」，不在这里之外新建第二份。
 *
 * 版式：标题 + 四个页签 + 一张表，不套卡片容器。四个页签共用同一套表格与弹窗逻辑，
 * 只有标签页因为多了「企业 / 空间」两级而单独渲染（见 TagManagement）。
 */
export function DictionarySettings() {
  const [activeKind, setActiveKind] = useState<DictionaryKind | 'tag'>('pluginCategory');

  return (
    <div className="dictionary-settings">
      <div className="dictionary-settings__header">
        <h2 className="dictionary-settings__title">
          分类与标签
          <Tooltip title="这四类可选值都在这里统一维护，各模块只做选用；在使用处新建的项会回写本页，不会出现第二份数据。">
            <InfoCircleOutlined className="dictionary-settings__title-tip" />
          </Tooltip>
        </h2>
        <p className="dictionary-settings__intro">
          插件分类、主机分类、模板分类、流水线标签统一在此维护。改名只影响展示，已引用它的对象不会断开关联；
          有引用时不可删除，只能停用。
        </p>
      </div>

      <Tabs
        activeKey={activeKind}
        onChange={(key) => setActiveKind(key as DictionaryKind | 'tag')}
        className="dictionary-settings__tabs"
        items={[
          ...(Object.keys(DICTIONARY_META) as DictionaryKind[]).map((kind) => ({
            key: kind,
            label: DICTIONARY_META[kind].label,
            children: <DictionaryTable kind={kind} />,
          })),
          {
            key: 'tag',
            label: '流水线标签',
            children: <TagManagement embedded />,
          },
        ]}
      />
    </div>
  );
}

/* ========================================================================== *
 *  单个字典的表格（三张页签共用）                                            *
 * ========================================================================== */

function DictionaryTable({ kind }: { kind: DictionaryKind }) {
  const meta = DICTIONARY_META[kind];
  const [items, setItems] = useState<DictionaryItem[]>(() => listDictionary(kind));
  const [keyword, setKeyword] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DictionaryItem | null>(null);
  const [form] = Form.useForm<DictionaryFormValues>();

  const refresh = () => setItems(listDictionary(kind));

  /**
   * 表格数据一律走「树序」：主机分类是树，父分类后面紧跟着它的子分类，
   * 与主机管理页左栏是同一种结构；其余三个字典没有层级，拍平结果与原来的顺序一致。
   *
   * 排序与筛选都在这一份 `rows` 上做，行里同时带着 depth，渲染时直接缩进。
   */
  const rows: DictionaryTreeRow[] = useMemo(() => {
    const all = buildDictionaryTree(items);
    const q = keyword.trim().toLowerCase();
    if (!q) return all;

    const byId = new Map(all.map((row) => [row.item.id, row]));
    const hitIds = new Set<string>();
    for (const row of all) {
      const { item } = row;
      const hit =
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      if (!hit) continue;
      /* 命中的项连同祖先一起留下：子分类被搜出来却挂在一个看不见的父分类上，等于没搜 */
      let cursor: string | undefined = item.id;
      const guard = new Set<string>();
      while (cursor && !guard.has(cursor)) {
        guard.add(cursor);
        hitIds.add(cursor);
        cursor = byId.get(cursor)?.item.parentId;
      }
    }
    return all.filter((row) => hitIds.has(row.item.id));
  }, [items, keyword]);

  const enabledCount = items.filter((item) => item.enabled).length;
  /**
   * 「已被引用 N」= 有引用的分类数。
   * 主机分类是树、引用数含子孙，父子都算一次会把同一台主机数两遍，
   * 所以这里只数**会被拦截删除**的项：引用数 > 0（不含子分类那句提示已经写在确认弹窗里）。
   */
  const usedCount = items.filter((item) => countDictionaryRefs(kind, item) > 0).length;

  /**
   * 上级分类候选（仅主机分类用）：按层级缩进排好，排除自己与自己的全部子孙。
   * 允许自己当自己的上级、或把子树挂到自己的子孙下，会直接把树连成环。
   */
  const parentOptions = useMemo(() => {
    if (kind !== 'hostCategory') return [];
    const excluded = editing
      ? [editing.id, ...dictionaryDescendantIds(items, editing.id)]
      : [];
    return buildDictionaryTree(items)
      .filter((row) => !excluded.includes(row.item.id))
      .map((row) => ({
        label: `${'　'.repeat(row.depth)}${row.item.name}`,
        value: row.item.id,
      }));
  }, [kind, items, editing]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (item: DictionaryItem) => {
    setEditing(item);
    setFormOpen(true);
  };

  const handleSubmit = (values: DictionaryFormValues) => {
    /* 主机分类的编码由系统生成（见 meta.codeHint），表单里不出现这一项 */
    const code = kind === 'hostCategory' ? `host_grp_${Date.now().toString(36)}` : values.code ?? '';

    if (isDictionaryNameTaken(kind, values.name, editing?.id)) {
      message.error(`「${values.name.trim()}」已存在，请换一个名称`);
      return;
    }
    if (!editing && isDictionaryCodeTaken(kind, code)) {
      message.error(`编码「${code.trim()}」已被占用，请换一个`);
      return;
    }

    if (editing) {
      updateDictionaryItem(kind, editing.id, {
        ...values,
        code: editing.code,
        /* 主机分类：上级是可清空的，所以必须开 override —— 只传 parentId 的话
           把上级清空这一步会被当成「没传」而全部跳过 */
        ...(kind === 'hostCategory' ? { parentIdOverride: true } : {}),
      });
      message.success(`${meta.singular}已更新，${meta.entity}列表展示同步生效`);
    } else {
      addDictionaryItem(kind, {
        ...values,
        code,
        ...(kind === 'hostCategory' ? { parentId: values.parentId } : {}),
      });
      message.success(`${meta.singular}已创建，各模块的选用下拉即时可选`);
    }
    setFormOpen(false);
    setEditing(null);
    setCurrentPage(1);
    refresh();
  };

  const handleToggle = (item: DictionaryItem, enabled: boolean) => {
    const usage = countDictionaryRefs(kind, item);
    if (!enabled && usage > 0) {
      Modal.confirm({
        title: `停用「${item.name}」`,
        icon: null,
        okText: '停用',
        cancelText: '取消',
        content: (
          <div className="dictionary-settings__confirm">
            <p>
              已有 <b>{usage}</b> 个{meta.entity}归入该分类：
            </p>
            <p className="dictionary-settings__confirm-note">
              停用只影响新建时不再可选，这些已引用它的{meta.entity}展示与行为不变。
            </p>
          </div>
        ),
        onOk: () => {
          setDictionaryItemEnabled(kind, item.id, false);
          message.success(`已停用「${item.name}」，新建时不再可选`);
          refresh();
        },
      });
      return;
    }
    setDictionaryItemEnabled(kind, item.id, enabled);
    message.success(enabled ? `已启用「${item.name}」` : `已停用「${item.name}」`);
    refresh();
  };

  const handleDelete = (item: DictionaryItem) => {
    const refs = listDictionaryRefs(kind, item);
    /* 主机分类是树：删父分类会连子分类一起删，这一点必须写在确认文案里，
       否则用户以为只删这一行，回头发现几个子分类也没了 */
    const descendantCount =
      kind === 'hostCategory' ? countDictionaryDescendants(items, item.id) : 0;

    Modal.confirm({
      title: refs.length > 0 ? `「${item.name}」正被引用` : `确认删除「${item.name}」？`,
      icon: null,
      width: 520,
      okText: refs.length > 0 ? '知道了' : '确认删除',
      okType: refs.length > 0 ? 'default' : 'danger',
      cancelText: refs.length > 0 ? '关闭' : '取消',
      content:
        refs.length > 0 ? (
          <div className="dictionary-settings__confirm">
            <p>
              有 <b>{refs.length}</b> 个{meta.entity}
              {descendantCount > 0 ? '（含子分类下的）' : ''}正在使用该分类：
            </p>
            <ul>
              {refs.slice(0, 4).map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
            {refs.length > 4 && <p>另有 {refs.length - 4} 个未展示。</p>}
            <p className="dictionary-settings__confirm-note">
              有引用时不可删除。请先到「{meta.entity}管理」编辑其中一个，把分类改成别项或清空，
              再回来删除；也可以直接停用，停用后新建时不再可选，存量展示不变。
            </p>
          </div>
        ) : (
          <div className="dictionary-settings__confirm">
            <p>
              删除后「{item.name}」将从字典中移除，各模块的选用下拉里不再出现该选项，此操作不可恢复。
            </p>
            {descendantCount > 0 ? (
              <p className="dictionary-settings__confirm-note">
                它是父分类，其下 <b>{descendantCount}</b> 个子分类会一并删除。
              </p>
            ) : null}
          </div>
        ),
      onOk: () => {
        if (refs.length > 0) return;
        deleteDictionaryItem(kind, item.id);
        message.success(
          descendantCount > 0
            ? `${meta.singular}及其 ${descendantCount} 个子分类已删除`
            : `${meta.singular}已删除`,
        );
        refresh();
      },
    });
  };

  const columns: ColumnsType<DictionaryTreeRow> = [
    {
      title: `${meta.singular} / 编码`,
      dataIndex: ['item', 'name'],
      render: (_, row) => (
        <div className="dictionary-settings__name-cell">
          <span
            className="dictionary-settings__name-row"
            /* 层级靠左缩进表达，不缩字号：父项与子项同档 14px，与主机分组左栏同一口径 */
            style={{ paddingLeft: row.depth * 16 }}
          >
            <span className="dictionary-settings__name">{row.item.name}</span>
            <span className="dictionary-settings__code">{row.item.code}</span>
          </span>
          {row.item.description ? (
            <span
              className="dictionary-settings__desc"
              title={row.item.description}
              style={{ paddingLeft: row.depth * 16 }}
            >
              {row.item.description}
            </span>
          ) : null}
        </div>
      ),
    },
    /* 主机分类多一层授权范围：它决定「这组机器能给哪些流水线用」，是主机页权限管理那一项的只读展示 */
    ...(kind === 'hostCategory'
      ? ([
          {
            title: '可用流水线分组',
            key: 'pipelineGroups',
            width: 200,
            render: (_, row) => {
              const names = pipelineGroupNamesOf(row.item.pipelineGroupIds);
              return names.length > 0 ? (
                <Popover
                  title={`「${row.item.name}」可使用的流水线分组`}
                  content={
                    <div className="dictionary-settings__refs">
                      {names.map((name) => (
                        <span key={name}>{name}</span>
                      ))}
                    </div>
                  }
                >
                  <button type="button" className="dictionary-settings__refs-link">
                    {names.length} 个
                  </button>
                </Popover>
              ) : (
                <span className="dictionary-settings__muted">不限</span>
              );
            },
          },
        ] as ColumnsType<DictionaryTreeRow>)
      : []),
    {
      title: `引用${meta.entity}`,
      key: 'refs',
      width: 92,
      render: (_, row) => {
        const refs = listDictionaryRefs(kind, row.item);
        return refs.length > 0 ? (
          <Popover
            title={`使用「${row.item.name}」的${meta.entity}`}
            content={
              <div className="dictionary-settings__refs">
                {refs.map((name) => (
                  <span key={name}>{name}</span>
                ))}
              </div>
            }
          >
            <button type="button" className="dictionary-settings__refs-link">
              {refs.length} 个
            </button>
          </Popover>
        ) : (
          <span className="dictionary-settings__muted">未引用</span>
        );
      },
    },
    {
      title: '状态',
      dataIndex: ['item', 'enabled'],
      width: 92,
      render: (_, row) => (
        <span className="dictionary-settings__status">
          <Switch
            size="small"
            checked={row.item.enabled}
            onChange={(checked) => handleToggle(row.item, checked)}
          />
          <span
            className={
              row.item.enabled ? 'dictionary-settings__status-on' : 'dictionary-settings__muted'
            }
          >
            {row.item.enabled ? '启用' : '停用'}
          </span>
        </span>
      ),
    },
    {
      title: '更新时间',
      dataIndex: ['item', 'updatedAt'],
      width: 128,
    },
    {
      title: '操作',
      key: 'actions',
      width: 92,
      render: (_, row) => (
        <div className="dictionary-settings__actions">
          <Button type="link" size="small" onClick={() => openEdit(row.item)}>
            编辑
          </Button>
          <Button type="link" size="small" danger onClick={() => handleDelete(row.item)}>
            删除
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="dictionary-settings__panel">
      <div className="dictionary-settings__panel-head">
        <div className="dictionary-settings__panel-text">
          <p className="dictionary-settings__purpose">{meta.purpose}</p>
          <p className="dictionary-settings__meta">
            维护人：{meta.owner}
            <span className="dictionary-settings__sep">·</span>
            启用 {enabledCount} / 共 {items.length}
            <span className="dictionary-settings__sep">·</span>
            已被引用 {usedCount}
          </p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          新建{meta.singular}
        </Button>
      </div>

      <p className="dictionary-settings__module-hint">{meta.moduleHint}</p>

      <div className="dictionary-settings__toolbar">
        <Input
          className="dictionary-settings__search"
          placeholder={`搜索${meta.singular}名称、编码或说明`}
          prefix={<SearchOutlined className="dictionary-settings__search-icon" />}
          value={keyword}
          allowClear
          onChange={(e) => {
            setKeyword(e.target.value);
            setCurrentPage(1);
          }}
        />
      </div>

      <Table
        rowKey={(row) => row.item.id}
        size="middle"
        columns={columns}
        dataSource={rows}
        className="dictionary-settings__table"
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                keyword
                  ? '未找到匹配项'
                  : `暂无${meta.singular}，点击「新建${meta.singular}」开始维护`
              }
            />
          ),
        }}
        pagination={{
          current: currentPage,
          pageSize,
          total: rows.length,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          showTotal: (total) => `共 ${total} 条`,
          onChange: (page, size) => {
            setCurrentPage(page);
            setPageSize(size);
          },
        }}
        scroll={{ x: 'max-content' }}
      />

      <Modal centered
        open={formOpen}
        title={editing ? `编辑${meta.singular}` : `新建${meta.singular}`}
        width={MODAL_WIDTH.form}
        okText={editing ? '保存' : '创建'}
        cancelText="取消"
        onCancel={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onOk={() => void form.submit()}
        destroyOnHidden
        afterOpenChange={(open) => {
          if (!open) return;
          form.setFieldsValue({
            name: editing?.name ?? '',
            code: editing?.code ?? '',
            description: editing?.description ?? '',
            sort: editing?.sort ?? (items.length ? Math.max(...items.map((i) => i.sort)) + 10 : 10),
            parentId: editing?.parentId,
          });
        }}
      >
        <Form<DictionaryFormValues>
          form={form}
          layout="vertical"
          className="dictionary-settings__form"
          onFinish={handleSubmit}
        >
          <Form.Item
            label={`${meta.singular}名称`}
            name="name"
            rules={[
              { required: true, message: `请输入${meta.singular}名称` },
              /* 主机分类与主机页「分组名称」同一个上限：两处都能改名，规则不一致会出现
                 「这边存得下、那边改不了」 */
              kind === 'hostCategory'
                ? { max: 30, message: '分组名称不超过 30 个字' }
                : { max: 16, message: '名称不超过 16 个字，列表里才不会被截断' },
            ]}
          >
            <Input
              maxLength={kind === 'hostCategory' ? 30 : 16}
              placeholder={
                kind === 'pluginCategory'
                  ? '如：编译构建'
                  : kind === 'hostCategory'
                    ? '如：生产部署组'
                    : '如：质量与安全'
              }
            />
          </Form.Item>

          {/* 主机分类的编码由系统生成（meta.codeHint 就是这么写的），表单里不再要求手填；
              其它三个字典的编码是流水线 YAML / 插件元数据实际存的值，必须让人自己定 */}
          {kind === 'hostCategory' ? null : (
            <Form.Item
              label="编码"
              name="code"
              tooltip={`${meta.codeHint} 编码创建后不可修改，避免已引用它的${meta.entity}断开关联。`}
              rules={[
                { required: true, message: '请输入编码' },
                { pattern: /^[a-zA-Z0-9_-]+$/, message: '仅支持字母、数字、下划线与短横线' },
                { max: 32, message: '编码不超过 32 个字符' },
              ]}
            >
              <Input disabled={Boolean(editing)} placeholder="如：build" />
            </Form.Item>
          )}

          {/* 主机分类是树：这一项决定它在哪个父分类下。可选范围要排除自己与自己的子孙，
              否则会把子树连成环（与主机页「移动分组」同一条拦截口径） */}
          {kind === 'hostCategory' ? (
            <Form.Item
              label="上级分类"
              name="parentId"
              tooltip="不选表示顶层分类。可选择任意层级作为上级，与主机管理页的分组结构保持同一棵。"
            >
              <Select
                allowClear
                placeholder="不选表示顶层分类"
                options={parentOptions}
                optionFilterProp="label"
              />
            </Form.Item>
          ) : null}

          <Form.Item
            label="说明"
            name="description"
            tooltip={`写清这个分类该装哪类${meta.entity}，是同事选用的依据。`}
            rules={[{ max: 60, message: '说明不超过 60 个字' }]}
          >
            <Input.TextArea rows={2} placeholder={`如：${kind === 'pluginCategory' ? '编译、打包、依赖解析类插件' : `${meta.entity}的归类依据`}`} />
          </Form.Item>

          <Form.Item
            label="排序"
            name="sort"
            tooltip="数字越小越靠前，决定各模块选用下拉与筛选条的顺序。"
          >
            <InputNumber min={0} max={9999} step={10} style={{ width: 160 }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
