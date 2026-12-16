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
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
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
  listTemplateCategoryRows,
  pipelineGroupNamesOf,
  setDictionaryItemEnabled,
  updateDictionaryItem,
  type DictionaryItem,
  type DictionaryKind,
  type DictionaryTreeRow,
  type TemplateCategoryRow,
} from '../../data/mockTaxonomies';
import '../../styles/dictionarySettings.css';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

interface DictionaryFormValues {
  name: string;
  /** 主机分类不手工填编码（系统生成），因此可能为空 */
  code?: string;
  description: string;
  sort: number;
  /** 主机分类 / 模板分类：上级分类 id */
  parentId?: string;
}

/**
 * 分类管理（系统设置 → 分类管理）
 *
 * 定位：三类「可选值」的**唯一维护入口**。插件分类 / 主机分类 / 模板分类是受控字典，
 * 在各模块只被「选用」，不在这里之外新建第二份。
 *
 * 流水线标签已拆为平级菜单（见 `TagManagement`）——标签是流水线自身的属性，
 * 与「决定分组与筛选的分类」不是一件事，混在一页里两个维护人也对不上。
 *
 * 版式：标题 + 页签 + 一张表，不套卡片容器。页签共用同一套表格与弹窗逻辑，
 * 只有模板分类因为固定两级、列表只列二级而单独走一套渲染口径。
 */
export function DictionarySettings() {
  const [activeKind, setActiveKind] = useState<DictionaryKind>('pluginCategory');

  return (
    <div className="dictionary-settings">
      <div className="dictionary-settings__header">
        <h2 className="dictionary-settings__title">分类管理</h2>
      </div>

      <Tabs
        activeKey={activeKind}
        onChange={(key) => setActiveKind(key as DictionaryKind)}
        className="dictionary-settings__tabs"
        items={(Object.keys(DICTIONARY_META) as DictionaryKind[]).map((kind) => ({
          key: kind,
          label: DICTIONARY_META[kind].label,
          /* 主机分类暂不支持：入口置灰不可点 */
          disabled: kind === 'hostCategory',
          children: <DictionaryTable kind={kind} />,
        }))}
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
   * 表格行。
   *
   * - 模板分类：**只列二级分类**（一级降为行前标签），见 `listTemplateCategoryRows`。
   *   一级是系统固定的骨架、本身不承载模板，单占一行只会让列表一半不可维护。
   * - 主机分类：走树序，父分类后面紧跟子分类，与主机管理页左栏同一结构。
   * - 插件分类：无层级，拍平即原顺序。
   */
  const rows: (DictionaryTreeRow & { parentName?: string })[] = useMemo(() => {
    const q = keyword.trim().toLowerCase();

    if (kind === 'templateCategory') {
      const list: TemplateCategoryRow[] = listTemplateCategoryRows();
      if (!q) return list.map((row) => ({ item: row.item, depth: 0, hasChildren: false, parentName: row.parentName }));
      return list
        .filter(
          (row) =>
            row.item.name.toLowerCase().includes(q) ||
            row.item.code.toLowerCase().includes(q) ||
            row.item.description.toLowerCase().includes(q) ||
            row.parentName.toLowerCase().includes(q),
        )
        .map((row) => ({ item: row.item, depth: 0, hasChildren: false, parentName: row.parentName }));
    }

    const all = buildDictionaryTree(items);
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
  }, [items, keyword, kind]);

  /** 模板分类的统计只算二级（一级不计入「启用 N / 共 N」，它不可停用） */
  const countedItems = useMemo(() => {
    if (kind !== 'templateCategory') return items;
    return listTemplateCategoryRows().map((row) => row.item);
  }, [items, kind]);

  const enabledCount = countedItems.filter((item) => item.enabled).length;
  /**
   * 「已被引用 N」= 有引用的分类数。
   * 引用数含子孙的分类（模板一级、主机父组），父子都算一次会把同一个模板数两遍，
   * 所以这里只数**会被拦截删除**的项：引用数 > 0。
   */
  const usedCount = countedItems.filter((item) => countDictionaryRefs(kind, item) > 0).length;

  /**
   * 上级分类候选（主机分类与模板分类共用）：
   * - 主机分类：任意层级，按层级缩进排好，排除自己与自己的全部子孙；
   * - 模板分类：只有一级可选（固定两级），二级不能再挂子项。
   * 允许自己当自己的上级、或把子树挂到自己的子孙下，会直接把树连成环。
   */
  const parentOptions = useMemo(() => {
    if (kind !== 'hostCategory' && kind !== 'templateCategory') return [];
    const excluded = editing
      ? [editing.id, ...dictionaryDescendantIds(items, editing.id)]
      : [];
    /* 模板分类只允许挂到一级（没有上级的那些） */
    const candidates = buildDictionaryTree(items).filter((row) => !excluded.includes(row.item.id));
    const scope =
      kind === 'templateCategory'
        ? candidates.filter((row) => row.depth === 0)
        : candidates;
    return scope.map((row) => ({
      label: `${'　'.repeat(row.depth)}${row.item.name}`,
      value: row.item.id,
    }));
  }, [kind, items, editing]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  /**
   * 新建时的默认排序值。
   *
   * 模板分类固定两级、且两个一级分组各排各的：若统一取全表最大 sort，
   * 「场景模板」下新建的项会被「语言模板」的大 sort 顶到后面去，
   * 所以只在本级（同 parentId）内取最大。
   */
  const defaultSort = (parentId?: string): number => {
    if (kind !== 'templateCategory') {
      return items.length ? Math.max(...items.map((i) => i.sort)) + 10 : 10;
    }
    const siblings = items.filter((item) => item.parentId === parentId);
    return siblings.length ? Math.max(...siblings.map((i) => i.sort)) + 10 : 10;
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
        /* 主机分类 / 模板分类：上级是可清空的，所以必须开 override —— 只传 parentId 的话
           把上级清空这一步会被当成「没传」而全部跳过 */
        ...(kind === 'hostCategory' || kind === 'templateCategory'
          ? { parentIdOverride: true }
          : {}),
      });
      message.success(`${meta.singular}已更新，${meta.entity}列表展示同步生效`);
    } else {
      addDictionaryItem(kind, {
        ...values,
        code,
        ...(kind === 'hostCategory' || kind === 'templateCategory'
          ? { parentId: values.parentId }
          : {}),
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
      width: MODAL_WIDTH.confirmList,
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
              {kind === 'templateCategory'
                ? `删除后「${item.name}」将从模板分类中移除，「使用模板创建」弹窗里的这一项分类不再出现，此操作不可恢复。`
                : `删除后「${item.name}」将从分类中移除，各模块的选用下拉里不再出现该选项，此操作不可恢复。`}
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

  const columns: ColumnsType<DictionaryTreeRow & { parentName?: string }> = [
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
    /* 模板分类：一级（语言模板 / 场景模板）是系统固定的骨架，不作为可维护行出现，
       只降为二级行上的标签 —— 这样每一行都是用户能改、模板能归的那个分类 */
    ...(kind === 'templateCategory'
      ? ([
          {
            title: '所属类型',
            key: 'parentName',
            width: 140,
            render: (_, row) => {
              const name = row.parentName ?? '未归属';
              return (
                <span
                  className="dictionary-settings__scope-tag"
                  title={`「${row.item.name}」属于「${name}」，该类型由系统固定`}
                >
                  {name}
                </span>
              );
            },
          },
        ] as ColumnsType<DictionaryTreeRow & { parentName?: string }>)
      : []),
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
          <p className="dictionary-settings__meta">
            维护人：{meta.owner}
            <span className="dictionary-settings__sep">·</span>
            启用 {enabledCount} / 共 {countedItems.length}
            <span className="dictionary-settings__sep">·</span>
            已被引用 {usedCount}
          </p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          新建{meta.singular}
        </Button>
      </div>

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
        title={
          editing
            ? `编辑${meta.singular}`
            : kind === 'templateCategory'
              ? '新建二级分类'
              : `新建${meta.singular}`
        }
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
            sort: editing?.sort ?? defaultSort(editing?.parentId),
            parentId: editing?.parentId,
          });
        }}
      >
        <Form<DictionaryFormValues>
          form={form}
          layout="vertical"
          className="dictionary-settings__form"
          onFinish={handleSubmit}
          /* 模板分类的排序是「同级内」的：改上级后重算默认值，
             否则从「语言模板」切到「场景模板」时排序还带着上一个分组的数字 */
          onValuesChange={(changed: Partial<DictionaryFormValues>) => {
            if (kind !== 'templateCategory') return;
            if (!('parentId' in changed)) return;
            if (editing) return;
            form.setFieldsValue({ sort: defaultSort(changed.parentId) });
          }}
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
                    : '如：Java、Node.js'
              }
            />
          </Form.Item>

          {/* 主机分类的编码由系统生成（meta.codeHint 就是这么写的），表单里不再要求手填；
              其它字典的编码是流水线 YAML / 插件元数据实际存的值，必须让人自己定 */}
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
              <Input disabled={Boolean(editing)} placeholder="如：java" />
            </Form.Item>
          )}

          {/* 主机分类是树，模板分类固定两级：这一项决定它挂在哪个上级下。
              可选范围要排除自己与自己的子孙，否则会把子树连成环（与主机页「移动分组」同一条拦截口径） */}
          {kind === 'hostCategory' || kind === 'templateCategory' ? (
            <Form.Item
              label={kind === 'templateCategory' ? '所属类型' : '上级分类'}
              name="parentId"
              tooltip={
                kind === 'templateCategory'
                  ? '模板分类固定两级：一级（语言模板 / 场景模板）由系统固定，二级在这里自定义。'
                  : '不选表示顶层分类。可选择任意层级作为上级，与主机管理页的分组结构保持同一棵。'
              }
              rules={
                kind === 'templateCategory'
                  ? [{ required: true, message: '请选择所属类型' }]
                  : []
              }
            >
              <Select
                allowClear={kind !== 'templateCategory'}
                placeholder={
                  kind === 'templateCategory' ? '选择所在一级分类' : '不选表示顶层分类'
                }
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
