import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { Tooltip } from 'antd';
import type { PluginItem } from '../../data/mockPlugins';
import {
  PLUGIN_CATEGORY_LABELS,
  PLUGIN_PERMISSION_LABELS,
  PLUGIN_STATUS_LABELS,
} from '../../data/mockPlugins';
import { PluginIcon } from './PluginIcon';
import { formatPluginActivityTime } from '../../utils/pluginUtils';
import { formatUsernameLabel } from '../../utils/pluginPermissionUtils';

interface PluginCardProps {
  plugin: PluginItem;
  onOpen?: (plugin: PluginItem) => void;
  manageable?: boolean;
}

function CardField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="plugin-center__card-field">
      <span className="plugin-center__card-label">{label}</span>
      <span className="plugin-center__card-value">{children}</span>
    </div>
  );
}

export function PluginCard({ plugin, onOpen, manageable = true }: PluginCardProps) {
  const isOnline = plugin.status === 'online';

  const card = (
    <div
      className={`plugin-center__card${manageable ? '' : ' plugin-center__card--readonly'}`}
      onClick={() => manageable && onOpen?.(plugin)}
    >
      <div className="plugin-center__card-header">
        <PluginIcon color={plugin.iconColor} text={plugin.iconText} size="small" />
        <div className="plugin-center__card-title-wrap">
          <span className="plugin-center__card-name" title={plugin.name}>
            {plugin.name}
          </span>
          <div className="plugin-center__card-owner">
            <span className="plugin-center__card-owner-label">所有者：</span>
            <span className="plugin-center__card-owner-avatar" aria-hidden>
              <UserOutlined />
            </span>
            <span className="plugin-center__card-owner-name">{formatUsernameLabel(plugin.developer)}</span>
          </div>
        </div>
        <span
          className={`plugin-center__status-tag${
            isOnline ? ' plugin-center__status-tag--online' : ' plugin-center__status-tag--offline'
          }`}
        >
          {PLUGIN_STATUS_LABELS[plugin.status]}
        </span>
        {!manageable && (
          <Tooltip title="无管理权限">
            <LockOutlined className="plugin-center__card-lock" aria-label="无管理权限" />
          </Tooltip>
        )}
      </div>

      <div className="plugin-center__card-body">
        <CardField label="插件分类">{PLUGIN_CATEGORY_LABELS[plugin.category]}</CardField>
        <CardField label="插件权限">
          <span
            className={`plugin-center__permission-tag${
              plugin.permission === 'private' ? ' plugin-center__permission-tag--private' : ''
            }`}
          >
            {PLUGIN_PERMISSION_LABELS[plugin.permission]}
          </span>
        </CardField>
        <CardField label="插件描述">
          <span className="plugin-center__card-desc-text" title={plugin.description}>
            {plugin.description || '—'}
          </span>
        </CardField>
      </div>

      <div className="plugin-center__card-footer">
        最新动态：{formatPluginActivityTime(plugin.updatedAt)} 更新
      </div>
    </div>
  );

  if (!manageable) {
    return (
      <Tooltip title="您没有该插件的管理权限，无法进入详情页">
        {card}
      </Tooltip>
    );
  }

  return card;
}
