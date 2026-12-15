import type { CSSProperties } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar, Breadcrumb, Dropdown, Input, Layout, Menu, Tooltip } from 'antd';
import {
  BellOutlined,
  CloseOutlined,
  LogoutOutlined,
  QuestionCircleFilled,
  RightOutlined,
  SearchOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { SiderContext } from './siderContext';
import { MENU_ITEMS, NAV_LABELS, NAV_LEAVES, type NavKey } from './navItems';
import { UpgradeReminder } from '../components/Platform/UpgradeReminder';

// 样式统一提到主包：业务页面走页面级懒加载，若让 CSS 跟着各自 chunk 走，
// 首次进入某个页面会出现"结构已出、样式未到"的闪失（家族踩过的坑）。
import '../styles/pipeline.css';
import '../styles/pluginCenter.css';
import '../styles/productConfig.css';
import '../styles/hostManagement.css';
import '../styles/troubleshoot.css';
import '../styles/aiModelConfig.css';
import '../styles/configManagement.css';
import '../styles/credentialManagement.css';
import '../styles/pipelineSourceEdit.css';

const { Sider, Content } = Layout;

const COLLAPSE_STORAGE_KEY = 'PIPE_SIDEBAR_COLLAPSED';

/** Gitee Pipe 品牌标（主色圆角方块 + 三节点流水线） */
function PipeLogo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ flexShrink: 0 }}>
      <rect width="32" height="32" rx="6" fill="#0C62FF" />
      <g fill="#ffffff">
        <circle cx="9" cy="16" r="3" />
        <rect x="14" y="14.6" width="4" height="2.8" rx="1.4" />
        <circle cx="23" cy="16" r="3" />
      </g>
    </svg>
  );
}

const KBD_STYLE: CSSProperties = {
  fontSize: 12,
  background: '#f5f5f5',
  padding: '1px 6px',
  borderRadius: 4,
  fontFamily: "'SFMono-Regular', Consolas, monospace",
  color: 'rgba(9,25,64,.5)',
  whiteSpace: 'nowrap',
};

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(COLLAPSE_STORAGE_KEY) === 'true',
  );
  useEffect(() => {
    localStorage.setItem(COLLAPSE_STORAGE_KEY, String(collapsed));
  }, [collapsed]);
  const toggleCollapsed = () => setCollapsed((v) => !v);

  // 路由高亮：取顶层 path 段，子路由不丢高亮
  const pathSegments = location.pathname.split('/').filter(Boolean);
  const activeKey = `/${pathSegments[0] ?? ''}`;
  const currentLabel = NAV_LABELS[activeKey] ?? '流水线列表';

  /* ---------------- 顶栏全局搜索胶囊 ---------------- */
  const [searchOpen, setSearchOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const searchWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setKeyword('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  /** 搜索结果：按菜单分组归并，未输入时每组只露前 3 条 */
  const searchGroups = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    const groups: { title: string; items: typeof NAV_LEAVES }[] = [];
    MENU_ITEMS.forEach((item) => {
      if ('children' in item && item.children) {
        const hit = item.children.filter((c) => !kw || c.label.toLowerCase().includes(kw));
        if (hit.length) {
          groups.push({ title: item.label, items: kw ? hit : hit.slice(0, 3) });
        }
      } else {
        const leaf = item as (typeof NAV_LEAVES)[number];
        if (!kw || leaf.label.toLowerCase().includes(kw)) {
          const platform = groups.find((g) => g.title === '快捷入口');
          if (platform) platform.items.push(leaf);
          else groups.push({ title: '快捷入口', items: [leaf] });
        }
      }
    });
    return groups;
  }, [keyword]);

  const goTo = (key: string) => {
    navigate(key);
    setSearchOpen(false);
    setKeyword('');
  };

  return (
    <SiderContext.Provider value={{ collapsed, toggleCollapsed }}>
      <Layout style={{ height: '100vh', overflow: 'hidden', background: '#FFFFFF' }}>
        {/* ===================== 侧边栏 ===================== */}
        <Sider
          theme="light"
          width={240}
          collapsedWidth={64}
          trigger={null}
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          style={{
            background: '#FFFFFF',
            height: '100vh',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            flexShrink: 0,
            alignSelf: 'stretch',
            borderRight: '1px solid #F1F2F4',
          }}
        >
          {/* Logo 行：固定 72px，点击回首页 */}
          <div
            style={{
              height: 72,
              display: 'flex',
              alignItems: 'center',
              padding: collapsed ? 0 : '0 20px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              fontWeight: 700,
              color: 'rgba(9,25,64,.9)',
              lineHeight: '28px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              cursor: 'pointer',
            }}
            onClick={() => navigate('/pipeline')}
          >
            <PipeLogo size={collapsed ? 28 : 32} />
            {!collapsed && (
              <span style={{ marginLeft: 8, letterSpacing: 0.5, fontSize: 18 }}>Gitee Pipe</span>
            )}
          </div>

          {/* 导航区：独立滚动，滚动条 hover 才现 */}
          <div className="sider-nav">
            <Menu
              mode="inline"
              selectedKeys={[activeKey]}
              items={MENU_ITEMS as never}
              onClick={({ key }) => {
                if (key.startsWith('/')) navigate(key);
              }}
              style={{ border: 'none', padding: '0 12px', background: 'transparent' }}
            />
          </div>
        </Sider>

        {/* ===================== 右侧主区域 ===================== */}
        <Layout style={{ background: 'transparent', overflow: 'hidden', height: '100vh' }}>
          {/* 顶栏：不是 antd Header 组件，是透明背景的 flex div */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 20px',
              background: '#FFFFFF',
            }}
          >
            {/* 左侧配重：面包屑 */}
            <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
              <Breadcrumb
                separator={<RightOutlined style={{ fontSize: 12, color: 'rgba(9,25,64,.3)' }} />}
                items={[
                  { title: <span style={{ color: 'rgba(9,25,64,.5)' }}>Gitee Pipe</span> },
                  { title: <span style={{ color: 'rgba(9,25,64,.9)', fontWeight: 600 }}>{currentLabel}</span> },
                ]}
              />
            </div>

            {/* 全局搜索胶囊：被左右两个 flex:1 配重夹在中间偏右 */}
            <div
              ref={searchWrapRef}
              style={{ position: 'relative', minWidth: 176, maxWidth: 360, flexBasis: '20%' }}
            >
              {!searchOpen ? (
                <div
                  onClick={() => setSearchOpen(true)}
                  style={{
                    height: 28,
                    borderRadius: 999,
                    background: '#fff',
                    padding: '0 8px',
                    fontSize: 12,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    cursor: 'pointer',
                    border: '1px solid #DADDE3',
                  }}
                >
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      minWidth: 0,
                      color: 'rgba(0,0,0,.25)',
                      overflow: 'hidden',
                      whiteSpace: 'nowrap',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    <SearchOutlined style={{ fontSize: 13 }} />
                    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      搜索流水线 / 菜单
                    </span>
                  </span>
                  <span style={KBD_STYLE}>Ctrl + K</span>
                </div>
              ) : (
                <>
                  <div
                    style={{
                      height: 28,
                      borderRadius: 999,
                      background: '#fff',
                      padding: '0 8px 0 10px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      border: '1px solid #0C62FF',
                      boxShadow: '0 0 0 2px rgba(12,98,255,.12)',
                      position: 'relative',
                      zIndex: 1001,
                    }}
                  >
                    <SearchOutlined style={{ fontSize: 14, color: 'rgba(9,25,64,.5)', flexShrink: 0 }} />
                    <Input
                      autoFocus
                      variant="borderless"
                      value={keyword}
                      onChange={(e) => setKeyword(e.target.value)}
                      placeholder="搜索流水线 / 菜单"
                      style={{ fontSize: 14, padding: 0 }}
                    />
                    <CloseOutlined
                      onClick={() => {
                        setSearchOpen(false);
                        setKeyword('');
                      }}
                      style={{ fontSize: 12, color: 'rgba(9,25,64,.5)', cursor: 'pointer', flexShrink: 0 }}
                    />
                  </div>

                  {/* 点击外部关闭的遮罩 */}
                  <div
                    style={{ position: 'fixed', inset: 0, zIndex: 999 }}
                    onClick={() => {
                      setSearchOpen(false);
                      setKeyword('');
                    }}
                  />

                  {/* 结果弹层 */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 34,
                      left: 0,
                      right: 0,
                      zIndex: 1000,
                      width: 420,
                      maxHeight: 420,
                      overflowY: 'auto',
                      background: '#fff',
                      borderRadius: 6,
                      border: '1px solid #F1F2F4',
                      padding: 6,
                      boxShadow: 'var(--pipe-shadow-popup)',
                    }}
                  >
                    {searchGroups.length === 0 && (
                      <div style={{ padding: '16px 10px', fontSize: 12, color: 'rgba(9,25,64,.5)' }}>
                        未找到「{keyword}」（demo 数据范围有限）
                      </div>
                    )}
                    {searchGroups.map((group) => (
                      <div key={group.title}>
                        <div
                          style={{
                            padding: '6px 10px 4px',
                            fontSize: 12,
                            color: 'rgba(9,25,64,.5)',
                            fontWeight: 600,
                          }}
                        >
                          {group.title} · {group.items.length}
                        </div>
                        {group.items.map((item) => (
                          <div
                            key={item.key}
                            onClick={() => goTo(item.key)}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = '#09194005';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'transparent';
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              padding: '7px 10px',
                              borderRadius: 6,
                              /* 搜索结果项是导航正文（点进去换页），跟侧栏菜单同档 14px；
                                 13px 是 --font-body-secondary 那一档，只给表单 label / 辅助提示 */
                              fontSize: 14,
                              color: 'rgba(9,25,64,.9)',
                              cursor: 'pointer',
                            }}
                          >
                            <span style={{ fontSize: 14, color: 'rgba(9,25,64,.5)', display: 'flex' }}>
                              {item.icon}
                            </span>
                            {item.label}
                          </div>
                        ))}
                      </div>
                    ))}
                    <div
                      style={{
                        borderTop: '1px solid #F1F2F4',
                        marginTop: 4,
                        padding: '8px 10px 4px',
                        fontSize: 12,
                        color: 'rgba(9,25,64,.5)',
                      }}
                    >
                      Enter 打开 · Esc 关闭 —— demo 演示，真实检索覆盖全量台账
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* 右侧：帮助 / 通知 / 头像 */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <Tooltip title="使用帮助">
                <QuestionCircleFilled style={{ fontSize: 16, color: 'rgba(9,25,64,.5)', cursor: 'pointer' }} />
              </Tooltip>
              <span style={{ position: 'relative', display: 'inline-flex' }}>
                <BellOutlined style={{ fontSize: 17, color: 'rgba(9,25,64,.7)', cursor: 'pointer' }} />
                <span
                  style={{
                    position: 'absolute',
                    top: -2,
                    right: -2,
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: 'var(--pipe-danger)',
                    border: '2px solid #FFFFFF',
                  }}
                />
              </span>
              <Dropdown
                placement="bottomRight"
                arrow={false}
                trigger={['click']}
                menu={{
                  items: [
                    { key: 'profile', icon: <UserOutlined />, label: '个人设置' },
                    { key: 'logout', icon: <LogoutOutlined />, label: '退出登录' },
                  ],
                }}
              >
                <Avatar
                  size={26}
                  style={{ background: '#0C62FF', cursor: 'pointer', borderRadius: 4 }}
                  icon={<UserOutlined />}
                />
              </Dropdown>
            </div>
          </div>

          {/* 内容区：平面白 + 顶部细分割线（v7.0 去容器框 / 去阴影） */}
          <Content
            style={{
              overflowY: 'auto',
              overflowX: 'hidden',
              padding: 24,
              paddingTop: 12,
              /* ★ v7.0「大页面不用容器框和阴影，靠细灰分隔线划区」：
                 内容区不再是一张悬浮白卡，改成与页面同底的平面区 + 顶部一条细分割线。 */
              borderRadius: 0,
              margin: 0,
              borderTop: '1px solid #F1F2F4',
              background: '#FFFFFF',
              minHeight: 'calc(100vh - 60px)',
            }}
          >
            <Outlet />
            <UpgradeReminder />
          </Content>
        </Layout>
      </Layout>
    </SiderContext.Provider>
  );
}

export type { NavKey };
