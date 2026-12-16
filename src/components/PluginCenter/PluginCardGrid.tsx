import { Empty } from 'antd';
import type { PluginItem } from '../../data/mockPlugins';
import { PluginCard } from './PluginCard';

interface PluginCardGridProps {
  plugins: PluginItem[];
  onOpen?: (plugin: PluginItem) => void;
  canOpen?: (plugin: PluginItem) => boolean;
}

export function PluginCardGrid({ plugins, onOpen, canOpen }: PluginCardGridProps) {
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
          openable={canOpen?.(plugin) ?? true}
        />
      ))}
    </div>
  );
}
