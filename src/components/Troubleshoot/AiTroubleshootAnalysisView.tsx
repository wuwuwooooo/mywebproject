import { useState } from 'react';
import { Button, message } from 'antd';
import { CopyOutlined, RobotOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import type { AiTroubleshootAnalysis } from '../../utils/aiPipelineRunTroubleshooter';
import { renderSimpleMarkdown } from '../../utils/simpleMarkdown';

interface AiTroubleshootAnalysisViewProps {
  analysis: AiTroubleshootAnalysis;
  /** chat：会话内失败结论，不展示置信度 */
  variant?: 'full' | 'chat';
}

function CopyablePre({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      message.success('已复制到剪贴板');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      message.error('复制失败');
    }
  };

  return (
    <div className="ai-troubleshoot__code-wrap">
      <pre className="ai-troubleshoot__code">
        <code>{code}</code>
      </pre>
      <Button
        size="small"
        type="text"
        className="ai-troubleshoot__copy-btn"
        icon={<CopyOutlined />}
        onClick={() => void handleCopy()}
      >
        {copied ? '已复制' : '复制'}
      </Button>
    </div>
  );
}

function MarkdownBlock({ markdown }: { markdown: string }) {
  const parts = markdown.split(/(```[\s\S]*?```)/g);
  return (
    <div className="ai-troubleshoot__markdown">
      {parts.map((part, index) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const code = part.replace(/^```\w*\n?/, '').replace(/```$/, '');
          return <CopyablePre key={index} code={code.trim()} />;
        }
        return <div key={index}>{renderSimpleMarkdown(part)}</div>;
      })}
    </div>
  );
}

export function AiTroubleshootAnalysisView({
  analysis,
  variant = 'full',
}: AiTroubleshootAnalysisViewProps) {
  return (
    <div className="ai-troubleshoot">
      <div className="ai-troubleshoot__head">
        <RobotOutlined className="ai-troubleshoot__head-icon" />
        <span className="ai-troubleshoot__head-title">AI 智能排错分析</span>
      </div>

      <div className="ai-troubleshoot__meta">
        {variant === 'full' && (
          <span className="ai-troubleshoot__confidence">{analysis.confidenceScore}% 置信度</span>
        )}
        {analysis.verifiedBySme && (
          <span className="ai-troubleshoot__sme-badge">
            <SafetyCertificateOutlined /> 专家认证
          </span>
        )}
        {variant === 'full' && (
          <span className="ai-troubleshoot__scenario-tag">{analysis.scenarioLabel}</span>
        )}
      </div>

      <p className="ai-troubleshoot__intro">{analysis.intro}</p>

      <div className="ai-troubleshoot__section">
        <div className="ai-troubleshoot__section-title">💡 一句话诊断</div>
        <blockquote className="ai-troubleshoot__quote">{analysis.oneLineDiagnosis}</blockquote>
        {analysis.goodNews && (
          <blockquote className="ai-troubleshoot__quote ai-troubleshoot__quote--muted">
            {analysis.goodNews}
          </blockquote>
        )}
      </div>

      <div className="ai-troubleshoot__section">
        <div className="ai-troubleshoot__section-title">🔬 根本原因</div>
        <MarkdownBlock markdown={analysis.rootCause} />
      </div>

      {analysis.evidenceLogs.length > 0 && (
        <div className="ai-troubleshoot__section">
          <div className="ai-troubleshoot__section-title">决策证据</div>
          <ul className="ai-troubleshoot__evidence-list">
            {analysis.evidenceLogs.map((item) => (
              <li key={item.label}>
                <span className="ai-troubleshoot__evidence-label">{item.label}</span>
                <pre className="ai-troubleshoot__evidence-log">{item.content}</pre>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="ai-troubleshoot__section">
        <div className="ai-troubleshoot__section-title">🔧 修复行动指南</div>
        <MarkdownBlock markdown={analysis.fixGuide} />
      </div>

      {analysis.quickVerify && (
        <div className="ai-troubleshoot__section">
          <div className="ai-troubleshoot__section-title">快速验证技巧</div>
          <MarkdownBlock markdown={analysis.quickVerify} />
        </div>
      )}

      {analysis.errorQuickRef && analysis.errorQuickRef.length > 0 && (
        <div className="ai-troubleshoot__section">
          <div className="ai-troubleshoot__section-title">常见错误场景速查</div>
          <div className="ai-troubleshoot__table-wrap">
            <table className="ai-troubleshoot__table">
              <thead>
                <tr>
                  <th>错误关键字</th>
                  <th>一句话诊断</th>
                  <th>优先排查项</th>
                </tr>
              </thead>
              <tbody>
                {analysis.errorQuickRef.map((row) => (
                  <tr key={row.keyword}>
                    <td>
                      <code>{row.keyword}</code>
                    </td>
                    <td>{row.diagnosis}</td>
                    <td>{row.checkItems}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
