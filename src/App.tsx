import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { PipeAppLayout } from './components/PipeApp/PipeAppLayout';
import './styles/global.css';

const theme = {
  token: {
    colorPrimary: '#1890ff',
    borderRadius: 2,
    fontFamily:
      "'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    colorText: 'rgba(0, 0, 0, 0.88)',
    colorTextSecondary: 'rgba(0, 0, 0, 0.45)',
    colorBorder: '#f0f0f0',
    colorBgContainer: '#ffffff',
  },
};

export default function App() {
  return (
    <ConfigProvider locale={zhCN} theme={theme}>
      <PipeAppLayout />
    </ConfigProvider>
  );
}
