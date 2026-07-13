import { Checkbox, Tooltip } from 'antd';
import { ArrowUpOutlined, UserOutlined } from '@ant-design/icons';
import type { PluginPermissionMember } from '../../data/mockPlugins';
import { formatPermissionMemberLabel } from '../../utils/pluginPermissionUtils';

interface PluginPermissionManageMemberListProps {
  members: PluginPermissionMember[];
  ownerUsername: string;
  onSetOwner: (username: string) => void;
  onRemove: (member: PluginPermissionMember) => void;
}

const AVATAR_COLORS = ['#1890ff', '#52c41a', '#722ed1', '#fa8c16', '#13c2c2'];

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
              ) : (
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
              )}

              {!isOwner && (
                <button
                  type="button"
                  className="plugin-permission__remove-btn"
                  onClick={() => onRemove(member)}
                >
                  移除
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
