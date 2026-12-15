import type { ReactNode } from 'react';
import { Popconfirm } from 'antd';

export interface PipeConfirmProps {
  /**
   * 确认文案。家庭口径沿用飞书用语原则：**动词 + 名词**，写清后果。
   * 例：「删除标签」「移除成员」「放弃修改」——不要写「确定吗」。
   */
  title: ReactNode;
  /** 补充后果说明（可省）。破坏性操作必须在这里讲清影响面 */
  description?: ReactNode;
  /** 主按钮文案：**写动作名**，不要用默认的「确定」（家族文案规范） */
  okText: string;
  onConfirm: () => void;
  children: ReactNode;
  cancelText?: string;
  /** 破坏性操作传 true → 主按钮走报错色 */
  danger?: boolean;
  disabled?: boolean;
  /** 默认 bottomRight；表格行内操作建议 bottom */
  placement?: 'top' | 'left' | 'right' | 'bottom' | 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight' | 'leftTop' | 'leftBottom' | 'rightTop' | 'rightBottom';
  /** 受控开关（行内操作偶有需要） */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * 轻二次确认 —— 一律走气泡确认框，不开弹窗。
 *
 * 为什么有这个组件：
 *   1. 家族 C 节「轻删除 / 解冻等二次确认 → Popconfirm」；
 *   2. 飞书 Modal 规范明确「当用于**频繁**的确认操作，建议使用气泡确认框而非对话框，
 *      因为气泡确认框的鼠标操作动线更短，方便用户多次操作」；
 *   3. 飞书还规定「当关闭对话框需要二次确认时，用气泡确认框而非**叠加对话框**」——
 *      pipe 里存在弹窗上再叠弹窗的写法，一律改成本组件。
 *
 * 什么不进这里（回到 PipeDrawer / Modal）：
 *   · 不可逆且对象有下游引用（删流水线 / 模板 / 凭证 / 插件 / 主机）→ 用带报错色的 Modal，
 *     并把后果写进 description；
 *   · 只是通知结果、不需要用户做决定 → 用 message / notification。
 *
 * okText 故意设计成**必填**：逼调用方写动作名，而不是留下一排「确定」。
 */
export function PipeConfirm({
  title,
  description,
  okText,
  onConfirm,
  children,
  cancelText = '取消',
  danger = false,
  disabled = false,
  placement = 'bottomRight',
  open,
  onOpenChange,
}: PipeConfirmProps) {
  return (
    <Popconfirm
      title={title}
      description={description}
      okText={okText}
      cancelText={cancelText}
      okButtonProps={danger ? { danger: true } : undefined}
      onConfirm={onConfirm}
      disabled={disabled}
      placement={placement}
      open={open}
      onOpenChange={onOpenChange}
    >
      {children}
    </Popconfirm>
  );
}
