import { useMemo, useState } from 'react';
import { Button, Empty, Input, Modal, Space, Table, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import {
  addSpaceConfigParam,
  deleteSpaceConfigParam,
  listSpaceConfigParams,
  updateSpaceConfigParam,
  type SpaceConfigParam,
  type SpaceConfigParamInput,
} from '../../data/mockSpaceConfigs';
import { ConfigParamFormModal } from './ConfigParamFormModal';
import '../../styles/configManagement.css';

export function ConfigManagement() {
  const [items, setItems] = useState<SpaceConfigParam[]>(() => listSpaceConfigParams());
  const [keyword, setKeyword] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SpaceConfigParam | null>(null);
  const [saving, setSaving] = useState(false);

  const refresh = () => {
    setItems(listSpaceConfigParams());
  };

  const filteredItems = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.key.toLowerCase().includes(q) ||
        item.value.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q),
    );
  }, [items, keyword]);

  const openCreate = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const openEdit = (record: SpaceConfigParam) => {
    setEditingItem(record);
    setFormOpen(true);
  };

  const handleSubmit = async (input: SpaceConfigParamInput) => {
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    try {
      if (editingItem) {
        updateSpaceConfigParam(editingItem.id, input);
        message.success('配置参数已更新');
      } else {
        addSpaceConfigParam(input);
        message.success('配置参数已添加');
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

  const handleDelete = (record: SpaceConfigParam) => {
    Modal.confirm({
      title: '确认删除该配置参数？',
      content: `删除后参数「${record.key}」将不可再通过 OpenAPI 查询，引用该参数的插件需另行处理。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        deleteSpaceConfigParam(record.id);
        message.success('已删除配置参数');
        refresh();
      },
    });
  };

  const columns: ColumnsType<SpaceConfigParam> = [
    {
      title: '参数名称',
      dataIndex: 'key',
      width: 220,
      ellipsis: true,
    },
    {
      title: '参数值',
      dataIndex: 'value',
      ellipsis: true,
      render: (value: string) => (
        <span className="config-management__value" title={value}>
          {value}
        </span>
      ),
    },
    {
      title: '描述',
      dataIndex: 'description',
      width: 260,
      ellipsis: true,
      render: (text: string) => text || '—',
    },
    {
      title: '更新人',
      dataIndex: 'updatedBy',
      width: 100,
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      width: 170,
    },
    {
      title: '操作',
      key: 'actions',
      width: 140,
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
    <div className="config-management">
      <div className="config-management__panel">
        <div className="config-management__header">
          <div>
            <h2 className="config-management__title">配置管理</h2>
            <p className="config-management__desc">
              为企业空间下的流水线集中维护配置参数。插件可通过 OpenAPI 查询这些参数并注入运行时。
            </p>
          </div>
        </div>

        <div className="config-management__toolbar">
          <Input
            className="config-management__search"
            placeholder="请输入参数名称、值或描述"
            prefix={<SearchOutlined className="config-management__search-icon" />}
            value={keyword}
            allowClear
            onChange={(e) => {
              setKeyword(e.target.value);
              setCurrentPage(1);
            }}
          />
          <div className="config-management__toolbar-actions">
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              添加参数
            </Button>
          </div>
        </div>

        <Table
          rowKey="id"
          size="middle"
          columns={columns}
          dataSource={filteredItems}
          className="config-management__table"
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={keyword.trim() ? '未找到匹配的配置参数' : '暂无配置参数，请点击「添加参数」'}
              />
            ),
          }}
          pagination={{
            current: currentPage,
            pageSize,
            total: filteredItems.length,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
          scroll={{ x: 1100 }}
        />
      </div>

      <ConfigParamFormModal
        open={formOpen}
        editingItem={editingItem}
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
