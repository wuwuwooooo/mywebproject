import { createContext, useContext } from 'react';

/**
 * 侧栏折叠状态全局共享。
 * 折叠状态在 AppLayout 里持久化到 localStorage，PageContainer 通过 useSider() 取用，
 * 这样内容区的折叠钮和侧栏保持联动。
 */
export const SiderContext = createContext<{
  collapsed: boolean;
  toggleCollapsed: () => void;
}>({
  collapsed: false,
  toggleCollapsed: () => {},
});

export const useSider = () => useContext(SiderContext);
