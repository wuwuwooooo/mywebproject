import { useMemo, useState } from 'react';
import { Button, message } from 'antd';
import { PipeDrawer, PipeTitle } from '../Shared/PipeDrawer';
import { CURRENT_USER } from '../../data/mockCurrentUser';
import type { PipelineGroupTreeNode } from '../../data/mockPipelineGroups';
import {
  MOCK_SPACE_PERMISSION_MEMBERS,
  resolveEffectiveMembers,
  type PipelineGroupPermissionConfig,
} from '../../data/mockPipelineGroupPermissions';
import {
  GroupPermissionEditor,
  configFromPermissionDraft,
  draftFromPermissionConfig,
  type GroupPermissionDraft,
} from './GroupPermissionEditor';
import {
  PipelineGroupBasicFields,
  type GroupBasicInfoValue,
} from './PipelineGroupBasicFields';
import '../../styles/pipeline.css';

interface PipelineGroupCreatePayload {
  name: string;
  /** 新建态下携带的权限配置 */
  permission: PipelineGroupPermissionConfig;
}

interface PipelineGroupCreateDrawerProps {
  open: boolean;
  /** 新建子分组时的父分组；新建顶层分组时不传 */
  parentNode?: PipelineGroupTreeNode;
  /** 分组权限配置表：用来解析「继承上级授权」的继承来源 */
  configs: Record<string, PipelineGroupPermissionConfig>;
  onSave: (payload: PipelineGroupCreatePayload) => void;
  onClose: () => void;
}

/**
 * 新建分组抽屉（配置抽屉 720）。承担两个意图：**新建子分组**（传父分组）与
 * **新建顶层分组**（不传）—— 标题、副信息、成功提示都按有无父分组分流。
 *
 * 为什么新建用抽屉、编辑用弹窗（判定树见 Shared/pipeContainers.ts）：
 *   新建支持就地授权，表单里多了「拥有者 + 授权模式 + 授权名单（成员明细表）」，
 *   字段明显超一屏，520 弹窗只能靠内容滚动、授权名单还会被压成两行一条的简易列表；
 *   编辑态只有四个基本字段、不出现授权名单，一屏可容纳，用弹窗更短。
 *   两个态的承载能力不同，所以不强行统一外观。
 *
 * 版式：基本信息（名称 / 密级 / 保密期限 / 描述）+ 授权三区，两段共用一套 block 版式；
 * 行动按钮固定在抽屉底部（正文滚动、按钮不动）。
 */
export function PipelineGroupCreateDrawer({
  open,
  parentNode,
  configs,
  onSave,
  onClose,
}: PipelineGroupCreateDrawerProps) {
  const initialClassification = parentNode?.securityClassification ?? 'feimi';

  const [basic, setBasic] = useState<GroupBasicInfoValue>({
    name: '',
    classification: initialClassification,
    retentionYears: undefined,
    description: '',
  });

  const [draft, setDraft] = useState<GroupPermissionDraft>(() =>
    draftFromPermissionConfig(undefined, CURRENT_USER.id),
  );

  const inheritance = useMemo(() => {
    if (parentNode) {
      return {
        members: resolveEffectiveMembers(parentNode.id, configs),
        sourceLabel: `父级分组「${parentNode.name}」`,
      };
    }
    return { members: MOCK_SPACE_PERMISSION_MEMBERS, sourceLabel: '空间成员权限' };
  }, [parentNode, configs]);

  const handleSave = () => {
    if (!basic.name.trim()) {
      message.warning('请输入分组名称');
      return;
    }
    if (!draft.ownerId) {
      message.warning('请选择分组拥有者');
      return;
    }
    onSave({
      name: basic.name.trim(),
      permission: configFromPermissionDraft(draft),
    });
  };

  return (
    <PipeDrawer
      open={open}
      onClose={onClose}
      title={
        /* 标题跟着入口走：从 ⋯「新建子分组」进来就写「新建子分组」，
           从「全部流水线」行尾「+」进来才是「新建分组」（顶层）——
           同一个抽屉承担两个意图时，标题必须说清这一次到底在做什么。 */
        <PipeTitle
          title={parentNode ? '新建子分组' : '新建分组'}
          suffix={
            parentNode ? `父分组：${parentNode.name}` : '顶层分组'
          }
        />
      }
      tier="config"
      /* 新建录入类：不响应蒙层点击关闭，防丢已填的分组信息与授权 */
      form
      destroyOnHidden
      footer={
        <div className="group-permission__footer">
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" onClick={handleSave}>
            保存
          </Button>
        </div>
      }
    >
      <div className="pipe-group-create">
        <div className="group-permission__block">
          <div className="group-permission__block-title">
            <span className="group-permission__block-bar" />
            <span>基本信息</span>
          </div>
          <PipelineGroupBasicFields
            value={basic}
            onChange={(patch) => setBasic((prev) => ({ ...prev, ...patch }))}
            parentName={parentNode?.name}
            parentCeiling={parentNode?.securityClassification}
          />
        </div>

        <GroupPermissionEditor
          value={draft}
          onChange={setDraft}
          inheritedMembers={inheritance.members}
          sourceLabel={inheritance.sourceLabel}
          selfLabel="本分组"
          ownerHint="每个分组只有一个拥有者，恒为管理员"
          modeHintExtra="保存后可在「权限管理」里继续调整。"
        />
      </div>
    </PipeDrawer>
  );
}
