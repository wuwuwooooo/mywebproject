import { App as AntdApp, ConfigProvider } from 'antd';
import type { ThemeConfig } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import './styles/global.css';

// 不设 locale 的话分页器会显示 "1-20 of 60" 英文
dayjs.locale('zh-cn');

/**
 * 家族主题（值取自 SCA/SCM 实测代码，勿随手改）。
 *
 * ★ colorLink 必须显式设置：antd 的链接默认是蓝色 #1677ff，**不跟随 colorPrimary**。
 *   只设 colorPrimary 会导致链接与主色割裂——这是家族第一号坑。
 */
export const theme: ThemeConfig = {
  token: {
    colorPrimary: '#6049e7',
    colorLink: '#6049e7',
    colorLinkHover: '#7d68ea',
    colorLinkActive: '#4a35c4',
    colorSuccess: '#00875a',
    colorWarning: '#ffab00',
    colorError: '#FF5630',
    colorInfo: '#6049e7',
    borderRadius: 8,
    colorBgLayout: '#f9fafd',
    colorBgContainer: '#ffffff',
    // 文字四级灰阶：正文 → 次要 → 辅助 → 占位
    colorText: '#1e2a3d',
    colorTextSecondary: '#4d545e',
    colorTextTertiary: '#5a5b70',
    colorTextQuaternary: '#848c9f',
    colorBorder: '#e9eaec',
    colorBorderSecondary: '#ecedf0',
    fontFamily:
      "'PingFang SC', -apple-system, BlinkMacSystemFont, 'Microsoft YaHei', 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    fontSize: 14,
    controlHeight: 32,
  },
  components: {
    // 注：实际表头色由 global.css 的 .ant-table-thead 覆写为 #f8f8f8，此处与基准工程保持一致
    Table: {
      headerBg: '#eaedf1',
      headerColor: '#848c9f',
      headerSplitColor: '#e9eaec',
      rowHoverBg: '#f5f5f8',
      borderColor: '#e9eaec',
      cellPaddingBlock: 12,
      cellPaddingInline: 8,
    },
    Card: { paddingLG: 16 },
    Menu: {
      itemBg: 'transparent',
      itemColor: '#646464',
      itemHoverColor: '#202020',
      itemHoverBg: 'rgba(0,0,0,0.06)',
      itemSelectedColor: '#202020',
      itemSelectedBg: 'rgba(0,0,0,0.06)',
      iconSize: 16,
    },
    Button: { borderRadius: 8 },
    Input: { borderRadius: 8 },
    Select: { borderRadius: 8 },
    Modal: { titleFontSize: 16, headerBg: '#ffffff' },
  },
};

export default function App() {
  return (
    <ConfigProvider locale={zhCN} theme={theme}>
      {/* AntdApp 提供 message/notification/modal 的 context，使其吃到主题 */}
      <AntdApp>
        <RouterProvider router={router} />
      </AntdApp>
    </ConfigProvider>
  );
}
