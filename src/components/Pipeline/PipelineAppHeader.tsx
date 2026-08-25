import {
  BellOutlined,
  HomeOutlined,
  QuestionCircleOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { Avatar, Breadcrumb } from 'antd';
import type { PipelineNavKey } from './PipelinePrimaryNav';

const BREADCRUMB_LABELS: Record<PipelineNavKey, string> = {
  pipeline: '流水线 Pipe',
  'pipe-ai': 'Pipe AI',
  'ai-fix': 'Pipe AI · 智能修复',
  approval: '审批待办',
  report: '数据报表',
  'space-settings': '空间设置',
  settings: '产品配置',
};

interface PipelineAppHeaderProps {
  activeNav?: PipelineNavKey;
}

export function PipelineAppHeader({ activeNav = 'pipeline' }: PipelineAppHeaderProps) {
  return (
    <header className="pipeline-app__header">
      <div className="pipeline-app__header-left">
        <div className="pipeline-app__logo">
          <span className="pipeline-app__logo-icon">G</span>
          <span className="pipeline-app__logo-text">Gitee</span>
        </div>
        <Breadcrumb
          className="pipeline-app__breadcrumb"
          separator={<RightOutlined style={{ fontSize: 10 }} />}
          items={[
            { title: <><HomeOutlined /> 首页</> },
            { title: BREADCRUMB_LABELS[activeNav] },
          ]}
        />
      </div>
      <div className="pipeline-app__header-right">
        <QuestionCircleOutlined className="pipeline-app__header-icon" />
        <BellOutlined className="pipeline-app__header-icon" />
        <div className="pipeline-app__user">
          <Avatar size={28} style={{ background: '#87d068' }}>超</Avatar>
          <span className="pipeline-app__user-name">超管(osc-admin)</span>
        </div>
      </div>
    </header>
  );
}
