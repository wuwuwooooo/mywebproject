import { Button, Popconfirm } from 'antd';
import { DeleteOutlined, MessageOutlined, PlusOutlined } from '@ant-design/icons';
import { CURRENT_USER } from '../../data/mockCurrentUser';
import {
  formatConversationTime,
  groupConversations,
  type PipeAiConversationRecord,
} from '../../data/pipeAiConversationStore';

interface PipeAiSessionSidebarProps {
  conversations: PipeAiConversationRecord[];
  activeId: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
}

export function PipeAiSessionSidebar({
  conversations,
  activeId,
  onSelect,
  onCreate,
  onDelete,
}: PipeAiSessionSidebarProps) {
  const groups = groupConversations(conversations);

  return (
    <aside className="pipe-ai-session-sidebar">
      <div className="pipe-ai-session-sidebar__head">
        <div className="pipe-ai-session-sidebar__user">
          <span className="pipe-ai-session-sidebar__user-label">会话记录</span>
          <span className="pipe-ai-session-sidebar__user-name" title={CURRENT_USER.username}>
            {CURRENT_USER.displayName}
          </span>
        </div>
        <Button
          type="primary"
          size="small"
          icon={<PlusOutlined />}
          className="pipe-ai-session-sidebar__new-btn"
          onClick={onCreate}
        >
          新建会话
        </Button>
      </div>

      <div className="pipe-ai-session-sidebar__list">
        {groups.length === 0 ? (
          <div className="pipe-ai-session-sidebar__empty">暂无会话，点击上方新建</div>
        ) : (
          groups.map((group) => (
            <section key={group.key} className="pipe-ai-session-sidebar__group">
              <h4 className="pipe-ai-session-sidebar__group-title">{group.label}</h4>
              <ul className="pipe-ai-session-sidebar__items">
                {group.items.map((item) => {
                  const active = item.id === activeId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`pipe-ai-session-sidebar__item${
                          active ? ' pipe-ai-session-sidebar__item--active' : ''
                        }`}
                        onClick={() => onSelect(item.id)}
                      >
                        <MessageOutlined className="pipe-ai-session-sidebar__item-icon" />
                        <span className="pipe-ai-session-sidebar__item-main">
                          <span className="pipe-ai-session-sidebar__item-title">{item.title}</span>
                          <span className="pipe-ai-session-sidebar__item-time">
                            {formatConversationTime(item.updatedAt)}
                          </span>
                        </span>
                      </button>
                      <Popconfirm
                        title="删除该会话？"
                        description="删除后不可恢复"
                        okText="删除"
                        cancelText="取消"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => onDelete(item.id)}
                      >
                        <button
                          type="button"
                          className="pipe-ai-session-sidebar__item-delete"
                          aria-label="删除会话"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <DeleteOutlined />
                        </button>
                      </Popconfirm>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </aside>
  );
}
