import {
  SECURITY_LEVEL_COLORS,
  SECURITY_LEVEL_LABELS,
  type SecurityLevel,
  PERSON_SECURITY_LEVEL_COLORS,
  PERSON_SECURITY_LEVEL_LABELS,
  type PersonSecurityLevel,
} from '../../utils/securityClassification';

interface SecurityTagProps {
  /** 密级值（分组/流水线密级） */
  level?: SecurityLevel;
  /** 人员密级值（与 level 二选一） */
  personLevel?: PersonSecurityLevel;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 密级标签组件 — 0904迭代共享组件
 * 支持双密级体系：
 *   - level：分组/流水线密级（绝密/机密/秘密/内部/非密）
 *   - personLevel：人员密级（核心/重要/一般/内部/非密）
 * 两者传其一即可。
 *
 * 视觉沿用家族 StatusBadge / SeverityTag 规范（prototype-ui-designer A1/A2）：
 * 文字色 = 语义主色，背景 = 同色 8% 淡底，**border: none**，
 * 圆角 4、字号 12、字重 500、行高 20 —— 不描边、不加阴影、不设渐变。
 */
export function SecurityTag({
  level,
  personLevel,
  className,
  style,
  ...rest
}: SecurityTagProps & { tip?: string }) {
  // 把 tip 等多余属性吞掉以免冒泡到 span（避免 React warning）
  void rest;

  const resolved = personLevel != null
    ? {
        label: PERSON_SECURITY_LEVEL_LABELS[personLevel],
        colors: PERSON_SECURITY_LEVEL_COLORS[personLevel],
      }
    : level != null
      ? {
          label: SECURITY_LEVEL_LABELS[level],
          colors: SECURITY_LEVEL_COLORS[level],
        }
      : {
          label: SECURITY_LEVEL_LABELS['feimi'],
          colors: SECURITY_LEVEL_COLORS['feimi'],
        };

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '0 8px',
        height: 20,
        fontSize: 12,
        fontWeight: 600,
        lineHeight: '20px',
        borderRadius: 4,
        backgroundColor: resolved.colors.bg,
        color: resolved.colors.text,
        border: 'none',
        whiteSpace: 'nowrap',
        margin: 0,
        flexShrink: 0,
        ...style,
      }}
    >
      {resolved.label}
    </span>
  );
}
