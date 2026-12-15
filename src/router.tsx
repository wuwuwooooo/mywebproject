import { Component, lazy, Suspense, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createHashRouter, Navigate } from 'react-router-dom';
import { Button, Empty, Result } from 'antd';
import { AppLayout } from './layouts/AppLayout';
import { PageContainer } from './layouts/PageContainer';
import { useSider } from './layouts/siderContext';
import type { PipeAiPipelineEditRequest, PipeAiPluginEditRequest } from './data/pipeAiNavigation';
import type { ProductConfigMenuKey } from './data/productConfigNav';
import { readPipeAiDeepLinkFromLocation } from './utils/pipeAiDeepLink';

/* ======================= 懒加载兜底：纯 CSS spinner（不拉 antd JS） ======================= */
function PageLoading() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        height: 'calc(100vh - 120px)',
      }}
    >
      <div
        style={{
          width: 36,
          height: 36,
          border: '3px solid #DADDE3',
          borderTopColor: '#0C62FF',
          borderRadius: '50%',
          animation: 'spin .8s linear infinite',
        }}
      />
      <span style={{ color: 'rgba(9,25,64,.5)', fontSize: 12 }}>加载中...</span>
    </div>
  );
}

class ErrB extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? (
      <Result
        status="error"
        title="页面加载失败"
        subTitle="模块加载异常，请刷新重试"
        extra={
          <Button type="primary" onClick={() => window.location.reload()}>
            刷新
          </Button>
        }
      />
    ) : (
      this.props.children
    );
  }
}

const Lazy = ({ children }: { children: ReactNode }) => (
  <ErrB>
    <Suspense fallback={<PageLoading />}>{children}</Suspense>
  </ErrB>
);

/* ======================= 业务页面（页面级懒加载） ======================= */
const PipelineHome = lazy(() =>
  import('./components/Pipeline/PipelineHome').then((m) => ({ default: m.PipelineHome })),
);
const RepoPipelineHome = lazy(() =>
  import('./components/Pipeline/RepoPipelineHome').then((m) => ({ default: m.RepoPipelineHome })),
);
/** 需求走查用：内容切换器候选对比（挑组件时看） */
const RepoPipelineModeSwitchVariants = lazy(() =>
  import('./components/Pipeline/RepoPipelineModeSwitchVariants').then((m) => ({
    default: m.RepoPipelineModeSwitchVariants,
  })),
);
const PipeProductAiAssistantPage = lazy(() =>
  import('./components/PipeApp/PipeProductAiAssistantPage').then((m) => ({
    default: m.PipeProductAiAssistantPage,
  })),
);
const ProductConfigLayout = lazy(() =>
  import('./components/ProductConfig/ProductConfigLayout').then((m) => ({
    default: m.ProductConfigLayout,
  })),
);
const ApprovalTodoPage = lazy(() =>
  import('./components/Approval/ApprovalTodoPage').then((m) => ({
    default: m.ApprovalTodoPage,
  })),
);
const SpaceSettingsLayout = lazy(() =>
  import('./components/SpaceSettings/SpaceSettingsLayout').then((m) => ({
    default: m.SpaceSettingsLayout,
  })),
);

/* ======================= 路由视图适配层 ======================= */

/** 流水线：承接 AI 编辑/修复深链（?nav=pipeline&pipelineId=xxx） */
function PipelineRoute() {
  const [editRequest, setEditRequest] = useState<PipeAiPipelineEditRequest | null>(null);

  useEffect(() => {
    const deepLink = readPipeAiDeepLinkFromLocation();
    if (deepLink.pipelineEdit) setEditRequest(deepLink.pipelineEdit);
  }, []);

  return (
    <Lazy>
      <PipelineHome
        editRequest={editRequest}
        onEditRequestConsumed={() => setEditRequest(null)}
        onStartFixInEditor={(req) => setEditRequest({ pipelineId: req.pipeline.id, fixRequest: req })}
      />
    </Lazy>
  );
}

/** 仓库级流水线：页面本身已在一个代码库的上下文里，不承接跨仓库深链 */
function RepoPipelineRoute() {
  return (
    <Lazy>
      <RepoPipelineHome />
    </Lazy>
  );
}

/** 产品配置：承接插件编辑深链（?nav=settings&pluginId=&versionId=） */
function SettingsRoute() {
  const [menuKey, setMenuKey] = useState<ProductConfigMenuKey | undefined>(undefined);
  const [pluginEditRequest, setPluginEditRequest] = useState<PipeAiPluginEditRequest | null>(null);

  useEffect(() => {
    const deepLink = readPipeAiDeepLinkFromLocation();
    // settingsMenu 可单独使用，支持 ?nav=settings&settingsMenu=plugin-platform 直接深链到某个配置页
    if (deepLink.settingsMenu) {
      setMenuKey(deepLink.settingsMenu as ProductConfigMenuKey);
    }
    if (deepLink.pluginEdit) {
      setPluginEditRequest(deepLink.pluginEdit);
      setMenuKey((deepLink.settingsMenu as ProductConfigMenuKey | undefined) ?? 'plugin-platform');
    }
  }, []);

  return (
    <Lazy>
      <ProductConfigLayout
        initialMenuKey={menuKey}
        pluginEditRequest={pluginEditRequest}
        onPluginEditRequestConsumed={() => setPluginEditRequest(null)}
      />
    </Lazy>
  );
}

function PipeAiRoute() {
  return (
    <Lazy>
      <PipeProductAiAssistantPage />
    </Lazy>
  );
}

function SpaceSettingsRoute() {
  return (
    <Lazy>
      <SpaceSettingsLayout />
    </Lazy>
  );
}

/** 尚未开发的模块：空态页，不再用干巴巴的"（开发中）"文本 */
function PlaceholderRoute({ title, desc }: { title: string; desc: string }) {
  const { collapsed, toggleCollapsed } = useSider();
  return (
    <PageContainer
      title={title}
      collapsed={collapsed}
      onToggleSider={toggleCollapsed}
      helpStorageKey={`help:${title}`}
      helpContent={<div>{desc}</div>}
    >
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={<span style={{ color: 'rgba(9,25,64,.5)' }}>{title}模块建设中</span>}
        style={{ marginTop: 80 }}
      />
    </PageContainer>
  );
}

/* ======================= 路由表 ======================= */
export const router = createHashRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/pipeline" replace /> },
      { path: 'pipeline', element: <PipelineRoute /> },
      { path: 'repo-pipeline', element: <RepoPipelineRoute /> },
      { path: 'repo-pipeline-variants', element: (
        <Lazy>
          <RepoPipelineModeSwitchVariants />
        </Lazy>
      ) },
      { path: 'pipe-ai', element: <PipeAiRoute /> },
      {
        path: 'approval',
        element: (
          <Lazy>
            <ApprovalTodoPage />
          </Lazy>
        ),
      },
      {
        path: 'report',
        element: (
          <PlaceholderRoute
            title="数据报表"
            desc="流水线执行成功率、耗时分布、失败原因 TOP N 等统计视图。"
          />
        ),
      },
      { path: 'space-settings', element: <SpaceSettingsRoute /> },
      { path: 'settings', element: <SettingsRoute /> },
      { path: '*', element: <Result status="404" title="页面不存在" subTitle="请检查地址是否正确" /> },
    ],
  },
]);
