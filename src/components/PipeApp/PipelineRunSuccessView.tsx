import { Button } from 'antd';
import {
  CheckCircleOutlined,
  ExportOutlined,
  FileTextOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import type { PipelineRunResult } from '../../utils/aiPipelineRunSimulator';

interface PipelineRunSuccessViewProps {
  result: PipelineRunResult;
}

export function PipelineRunSuccessView({ result }: PipelineRunSuccessViewProps) {
  return (
    <div className="pipe-ai-run__result pipe-ai-run__result--success">
      <div className="pipe-ai-run__result-head">
        <CheckCircleOutlined className="pipe-ai-run__result-icon pipe-ai-run__result-icon--success" />
        <div>
          <div className="pipe-ai-run__result-title">
            运行成功 · #{result.runNumber}
          </div>
          <div className="pipe-ai-run__result-sub">
            {result.pipelineName} · 耗时 {result.duration} · {result.triggeredAt}
          </div>
        </div>
      </div>

      <div className="pipe-ai-run__result-section">
        <div className="pipe-ai-run__result-section-title">
          <ExportOutlined /> 构建产物
        </div>
        {result.artifacts.length > 0 ? (
          <ul className="pipe-ai-run__link-list">
            {result.artifacts.map((item) => (
              <li key={item.url}>
                <a href={item.url} target="_blank" rel="noreferrer">
                  <LinkOutlined /> {item.name}
                  {item.size ? ` (${item.size})` : ''}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pipe-ai-run__result-empty">本次无制品产出</p>
        )}
      </div>

      {result.reports.length > 0 && (
        <div className="pipe-ai-run__result-section">
          <div className="pipe-ai-run__result-section-title">
            <FileTextOutlined /> 测试 / 报告
          </div>
          <ul className="pipe-ai-run__link-list">
            {result.reports.map((item) => (
              <li key={item.url}>
                <a href={item.url} target="_blank" rel="noreferrer">
                  <LinkOutlined /> {item.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Button type="link" href={result.runDetailUrl} target="_blank" className="pipe-ai-run__detail-link">
        查看运行详情（点击可打开新页面跳转至本次执行的构建详情页） <ExportOutlined />
      </Button>
    </div>
  );
}
