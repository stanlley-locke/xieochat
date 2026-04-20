"use client";
import { format, isToday } from "date-fns";
import { Check, CheckCheck } from "lucide-react";
import type { Message } from "@/src/lib/types";
import Avatar from "./Avatar";

interface MessageBubbleProps {
  msg: Message;
  isMine: boolean;
  senderName: string;
  senderAvatar: string | null;
  showAvatar: boolean;
  onReact?: (msgId: string, emoji: string) => void;
}

const QUICK = ["👍", "❤️", "😂", "😮", "😢", "🔥"];

function fmtTime(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return isToday(d) ? format(d, "HH:mm") : format(d, "MMM d");
}

export default function MessageBubble({ msg, isMine, senderName, senderAvatar, showAvatar, onReact }: MessageBubbleProps) {
  const groups = msg.reactions.reduce<Record<string, number>>((a, r) => { a[r.emoji] = (a[r.emoji] ?? 0) + 1; return a; }, {});

  return (
    <div className="fade-in" style={{
      display: "flex", alignItems: "flex-end", gap: 8,
      flexDirection: isMine ? "row-reverse" : "row",
      position: "relative",
    }}>
      {/* Avatar */}
      <div style={{ width: 28, flexShrink: 0 }}>
        {!isMine && showAvatar && (
          <Avatar participant={{ display_name: senderName, username: senderName, avatar_url: senderAvatar }} size={28} />
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: isMine ? "flex-end" : "flex-start", maxWidth: "72%" }}>
        {!isMine && showAvatar && (
          <span style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 3, paddingLeft: 2 }}>{senderName}</span>
        )}

        {/* Bubble with reaction popover */}
        <div className="group" style={{ position: "relative" }}>
          <div style={{
            padding: "9px 13px",
            borderRadius: isMine ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
            background: isMine ? "var(--text-primary)" : "var(--bg-card)",
            color: isMine ? "var(--bg-base)" : "var(--text-primary)",
            border: isMine ? "none" : "1px solid var(--border)",
            fontSize: 13, lineHeight: 1.55,
            wordBreak: "break-word",
          }}>
            {msg.content}
            {msg.media_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={msg.media_url} alt="media"
                style={{ marginTop: 6, borderRadius: 8, maxWidth: 220, maxHeight: 180, objectFit: "cover", display: "block" }} />
            )}
          </div>

          {/* Quick-react row (visible on hover) */}
          {onReact && (
            <div style={{
              position: "absolute", bottom: "calc(100% + 4px)",
              ...(isMine ? { right: 0 } : { left: 0 }),
              display: "flex", gap: 2, padding: "4px 6px",
              background: "var(--bg-card)", border: "1px solid var(--border)",
              borderRadius: 10, opacity: 0, transition: "opacity 0.15s",
              pointerEvents: "none",
            }}
            className="reaction-popover">
              {QUICK.map(e => (
                <button key={e} onClick={() => onReact(msg.id, e)}
                  style={{ background: "none", border: "none", cursor: "pointer", fontSize: 16, lineHeight: 1, padding: "2px 3px", borderRadius: 6, transition: "transform 0.1s" }}
                  onMouseEnter={el => (el.currentTarget.style.transform = "scale(1.25)")}
                  onMouseLeave={el => (el.currentTarget.style.transform = "scale(1)")}
                >
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Reactions */}
        {Object.keys(groups).length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
            {Object.entries(groups).map(([emoji, count]) => (
              <button key={emoji} onClick={() => onReact?.(msg.id, emoji)}
                style={{
                  display: "flex", alignItems: "center", gap: 3,
                  padding: "2px 8px", borderRadius: 99, fontSize: 12,
                  background: "var(--bg-card)", border: "1px solid var(--border)",
                  color: "var(--text-secondary)", cursor: "pointer",
                }}>
                {emoji} {count}
              </button>
            ))}
          </div>
        )}

        {/* Time + read */}
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 3, opacity: 0.6 }}>
          <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{fmtTime(msg.created_at)}</span>
          {isMine && (
            msg.read_by.length > 0
              ? <CheckCheck size={12} color="var(--text-primary)" />
              : <Check size={12} color="var(--text-muted)" />
          )}
        </div>
      </div>
    </div>
  );
}
