import { Button, Input, Select } from 'antd';
import { FilterOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { HOST_GROUPS } from '../../data/mockHosts';

interface HostFilterBarProps {
  hostName: string;
  onHostNameChange: (value: string) => void;
  selectedGroupFilter: string | undefined;
  onGroupFilterChange: (groupId: string | undefined) => void;
  onReset: () => void;
}

export function HostFilterBar({
  hostName,
  onHostNameChange,
  selectedGroupFilter,
  onGroupFilterChange,
  onReset,
}: HostFilterBarProps) {
  const groupOptions = HOST_GROUPS.filter((g) => g.id !== 'all').map((g) => ({
    label: g.name,
    value: g.id,
  }));

  return (
    <div className="host-management__filter-toolbar">
      <Input
        className="host-management__filter-input"
        placeholder="请输入主机名称"
        prefix={<SearchOutlined className="host-management__filter-icon" />}
        value={hostName}
        onChange={(e) => onHostNameChange(e.target.value)}
        allowClear
      />
      <Select
        className="host-management__filter-select"
        allowClear
        placeholder="请选择主机组"
        value={selectedGroupFilter}
        onChange={onGroupFilterChange}
        options={groupOptions}
      />
      <Button icon={<FilterOutlined />} />
      <Button onClick={onReset}>重置</Button>
      <Button type="primary" icon={<PlusOutlined />}>
        添加主机
      </Button>
    </div>
  );
}
