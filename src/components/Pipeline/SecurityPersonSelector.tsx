import { useMemo, useState } from 'react';
import { Alert, Avatar, Checkbox, Input } from 'antd';
import { SearchOutlined, UserOutlined } from '@ant-design/icons';
import {
  SECURITY_LEVEL_LABELS,
  PERSON_SECURITY_LEVEL_LABELS,
  getPersonLevelsStrictlyHigherThanPipeline,
  isPersonStrictlyHigherThanPipeline,
  type SecurityLevel,
} from '../../utils/securityClassification';
import { SecurityTag } from '../Shared/SecurityTag';
import type { ApprovalCandidate } from '../../data/mockApprovalCandidates';

interface SecurityPersonSelectorProps {
  pipelineClassification: SecurityLevel;
  candidates: ApprovalCandidate[];
  value: string[];
  onChange: (ids: string[]) => void;
}

/**
 * 0904迭代：带密级过滤的人员选择器
 * 用于人工卡位 / 本地文件上传插件配置审批人
 *
 * 双密级体系：
 * - 流水线密级：绝密/机密/秘密/内部/非密
 * - 人员密级：核心/重要/一般/内部/非密
 * 通过 rank 跨体系比较，人员密级需严格高于流水线密级方可选择
 */
export function SecurityPersonSelector({
  pipelineClassification,
  candidates,
  value,
  onChange,
}: SecurityPersonSelectorProps) {
  const [search, setSearch] = useState('');

  const availablePersonLevels = useMemo(
    () => getPersonLevelsStrictlyHigherThanPipeline(pipelineClassification),
    [pipelineClassification],
  );

  const availableLevelLabels = availablePersonLevels
    .map((l) => PERSON_SECURITY_LEVEL_LABELS[l])
    .join('/');

  const filteredCandidates = useMemo(() => {
    if (!search.trim()) return candidates;
    const q = search.trim().toLowerCase();
    return candidates.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q),
    );
  }, [candidates, search]);

  const selectableCount = candidates.filter((c) =>
    isPersonStrictlyHigherThanPipeline(c.securityLevel, pipelineClassification),
  ).length;

  const handleToggle = (candidateId: string, disabled: boolean) => {
    if (disabled) return;
    if (value.includes(candidateId)) {
      onChange(value.filter((id) => id !== candidateId));
    } else {
      onChange([...value, candidateId]);
    }
  };

  // 当流水线密级为"非密"时，所有人员均可选
  const allSelectable = pipelineClassification === 'feimi';

  return (
    <div className="security-person-selector">
      {/* 蓝色信息栏：流水线密级上下文 */}
      <Alert
        type="info"
        showIcon
        message={
          allSelectable
            ? '当前流水线密级：非密。所有人员均可选。'
            : `当前流水线密级：${SECURITY_LEVEL_LABELS[pipelineClassification]}。执行人员密级需严格高于流水线密级（${availableLevelLabels}）方可选择。`
        }
        className="security-person-selector__context-bar"
      />

      {/* 黄色过滤提示横幅 */}
      {!allSelectable && (
        <Alert
          type="warning"
          showIcon
          message={
            <span>
              候选人已按流水线密级过滤，仅人员密级高于流水线（
              {availablePersonLevels.map((l) => (
                <SecurityTag key={l} personLevel={l} style={{ margin: '0 2px', height: 18, fontSize: 11 }} />
              ))}
              ）的可选。
            </span>
          }
          className="security-person-selector__filter-notice"
        />
      )}

      {/* 搜索框 + 统计 */}
      <div className="security-person-selector__header">
        <span className="security-person-selector__count">
          {selectableCount} / {candidates.length} 可选
        </span>
        <Input
          size="small"
          placeholder="搜索姓名、部门"
          prefix={<SearchOutlined />}
          allowClear
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 200 }}
        />
      </div>

      {/* 候选人列表 */}
      <div className="security-person-selector__list">
        {filteredCandidates.map((candidate) => {
          const disabled = !allSelectable && !isPersonStrictlyHigherThanPipeline(candidate.securityLevel, pipelineClassification);
          const selected = value.includes(candidate.id);

          return (
            <div
              key={candidate.id}
              className={`security-person-selector__item${selected ? ' security-person-selector__item--selected' : ''}${disabled ? ' security-person-selector__item--disabled' : ''}`}
              onClick={() => handleToggle(candidate.id, disabled)}
            >
              <Checkbox checked={selected} disabled={disabled} />
              <Avatar size={32} icon={<UserOutlined />} className="security-person-selector__avatar" />
              <div className="security-person-selector__info">
                <div className="security-person-selector__name">
                  {candidate.name}
                  <SecurityTag personLevel={candidate.securityLevel} style={{ marginLeft: 6, height: 18, fontSize: 11 }} />
                </div>
                <div className="security-person-selector__dept">
                  {candidate.department} · {candidate.email}
                </div>
              </div>
              {disabled && (
                <span className="security-person-selector__insufficient">密级不足</span>
              )}
              {!disabled && candidate.online && (
                <span className="security-person-selector__online">在线</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
