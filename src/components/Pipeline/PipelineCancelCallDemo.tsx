import { useState } from 'react';
import { Alert, Button, Card, Space, Tag, Typography } from 'antd';
import { LoadingOutlined, StopOutlined } from '@ant-design/icons';

const EXTERNAL_TASK_ID = 'TP-20260902-8f3a2c';

type JobStatus = 'running' | 'cancelled';

const INITIAL_LOGS = [
  `[INFO] 触发测试平台任务 externalTaskId=${EXTERNAL_TASK_ID}`,
  '[INFO] 轮询任务状态：RUNNING …',
];

export function PipelineCancelCallDemo() {
  const [jobStatus, setJobStatus] = useState<JobStatus>('running');
  const [logLines, setLogLines] = useState<string[]>(INITIAL_LOGS);

  const pushLog = (line: string) => setLogLines((prev) => [...prev, line]);

  const runCancel = (mode: 'success' | 'fail') => {
    // ① 流水线任务立即进入取消状态（不等接口调用执行完）
    setJobStatus('cancelled');
    setLogLines([...INITIAL_LOGS, '=== 取消调用 ===']);
    pushLog('[取消] 用户取消运行，流水线任务立即进入「已取消」状态');
    pushLog('[取消调用] 开始异步发起插件「取消调用」HTTP 请求');

    // ② 读取 RunContext
    window.setTimeout(() => {
      pushLog(`[取消调用] 读取 RunContext.externalTaskId = ${EXTERNAL_TASK_ID}`);
      window.setTimeout(() => {
        // ③ 发起取消调用请求
        pushLog(
          `[取消调用] 发起请求：POST /tasks/${EXTERNAL_TASK_ID}/abort -H "Authorization: Bearer ***"`,
        );
        window.setTimeout(() => {
          if (mode === 'fail') {
            pushLog('[取消调用] 请求超时/调用失败（15s）');
            pushLog('=== 结论：外部通知失败，测试平台任务可能仍在运行，请人工确认 ===');
          } else {
            pushLog(`[取消调用] 响应：200 OK，测试平台已停止任务 ${EXTERNAL_TASK_ID}`);
            pushLog('=== 结论：已成功通知测试平台停止任务（取消成功）===');
          }
        }, 1500);
      }, 900);
    }, 600);
  };

  const resetDemo = () => {
    setJobStatus('running');
    setLogLines(INITIAL_LOGS);
  };

  const statusTag =
    jobStatus === 'running' ? (
      <Tag icon={<LoadingOutlined spin />} color="processing">
        运行中
      </Tag>
    ) : (
      <Tag icon={<StopOutlined />} color="default">
        已取消
      </Tag>
    );

  return (
    <div
      style={{
        border: '1px solid var(--pipe-border)',
        borderRadius: 2,
        padding: 16,
        background: '#fff',
      }}
    >
      <Typography.Title level={5} style={{ marginTop: 0, marginBottom: 12 }}>
        运行中的自动化测试步骤（取消即触发取消调用）
      </Typography.Title>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Card size="small" title="运行状态" style={{ flex: 1, minWidth: 240 }}>
          <div style={{ marginBottom: 8 }}>
            <strong>自动化测试</strong> <Tag>AUTO_TEST@v1.0.0</Tag>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {statusTag}
          </div>
          <div style={{ color: 'var(--pipe-text-tertiary)', fontSize: 12, marginTop: 8 }}>
            点击取消后，流水线任务立即变为「已取消」，取消调用（HTTP 请求）在后台异步发起。
          </div>
        </Card>

        <Card size="small" title="取消动作" style={{ flex: 1, minWidth: 240 }}>
          <Space direction="vertical" style={{ width: '100%' }}>
            <Button
              danger
              type="primary"
              icon={<StopOutlined />}
              block
              disabled={jobStatus !== 'running'}
              onClick={() => runCancel('success')}
            >
              取消运行（通知测试平台）
            </Button>
            <Button block disabled={jobStatus !== 'running'} onClick={() => runCancel('fail')}>
              演示：外部通知失败
            </Button>
            <Button block disabled={jobStatus === 'running'} onClick={resetDemo}>
              重置演示
            </Button>
          </Space>
        </Card>
      </div>

      <div style={{ marginTop: 16 }}>
        <div className="pipeline-devtool__log-viewer" style={{ maxHeight: 300, overflow: 'auto' }}>
          {logLines.map((line, i) => {
            const isTitle = line.startsWith('===');
            const isOk = line.startsWith('=== 结论：已成功');
            const isErr = line.includes('失败') || line.includes('ERROR');
            const color = isTitle
              ? '#58a6ff'
              : isOk
                ? '#3fb950'
                : isErr
                  ? '#f85149'
                  : undefined;
            return (
              <div
                key={i}
                className={`pipeline-devtool__log-line${isErr ? ' pipeline-devtool__log-line--error' : ''}`}
              >
                <span className="pipeline-devtool__log-num">{i + 1}</span>
                <span
                  className="pipeline-devtool__log-text"
                  style={{ color, fontWeight: isTitle ? 600 : 400 }}
                >
                  {line}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <Alert
        style={{ marginTop: 12 }}
        type="info"
        showIcon
        message="取消后流水线任务立即进入「已取消」状态；开启了「取消调用」的插件，其日志中会增加一个「取消调用」步骤，展示请求日志与最终结论（是否成功取消对方平台）。"
      />
    </div>
  );
}
