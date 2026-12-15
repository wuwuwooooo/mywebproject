import { useEffect, useMemo, useState } from 'react';
import { Button, Empty, Form, Input, Modal, Radio, Select, Space, Table, Tag, Tooltip, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import {
  MANAGED_PARAM_NAME_PATTERN,
  MANAGED_PARAM_TYPE_LABELS,
  MANAGED_PARAM_TYPE_OPTIONS,
  addManagedParam,
  deleteManagedParam,
  getManagedParamByName,
  listManagedParams,
  updateManagedParam,
  type ManagedParam,
  type ManagedParamInput,
  type ManagedParamScope,
  type ManagedParamType,
} from '../../data/mockManagedParams';
import '../../styles/paramManagement.css';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

/**
 * 参数管理（空间级 / 仓库级共用 · 2026-11-25）
 *
 * 同一个组件服务两级参数：字段、列表、搜索、弹窗、删除确认完全一致，
 * 差别只在数据落在哪个作用域、以及文案里「谁唯一」和「谁能用」。
 * 流水线「参数设计」里的全局参数是另一套字段（多一个「设置为运行参数」开关），不走这里。
 */
interface ParamManagementPanelProps {
  scope: ManagedParamScope;
  /** 面板内标题；仓库级参数挂在仓库级流水线页里，外层已有标题，可不传 */
  title?: string;
  addText?: string;
  /** 参数名称唯一性的范围说明，出现在弹窗校验提示里 */
  uniqueHint?: string;
  /** 删除确认里的补充说明 */
  deleteHint?: string;
  /** 作用域说明（谁能用），展示在工具栏上方 */
  notice?: React.ReactNode;
}

function ParamFormModal({
  open,
  editingItem,
  scope,
  saving,
  onCancel,
  onSubmit,
}: {
  open: boolean;
  editingItem: ManagedParam | null;
  scope: ManagedParamScope;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (input: ManagedParamInput) => void;
}) {
  const [form] = Form.useForm<ManagedParamInput & { options?: string[] }>();
  const isEdit = Boolean(editingItem);
  /* 单选 / 多选才需要候选值，默认值的控件形态也跟着类型走 */
  const type = Form.useWatch('type', form) as ManagedParamType | undefined;
  const options = (Form.useWatch('options', form) as string[] | undefined) ?? [];
  const needOptions = type === 'select' || type === 'multiSelect';

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      form.setFieldsValue({
        name: editingItem.name,
        type: editingItem.type,
        defaultValue: editingItem.defaultValue,
        options: editingItem.options,
        description: editingItem.description,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ type: 'textarea' });
    }
  }, [open, editingItem, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    onSubmit({
      name: values.name.trim(),
      type: values.type,
      defaultValue: Array.isArray(values.defaultValue)
        ? values.defaultValue.join(',')
        : values.defaultValue,
      options: needOptions ? (values.options ?? []).filter(Boolean) : undefined,
      description: values.description?.trim() ?? '',
    });
  };

  return (
    <Modal centered
      title={isEdit ? '编辑参数' : '添加参数'}
      open={open}
      onCancel={onCancel}
      onOk={() => void handleOk()}
      confirmLoading={saving}
      okText={isEdit ? '保存' : '添加'}
      cancelText="取消"
      destroyOnHidden
      width={MODAL_WIDTH.form}
    >
      <Form form={form} layout="vertical" requiredMark="optional" className="param-management__form">
        <Form.Item
          name="name"
          label="参数名称"
          validateTrigger={['onChange', 'onBlur']}
          rules={[
            { required: true, message: '请输入参数名称' },
            {
              pattern: MANAGED_PARAM_NAME_PATTERN,
              message: '仅支持字母、数字、下划线，且不能以数字开头',
            },
            {
              validator: async (_, value) => {
                const trimmed = String(value ?? '').trim();
                if (!trimmed) return;
                const existing = getManagedParamByName(scope, trimmed);
                if (existing && existing.id !== editingItem?.id) {
                  throw new Error('参数名称已存在，请更换名称');
                }
              },
            },
          ]}
        >
          <Input placeholder="请输入参数名称，如 DEPLOY_ENV" maxLength={64} allowClear />
        </Form.Item>

        <Form.Item name="type" label="类型" rules={[{ required: true, message: '请选择类型' }]}>
          <Radio.Group optionType="button" buttonStyle="solid" options={MANAGED_PARAM_TYPE_OPTIONS} />
        </Form.Item>

        {needOptions && (
          <Form.Item
            name="options"
            label="候选值"
            rules={[{ required: true, message: '请至少填写一个候选值' }]}
            extra="输入后回车即可添加，默认值从候选值里选。"
          >
            <Select mode="tags" placeholder="如 test / staging / prod" open={false} suffixIcon={null} />
          </Form.Item>
        )}

        <Form.Item
          name="defaultValue"
          label="默认值"
          rules={[{ required: true, message: '请输入默认值' }]}
        >
          {type === 'select' ? (
            <Select
              placeholder="请选择默认值"
              options={options.map((o) => ({ label: o, value: o }))}
            />
          ) : type === 'multiSelect' ? (
            <Select
              mode="multiple"
              placeholder="请选择默认值，可多选"
              options={options.map((o) => ({ label: o, value: o }))}
            />
          ) : (
            <Input.TextArea placeholder="请输入默认值" rows={3} maxLength={2048} showCount />
          )}
        </Form.Item>

        <Form.Item name="description" label="描述">
          <Input.TextArea
            placeholder="请输入参数用途说明（可选）"
            rows={2}
            maxLength={200}
            showCount
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export function ParamManagementPanel({
  scope,
  title,
  addText = '添加参数',
  deleteHint,
  notice,
}: ParamManagementPanelProps) {
  const [items, setItems] = useState<ManagedParam[]>(() => listManagedParams(scope));
  const [keyword, setKeyword] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ManagedParam | null>(null);
  const [saving, setSaving] = useState(false);

  const refresh = () => setItems(listManagedParams(scope));

  const filteredItems = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q),
    );
  }, [items, keyword]);

  const openCreate = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const openEdit = (record: ManagedParam) => {
    setEditingItem(record);
    setFormOpen(true);
  };

  const handleSubmit = async (input: ManagedParamInput) => {
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    try {
      if (editingItem) {
        updateManagedParam(scope, editingItem.id, input);
        message.success('参数已更新');
      } else {
        addManagedParam(scope, input);
        message.success('参数已添加');
      }
      setFormOpen(false);
      setEditingItem(null);
      refresh();
      setCurrentPage(1);
    } catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (record: ManagedParam) => {
    Modal.confirm({
      title: '确认删除该参数？',
      content: `删除后参数「${record.name}」不再对引用了它的流水线生效。${deleteHint ?? ''}`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        deleteManagedParam(scope, record.id);
        message.success('已删除参数');
        refresh();
      },
    });
  };

  const columns: ColumnsType<ManagedParam> = [
    {
      title: '参数名称',
      dataIndex: 'name',
      width: 200,
      ellipsis: true,
      render: (name: string) => <span className="param-management__name">{name}</span>,
    },
    {
      title: '类型',
      dataIndex: 'type',
      width: 88,
      render: (type: ManagedParamType, record) => (
        <Tooltip
          title={record.options?.length ? `候选值：${record.options.join(' / ')}` : undefined}
          mouseEnterDelay={0.3}
        >
          <Tag bordered={false} className="param-management__type">
            {MANAGED_PARAM_TYPE_LABELS[type]}
          </Tag>
        </Tooltip>
      ),
    },
    {
      title: '默认值',
      dataIndex: 'defaultValue',
      ellipsis: true,
      render: (value: string) => (
        <span className="param-management__value" title={value}>
          {value}
        </span>
      ),
    },
    {
      title: '描述',
      dataIndex: 'description',
      width: 240,
      ellipsis: true,
      render: (text: string) => text || '—',
    },
    {
      title: '维护人',
      dataIndex: 'updatedBy',
      width: 100,
    },
    {
      title: '维护时间',
      dataIndex: 'updatedAt',
      width: 168,
    },
    {
      title: '操作',
      key: 'actions',
      width: 118,
      fixed: 'right',
      render: (_, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => openEdit(record)}>
            编辑
          </Button>
          <Button type="link" size="small" danger onClick={() => handleDelete(record)}>
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="param-management">
      {notice && <p className="param-management__notice">{notice}</p>}

      <div className="param-management__toolbar">
        <Input
          className="param-management__search"
          placeholder="请输入参数名称"
          prefix={<SearchOutlined className="param-management__search-icon" />}
          value={keyword}
          allowClear
          onChange={(e) => {
            setKeyword(e.target.value);
            setCurrentPage(1);
          }}
        />
        <div className="param-management__toolbar-actions">
          {title && <span className="param-management__title">{title}</span>}
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            {addText}
          </Button>
        </div>
      </div>

      <Table
        rowKey="id"
        size="middle"
        columns={columns}
        dataSource={filteredItems}
        className="param-management__table"
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={keyword.trim() ? '未找到匹配的参数' : '暂无参数，请点击「添加参数」'}
            />
          ),
        }}
        pagination={{
          current: currentPage,
          pageSize,
          total: filteredItems.length,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          showTotal: (total) => `共 ${total} 条`,
          onChange: (page, size) => {
            setCurrentPage(page);
            setPageSize(size);
          },
        }}
        scroll={{ x: 1100 }}
      />

      <ParamFormModal
        open={formOpen}
        editingItem={editingItem}
        scope={scope}
        saving={saving}
        onCancel={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        onSubmit={(input) => void handleSubmit(input)}
      />
    </div>
  );
}
