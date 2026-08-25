import { useEffect, useState } from 'react';
import { Badge, Button, Input, Popover, Select } from 'antd';
import { FilterOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { HOST_ENVIRONMENT_OPTIONS, type HostEnvironment } from '../../data/mockHosts';

interface HostFilterBarProps {
  hostName: string;
  onHostNameChange: (value: string) => void;
  selectedEnvironmentFilter: HostEnvironment | undefined;
  onEnvironmentFilterChange: (environment: HostEnvironment | undefined) => void;
  onReset: () => void;
  onAddHost: () => void;
}

export function HostFilterBar({
  hostName,
  onHostNameChange,
  selectedEnvironmentFilter,
  onEnvironmentFilterChange,
  onReset,
  onAddHost,
}: HostFilterBarProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [draftEnvironment, setDraftEnvironment] = useState<HostEnvironment | undefined>();

  useEffect(() => {
    if (advancedOpen) {
      setDraftEnvironment(selectedEnvironmentFilter);
    }
  }, [advancedOpen, selectedEnvironmentFilter]);

  const hasAdvancedFilter = selectedEnvironmentFilter !== undefined;

  const handleAdvancedReset = () => {
    setDraftEnvironment(undefined);
  };

  const handleAdvancedApply = () => {
    onEnvironmentFilterChange(draftEnvironment);
    setAdvancedOpen(false);
  };

  const advancedFilterContent = (
    <div className="host-management__advanced-filter">
      <div className="host-management__advanced-filter-field">
        <div className="host-management__advanced-filter-label">所属环境</div>
        <Select
          allowClear
          placeholder="请选择所属环境"
          value={draftEnvironment}
          onChange={setDraftEnvironment}
          options={HOST_ENVIRONMENT_OPTIONS}
          style={{ width: '100%' }}
        />
      </div>
      <div className="host-management__advanced-filter-actions">
        <Button size="small" onClick={handleAdvancedReset}>
          重置
        </Button>
        <Button size="small" type="primary" onClick={handleAdvancedApply}>
          确定
        </Button>
      </div>
    </div>
  );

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
      <Popover
        trigger="click"
        placement="bottomRight"
        open={advancedOpen}
        onOpenChange={setAdvancedOpen}
        content={advancedFilterContent}
      >
        <Badge dot={hasAdvancedFilter} offset={[-2, 2]}>
          <Button icon={<FilterOutlined />} title="高级筛选" />
        </Badge>
      </Popover>
      <Button onClick={onReset}>重置</Button>
      <Button type="primary" icon={<PlusOutlined />} onClick={onAddHost}>
        添加主机
      </Button>
    </div>
  );
}
