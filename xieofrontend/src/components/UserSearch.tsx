"use client";
import { useState, useEffect, useRef } from "react";
import { Search, X, UserPlus, Loader } from "lucide-react";
import { api } from "@/src/lib/api";
import type { User } from "@/src/lib/types";
import Avatar from "./Avatar";

interface UserSearchProps {
  onClose: () => void;
  onStart: (conv: unknown) => void;
}

export default function UserSearch({ onClose, onStart }: UserSearchProps) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!q.trim()) { setResults([]); return; }
    timer.current = setTimeout(async () => {
      setLoading(true);
      try { setResults(await api.searchUsers(q)); } finally { setLoading(false); }
    }, 300);
  }, [q]);

  async function startDM(userId: string) {
    const conv = await api.createConversation([userId]);
    onStart(conv);
    onClose();
  }

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 50,
      display: "flex", alignItems: "center", justifyContent: "center",
      background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)",
    }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="surface" style={{ width: "100%", maxWidth: 420, overflow: "hidden" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 16px 14px", borderBottom: "1px solid var(--border)" }}>
          <Search size={16} color="var(--text-muted)" />
          <input
            className="input" style={{ border: "none", background: "none", padding: 0, height: "auto", flex: 1, fontSize: 14 }}
            placeholder="Search users…"
            value={q} onChange={e => setQ(e.target.value)}
            autoFocus
          />
          {loading ? <Loader size={14} color="var(--text-muted)" className="spin" />
                   : <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex" }}><X size={16} /></button>}
        </div>

        {/* Results */}
        <div style={{ maxHeight: 340, overflowY: "auto" }}>
          {results.length === 0 && q.trim() && !loading && (
            <p style={{ padding: "20px 16px", textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
              No users found for "{q}"
            </p>
          )}
          {!q.trim() && (
            <p style={{ padding: "20px 16px", textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
              Type a username or display name to search
            </p>
          )}
          {results.map(u => (
            <div key={u.id} style={{
              display: "flex", alignItems: "center", gap: 12,
              padding: "10px 16px",
              borderBottom: "1px solid var(--border)",
              transition: "background 0.1s",
            }}
              onMouseEnter={e => (e.currentTarget.style.background = "var(--bg-hover)")}
              onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
              <Avatar user={u} size={36} showOnline isOnline={u.is_online} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}>
                  {u.display_name || u.username}
                </p>
                <p style={{ fontSize: 12, color: "var(--text-muted)" }}>@{u.username}</p>
              </div>
              <button onClick={() => startDM(u.id)} className="btn btn-ghost"
                style={{ height: 30, padding: "0 12px", fontSize: 12, flexShrink: 0 }}>
                <UserPlus size={13} /> DM
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
