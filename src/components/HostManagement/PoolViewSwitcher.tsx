import { Segmented } from 'antd';

type PoolSubView = 'hosts' | 'tasks';

interface PoolViewSwitcherProps {
  value: PoolSubView;
  onChange: (value: PoolSubView) => void;
  hostCount: number;
  taskCount: number;
}

export function PoolViewSwitcher({
  value,
  onChange,
  hostCount,
  taskCount,
}: PoolViewSwitcherProps) {
  return (
    <Segmented
      className="host-management__view-switcher"
      value={value}
      onChange={(v) => onChange(v as PoolSubView)}
      options={[
        { label: `主机列表 ${hostCount}`, value: 'hosts' },
        { label: `任务列表 ${taskCount}`, value: 'tasks' },
      ]}
    />
  );
}
