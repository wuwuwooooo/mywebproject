import type { ReactNode } from 'react';
import { Drawer } from 'antd';
import type { DrawerProps } from 'antd';
import { DRAWER_WIDTH, type DrawerWidthTier } from './pipeContainers';
import './pipeContainers.css';

export interface PipeDrawerProps {
  open: boolean;
  onClose: () => void;
  /** 抽屉标题。需要「主标题 — 灰色副信息」时用 PipeTitle 包一层 */
  title: ReactNode;
  /** 宽度档：detail 680（默认）/ config 720 / readme 760 / compare 960。勿传裸数字，除非有真实理由 */
  tier?: DrawerWidthTier;
  /** 覆盖档位（仅当同一档位下确有宽度差异时使用） */
  width?: number;
  /**
   * 录入类（表单）传 true：
   *   1. 不响应蒙层点击关闭 —— 防丢已填数据（飞书 Drawer 规范：录入类不建议点蒙层关闭）；
   *   2. 未保存内容的抽屉也一律传 true。
   */
  form?: boolean;
  /** 行动按钮区（自动右对齐）。底部说明文字用 footerNote */
  footer?: ReactNode;
  /** 底部左侧说明（与右侧按钮同一行），讲清这一步的规则或边界 */
  footerNote?: ReactNode;
  /**
   * 是否压暗蒙层。v7.0 定稿：**查看详情类抽屉不带蒙层**，点击抽屉以外区域关闭。
   *   · 'detail' 档（看详情、保留列表上下文）→ 默认 false，不压暗；
   *   · 其余档位（配置 / 长文 / 对比）需要用户手动关闭才能离开 → 默认 true，带蒙层。
   * 需要破例时显式传值，不要改默认。
   */
  mask?: boolean;
  destroyOnHidden?: boolean;
  className?: string;
  bodyClassName?: string;
  /** 右上角扩展位（放在关闭钮左侧） */
  extra?: ReactNode;
  /** 是否显示右上角关闭钮（默认显示）。仅在内容自带关闭方式时才关掉 */
  closable?: boolean;
  /**
   * 语义化样式透传（antd v6 的 styles）。
   * **只用于内容需要吃掉 body 内边距**（如自绘全宽编辑区）这类内容侧需求；
   * 容器观感（圆角 / 蒙层 / 阴影）一律不许在这里改，那是本组件的职责。
   */
  styles?: DrawerProps['styles'];
  /** 打开 / 关闭动画结束回调（如关闭时清理局部状态） */
  afterOpenChange?: (open: boolean) => void;
  children: ReactNode;
}

/**
 * 详情 / 配置抽屉 —— pipe 内所有抽屉的唯一外壳。
 *
 * 定位（v7.0「二、交互层」）：**承载「看某个对象的更多」而不丢列表上下文**。
 * 与 Modal 的分工：Modal 中断当前流程（新建 / 编辑 / 确认），抽屉不中断（查看 / 配置）。
 *
 * 已收口的结构规则（详单见 pipeContainers.ts 顶部注释）：
 *   · 宽度取 DRAWER_WIDTH 档位，禁随手拍；
 *   · 圆角走 radius token（卡片弹窗 6），蒙层不 blur，右上角圆形关闭钮；
 *   · **查看详情类（detail 档）不带蒙层，点外侧关闭**；其余档位带蒙层、需手动关闭；
 *   · 标题居左、行动按钮居右；
 *   · 超一屏时正文垂直滚动，**标题与行动按钮固定**（antd Drawer 原生行为，勿改）；
 *   · 正文**不允许横向滚动** —— 若内容超宽，是内容版式的问题，请在内容侧收口，
 *     不要给抽屉加横向滚动条（观感铁律：裁切与横滚都算丑）。
 *
 * 迁移提示：从 Modal 换成抽屉时，功能一项都不许少（按钮、标签页、只读视图照搬），
 * 只换承载外壳。纪律：「皮肤可以全换，能力只许增不许减」。
 */
export function PipeDrawer({
  open,
  onClose,
  title,
  tier = 'detail',
  width,
  form = false,
  footer,
  footerNote,
  mask,
  destroyOnHidden = true,
  className,
  bodyClassName,
  extra,
  closable,
  styles,
  afterOpenChange,
  children,
}: PipeDrawerProps) {
  const hasFooter = footer != null || footerNote != null;
  /* v7.0：查看详情类（detail 档）不带蒙层，点外侧即关闭；其余档位带蒙层。
     蒙层不压暗的抽屉必须允许点外侧关闭，否则用户没有离开路径。 */
  const maskEnabled = mask ?? tier !== 'detail';

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      /* antd v6：宽度走 size，rc-drawer 的 width 已标 @deprecated「next major 移除」 */
      size={width ?? DRAWER_WIDTH[tier]}
      destroyOnHidden={destroyOnHidden}
      /* 家族口径一次写全：蒙层不 blur（观感铁律）；录入类 closable:false，
         把一次误点变成"白填一屏"是不可接受的（飞书 Drawer 规范同款结论）。
         maskClosable 属性本身在 antd v6 已弃用，改走 mask.closable。 */
      mask={{ enabled: maskEnabled, blur: false, closable: !maskEnabled || !form }}
      extra={extra}
      closable={closable}
      styles={styles}
      afterOpenChange={afterOpenChange}
      className={className ? `pipe-drawer ${className}` : 'pipe-drawer'}
      classNames={bodyClassName ? { body: bodyClassName } : undefined}
      footer={
        hasFooter ? (
          <div className="pipe-drawer__footer">
            {footerNote ? <span className="pipe-drawer__footer-note">{footerNote}</span> : null}
            <div className="pipe-drawer__footer-actions">{footer}</div>
          </div>
        ) : null
      }
    >
      {children}
    </Drawer>
  );
}

/**
 * 抽屉 / 弹窗标题统一风格（家族 A4）：主标题 + em-dash + 灰色副信息。
 * 副信息放对象身份（编号 / 归属 / 版本），让标题一行内自解释。
 */
export function PipeTitle({ title, suffix }: { title: ReactNode; suffix?: ReactNode }) {
  return (
    <span className="pipe-title">
      <span className="pipe-title__main">{title}</span>
      {suffix ? (
        <>
          <span className="pipe-title__dash">—</span>
          <span className="pipe-title__suffix">{suffix}</span>
        </>
      ) : null}
    </span>
  );
}
