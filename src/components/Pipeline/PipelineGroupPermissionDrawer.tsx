import { useMemo, useState } from 'react';
import { Button, message } from 'antd';
import {
  findInheritSource,
  formatInheritSourceLabel,
  getGroupNode,
  resolveInheritedMembers,
  resolveEffectiveMembers,
  type PipelineGroupPermissionConfig,
} from '../../data/mockPipelineGroupPermissions';
import {
  GroupPermissionEditor,
  configFromPermissionDraft,
  draftFromPermissionConfig,
  type GroupPermissionDraft,
} from './GroupPermissionEditor';
import '../../styles/pipeline.css';
import { PipeDrawer } from '../Shared/PipeDrawer';

interface PipelineGroupPermissionDrawerProps {
  /** 分组主体；以流水线为主体时传 null */
  groupId: string | null;
  /**
   * 流水线主体（2026-12-11「流水线级也能脱离继承」）：
   * 设了就以这条流水线为被配置对象，它的上级是所在分组的生效名单。
   */
  pipeline?: { id: string; name: string; groupId?: string } | null;
  /** 本主体自己的权限配置（分组主体 = 分组配置；流水线主体 = 流水线配置） */
  configs: Record<string, PipelineGroupPermissionConfig>;
  /** 继承链解析用的分组配置：流水线主体时用来找它所在分组的授权 */
  groupConfigs?: Record<string, PipelineGroupPermissionConfig>;
  onClose: () => void;
  onSave: (subjectId: string, config: PipelineGroupPermissionConfig) => void;
}

/**
 * 分组 / 流水线权限管理抽屉（三区分层）。
 *
 * 职责边界（2026-12-15 收口）：**只做主体识别 + 继承解析 + 保存映射**，
 * 「拥有者 / 授权模式 / 授权名单」的交互一律来自 GroupPermissionEditor ——
 * 与「新建分组」抽屉共用同一实现，保证同一个对象在两处行为逐字一致
 * （编辑分组弹窗（PipelineGroupEditModal）不含授权，故不参与共用）。
 *
 * 继承口径：
 *   分组主体 —— 上级 = 沿父链最近的「自定义授权」祖先；找不到落到【空间成员权限】。
 *   流水线主体 —— 上级 = 它所属分组的**生效名单**（分组自定义就用分组自持的那份）。
 */
export function PipelineGroupPermissionDrawer({
  groupId,
  pipeline,
  configs,
  groupConfigs: groupConfigsProp,
  onClose,
  onSave,
}: PipelineGroupPermissionDrawerProps) {
  /** 被配置对象：分组或流水线 */
  const subjectId = pipeline?.id ?? groupId;
  const subjectName = pipeline?.name ?? (groupId ? getGroupNode(groupId)?.name : undefined);
  /** 继承链落在哪个分组上：流水线主体时是它所属的分组 */
  const anchorGroupId = pipeline ? pipeline.groupId : (groupId ?? undefined);
  const groupConfigs = groupConfigsProp ?? configs;
  /** 名单里「本主体」的标签：分组叫本分组，流水线叫本流水线 */
  const selfLabel = pipeline ? '本流水线' : '本分组';
  const saved = subjectId ? configs[subjectId] : undefined;

  const [draft, setDraft] = useState<GroupPermissionDraft>(() =>
    draftFromPermissionConfig(saved),
  );

  const inheritSource = useMemo(
    () => (anchorGroupId ? findInheritSource(anchorGroupId, groupConfigs) : null),
    [anchorGroupId, groupConfigs],
  );
  const inheritedMembers = useMemo(() => {
    if (!anchorGroupId) return [];
    /* 流水线的上级 = 它所属分组的「生效名单」（含该分组自己的额外补充）；
       分组的上级 = 沿父链找到的最近一份自定义授权 */
    return pipeline
      ? resolveEffectiveMembers(anchorGroupId, groupConfigs)
      : resolveInheritedMembers(anchorGroupId, groupConfigs);
  }, [anchorGroupId, groupConfigs, pipeline]);
  const sourceLabel = inheritSource ? formatInheritSourceLabel(inheritSource) : '上级';

  const handleSave = () => {
    if (!subjectId) return;
    onSave(subjectId, configFromPermissionDraft(draft));
    message.success(`「${subjectName ?? ''}」权限已更新`);
  };

  return (
    <PipeDrawer
      title={
        <span className="group-permission__title">
          权限管理
          {subjectName && (
            <span className="group-permission__title-group">{subjectName}</span>
          )}
        </span>
      }
      open={subjectId != null}
      onClose={onClose}
      tier="config"
      /* 录入类：不响应蒙层点击关闭，防丢已配的授权（飞书 Drawer 规范） */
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
      <GroupPermissionEditor
        value={draft}
        onChange={setDraft}
        inheritedMembers={inheritedMembers}
        sourceLabel={sourceLabel}
        selfLabel={selfLabel}
      />
    </PipeDrawer>
  );
}
