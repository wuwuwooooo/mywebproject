import { Button } from 'antd';
import { PLUGIN_DEV_MENU_ORDER, type PluginDevMenuKey } from '../../data/mockPluginDevConfig';

interface PluginDevFooterProps {
  activeKey: PluginDevMenuKey;
  onNavigate: (key: PluginDevMenuKey) => void;
  onSave: () => void;
  saveDisabled?: boolean;
  /** 只读版本：只留「上一步 / 下一步」翻页，不留保存 */
  saveHidden?: boolean;
  hideNavigate?: boolean;
}

export function PluginDevFooter({
  activeKey,
  onNavigate,
  onSave,
  saveDisabled,
  saveHidden,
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
        {saveHidden ? null : (
          <Button type="primary" onClick={onSave} disabled={saveDisabled}>
            保存
          </Button>
        )}
      </div>
    </footer>
  );
}
