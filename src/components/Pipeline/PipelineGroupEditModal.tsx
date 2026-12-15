import { useState } from 'react';
import { Modal, message } from 'antd';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import { PipeTitle } from '../Shared/PipeDrawer';
import {
  PipelineGroupBasicFields,
  type GroupBasicInfoValue,
} from './PipelineGroupBasicFields';
import type { PipelineGroupTreeNode } from '../../data/mockPipelineGroups';
import type { SecurityLevel } from '../../utils/securityClassification';
import '../../styles/pipeline.css';

export interface PipelineGroupEditPayload {
  name: string;
  classification: SecurityLevel;
  retentionYears?: number;
  description?: string;
}

interface PipelineGroupEditModalProps {
  open: boolean;
  /** 编辑态的分组节点 */
  node?: PipelineGroupTreeNode;
  /** 父分组：用于密级约束提示（子分组不可高于父组） */
  parentNode?: PipelineGroupTreeNode;
  onSave: (payload: PipelineGroupEditPayload) => void;
  onClose: () => void;
}

/**
 * 编辑分组弹窗（定稿 2026-12-15：编辑态回到 520 标准表单弹窗）。
 *
 * 为什么是弹窗而不是抽屉（判定树见 Shared/pipeContainers.ts）：
 *   编辑态只有名称 / 密级 / 保密期限 / 描述四个字段，一屏装得下、无二次跳转，
 *   命中「编辑：字段 ≤ 一屏 → 弹窗」；授权名单不在编辑态出现（由「权限管理」抽屉承接），
 *   所以那条「表单里带明细表 → 720 抽屉」的规则在这里不成立。
 *   与主机分组编辑（HostGroupEditModal）同为 520 档，两处分组编辑形态一致。
 *
 * 新建分组的授权三区留在抽屉（PipelineGroupCreateDrawer）：新建时就地授权会带出
 * 成员明细表、字段超一屏，两个态的承载能力本就不同 —— 这不是同一件事的两种外观。
 *
 * 字段版式来自 PipelineGroupBasicFields，与新建抽屉共用一份，避免同一个密级下拉
 * 在两处长出两套禁用口径。
 */
export function PipelineGroupEditModal({
  open,
  node,
  parentNode,
  onSave,
  onClose,
}: PipelineGroupEditModalProps) {
  const [value, setValue] = useState<GroupBasicInfoValue>({
    name: node?.name ?? '',
    classification:
      node?.securityClassification ?? parentNode?.securityClassification ?? 'feimi',
    retentionYears: node?.retentionYears,
    description: node?.description ?? '',
  });

  const handleSave = () => {
    if (!value.name.trim()) {
      message.warning('请输入分组名称');
      return;
    }
    onSave({
      name: value.name.trim(),
      classification: value.classification,
      retentionYears: value.retentionYears,
      description: value.description,
    });
  };

  return (
    <Modal
      open={open}
      centered
      title={<PipeTitle title="编辑分组" suffix={node?.name} />}
      width={MODAL_WIDTH.form}
      /* 按钮文案写动作名（「保存」而不是「确定」），取消在左、主操作在右（antd 默认） */
      okText="保存"
      cancelText="取消"
      destroyOnHidden
      onCancel={onClose}
      onOk={handleSave}
    >
      <PipelineGroupBasicFields
        value={value}
        onChange={(patch) => setValue((prev) => ({ ...prev, ...patch }))}
        parentName={parentNode?.name}
        parentCeiling={parentNode?.securityClassification}
      />
    </Modal>
  );
}
