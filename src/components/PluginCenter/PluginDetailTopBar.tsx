import { ArrowLeftOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import type { PluginItem } from '../../data/mockPlugins';
import { PLUGIN_STATUS_LABELS } from '../../data/mockPlugins';
import { PipeConfirm } from '../Shared/PipeConfirm';
import { PluginIcon } from './PluginIcon';

const ONLINE_CONFIRM = '上线后，编排流水线时可以添加该插件，确认上线？';
const OFFLINE_CONFIRM = '下线后，编排流水线时不可添加该插件，确认下线？';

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
        {/* 上线 / 下线可逆 → 气泡确认框（飞书：频繁确认用气泡确认框，动线更短），
            不再开弹窗。注意 Button 上不能再挂 onClick，否则会绕过确认直接执行 */}
        <PipeConfirm
          title={isOnline ? '下线该插件？' : '上线该插件？'}
          description={isOnline ? OFFLINE_CONFIRM : ONLINE_CONFIRM}
          okText={isOnline ? '下线插件' : '上线插件'}
          onConfirm={onTogglePluginStatus}
        >
          <Button className="plugin-detail__outline-btn plugin-detail__outline-btn--danger">
            {isOnline ? '下线' : '上线'}
          </Button>
        </PipeConfirm>
      </div>
    </header>
  );
}
