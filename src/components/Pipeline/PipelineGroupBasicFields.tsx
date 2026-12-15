import { Dropdown, Input, InputNumber, Tooltip } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import { SecurityTag } from '../Shared/SecurityTag';
import {
  ALL_SECURITY_LEVELS,
  isStrictlyHigherThan,
  SECURITY_LEVEL_LABELS,
  type SecurityLevel,
} from '../../utils/securityClassification';

/** 演示用企业密级上限 */
export const ENTERPRISE_CEILING: SecurityLevel = 'jimi';

export interface GroupBasicInfoValue {
  name: string;
  classification: SecurityLevel;
  retentionYears?: number;
  description: string;
}

interface PipelineGroupBasicFieldsProps {
  value: GroupBasicInfoValue;
  onChange: (patch: Partial<GroupBasicInfoValue>) => void;
  /** 上级分组名（顶层分组不传）：用于密级约束提示的措辞 */
  parentName?: string;
  /** 上级分组密级（顶层分组不传）：子分组密级不可高于它 */
  parentCeiling?: SecurityLevel;
}

/**
 * 分组基本信息四字段 —— 新建（抽屉）与编辑（弹窗）共用同一实现。
 *
 * 为什么抽这一层：两个承载容器分开后（新建抽屉 / 编辑弹窗，见 Shared/pipeContainers.ts），
 * 若各自手写一遍「名称 / 密级 / 保密期限 / 描述」，同一个密级下拉会长出两套禁用口径。
 * 分工：**版式与约束留在本组件**，容器只负责外壳（弹窗宽度 / 抽屉宽度 / 行动按钮）。
 *
 * 密级约束口径（两处一致）：不可高于企业密级，子分组不可高于父组密级；
 * 越界档位置灰并说明原因，不在保存时才报错。
 */
export function PipelineGroupBasicFields({
  value,
  onChange,
  parentName,
  parentCeiling,
}: PipelineGroupBasicFieldsProps) {
  const disabledReason = (lvl: SecurityLevel) => {
    if (isStrictlyHigherThan(ENTERPRISE_CEILING, lvl)) {
      return `高于企业密级（${SECURITY_LEVEL_LABELS[ENTERPRISE_CEILING]}）`;
    }
    if (parentCeiling && isStrictlyHigherThan(parentCeiling, lvl)) {
      return `高于父组密级（${SECURITY_LEVEL_LABELS[parentCeiling]}）`;
    }
    return undefined;
  };

  const constraintHint = parentCeiling
    ? `父分组「${parentName ?? ''}」密级为「${SECURITY_LEVEL_LABELS[parentCeiling]}」，企业密级为「${SECURITY_LEVEL_LABELS[ENTERPRISE_CEILING]}」。子分组密级不可高于父组或企业密级。`
    : `企业密级为「${SECURITY_LEVEL_LABELS[ENTERPRISE_CEILING]}」，本分组为根分组，密级不可高于企业密级。`;

  return (
    <div className="group-basic-fields">
      <div className="group-basic-fields__field">
        <label>
          <span className="group-basic-fields__required">*</span>名称
        </label>
        <Input
          value={value.name}
          placeholder="请输入分组名称"
          onChange={(e) => onChange({ name: e.target.value })}
          allowClear
        />
      </div>

      <div className="group-basic-fields__field">
        <label>
          <span className="group-basic-fields__required">*</span>密级
          <Tooltip title={constraintHint}>
            <InfoCircleOutlined className="group-basic-fields__label-tip" />
          </Tooltip>
        </label>
        <Dropdown
          trigger={['click']}
          menu={{
            items: ALL_SECURITY_LEVELS.map((lvl) => {
              const reason = disabledReason(lvl);
              return {
                key: lvl,
                label: reason ? (
                  <span className="group-basic-fields__menu-reason">
                    <SecurityTag level={lvl} />
                    <span className="group-basic-fields__menu-reason-text">{reason}</span>
                  </span>
                ) : (
                  <SecurityTag level={lvl} />
                ),
                disabled: !!reason,
                onClick: () => onChange({ classification: lvl }),
              };
            }),
          }}
        >
          <div className="group-basic-fields__security-trigger">
            <SecurityTag level={value.classification} />
            <svg
              viewBox="326 360 372 280"
              width="6"
              height="6"
              aria-hidden="true"
              className="group-basic-fields__security-caret"
            >
              <path
                d="M669.824 640.064h-315.648a34.112 34.112 0 0 1-28.416-52.992l150.72-226.656a42.688 42.688 0 0 1 71.104 0l150.656 226.688a34.08 34.08 0 0 1-28.416 52.96z"
                fill="currentColor"
              />
            </svg>
          </div>
        </Dropdown>
      </div>

      <div className="group-basic-fields__field">
        <label>保密期限</label>
        <InputNumber
          value={value.retentionYears}
          min={1}
          max={99}
          precision={0}
          placeholder="请填写保密期限"
          onChange={(v) => onChange({ retentionYears: v ?? undefined })}
          suffix="年"
          className="group-basic-fields__years"
          style={{ width: 220 }}
        />
      </div>

      <div className="group-basic-fields__field group-basic-fields__field--last">
        <label>描述</label>
        <Input.TextArea
          value={value.description}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="请输入分组描述"
          autoSize={{ minRows: 4, maxRows: 8 }}
        />
      </div>
    </div>
  );
}
