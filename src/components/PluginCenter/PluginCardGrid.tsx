import { Empty } from 'antd';
import type { PluginItem } from '../../data/mockPlugins';
import { PluginCard } from './PluginCard';

interface PluginCardGridProps {
  plugins: PluginItem[];
  onOpen?: (plugin: PluginItem) => void;
  canManage?: (plugin: PluginItem) => boolean;
}

export function PluginCardGrid({ plugins, onOpen, canManage }: PluginCardGridProps) {
  if (plugins.length === 0) {
    return (
      <div className="plugin-center__empty">
        <Empty description="暂无匹配的插件" />
      </div>
    );
  }

  return (
    <div className="plugin-center__card-grid">
      {plugins.map((plugin) => (
        <PluginCard
          key={plugin.id}
          plugin={plugin}
          onOpen={onOpen}
          manageable={canManage?.(plugin) ?? true}
        />
      ))}
    </div>
  );
}
