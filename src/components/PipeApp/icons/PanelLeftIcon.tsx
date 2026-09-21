import type { CSSProperties } from 'react';

/**
 * 家族侧栏折叠钮图标（panelLeft）。
 * 形态与 SCA/SCM 工程 assets/panelLeft.svg 完全一致（24 viewBox 描边式面板 + 竖线）。
 *
 * 约定：折叠态不换新图标，而是同一个图标做 transform: scaleX(-1) 翻转 + transition .2s。
 * 禁止用 antd 的 MenuFoldOutlined / MenuUnfoldOutlined 替代——图标形态不对是用户点名返工过的点。
 */
export function PanelLeftIcon({ style, className }: { style?: CSSProperties; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      className={className}
      aria-hidden="true"
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
    </svg>
  );
}
