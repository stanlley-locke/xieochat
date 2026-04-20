"use client";
import { formatDistanceToNow } from "date-fns";
import { MessageSquare, Plus, Users, LogOut } from "lucide-react";
import type { Conversation } from "@/src/lib/types";
import Avatar from "./Avatar";
import { useAuth } from "@/src/context/AuthContext";

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (conv: Conversation) => void;
  onNewChat: () => void;
  onLogout: () => void;
}

function convName(conv: Conversation, myId?: string) {
  if (conv.is_group) return conv.name ?? "Group";
  const other = conv.participants.find(p => p.user_id !== myId);
  return other?.display_name || other?.username || "DM";
}

export default function Sidebar({ conversations, activeId, onSelect, onNewChat, onLogout }: SidebarProps) {
  const { user } = useAuth();

  return (
    <aside style={{
      display: "flex", flexDirection: "column",
      width: 260, minWidth: 260,
      height: "100%",
      background: "var(--bg-surface)",
      borderRight: "1px solid var(--border)",
    }}>
      {/* Header */}
      <div style={{
        display: "flex", alignItems: "center",
        padding: "16px 16px 12px",
        borderBottom: "1px solid var(--border)",
        gap: 8,
      }}>
        <div style={{
          width: 28, height: 28, borderRadius: 7, background: "var(--text-primary)",
          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
        }}>
          <MessageSquare size={14} color="var(--bg-base)" strokeWidth={2.5} />
        </div>
        <span style={{ fontWeight: 700, fontSize: 14, letterSpacing: "-0.2px", flex: 1, color: "var(--text-primary)" }}>
          XieoChat
        </span>
        <button onClick={onNewChat} className="btn btn-ghost"
          style={{ width: 30, height: 30, padding: 0, borderRadius: 7, flexShrink: 0 }}
          title="New conversation">
          <Plus size={15} />
        </button>
      </div>

      {/* Conversations */}
      <div style={{ flex: 1, overflowY: "auto", padding: "6px 6px" }}>
        {conversations.length === 0 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 10, padding: "0 20px", textAlign: "center" }}>
            <MessageSquare size={28} color="var(--text-muted)" strokeWidth={1.5} />
            <p style={{ color: "var(--text-muted)", fontSize: 12, lineHeight: 1.6 }}>
              No conversations yet.<br />Click <strong style={{ color: "var(--text-secondary)" }}>+</strong> to start one.
            </p>
          </div>
        ) : (
          conversations.map(conv => {
            const isActive = conv.id === activeId;
            const name = convName(conv, user?.id);
            const other = conv.participants.find(p => p.user_id !== user?.id);
            const timeAgo = conv.last_message_at
              ? formatDistanceToNow(new Date(conv.last_message_at), { addSuffix: false })
              : null;

            return (
              <button key={conv.id} onClick={() => onSelect(conv)}
                style={{
                  display: "flex", alignItems: "center", gap: 10, width: "100%",
                  padding: "9px 10px", borderRadius: 8, border: "none", cursor: "pointer",
                  background: isActive ? "var(--bg-hover)" : "transparent",
                  transition: "background 0.1s",
                  outline: "none",
                }}
                onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = "rgba(255,255,255,0.03)"; }}
                onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = "transparent"; }}
              >
                {conv.is_group
                  ? <div style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--bg-card)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <Users size={16} color="var(--text-muted)" />
                    </div>
                  : <Avatar participant={other} size={36} showOnline />
                }
                <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 4 }}>
                    <span style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 120 }}>
                      {name}
                    </span>
                    {timeAgo && <span style={{ fontSize: 11, color: "var(--text-muted)", flexShrink: 0 }}>{timeAgo}</span>}
                  </div>
                  <p style={{ fontSize: 12, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 1 }}>
                    {conv.last_message ?? "No messages"}
                  </p>
                </div>
                {conv.unread_count > 0 && (
                  <span className="badge" style={{ flexShrink: 0 }}>
                    {conv.unread_count > 99 ? "99+" : conv.unread_count}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div style={{
        display: "flex", alignItems: "center", gap: 10,
        padding: "12px 14px",
        borderTop: "1px solid var(--border)",
      }}>
        <Avatar
          user={user ? { display_name: user.display_name, username: user.username, avatar_url: user.avatar_url, is_online: true } : null}
          size={32} showOnline isOnline />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {user?.display_name || user?.username}
          </p>
          <p style={{ fontSize: 11, color: "var(--success)" }}>Online</p>
        </div>
        <button onClick={onLogout} className="btn btn-ghost"
          style={{ width: 30, height: 30, padding: 0, borderRadius: 7, flexShrink: 0 }}
          title="Sign out">
          <LogOut size={14} />
        </button>
      </div>
    </aside>
  );
}
