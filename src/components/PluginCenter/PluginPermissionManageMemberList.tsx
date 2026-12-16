import { Checkbox, Tooltip } from 'antd';
import { ArrowUpOutlined, UserOutlined } from '@ant-design/icons';
import type { PluginPermissionMember } from '../../data/mockPlugins';
import { formatPermissionMemberLabel } from '../../utils/pluginPermissionUtils';
import { PipeConfirm } from '../Shared/PipeConfirm';

interface PluginPermissionManageMemberListProps {
  members: PluginPermissionMember[];
  ownerUsername: string;
  onSetOwner: (username: string) => void;
  onRemove: (member: PluginPermissionMember) => void;
  /** 只读态：系统预置插件不允许调整管理名单，隐藏「设为拥有者 / 移除」 */
  editable: boolean;
  /** 移除确认的文案（气泡确认框下沉到本组件，触发点在这里的按钮上） */
  removeConfirm: { title: string; description: string; okText: string };
}

const AVATAR_COLORS = ['#1677ff', '#52c41a', '#722ed1', '#faad14', '#13c2c2'];

function getAvatarColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash + id.charCodeAt(i)) % AVATAR_COLORS.length;
  }
  return AVATAR_COLORS[hash];
}

function MemberAvatar({ member }: { member: PluginPermissionMember }) {
  const initial = (member.nickname ?? member.name).slice(0, 1);
  return (
    <span
      className="plugin-permission__member-avatar plugin-permission__member-avatar--user"
      style={{ background: getAvatarColor(member.id) }}
    >
      {initial}
    </span>
  );
}

export function PluginPermissionManageMemberList({
  members,
  ownerUsername,
  onSetOwner,
  onRemove,
  editable,
  removeConfirm,
}: PluginPermissionManageMemberListProps) {
  if (members.length === 0) {
    return <div className="plugin-permission__member-list-empty">暂无成员</div>;
  }

  return (
    <div className="plugin-permission__member-list">
      <div className="plugin-permission__member-list-header">
        <Checkbox disabled className="plugin-permission__member-checkbox" />
        <span className="plugin-permission__member-list-header-label">名称</span>
      </div>

      {members.map((member) => {
        const isOwner = member.name === ownerUsername;

        return (
          <div key={member.id} className="plugin-permission__member-row">
            <Checkbox className="plugin-permission__member-checkbox" />
            <MemberAvatar member={member} />
            <span className="plugin-permission__member-label">
              {formatPermissionMemberLabel(member)}
            </span>

            <div className="plugin-permission__member-row-actions">
              {isOwner ? (
                <span className="plugin-permission__owner-badge">拥有者</span>
              ) : editable ? (
                <Tooltip title="设为拥有者" color="rgba(0, 0, 0, 0.85)">
                  <button
                    type="button"
                    className="plugin-permission__set-owner-btn"
                    aria-label="设为拥有者"
                    onClick={() => onSetOwner(member.name)}
                  >
                    <UserOutlined className="plugin-permission__set-owner-user" />
                    <ArrowUpOutlined className="plugin-permission__set-owner-arrow" />
                  </button>
                </Tooltip>
              ) : null}

              {!isOwner && editable && (
                <PipeConfirm
                  title={removeConfirm.title}
                  description={removeConfirm.description}
                  okText={removeConfirm.okText}
                  danger
                  onConfirm={() => onRemove(member)}
                >
                  <button type="button" className="plugin-permission__remove-btn">
                    移除
                  </button>
                </PipeConfirm>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
