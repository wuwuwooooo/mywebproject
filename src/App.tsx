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
 * 主题 = 私有化全家桶配色（Gitee Design 私有云设计系统）。
 *
 * 口径来源：v7.0 统一 UI 设计「二、色彩：pipe 用私有化全家桶配色，go 用公有云红色配色」
 *   + https://osc.gitee.work/_design-system/?view=tokens 导出的 tokens.json（2026-12-15 取数）。
 * 值一律照 token 抄，不要在这里自造中间色。key 对照见下方注释。
 *
 * ★ colorLink 必须显式设置：antd 的链接默认是蓝色 #1677ff，**不跟随 colorPrimary**。
 *   只设 colorPrimary 会导致链接与主色割裂——这是家族第一号坑。私有化口径 link 与 primary 同值。
 */
export const theme: ThemeConfig = {
  token: {
    // --color-background-blue-default / --color-text-link
    colorPrimary: '#0C62FF',
    colorLink: '#0C62FF',
    colorLinkHover: '#3683FF', // --color-text-link-hover
    colorLinkActive: '#0045D9', // --color-text-link-pressed
    // --color-feedback-*-default
    colorSuccess: '#09B866',
    colorWarning: '#FFAA0C',
    colorError: '#FF4D0D',
    colorInfo: '#0C62FF',
    // --radius-default 4（表单组件与按钮）；medium 6 留给卡片/弹窗，large 8 常规不用
    borderRadius: 4,
    borderRadiusSM: 2, // --radius-small
    borderRadiusLG: 6, // --radius-medium
    // 表面平面白；底色用 area-subtle，不用渐变或带色相的灰蓝
    colorBgLayout: '#FAFBFB', // --color-background-neutral-area-subtle
    colorBgContainer: '#FFFFFF', // --color-background-white
    // 文字四阶：全部由基色 #091940 叠透明度得出（#091940E6 / B3 / 80 / 4D）
    colorText: 'rgba(9, 25, 64, 0.9)', // --color-text-primary
    colorTextSecondary: 'rgba(9, 25, 64, 0.7)', // --color-text-secondary-bold
    colorTextTertiary: 'rgba(9, 25, 64, 0.5)', // --color-text-secondary-subtle
    colorTextQuaternary: 'rgba(9, 25, 64, 0.3)', // --color-text-placeholder
    // --color-border-default / --color-border-split
    colorBorder: '#DADDE3',
    colorBorderSecondary: '#F1F2F4',
    colorSplit: '#F1F2F4',
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Segoe UI', 'Microsoft YaHei', Roboto, 'Helvetica Neue', Arial, sans-serif",
    // 字号：正文 14；字重只用 400/600（微软雅黑不提供 500，避免 Mac/Win 显示不一致）
    fontSize: 14,
    controlHeight: 32,
  },
  components: {
    // 表头 #F5F6F8 走 area-bold；实际生效以 global.css 的 .ant-table-thead 为准
    Table: {
      headerBg: '#F5F6F8',
      headerColor: 'rgba(9, 25, 64, 0.7)',
      headerSplitColor: '#F1F2F4',
      rowHoverBg: '#09194005', // --color-background-neutral-hover-table
      borderColor: '#F1F2F4',
      cellPaddingBlock: 12,
      cellPaddingInline: 8,
    },
    Card: { paddingLG: 16 },
    Menu: {
      itemBg: 'transparent',
      itemColor: 'rgba(9, 25, 64, 0.7)',
      itemHoverColor: 'rgba(9, 25, 64, 0.9)',
      itemHoverBg: '#0919400F', // --color-background-neutral-hover-navigation
      // 导航选中 = 蓝字 + 蓝底（--color-text-active / --color-background-blue-active）
      itemSelectedColor: '#0C62FF',
      itemSelectedBg: '#E6F3FF',
      iconSize: 16,
    },
    Button: { borderRadius: 4 },
    Input: { borderRadius: 4 },
    Select: { borderRadius: 4 },
    // 弹窗/抽屉标题 16px / 600
    Modal: { titleFontSize: 16, headerBg: '#FFFFFF' },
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
