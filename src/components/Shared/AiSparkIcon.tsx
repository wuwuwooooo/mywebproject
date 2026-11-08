import type { CSSProperties } from 'react';

/**
 * AI 入口图标：四角星芒（sparkle）。
 *
 * 为什么不用 antd 的 RobotOutlined：机器人头像在 15px 下细节糊成一团，
 * 与家族线性图标并列时明显「脏」；星芒是当前 AI 入口的通用语汇，
 * 单色填充在小尺寸下依旧清晰。主星 + 右上副星构成大小节奏，
 * 副星用 opacity 压低，避免两个同重量形状互相抢注意力。
 */
export function AiSparkIcon({
  size = 15,
  style,
  className,
}: {
  size?: number;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      style={style}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* 主星芒：四角带内凹弧，边缘收得干净 */}
      <path d="M10.4 2.6c.62 4.83 2.55 6.76 7.38 7.38-4.83.62-6.76 2.55-7.38 7.38-.62-4.83-2.55-6.76-7.38-7.38 4.83-.62 6.76-2.55 7.38-7.38Z" />
      {/* 副星芒：小一号、压低透明度，只作点缀 */}
      <path
        d="M18.5 14.2c.3 2.33 1.23 3.26 3.56 3.56-2.33.3-3.26 1.23-3.56 3.56-.3-2.33-1.23-3.26-3.56-3.56 2.33-.3 3.26-1.23 3.56-3.56Z"
        opacity="0.55"
      />
    </svg>
  );
}
