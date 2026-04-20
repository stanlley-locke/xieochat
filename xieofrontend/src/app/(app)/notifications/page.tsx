"use client";
import { useState, useEffect } from "react";
import {
  Heart, MessageCircle, UserPlus, AtSign, Bell,
  Mail, Repeat2, Star, Check, ChevronRight,
} from "lucide-react";
import { api } from "@/src/lib/api";
import Avatar from "@/src/components/Avatar";
import { useRouter } from "next/navigation";
import type { Notification } from "@/src/lib/types";

// Per-type metadata: icon, accent color, label, action label
const TYPE_META: Record<string, {
  icon: React.ElementType;
  color: string;
  label: string;
  action?: string;
}> = {
  like:     { icon: Heart,          color: "#ff3b5c", label: "liked your post" },
  comment:  { icon: MessageCircle,  color: "#4fb3f6", label: "commented on your post" },
  follow:   { icon: UserPlus,       color: "#22c55e", label: "started following you", action: "Follow back" },
  mention:  { icon: AtSign,         color: "#f59e0b", label: "mentioned you in a comment" },
  message:  { icon: Mail,           color: "#a78bfa", label: "sent you a message", action: "Reply" },
  repost:   { icon: Repeat2,        color: "#38bdf8", label: "reposted your post" },
  save:     { icon: Star,           color: "#fbbf24", label: "saved your post" },
  reply:    { icon: MessageCircle,  color: "#60a5fa", label: "replied to your comment" },
};

const FILTER_TABS = [
  { key: "all",     label: "All" },
  { key: "follow",  label: "Follows" },
  { key: "like",    label: "Likes" },
  { key: "comment", label: "Comments" },
  { key: "message", label: "Messages" },
] as const;
type FilterKey = typeof FILTER_TABS[number]["key"];

export default function NotificationsPage() {
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    api.getNotifications()
      .then(setNotifs)
      .catch(() => setNotifs(mockNotifs()))
      .finally(() => setLoading(false));
  }, []);

  async function markAllRead() {
    await api.markAllNotificationsRead().catch(() => {});
    setNotifs(n => n.map(x => ({ ...x, read: true })));
  }

  async function markRead(id: string) {
    await api.markNotificationRead(id).catch(() => {});
    setNotifs(ns => ns.map(n => n.id === id ? { ...n, read: true } : n));
  }

  const filtered = filter === "all" ? notifs : notifs.filter(n => n.type === filter);
  const unread = notifs.filter(n => !n.read).length;

  // Group by date
  const grouped = groupByDate(filtered);

  return (
    <div style={{ maxWidth: 600, margin: "0 auto", minHeight: "100vh", background: "#000" }}>
      {/* Header */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "20px 16px 0",
        position: "sticky", top: 0, background: "#000", zIndex: 10,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: "#fff", letterSpacing: "-0.5px" }}>Notifications</h1>
          {unread > 0 && (
            <div style={{ background: "#fff", color: "#000", borderRadius: "99px", padding: "2px 8px", fontSize: 12, fontWeight: 700 }}>
              {unread}
            </div>
          )}
        </div>
        {unread > 0 && (
          <button onClick={markAllRead} style={{
            background: "none", border: "none", cursor: "pointer",
            color: "rgba(255,255,255,0.5)", fontWeight: 600, fontSize: 13, fontFamily: "inherit",
            display: "flex", alignItems: "center", gap: 5,
          }}>
            <Check size={14} /> Mark all read
          </button>
        )}
      </div>

      {/* Filter tabs */}
      <div style={{ display: "flex", gap: 0, padding: "12px 16px 0", overflowX: "auto", scrollbarWidth: "none" }}>
        {FILTER_TABS.map(tab => {
          const count = tab.key === "all" ? notifs.length : notifs.filter(n => n.type === tab.key).length;
          return (
            <button key={tab.key} onClick={() => setFilter(tab.key)} style={{
              flexShrink: 0, background: filter === tab.key ? "#fff" : "rgba(255,255,255,0.07)",
              border: "none", borderRadius: 20, cursor: "pointer",
              padding: "6px 14px", marginRight: 8, marginBottom: 12,
              color: filter === tab.key ? "#000" : "rgba(255,255,255,0.55)",
              fontWeight: 600, fontSize: 13, fontFamily: "inherit",
              transition: "all 0.15s",
            }}>
              {tab.label}{count > 0 && tab.key !== "all" && <span style={{ marginLeft: 5, opacity: 0.6 }}>{count}</span>}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <div style={{ width: 24, height: 24, border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: "80px 24px", color: "rgba(255,255,255,0.3)" }}>
          <Bell size={40} style={{ opacity: 0.2, marginBottom: 16 }} />
          <p style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>No notifications</p>
          <p style={{ fontSize: 13 }}>When someone interacts with you, it'll show up here.</p>
        </div>
      ) : (
        <div>
          {grouped.map(({ label, items }) => (
            <div key={label}>
              {/* Date group header */}
              <p style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.35)", padding: "12px 16px 4px", letterSpacing: "0.3px" }}>{label}</p>
              {items.map(n => <NotifRow key={n.id} n={n} onRead={markRead} router={router} />)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NotifRow({ n, onRead, router }: { n: Notification; onRead: (id: string) => void; router: ReturnType<typeof useRouter> }) {
  const meta = TYPE_META[n.type] ?? TYPE_META.like;
  const Icon = meta.icon;

  function handleClick() {
    if (!n.read) onRead(n.id);
    // Navigate based on type
    if (n.type === "message") router.push("/chat");
    else if (n.type === "follow") router.push(`/profile/${n.actor_username}`);
    else if (n.post_id) router.push("/feed");
  }

  return (
    <div
      onClick={handleClick}
      style={{
        display: "flex", alignItems: "center", gap: 12, padding: "11px 16px",
        background: n.read ? "transparent" : "rgba(255,255,255,0.03)",
        borderBottom: "1px solid rgba(255,255,255,0.04)",
        cursor: "pointer", transition: "background 0.12s",
        position: "relative",
      }}
      onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.05)")}
      onMouseLeave={e => (e.currentTarget.style.background = n.read ? "transparent" : "rgba(255,255,255,0.03)")}
    >
      {/* Unread indicator */}
      {!n.read && (
        <div style={{ position: "absolute", left: 4, top: "50%", transform: "translateY(-50%)", width: 6, height: 6, borderRadius: "50%", background: "#fff" }} />
      )}

      {/* Avatar + type badge */}
      <div style={{ position: "relative", flexShrink: 0 }}>
        <Avatar user={{ username: n.actor_username, display_name: n.actor_display_name, avatar_url: n.actor_avatar_url, is_online: false }} size={46} />
        <div style={{
          position: "absolute", bottom: -2, right: -2,
          width: 22, height: 22, borderRadius: "50%",
          background: meta.color, border: "2.5px solid #000",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <Icon size={11} color="#fff" fill={n.type === "like" ? "#fff" : undefined} />
        </div>
      </div>

      {/* Text */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 14, color: "#fff", lineHeight: 1.45 }}>
          <strong style={{ cursor: "pointer" }} onClick={e => { e.stopPropagation(); router.push(`/profile/${n.actor_username}`); }}>
            {n.actor_username}
          </strong>
          {" "}<span style={{ color: "rgba(255,255,255,0.6)" }}>{meta.label}</span>
        </p>
        {n.message && (
          <p style={{ fontSize: 13, color: "rgba(255,255,255,0.4)", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            "{n.message}"
          </p>
        )}
        <p style={{ fontSize: 11, color: "rgba(255,255,255,0.28)", marginTop: 3 }}>
          {relativeTime(n.created_at)}
        </p>
      </div>

      {/* Post thumbnail */}
      {n.post_thumbnail && (
        <img src={n.post_thumbnail} alt="" style={{ width: 46, height: 46, objectFit: "cover", borderRadius: 6, flexShrink: 0 }} />
      )}

      {/* CTA buttons */}
      {n.type === "follow" && (
        <button
          onClick={e => { e.stopPropagation(); }}
          style={{ background: "#fff", color: "#000", border: "none", borderRadius: 8, padding: "6px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}
        >
          Follow
        </button>
      )}
      {n.type === "message" && (
        <button
          onClick={e => { e.stopPropagation(); router.push("/chat"); }}
          style={{ background: "rgba(255,255,255,0.1)", color: "#fff", border: "none", borderRadius: 8, padding: "6px 14px", fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit", flexShrink: 0, display: "flex", alignItems: "center", gap: 4 }}
        >
          Reply <ChevronRight size={13} />
        </button>
      )}
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function relativeTime(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function groupByDate(items: Notification[]): { label: string; items: Notification[] }[] {
  const groups: Record<string, Notification[]> = {};
  for (const n of items) {
    const d = new Date(n.created_at);
    const now = new Date();
    let label: string;
    const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000);
    if (diffDays === 0) label = "Today";
    else if (diffDays === 1) label = "Yesterday";
    else if (diffDays < 7) label = "This week";
    else if (diffDays < 30) label = "This month";
    else label = "Older";
    if (!groups[label]) groups[label] = [];
    groups[label].push(n);
  }
  const order = ["Today", "Yesterday", "This week", "This month", "Older"];
  return order.filter(l => groups[l]).map(l => ({ label: l, items: groups[l] }));
}

function mockNotifs(): Notification[] {
  const types = ["like", "comment", "follow", "mention", "message", "repost", "save", "reply"] as const;
  const actors = [
    { username: "alex_dev",    display_name: "Alex Dev",    avatar_url: null },
    { username: "ux_jane",     display_name: "Jane UX",     avatar_url: null },
    { username: "photo_mark",  display_name: "Mark Photos", avatar_url: null },
    { username: "wonder_gal",  display_name: "Wonder",      avatar_url: null },
    { username: "tech_writer", display_name: "Tech Writer", avatar_url: null },
  ];
  return Array.from({ length: 20 }, (_, i) => {
    const type = types[i % types.length];
    const actor = actors[i % actors.length];
    return {
      id: `mock-${i}`,
      type,
      actor_id: `actor-${i}`,
      actor_username: actor.username,
      actor_display_name: actor.display_name,
      actor_avatar_url: actor.avatar_url,
      post_id: i % 4 !== 0 ? `post-${i}` : null,
      post_thumbnail: i % 4 !== 0 ? `https://picsum.photos/seed/nt${i}/100/100` : null,
      message: type === "comment" ? "This is amazing! Love the composition here 🔥" : type === "mention" ? "Check this out @you!" : null,
      read: i > 6,
      created_at: new Date(Date.now() - i * 1800000).toISOString(),
    } as Notification;
  });
}
