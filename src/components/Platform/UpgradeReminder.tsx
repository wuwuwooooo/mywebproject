import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Modal } from 'antd';
import {
  ACKNOWLEDGED_VERSION_STORAGE_KEY,
  MOCK_PLATFORM_VERSIONS,
  type PlatformVersion,
  type UpgradeLevel,
} from '../../data/mockPlatformVersion';
import '../../styles/upgradeReminder.css';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

const DEMO_LEVELS: UpgradeLevel[] = ['major', 'minor', 'patch'];

/**
 * 原型演示档位由 URL 控制（挂一个可直接点开的 demo，方便需求方自己点）：
 *
 *   ?upgrade=major        大版本 —— 阻断式提醒，必须「立即刷新」才能继续
 *   ?upgrade=minor        普通版本 —— 可关闭提醒，只有「关闭」/「我知道了」
 *   ?upgrade=patch        小升级 —— 不提醒
 *   ?upgradeReset=1       清掉「我知道了」的已读记录，便于反复演示同一条链接
 *
 * 例：http://localhost:5199/?upgrade=minor#/pipeline
 */
function resolveDemoVersion(): PlatformVersion | null {
  const raw = new URLSearchParams(window.location.search).get('upgrade');
  if (!raw || !DEMO_LEVELS.includes(raw as UpgradeLevel)) return null;
  return MOCK_PLATFORM_VERSIONS[raw as UpgradeLevel];
}

function readAcknowledgedVersion(): string {
  try {
    return window.localStorage.getItem(ACKNOWLEDGED_VERSION_STORAGE_KEY) ?? '';
  } catch {
    // 隐私模式下 localStorage 不可用，按「未记下」处理，只是会再提醒一次
    return '';
  }
}

/**
 * 升级提醒（全局）：登录进入系统后按升级级别提示。
 *
 *  - 大版本：全屏阻断，无关闭入口，唯一出口是「立即刷新」；
 *  - 普通版本：**不提供刷新按钮**，只有右上角关闭与「我知道了」；
 *    关闭 / 遮罩 / ESC / 「我知道了」都记下本版本，不再提醒；
 *  - 小升级：不提示。
 */
export function UpgradeReminder() {
  const version = useMemo(resolveDemoVersion, []);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!version) return;

    if (new URLSearchParams(window.location.search).get('upgradeReset') === '1') {
      try {
        window.localStorage.removeItem(ACKNOWLEDGED_VERSION_STORAGE_KEY);
      } catch {
        // 清不掉就按既有记录走，不影响演示主流程
      }
    }

    // 小升级：不提示任何内容
    if (version.level === 'patch') return;

    // 大版本：必提示，不受「我知道了」记录影响
    if (version.level === 'major') {
      setOpen(true);
      return;
    }

    // 普通版本：本版本已记下则不再提醒
    if (readAcknowledgedVersion() === version.version) return;
    setOpen(true);
  }, [version]);

  const handleReload = useCallback(() => {
    window.location.reload();
  }, []);

  const handleAcknowledge = useCallback(() => {
    if (version) {
      try {
        window.localStorage.setItem(ACKNOWLEDGED_VERSION_STORAGE_KEY, version.version);
      } catch {
        // 存不下也不拦着用户关弹窗
      }
    }
    setOpen(false);
  }, [version]);

  if (!version || !open) return null;

  const isMajor = version.level === 'major';

  return (
    <Modal
      open
      centered
      width={MODAL_WIDTH.confirm}
      // 大版本不留关闭入口；普通版本保留右上角关闭
      closable={!isMajor}
      // antd v6：maskClosable 已废弃，改用 mask.closable
      mask={{ closable: !isMajor }}
      keyboard={!isMajor}
      onCancel={isMajor ? undefined : handleAcknowledge}
      className={isMajor ? 'upgrade-reminder upgrade-reminder--major' : 'upgrade-reminder'}
      rootClassName={
        isMajor ? 'upgrade-reminder-root upgrade-reminder-root--major' : 'upgrade-reminder-root'
      }
      title={
        <div className="upgrade-reminder__title">
          <span>{isMajor ? '检测到新版本' : '平台已升级'}</span>
          <span className="upgrade-reminder__version">V {version.version}</span>
        </div>
      }
      footer={
        isMajor ? (
          <Button type="primary" onClick={handleReload}>
            立即刷新
          </Button>
        ) : (
          <div className="upgrade-reminder__footer">
            <Button type="primary" onClick={handleAcknowledge}>
              我知道了
            </Button>
          </div>
        )
      }
    >
      <div className="upgrade-reminder__body">
        <p className="upgrade-reminder__lead">
          {isMajor
            ? '平台已升级，为保证正常使用，请刷新页面获取与平台匹配的最新版本。'
            : '本次更新内容如下。'}
        </p>
        <div className="upgrade-reminder__changes">
          {version.changeSections.map((section) => (
            <div key={section.title} className="upgrade-reminder__section">
              <div className="upgrade-reminder__section-title">{section.title}</div>
              <ul className="upgrade-reminder__list">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
