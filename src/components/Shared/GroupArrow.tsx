import type { CSSProperties } from 'react';

/**
 * 分组收展小三角（家族定稿：6px 实心 SVG，紧跟分组文字）。
 * antd Menu 的 expandIcon 只能钉在行尾，且收起态有残字顽疾，故自绘。
 * 展开 = rotate(180°) 朝下 / 收起 = rotate(90°) 朝右。
 *
 * 流水线分组与主机分组两处共用同一个组件（同一视觉语言，禁止各写一份慢慢漂移）。
 */
export function GroupArrow({ expanded, style }: { expanded: boolean; style?: CSSProperties }) {
  return (
    <svg
      viewBox="326 360 372 280"
      width="6"
      height="6"
      aria-hidden="true"
      style={{
        flexShrink: 0,
        transform: expanded ? 'rotate(180deg)' : 'rotate(90deg)',
        transition: 'transform .2s cubic-bezier(.42,0,.58,1)',
        ...style,
      }}
    >
      <path
        d="M669.824 640.064h-315.648a34.112 34.112 0 0 1-28.416-52.992l150.72-226.656a42.688 42.688 0 0 1 71.104 0l150.656 226.688a34.08 34.08 0 0 1-28.416 52.96z"
        fill="currentColor"
      />
    </svg>
  );
}
