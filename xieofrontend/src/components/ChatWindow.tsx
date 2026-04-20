"use client";
import { useEffect, useRef, useState } from "react";
import { Users, ChevronDown, Info, Loader } from "lucide-react";
import type { Conversation, Message as Msg } from "@/src/lib/types";
import { api } from "@/src/lib/api";
import { useWebSocket } from "@/src/hooks/useWebSocket";
import { useAuth } from "@/src/context/AuthContext";
import MessageBubble from "./MessageBubble";
import MessageInput from "./MessageInput";
import Avatar from "./Avatar";

interface ChatWindowProps {
  conversation: Conversation;
}

export default function ChatWindow({ conversation }: ChatWindowProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [typing, setTyping] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { sendMessage: wsSend } = useWebSocket((msg) => {
    if (msg.type === "new_message" && msg.conversation_id === conversation.id) {
      setMessages(m => [...m, {
        id: msg.id, conversation_id: msg.conversation_id, sender_id: msg.sender_id,
        content: msg.content ?? null, media_url: msg.media_url ?? null, media_type: msg.media_type ?? null,
        reply_to: msg.reply_to ?? null, created_at: msg.created_at, updated_at: null,
        read_by: [], reactions: [],
      }]);
    }
    if (msg.type === "user_typing" && msg.conversation_id === conversation.id && msg.user_id !== user?.id) {
      setTyping(msg.is_typing);
    }
  });

  useEffect(() => {
    setLoading(true);
    api.getMessages(conversation.id).then(msgs => { setMessages(msgs); setLoading(false); }).catch(() => setLoading(false));
  }, [conversation.id]);

  useEffect(() => { if (atBottom) bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, atBottom]);

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 60);
  }

  async function handleReact(msgId: string, emoji: string) {
    await api.reactMessage(msgId, emoji);
  }

  const otherParticipant = !conversation.is_group
    ? conversation.participants.find(p => p.user_id !== user?.id) : null;

  const title = conversation.is_group
    ? (conversation.name ?? "Group")
    : (otherParticipant?.display_name || otherParticipant?.username || "DM");

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--bg-base)" }}>
      {/* Header */}
      <div style={{
        display: "flex", alignItems: "center", gap: 12,
        padding: "12px 20px",
        background: "var(--bg-surface)",
        borderBottom: "1px solid var(--border)",
        flexShrink: 0,
      }}>
        {conversation.is_group
          ? <div style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--bg-card)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Users size={16} color="var(--text-muted)" />
            </div>
          : <Avatar participant={otherParticipant} size={36} showOnline />
        }
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)", letterSpacing: "-0.2px" }}>{title}</h2>
          <p style={{ fontSize: 11, color: otherParticipant?.is_online ? "var(--success)" : "var(--text-muted)" }}>
            {conversation.is_group
              ? `${conversation.participants.length} members`
              : otherParticipant?.is_online ? "Online" : "Offline"}
          </p>
        </div>
        <button className="btn btn-ghost" style={{ width: 30, height: 30, padding: 0, borderRadius: 7 }} title="Details">
          <Info size={15} />
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} onScroll={onScroll}
        style={{ flex: 1, overflowY: "auto", padding: "20px 20px 8px", display: "flex", flexDirection: "column", gap: 6 }}>
        {loading ? (
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Loader size={22} color="var(--text-muted)" className="spin" />
          </div>
        ) : messages.length === 0 ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, color: "var(--text-muted)" }}>
            <Users size={32} strokeWidth={1.2} />
            <p style={{ fontSize: 13 }}>No messages yet. Say hello!</p>
          </div>
        ) : (
          messages.map((msg, i) => {
            const prev = messages[i - 1];
            const sender = conversation.participants.find(p => p.user_id === msg.sender_id);
            const showAvatar = !prev || prev.sender_id !== msg.sender_id;
            return (
              <MessageBubble
                key={msg.id}
                msg={msg}
                isMine={msg.sender_id === user?.id}
                senderName={sender?.display_name || sender?.username || "Unknown"}
                senderAvatar={sender?.avatar_url ?? null}
                showAvatar={showAvatar}
                onReact={handleReact}
              />
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Scroll-to-bottom */}
      {!atBottom && (
        <button onClick={() => bottomRef.current?.scrollIntoView({ behavior: "smooth" })}
          style={{
            position: "absolute", bottom: 90, right: 28,
            width: 34, height: 34, borderRadius: "50%",
            background: "var(--bg-card)", border: "1px solid var(--border)",
            display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer", boxShadow: "0 2px 12px rgba(0,0,0,0.4)",
            color: "var(--text-secondary)",
          }}>
          <ChevronDown size={16} />
        </button>
      )}

      {/* Input */}
      <MessageInput
        conversationId={conversation.id}
        isTyping={typing}
        onSendWs={wsSend}
        onTyping={t => wsSend({ type: "typing", conversation_id: conversation.id, is_typing: t })}
      />
    </div>
  );
}
