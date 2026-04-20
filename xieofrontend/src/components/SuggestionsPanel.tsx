"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { UserCheck, UserPlus } from "lucide-react";
import { api } from "@/src/lib/api";
import { useAuth } from "@/src/context/AuthContext";
import Avatar from "@/src/components/Avatar";
import type { User } from "@/src/lib/types";

interface SuggestedUser extends User {
  mutual_count?: number;
}

export default function SuggestionsPanel() {
  const { user } = useAuth();
  const [suggestions, setSuggestions] = useState<SuggestedUser[]>([]);
  // Map of userId -> "following" | "loading" | "idle"
  const [followStates, setFollowStates] = useState<Map<string, "following" | "loading" | "idle">>(new Map());

  const loadSuggestions = useCallback(async () => {
    if (!user?.id) return;
    try {
      // Get suggested users (search with empty string gives all users)
      const users = await api.searchUsers("", 8);
      const filtered = users.filter(u => u.id !== user.id).slice(0, 5);
      setSuggestions(filtered);

      // Fetch existing follow relationships to pre-populate states
      const following = await api.getFollowing(user.id).catch(() => [] as User[]);
      const followingIds = new Set(following.map(f => f.id));
      const states = new Map<string, "following" | "loading" | "idle">();
      filtered.forEach(u => {
        states.set(u.id, followingIds.has(u.id) ? "following" : "idle");
      });
      setFollowStates(states);
    } catch {}
  }, [user?.id]);

  useEffect(() => { loadSuggestions(); }, [loadSuggestions]);

  async function toggleFollow(uid: string) {
    const current = followStates.get(uid) ?? "idle";
    if (current === "loading") return;

    // Optimistic update
    setFollowStates(m => new Map(m).set(uid, "loading"));
    try {
      if (current === "following") {
        await api.unfollow(uid);
        setFollowStates(m => new Map(m).set(uid, "idle"));
      } else {
        await api.follow(uid);
        setFollowStates(m => new Map(m).set(uid, "following"));
      }
    } catch {
      // Revert on error
      setFollowStates(m => new Map(m).set(uid, current));
    }
  }

  return (
    <div style={{ width: 320, flexShrink: 0, padding: "24px 0 24px 24px" }}>
      {/* Your account chip */}
      {user && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <Link href="/profile" style={{ textDecoration: "none" }}>
            <Avatar user={{ display_name: user.display_name, username: user.username, avatar_url: user.avatar_url, is_online: true }} size={44} />
          </Link>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Link href="/profile" style={{ textDecoration: "none" }}>
              <p style={{ fontWeight: 700, fontSize: 14, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.username}</p>
              <p style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {user.display_name || "Your Profile"}
              </p>
            </Link>
          </div>
          <Link href="/settings" style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.7)", textDecoration: "none", flexShrink: 0 }}
            onMouseEnter={e => (e.currentTarget.style.color = "#fff")}
            onMouseLeave={e => (e.currentTarget.style.color = "rgba(255,255,255,0.7)")}
          >
            Switch
          </Link>
        </div>
      )}

      {/* Suggested for you */}
      {suggestions.length > 0 && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.5)" }}>Suggested for you</span>
            <Link href="/search" style={{ fontSize: 12, fontWeight: 700, color: "#fff", textDecoration: "none" }}>See all</Link>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {suggestions.map(u => {
              const state = followStates.get(u.id) ?? "idle";
              return (
                <div key={u.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Link href={`/profile/${u.username}`} style={{ textDecoration: "none", flexShrink: 0 }}>
                    <Avatar user={{ display_name: u.display_name, username: u.username, avatar_url: u.avatar_url, is_online: u.is_online }} size={36} />
                  </Link>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Link href={`/profile/${u.username}`} style={{ textDecoration: "none" }}>
                      <p style={{ fontWeight: 600, fontSize: 13, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.username}</p>
                      <p style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {u.display_name ? u.display_name : "Suggested for you"}
                      </p>
                    </Link>
                  </div>
                  <FollowBtn state={state} onToggle={() => toggleFollow(u.id)} />
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Footer */}
      <div style={{ marginTop: 32 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px", marginBottom: 8 }}>
          {["About", "Help", "Press", "API", "Jobs", "Privacy", "Terms", "Locations", "Language"].map(t => (
            <a key={t} href="#" style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", textDecoration: "none" }}
              onMouseEnter={e => (e.currentTarget.style.textDecoration = "underline")}
              onMouseLeave={e => (e.currentTarget.style.textDecoration = "none")}
            >{t}</a>
          ))}
        </div>
        <p style={{ fontSize: 11, color: "rgba(255,255,255,0.2)" }}>© 2026 XieoChat</p>
      </div>
    </div>
  );
}

function FollowBtn({ state, onToggle }: { state: "following" | "loading" | "idle"; onToggle: () => void }) {
  const isFollowing = state === "following";
  const isLoading = state === "loading";
  return (
    <button
      onClick={onToggle}
      disabled={isLoading}
      style={{
        display: "flex", alignItems: "center", gap: 4,
        padding: "5px 12px", borderRadius: 20, border: "none", cursor: isLoading ? "default" : "pointer",
        background: isFollowing ? "rgba(255,255,255,0.08)" : "transparent",
        color: isFollowing ? "rgba(255,255,255,0.6)" : "#4fb3f6",
        fontWeight: 700, fontSize: 12, fontFamily: "inherit",
        transition: "all 0.15s", whiteSpace: "nowrap", flexShrink: 0,
        opacity: isLoading ? 0.5 : 1,
      }}
    >
      {isFollowing
        ? <><UserCheck size={12} /> Following</>
        : isLoading
        ? "..."
        : <><UserPlus size={12} /> Follow</>
      }
    </button>
  );
}
