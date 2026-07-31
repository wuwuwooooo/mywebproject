import { Button } from 'antd';
import { PLUGIN_DEV_MENU_ORDER, type PluginDevMenuKey } from '../../data/mockPluginDevConfig';

interface PluginDevFooterProps {
  activeKey: PluginDevMenuKey;
  onNavigate: (key: PluginDevMenuKey) => void;
  onSave: () => void;
  saveDisabled?: boolean;
  hideNavigate?: boolean;
}

export function PluginDevFooter({
  activeKey,
  onNavigate,
  onSave,
  saveDisabled,
  hideNavigate,
}: PluginDevFooterProps) {
  const index = PLUGIN_DEV_MENU_ORDER.indexOf(activeKey);
  const hasPrev = index > 0;
  const hasNext = index < PLUGIN_DEV_MENU_ORDER.length - 1;

  return (
    <footer className="plugin-dev__footer">
      <div />
      <div className="plugin-dev__footer-actions">
        {!hideNavigate && (
          <>
            <Button disabled={!hasPrev} onClick={() => onNavigate(PLUGIN_DEV_MENU_ORDER[index - 1])}>
              上一步
            </Button>
            <Button disabled={!hasNext} onClick={() => onNavigate(PLUGIN_DEV_MENU_ORDER[index + 1])}>
              下一步
            </Button>
          </>
        )}
        <Button type="primary" onClick={onSave} disabled={saveDisabled}>
          保存
        </Button>
      </div>
    </footer>
  );
}
