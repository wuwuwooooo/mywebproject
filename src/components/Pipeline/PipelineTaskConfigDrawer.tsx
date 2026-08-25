import { useState } from 'react';
import { Drawer, Input, Radio } from 'antd';
import type { SecurityLevel } from '../../utils/securityClassification';
import { SecurityPersonSelector } from './SecurityPersonSelector';
import { MOCK_APPROVAL_CANDIDATES } from '../../data/mockApprovalCandidates';

interface PipelineTaskConfigDrawerProps {
  open: boolean;
  taskName: string;
  pipelineClassification: SecurityLevel;
  onClose: () => void;
}

/**
 * 0904迭代：流水线任务配置抽屉
 * 用于人工卡位插件配置审批人（含密级过滤）
 */
export function PipelineTaskConfigDrawer({
  open,
  taskName,
  pipelineClassification,
  onClose,
}: PipelineTaskConfigDrawerProps) {
  const [approvalMethod, setApprovalMethod] = useState<'all' | 'any'>('any');
  const [selectedPersons, setSelectedPersons] = useState<string[]>([]);
  const [promptText, setPromptText] = useState('');

  return (
    <Drawer
      title={`任务配置 — ${taskName}`}
      placement="right"
      width={480}
      open={open}
      onClose={onClose}
      destroyOnClose
    >
      {/* 基本信息 */}
      <div className="task-config__section">
        <h4 className="task-config__section-title">基本信息</h4>
        <div className="task-config__field">
          <label className="task-config__label">任务名称</label>
          <Input value={taskName} disabled />
        </div>
        <div className="task-config__field">
          <label className="task-config__label">插件类型</label>
          <span className="task-config__value">人工卡位</span>
        </div>
      </div>

      {/* 任务配置 */}
      <div className="task-config__section">
        <h4 className="task-config__section-title">任务配置</h4>

        <div className="task-config__field">
          <label className="task-config__label">审批方式</label>
          <Radio.Group
            value={approvalMethod}
            onChange={(e) => setApprovalMethod(e.target.value)}
          >
            <Radio value="all">合签（全部通过）</Radio>
            <Radio value="any">或签（任一通过）</Radio>
          </Radio.Group>
        </div>

        {/* 0904迭代：带密级过滤的审批人选择 */}
        <div className="task-config__field">
          <label className="task-config__label">
            审批人
            <span className="task-config__hint">0904 新增密级过滤</span>
          </label>
          <SecurityPersonSelector
            pipelineClassification={pipelineClassification}
            candidates={MOCK_APPROVAL_CANDIDATES}
            value={selectedPersons}
            onChange={setSelectedPersons}
          />
        </div>

        <div className="task-config__field">
          <label className="task-config__label">人工卡点提示</label>
          <Input.TextArea
            rows={3}
            placeholder="选填，配置后会展示在卡位等待页中"
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
          />
        </div>
      </div>
    </Drawer>
  );
}
