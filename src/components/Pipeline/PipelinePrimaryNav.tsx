import { Tooltip } from 'antd';
import {
  ApartmentOutlined,
  BarChartOutlined,
  AuditOutlined,
  RobotOutlined,
  SettingOutlined,
} from '@ant-design/icons';

export type PipelineNavKey = 'pipeline' | 'pipe-ai' | 'approval' | 'report' | 'settings';

interface PipelinePrimaryNavProps {
  activeKey: PipelineNavKey;
  onSelect: (key: PipelineNavKey) => void;
}

const NAV_ITEMS: { key: PipelineNavKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'pipeline', label: '流水线', icon: ApartmentOutlined },
  { key: 'pipe-ai', label: 'Pipe AI', icon: RobotOutlined },
  { key: 'approval', label: '审批待办', icon: AuditOutlined },
  { key: 'report', label: '数据报表', icon: BarChartOutlined },
];

export function PipelinePrimaryNav({ activeKey, onSelect }: PipelinePrimaryNavProps) {
  return (
    <nav className="pipeline-app__primary-nav">
      <div className="pipeline-app__primary-nav-items">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.key}
              className={`pipeline-app__nav-item${activeKey === item.key ? ' pipeline-app__nav-item--active' : ''}`}
              onClick={() => onSelect(item.key)}
            >
              <Icon className="pipeline-app__nav-item-icon" />
              <span className="pipeline-app__nav-item-label">{item.label}</span>
            </div>
          );
        })}
      </div>
      <Tooltip title="产品配置" placement="right">
        <div
          className={`pipeline-app__nav-item pipeline-app__nav-item--settings${activeKey === 'settings' ? ' pipeline-app__nav-item--active' : ''}`}
          onClick={() => onSelect('settings')}
        >
          <SettingOutlined className="pipeline-app__nav-item-icon" />
        </div>
      </Tooltip>
    </nav>
  );
}
