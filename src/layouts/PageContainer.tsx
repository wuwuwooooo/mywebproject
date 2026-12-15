import type { ReactNode } from 'react';
import { useState } from 'react';
import { Alert, Tooltip } from 'antd';
import { InfoCircleFilled, QuestionCircleFilled } from '@ant-design/icons';
import { PanelLeftIcon } from '../components/PipeApp/icons/PanelLeftIcon';

interface PageContainerProps {
  title: string;
  /** 主操作位：新建 / 发起检测 / 视图切换等放这里，不放工具栏左侧 */
  extra?: ReactNode;
  children: ReactNode;
  collapsed?: boolean;
  onToggleSider?: () => void;
  helpContent?: ReactNode;
  /** 传了 key 则记住帮助区的展开/收起偏好 */
  helpStorageKey?: string;
  headerDivider?: boolean;
}

/**
 * 页面统一头部：折叠钮 + 标题 + 帮助 + 右侧操作区 + 可选页头分割线。
 * 所有列表页 / 报表页都用它包一层。
 */
export function PageContainer({
  title,
  extra,
  children,
  collapsed,
  onToggleSider,
  helpContent,
  helpStorageKey,
  headerDivider = false,
}: PageContainerProps) {
  const defaultOpen = helpStorageKey ? localStorage.getItem(helpStorageKey) !== 'false' : true;
  const [helpOpen, setHelpOpen] = useState(defaultOpen);

  const toggle = () =>
    setHelpOpen((v) => {
      const next = !v;
      if (helpStorageKey) localStorage.setItem(helpStorageKey, String(next));
      return next;
    });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
        {onToggleSider && (
          <Tooltip title={collapsed ? '展开侧栏' : '收起侧栏'}>
            {/* 折叠钮：28×28 radius8，hover 底色与字色同时变 */}
            <button
              type="button"
              aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
              onClick={onToggleSider}
              style={{
                width: 28,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 4,
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                color: 'rgba(9,25,64,.7)',
                padding: 0,
                transition: 'background .2s, color .2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#0919400F';
                e.currentTarget.style.color = 'rgba(9,25,64,.9)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = 'rgba(9,25,64,.7)';
              }}
            >
              {/* 折叠态不换图标，同一图标 scaleX(-1) 翻转 */}
              <PanelLeftIcon
                style={{
                  width: 16,
                  height: 16,
                  transition: 'transform .2s',
                  transform: collapsed ? 'scaleX(-1)' : 'scaleX(1)',
                }}
              />
            </button>
          </Tooltip>
        )}
        <span style={{ fontSize: 16, fontWeight: 600, color: 'rgba(9,25,64,.9)', whiteSpace: 'nowrap' }}>
          {title}
        </span>
        {helpContent && (
          <Tooltip title={helpOpen ? '收起使用帮助' : '显示使用帮助'}>
            <QuestionCircleFilled
              onClick={toggle}
              style={{
                fontSize: 14,
                cursor: 'pointer',
                color: helpOpen ? '#0C62FF' : 'rgba(9,25,64,.3)',
                transition: 'color .2s',
              }}
            />
          </Tooltip>
        )}
        <div style={{ flex: 1 }} />
        {extra && <div>{extra}</div>}
      </div>

      {helpContent && helpOpen && (
        <Alert
          type="info"
          showIcon
          closable
          onClose={() => {
            setHelpOpen(false);
            if (helpStorageKey) localStorage.setItem(helpStorageKey, 'false');
          }}
          icon={<InfoCircleFilled style={{ color: '#0C62FF' }} />}
          /* antd v6：Alert 内容属性用 title=（message 已弃用、7.0 移除；antd 6.6.4 实测两者均可渲染，取官方推荐写法） */
          title={<span style={{ fontSize: 14, fontWeight: 600, color: 'rgba(9,25,64,.9)' }}>使用帮助</span>}
          style={{ background: '#E6F3FF', border: '1px solid #B0D6FF', borderRadius: 6, marginBottom: 16 }}
          description={<div style={{ fontSize: 12, color: 'rgba(9,25,64,.7)', lineHeight: 1.8 }}>{helpContent}</div>}
        />
      )}

      {headerDivider && (
        <div
          style={{
            height: 1,
            background: '#F1F2F4',
            marginBottom: 16,
            // 负外边距让分割线抵住白卡边缘（Content padding 是 24）
            marginLeft: -24,
            marginRight: -24,
          }}
        />
      )}

      <div style={{ flex: 1, minHeight: 0 }}>{children}</div>
    </div>
  );
}
