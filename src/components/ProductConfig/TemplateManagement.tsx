import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Dropdown,
  Empty,
  Input,
  Modal,
  Select,
  Switch,
  Table,
  Tag,
  Tooltip,
  message,
} from 'antd';
import type { MenuProps } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { DeleteConfirmModal } from '../Shared/DeleteConfirmModal';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import {
  ImportOutlined,
  InfoCircleOutlined,
  MoreOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  addPipelineTemplate,
  createTemplateFromDraft,
  deletePipelineTemplate,
  listPipelineTemplates,
  replacePipelineTemplates,
  subscribePipelineTemplates,
  updatePipelineTemplate,
  TEMPLATE_PERMISSION_LABELS,
  type PipelineTemplate,
  type PipelineTemplatePermission,
  type PipelineTemplateScope,
} from '../../data/mockPipelineTemplates';
import { listTemplatePipelineRefs } from '../../data/mockTemplatePipelineRefs';
import { getTemplateCategoryPath, setTemplateCategory } from '../../data/mockTaxonomies';
import { createTemplateExportPayload, downloadTextFile } from '../../data/pipelineTemplateTransfer';
import { TemplateDetailDrawer } from './TemplateDetailDrawer';
import { TemplateEditModal, type TemplateEditValues } from './TemplateEditModal';
import { TemplateCreateModal, type TemplateCreateValues } from './TemplateCreateModal';
import { listMissingPluginTasks } from '../../data/mockPipelineTemplates';
import { TemplateImportModal } from './TemplateImportModal';
import { TemplatePipelineRefsDrawer } from './TemplatePipelineRefsDrawer';
import '../../styles/templateManagement.css';

type ScopeFilter = 'all' | PipelineTemplateScope;

/** 页面作用域：product = 产品设置；space = 空间设置（企业/内置模板只读，只能建空间模板） */
export type TemplatePageScope = 'product' | 'space';

const SCOPE_FILTER_OPTIONS: { value: ScopeFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'builtin', label: '系统预置' },
  { value: 'enterprise', label: '自定义' },
];

const SCOPE_LABELS: Record<PipelineTemplateScope, string> = {
  builtin: '系统预置',
  enterprise: '自定义',
};

/** 停用模板时「同步到流水线」的置灰原因（逐字，与菜单项 Tooltip 共用） */
const DISABLED_SYNC_TIP = '模板已停用，请先启用';

/** 当前时间字符串：统一格式，避免各处各写一份 dayjs().format */
function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

/**
 * 模板管理（产品设置 → 资源管理 → 模板管理）
 *
 * 定位：模板是「预置编排 + 公共配置 + 全局参数」的可复用资产，分产品内置与企业自建两类。
 * 本页负责：看清有哪些模板、启用/停用、编辑基本信息、查看关联流水线、同步到流水线、
 * 复制与删除，把**企业自建**模板导出成文件、把文件导入进来。
 *
 * 几条硬口径贯穿整页：
 * 1. **模板没有分组**：列表里不出现分组字段，导出内容里也不带分组（存量字段待产品确认废弃）；
 * 2. **产品内置模板不可导出、不可被导入覆盖**：不可勾选（导出置灰在别处），
 *    导入时即使文件里有同名条目也只跳过；
 * 3. **模板权限由入口决定**：本页在产品设置（企业设置）下，导入进来的一律是企业权限；
 *    导出文件不携带权限；
 * 4. **停用不等于删除**：停用只关闭「同步到流水线」，查看、编辑、复制、删除照常。
 *
 * 空间作用域（空间设置 → 模板管理）：
 *   只显示空间权限的模板 + 企业/内置模板（只读）；创建模板时只能建空间权限，
 *   仅当前空间可用；导入、导出、新建按钮在空间作用域下隐藏。
 *
 * 列表状态用 useState 管理而非每次读常量：导入、复制、删除、编辑、启停都必须真实反映在表格上，
 * 只弹一句提示而不改数据，等于把操作演成假的。
 */
export function TemplateManagement({ pageScope = 'product' }: { pageScope?: TemplatePageScope } = {}) {
  const isSpaceScope = pageScope === 'space';
  /*
   * 模板列表：**以 store 为准**，不再在页面里维护一份本地副本。
   * 新建 / 导入 / 复制 / 删除 / 编辑 / 启停都写回 store，订阅顺带把
   * 「使用模板创建流水线」弹窗一起刷新 —— 否则新建完在那边看不到，等于没建。
   */
  const [templates, setTemplates] = useState<PipelineTemplate[]>(() => listPipelineTemplates());
  const [keyword, setKeyword] = useState('');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  /* 查看抽屉（点模板名称进入） */
  const [detailTemplate, setDetailTemplate] = useState<PipelineTemplate | null>(null);
  /** 待删除的模板：删除不可恢复，且引用它的流水线会失去跟随 → 双重保险弹窗 */
  const [pendingDelete, setPendingDelete] = useState<PipelineTemplate | null>(null);

  /* 编辑弹窗 */
  const [editingTemplate, setEditingTemplate] = useState<PipelineTemplate | null>(null);

  /* 关联流水线抽屉 */
  const [refsTemplate, setRefsTemplate] = useState<PipelineTemplate | null>(null);

  /* 同步到流水线：确认弹窗 */
  const [syncTemplate, setSyncTemplate] = useState<PipelineTemplate | null>(null);

  /* 导入弹窗 */
  const [importOpen, setImportOpen] = useState(false);

  /* 新建模板弹窗 */
  const [createOpen, setCreateOpen] = useState(false);

  /* 订阅模板库：任何写操作（本页或别处）都让列表跟上 */
  useEffect(() => subscribePipelineTemplates(() => setTemplates(listPipelineTemplates())), []);

  const filteredTemplates = useMemo(() => {
    const query = keyword.trim().toLowerCase();
    return templates.filter((template) => {
      if (scopeFilter !== 'all' && template.scope !== scopeFilter) return false;
      if (!query) return true;
      /* 搜索只按名称 + 描述：标签与版本号字段已从模型移除 */
      return (
        template.name.toLowerCase().includes(query) ||
        template.description.toLowerCase().includes(query)
      );
    });
  }, [templates, keyword, scopeFilter]);

  /** 已勾选的模板（从全量里取，筛选变化不会让已选条目消失） */
  const selectedTemplates = useMemo(
    () => templates.filter((template) => selectedRowKeys.includes(template.id)),
    [templates, selectedRowKeys],
  );

  /**
   * 改一条模板：写回 store（订阅会刷新列表），同时把已打开的抽屉指向新对象。
   * 抽屉持有的是旧对象引用，只改列表会让抽屉停在改之前的状态（编辑保存后最容易被发现）。
   */
  const patchTemplate = (next: PipelineTemplate) => {
    updatePipelineTemplate(next);
    setDetailTemplate((prev) => (prev && prev.id === next.id ? next : prev));
    setRefsTemplate((prev) => (prev && prev.id === next.id ? next : prev));
  };

  /**
   * 导出：点击后直接下载，不再弹窗二次确认。
   * 没有可导出对象时只提示、不落文件。
   */
  const openExport = (targets: PipelineTemplate[]) => {
    /* 可导出范围：企业自建（企业或空间权限都可导出），产品内置不可导出 */
    const exportable = targets.filter((template) => template.scope === 'enterprise');
    if (exportable.length === 0) {
      message.warning('请先选择要导出的模板');
      return;
    }
    const payload = createTemplateExportPayload(exportable);
    downloadTextFile(payload.fileName, payload.json);
    message.success(`已导出 ${payload.count} 个模板`);
  };

  const handleImported = (outcome: { templates: PipelineTemplate[] }) => {
    /* 导入是一次批量落地，整体替换 store，避免逐条 emit 触发多次刷新 */
    replacePipelineTemplates(outcome.templates);
    setCurrentPage(1);
    // 导入进来的是新条目，旧勾选已无意义；清掉避免批量操作对着不存在的模板
    setSelectedRowKeys([]);
  };

  /**
   * 空间设置下企业权限 / 内置模板只读：维护入口在产品设置。
   * 权限字段（permission）就是「级别」：enterprise = 企业级，space = 空间级。
   * 产品内置模板（scope=builtin）权限也恒为 enterprise，一并只读。
   */
  const isReadOnlyTemplate = (record: PipelineTemplate) =>
    isSpaceScope && record.permission === 'enterprise';

  /** 启用 / 停用开关 */
  const handleToggleEnabled = (record: PipelineTemplate, nextEnabled: boolean) => {
    if (isReadOnlyTemplate(record)) {
      message.info(`「${record.name}」是企业级模板，由企业管理员在产品设置 → 模板管理中维护`);
      return;
    }
    patchTemplate({ ...record, enabled: nextEnabled, updatedAt: nowText() });
    message.success(
      nextEnabled ? `已启用模板「${record.name}」` : `已停用模板「${record.name}」`,
    );
  };

  /** 编辑保存：名称 / 描述 / 模板权限 */
  const handleEditSubmit = (values: TemplateEditValues) => {
    if (!editingTemplate) return;
    patchTemplate({
      ...editingTemplate,
      name: values.name,
      description: values.description,
      permission: values.permission,
      updatedAt: nowText(),
    });
    /* 分类归属写回字典：分类页的引用数要跟着变，不能只改本地副本（字典 emit 会让列表重读） */
    setTemplateCategory(editingTemplate.id, values.categoryCode || undefined);
    setEditingTemplate(null);
    message.success(`已保存模板「${values.name}」`);
  };

  /**
   * 新建模板：内容来源两种 —— 从已有流水线另存 / 页内直接编排。
   * 两条路径都落到同一个 store，因此新建完在「使用模板创建流水线」里就能选到。
   */
  const handleCreateSubmit = (values: TemplateCreateValues) => {
    const created = createTemplateFromDraft({
      name: values.name,
      description: values.description,
      permission: isSpaceScope ? 'space' : values.permission,
      orchestration: values.orchestration,
      globalParameters: values.globalParameters,
    });
    addPipelineTemplate(created);
    /* 分类归属写回字典：新建时选了分类，分类页的引用数要立刻跟上 */
    setTemplateCategory(created.id, values.categoryCode || undefined);
    setCreateOpen(false);
    setCurrentPage(1);
    /* 新建的模板排在第一页第一条（`addPipelineTemplate` 插库头），回到第一页就能看到。
       空壳模板要说清「它现在还不能直接用」，否则用户会以为建失败了 */
    message.success(
      values.orchestration.length === 0
        ? `已新建空模板「${created.name}」，需到流水线侧补充编排后才能使用`
        : `已新建模板「${created.name}」`,
    );
  };

  /**
   * 复制：在源模板后面插入一份副本。
   * 命名规则：`原名-副本`，已存在则追加 `-2`、`-3`…；启用状态、权限继承源模板，
   * 最近下发时间取当前时间（新副本尚未真正下发，先给一个可辨认的时间点）。
   */
  const handleCopy = (record: PipelineTemplate) => {
    const baseName = `${record.name}-副本`;
    let candidate = baseName;
    let suffix = 1;
    while (templates.some((template) => template.name === candidate)) {
      suffix += 1;
      candidate = `${baseName}-${suffix}`;
    }
    const timestamp = nowText();
    const copy: PipelineTemplate = {
      ...record,
      id: `tpl-copy-${Date.now()}`,
      name: candidate,
      groupName: '未分组',
      releasedAt: timestamp,
      updatedAt: timestamp,
    };
    /* 副本插在源模板后面（挨着原模板，方便对照），而不是像新建那样放库头 */
    const index = templates.findIndex((template) => template.id === record.id);
    const next =
      index < 0
        ? [copy, ...templates]
        : [...templates.slice(0, index + 1), copy, ...templates.slice(index + 1)];
    replacePipelineTemplates(next);
    message.success(`已复制为「${candidate}」`);
  };

  /** 删除：双重保险（输入模板名才解锁），后果讲清对引用方的影响 */
  const handleDelete = (record: PipelineTemplate) => {
    if (isReadOnlyTemplate(record)) {
      message.info(`「${record.name}」是企业级模板，由企业管理员在产品设置 → 模板管理中维护`);
      return;
    }
    setPendingDelete(record);
  };

  /** 同步到流水线：确认后更新该模板的最近下发时间 */
  const handleSyncConfirm = () => {
    if (!syncTemplate) return;
    const count = listTemplatePipelineRefs(syncTemplate.id).length;
    patchTemplate({ ...syncTemplate, releasedAt: nowText() });
    setSyncTemplate(null);
    message.success(`已同步到 ${count} 条流水线`);
  };

  const syncCount = syncTemplate ? listTemplatePipelineRefs(syncTemplate.id).length : 0;

  const buildMenuItems = (record: PipelineTemplate): MenuProps['items'] => [
    { key: 'refs', label: '查看关联流水线' },
    {
      key: 'sync',
      disabled: !record.enabled,
      /*
       * 停用项置灰并说明原因：菜单项禁用后自身不触发鼠标事件，
       * 因此把 Tooltip 挂在文案这一层，鼠标移到文字上仍能看到「为什么不能点」。
       */
      label: record.enabled ? (
        '同步到流水线'
      ) : (
        <Tooltip title={DISABLED_SYNC_TIP}>
          <span className="template-management__menu-disabled">同步到流水线</span>
        </Tooltip>
      ),
    },
    { key: 'copy', label: '复制' },
    { type: 'divider', key: 'divider' },
    { key: 'delete', label: '删除', danger: true },
  ];

  const handleMenuClick = (record: PipelineTemplate, key: string) => {
    if (key === 'refs') setRefsTemplate(record);
    if (key === 'sync') {
      if (!record.enabled) return;
      const count = listTemplatePipelineRefs(record.id).length;
      if (count === 0) {
        message.warning('该模板暂无关联流水线，无法同步');
        return;
      }
      setSyncTemplate(record);
    }
    if (key === 'copy') {
      if (isReadOnlyTemplate(record)) {
        message.info(`「${record.name}」是企业级模板，由企业管理员在产品设置 → 模板管理中维护`);
        return;
      }
      handleCopy(record);
    }
    if (key === 'delete') handleDelete(record);
  };

  /** 点模板名看详情——企业级模板在空间侧也允许查看，只是不能改 */
  const openDetail = (record: PipelineTemplate) => setDetailTemplate(record);

  /** 空间侧编辑入口：企业级模板只读 */
  const openEdit = (record: PipelineTemplate) => {
    if (isReadOnlyTemplate(record)) {
      message.info(`「${record.name}」是企业级模板，由企业管理员在产品设置 → 模板管理中维护`);
      return;
    }
    setEditingTemplate(record);
  };

  const columns: ColumnsType<PipelineTemplate> = [
    {
      title: '模板名称',
      dataIndex: 'name',
      width: 300,
      render: (_, record) => (
        <div className="template-management__name-cell">
          {/* 点名称看详情：与凭证管理同一套交互，行内不再单独占一个「查看」按钮 */}
          <div className="template-management__name-row">
            <span
              className="template-management__name"
              title={record.name}
              onClick={() => openDetail(record)}
            >
              {record.name}
            </span>
            {/* 来源不独占一列：只有「系统预置」需要在名字后面点出来，自定义是默认态不标 */}
            {record.scope === 'builtin' ? (
              <Tag className="template-management__name-tag">{SCOPE_LABELS.builtin}</Tag>
            ) : null}
          </div>
          <span className="template-management__desc" title={record.description}>
            {record.description}
          </span>
        </div>
      ),
    },
    {
      title: '模板分类',
      key: 'category',
      /* 两级路径（语言模板 / Java）比单级名字长，列宽相应放宽，不做省略号截断 */
      width: 160,
      render: (_, record) => {
        /* 两级分类展示完整路径：只显示「Java」看不出它属于语言模板还是场景模板 */
        const path = getTemplateCategoryPath(record.id);
        return path === '未分类' ? (
          <span className="template-management__muted">{path}</span>
        ) : (
          <span className="template-management__category">{path}</span>
        );
      },
    },
    {
      title: '模板权限',
      dataIndex: 'permission',
      width: 100,
      render: (permission: PipelineTemplatePermission) => (
        <Tag color={permission === 'enterprise' ? 'purple' : undefined}>
          {TEMPLATE_PERMISSION_LABELS[permission]}
        </Tag>
      ),
    },
    {
      title: '最近更新时间',
      dataIndex: 'updatedAt',
      width: 170,
      render: (updatedAt: string) => (
        <span className="template-management__time">{updatedAt}</span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 180,
      fixed: 'right',
      render: (_, record) => (
        <div className="template-management__actions">
          {/* 空间侧企业模板只读 */}
          {isSpaceScope && record.permission === 'enterprise' ? (
            <Tooltip title="企业级模板由企业管理员在产品设置 → 模板管理中维护">
              <span className="template-management__muted">只读</span>
            </Tooltip>
          ) : (
            <>
              <Tooltip title={record.enabled ? '点击停用' : '点击启用'}>
                <Switch
                  size="small"
                  checked={record.enabled}
                  onChange={(checked) => handleToggleEnabled(record, checked)}
                />
              </Tooltip>
              <Button type="link" size="small" onClick={() => openEdit(record)}>
                编辑
              </Button>
            </>
          )}
          <Dropdown
            trigger={['click']}
            placement="bottomRight"
            menu={{
              items: buildMenuItems(record),
              onClick: ({ key, domEvent }) => {
                domEvent.stopPropagation();
                handleMenuClick(record, key);
              },
            }}
          >
            <Button type="text" size="small" icon={<MoreOutlined />} aria-label="更多操作" />
          </Dropdown>
        </div>
      ),
    },
  ];

  return (
    <div className="template-management">
      <div className="template-management__panel">
        <div className="template-management__header">
          <div className="template-management__title-row">
            <h2 className="template-management__title">
              模板管理
              <Tooltip title={isSpaceScope
                ? '本页是当前空间的模板管理：企业级模板由企业管理员统一维护，这里只读；空间模板由本空间管理员维护，仅当前空间可用。新建模板时只能建空间权限的模板。'
                : '模板承载四部分：模板信息、预置编排（阶段与任务）、模板下发的公共配置（定时/webhook/构建设置）、全局参数定义。系统预置模板不支持导出、也不可被覆盖；停用的模板不能再同步到流水线。'}>
                <InfoCircleOutlined className="template-management__title-tip" />
              </Tooltip>
            </h2>
          </div>
        </div>

        <div className="template-management__toolbar">
          <div className="template-management__filters">
            <Input
              className="template-management__search"
              placeholder="搜索模板名称或描述"
              prefix={<SearchOutlined className="template-management__search-icon" />}
              value={keyword}
              allowClear
              onChange={(event) => {
                setKeyword(event.target.value);
                setCurrentPage(1);
              }}
            />
            <Select
              className="template-management__scope-filter"
              value={scopeFilter}
              options={SCOPE_FILTER_OPTIONS}
              onChange={(value) => {
                setScopeFilter(value);
                setCurrentPage(1);
              }}
            />
            {keyword || scopeFilter !== 'all' ? (
              <Button
                type="link"
                onClick={() => {
                  setKeyword('');
                  setScopeFilter('all');
                  setCurrentPage(1);
                }}
              >
                重置
              </Button>
            ) : null}
          </div>

          <div className="template-management__actions-bar">
            {/*
              空间侧：只保留「新建模板」主按钮，新建落空间权限；
              导入模板落企业权限，导出/批量导出针对企业自建模板，空间侧都不开放。
            */}
            {isSpaceScope ? (
              <Button type="primary" onClick={() => setCreateOpen(true)}>
                新建模板
              </Button>
            ) : (
              <Dropdown.Button
                type="primary"
                onClick={() => setCreateOpen(true)}
                menu={{
                  items: [{ key: 'import', label: '导入模板', icon: <ImportOutlined /> }],
                  onClick: ({ key }) => {
                    if (key === 'import') setImportOpen(true);
                  },
                }}
              >
                新建模板
              </Dropdown.Button>
            )}
          </div>
        </div>

        {selectedRowKeys.length > 0 ? (
          <div className="template-management__batch">
            {/* 文案与流水线批量条同口径：已选 N 项，数字用主色强调 */}
            <span className="template-management__batch-count">
              已选 <strong>{selectedRowKeys.length}</strong> 项
            </span>
            {/* 弹性占位：把「取消选择」推到最右，与流水线批量条一致 */}
            <span className="template-management__batch-gap" />
            <Button type="link" size="small" onClick={() => openExport(selectedTemplates)}>
              批量导出
            </Button>
            <Button type="text" size="small" onClick={() => setSelectedRowKeys([])}>
              取消选择
            </Button>
          </div>
        ) : null}

        <Table
          rowKey="id"
          size="middle"
          columns={columns}
          dataSource={filteredTemplates}
          className="template-management__table"
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
            getCheckboxProps: (record) => ({
              // 产品内置模板不可导出，因此也不允许勾选，避免出现「选了却导不出」的组合
              disabled: record.scope === 'builtin',
            }),
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  keyword || scopeFilter !== 'all'
                    ? '未找到匹配的模板'
                    : '暂无模板，可通过「导入」带入其他环境的模板'
                }
              />
            ),
          }}
          pagination={{
            current: currentPage,
            pageSize,
            total: filteredTemplates.length,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
          scroll={{ x: 1080 }}
        />
      </div>

      <TemplateDetailDrawer template={detailTemplate} onClose={() => setDetailTemplate(null)} />

      <TemplateEditModal
        open={editingTemplate != null}
        template={editingTemplate}
        /* 插件缺失未修复时不允许保存（需求文档口径） */
        blockedReason={
          editingTemplate && listMissingPluginTasks(editingTemplate).length > 0
            ? '未修正时：模板不允许保存、不允许对应流水线运行'
            : null
        }
        onCancel={() => setEditingTemplate(null)}
        onSubmit={handleEditSubmit}
      />

      <TemplateCreateModal
        open={createOpen}
        isSpaceScope={isSpaceScope}
        existingNames={templates.map((template) => template.name)}
        onCancel={() => setCreateOpen(false)}
        onSubmit={handleCreateSubmit}
      />

      <TemplatePipelineRefsDrawer
        template={refsTemplate}
        onClose={() => setRefsTemplate(null)}
      />

      {/* 同步到流水线：二次确认（`MODAL_WIDTH.confirm` 轻确认档），把「覆盖什么、影响几条」写清 */}
      <Modal centered
        open={syncTemplate != null}
        title="同步到流水线"
        width={MODAL_WIDTH.confirm}
        okText="确认同步"
        cancelText="取消"
        destroyOnHidden
        onCancel={() => setSyncTemplate(null)}
        onOk={handleSyncConfirm}
        className="template-sync-modal"
      >
        <div className="template-sync">
          <p className="template-sync__lead">
            将把模板下发的公共配置同步到 <strong>{syncCount}</strong> 条关联流水线，覆盖它们当前的对应配置。
          </p>
          <p className="template-sync__name">模板：{syncTemplate?.name}</p>
          <p className="template-sync__note">
            同步的是触发 / 运行控制 / 通知三类公共配置；流水线自身的编排与全局参数不受影响。
          </p>
        </div>
      </Modal>

      <TemplateImportModal
        open={importOpen}
        templates={templates}
        onCancel={() => setImportOpen(false)}
        onImported={handleImported}
      />

      <DeleteConfirmModal
        open={pendingDelete !== null}
        title="删除模板"
        targetName={pendingDelete?.name ?? ''}
        confirmText="删除模板"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          const target = pendingDelete;
          if (!target) return;
          deletePipelineTemplate(target.id);
          setSelectedRowKeys((prev) => prev.filter((key) => key !== target.id));
          setDetailTemplate((prev) => (prev && prev.id === target.id ? null : prev));
          setRefsTemplate((prev) => (prev && prev.id === target.id ? null : prev));
          message.success(`已删除模板「${target.name}」`);
          setPendingDelete(null);
        }}
      >
        <p>删除后引用该模板的流水线将不再跟随模板配置。</p>
        <p>已经按模板创建出来的流水线不会被删除，但之后模板的变更不再下发。</p>
      </DeleteConfirmModal>
    </div>
  );
}
