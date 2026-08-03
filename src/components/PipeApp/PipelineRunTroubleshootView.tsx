import { Button } from 'antd';
import { CloseCircleOutlined, ExportOutlined } from '@ant-design/icons';
import type { PipelineRunResult } from '../../utils/aiPipelineRunSimulator';
import type { AiTroubleshootAnalysis } from '../../utils/aiPipelineRunTroubleshooter';
import { AiTroubleshootAnalysisView } from '../Troubleshoot/AiTroubleshootAnalysisView';
import '../../styles/troubleshoot.css';

interface PipelineRunTroubleshootViewProps {
  result: PipelineRunResult;
  report: AiTroubleshootAnalysis;
}

export function PipelineRunTroubleshootView({ result, report }: PipelineRunTroubleshootViewProps) {
  return (
    <div className="pipe-ai-run__result pipe-ai-run__result--failure">
      <div className="pipe-ai-run__result-head">
        <CloseCircleOutlined className="pipe-ai-run__result-icon pipe-ai-run__result-icon--failure" />
        <div>
          <div className="pipe-ai-run__result-title">运行失败 · #{result.runNumber}</div>
          <div className="pipe-ai-run__result-sub">失败位置：{report.failedLocation}</div>
        </div>
      </div>

      <AiTroubleshootAnalysisView analysis={report} variant="chat" />

      <Button type="link" href={result.runDetailUrl} target="_blank" className="pipe-ai-run__detail-link">
        查看运行详情（点击可打开新页面跳转至本次执行的构建详情页） <ExportOutlined />
      </Button>
    </div>
  );
}
