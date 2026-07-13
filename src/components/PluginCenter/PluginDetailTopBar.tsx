import { ArrowLeftOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import type { PluginItem } from '../../data/mockPlugins';
import { PLUGIN_STATUS_LABELS } from '../../data/mockPlugins';
import { PluginIcon } from './PluginIcon';

interface PluginDetailTopBarProps {
  plugin: PluginItem;
  onBack: () => void;
  onCopyPlugin: () => void;
  onTogglePluginStatus: () => void;
}

export function PluginDetailTopBar({
  plugin,
  onBack,
  onCopyPlugin,
  onTogglePluginStatus,
}: PluginDetailTopBarProps) {
  const isOnline = plugin.status === 'online';

  return (
    <header className="plugin-detail__topbar">
      <div className="plugin-detail__topbar-left">
        <button type="button" className="plugin-detail__back-btn" onClick={onBack} aria-label="返回">
          <ArrowLeftOutlined />
        </button>
        <PluginIcon color={plugin.iconColor} text={plugin.iconText} size="small" />
        <h1 className="plugin-detail__plugin-name">{plugin.name}</h1>
        <span
          className={`plugin-center__status-tag${
            isOnline ? ' plugin-center__status-tag--online' : ' plugin-center__status-tag--offline'
          }`}
        >
          {PLUGIN_STATUS_LABELS[plugin.status]}
        </span>
      </div>
      <div className="plugin-detail__topbar-right">
        <Button className="plugin-detail__outline-btn plugin-detail__outline-btn--primary" onClick={onCopyPlugin}>
          复制
        </Button>
        <Button
          className="plugin-detail__outline-btn plugin-detail__outline-btn--danger"
          onClick={onTogglePluginStatus}
        >
          {isOnline ? '下线' : '上线'}
        </Button>
      </div>
    </header>
  );
}
