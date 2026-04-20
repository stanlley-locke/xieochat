"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { Search, UserCheck, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { api } from "@/src/lib/api";
import { useAuth } from "@/src/context/AuthContext";
import Avatar from "@/src/components/Avatar";
import type { User } from "@/src/lib/types";

export default function SearchPage() {
  const { user: me } = useAuth();
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"people" | "posts">("people");
  const [results, setResults] = useState<{ users: User[], posts: Post[] }>({ users: [], posts: [] });
  const [loading, setLoading] = useState(false);
  const [followStates, setFollowStates] = useState<Map<string, "following" | "loading" | "idle">>(new Map());
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load recent searches and focus input
  useEffect(() => {
    try {
      const stored = localStorage.getItem("xieochat_recent_searches");
      if (stored) setRecentSearches(JSON.parse(stored));
    } catch {}
    inputRef.current?.focus();
  }, []);

  // Pre-load who the current user already follows
  useEffect(() => {
    if (!me?.id) return;
    api.getFollowing(me.id).then(following => {
      setFollowStates(prev => {
        const m = new Map(prev);
        following.forEach(f => m.set(f.id, "following"));
        return m;
      });
    }).catch(() => {});
  }, [me?.id]);

  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) { setResults({ users: [], posts: [] }); return; }
    setLoading(true);
    try {
      const found = await api.unifiedSearch(q, 20);
      const filteredUsers = found.users.filter(u => u.id !== me?.id);
      setResults({ users: filteredUsers, posts: found.posts });
      
      // Fill in follow states for any new user we haven't seen yet
      setFollowStates(prev => {
        const m = new Map(prev);
        filteredUsers.forEach(u => { if (!m.has(u.id)) m.set(u.id, "idle"); });
        return m;
      });
    } catch { 
      setResults({ users: [], posts: [] }); 
    } finally { 
      setLoading(false); 
    }
  }, [me?.id]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(query), 350);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, doSearch]);

  function saveRecent(username: string) {
    setRecentSearches(prev => {
      const next = [username, ...prev.filter(r => r !== username)].slice(0, 8);
      try { localStorage.setItem("xieochat_recent_searches", JSON.stringify(next)); } catch {}
      return next;
    });
  }

  function clearRecent() {
    setRecentSearches([]);
    try { localStorage.removeItem("xieochat_recent_searches"); } catch {}
  }

  async function toggleFollow(uid: string) {
    const current = followStates.get(uid) ?? "idle";
    if (current === "loading") return;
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
      setFollowStates(m => new Map(m).set(uid, current));
    }
  }

  const showRecents = !query.trim() && recentSearches.length > 0;
  const currentResults = activeTab === "people" ? results.users : results.posts;

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", padding: "24px 16px", minHeight: "100vh", background: "#000" }}>
      {/* Sticky search bar */}
      <div style={{ position: "sticky", top: 0, background: "#000", paddingBottom: 16, zIndex: 10 }}>
        <div style={{ position: "relative", marginBottom: 16 }}>
          <Search size={16} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.4)", pointerEvents: "none" }} />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search for words, people, or tags..."
            autoComplete="off"
            style={{
              width: "100%", padding: "13px 42px", borderRadius: 12,
              background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)",
              color: "#fff", fontSize: 16, outline: "none", fontFamily: "inherit",
              boxSizing: "border-box", transition: "all 0.2s",
            }}
            onFocus={e => (e.currentTarget.style.borderColor = "rgba(255,255,255,0.3)")}
            onBlur={e => (e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)")}
          />
          {query && (
            <button onClick={() => setQuery("")} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "rgba(255,255,255,0.12)", border: "none", borderRadius: "50%", width: 22, height: 22, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
              <X size={12} />
            </button>
          )}
        </div>

        {/* Tabs */}
        {query.trim() && (
          <div style={{ display: "flex", gap: 24, borderBottom: "1px solid rgba(255,255,255,0.08)", marginBottom: 8 }}>
            {(["people", "posts"] as const).map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)} style={{
                background: "none", border: "none", cursor: "pointer",
                padding: "8px 4px 12px",
                color: activeTab === tab ? "#fff" : "rgba(255,255,255,0.45)",
                fontSize: 15, fontWeight: 600,
                position: "relative",
                transition: "color 0.2s"
              }}>
                {tab === "people" ? "Accounts" : "Posts"}
                {activeTab === tab && (
                  <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 2, background: "#fff", borderRadius: 2 }} />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Recent searches */}
      {showRecents && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>Recent</h3>
            <button onClick={clearRecent} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.4)", fontSize: 13, fontFamily: "inherit" }}>Clear all</button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {recentSearches.map(username => (
              <button key={username} onClick={() => setQuery(username)}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", background: "none", border: "none", cursor: "pointer", textAlign: "left", color: "#fff", fontFamily: "inherit" }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Search size={15} color="rgba(255,255,255,0.5)" />
                </div>
                <span style={{ fontSize: 14, fontWeight: 500 }}>{username}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Loading spinner */}
      {loading && (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <div style={{ width: 28, height: 28, border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
        </div>
      )}

      {/* Results list */}
      {!loading && query.trim() && (
        <div style={{ display: "flex", flexDirection: "column" }}>
          {currentResults.length === 0 ? (
            <div style={{ padding: "80px 0", textAlign: "center" }}>
              <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 15 }}>
                No {activeTab === "people" ? "accounts" : "posts"} found for &ldquo;<span style={{ color: "rgba(255,255,255,0.6)" }}>{query}</span>&rdquo;
              </p>
            </div>
          ) : (
            activeTab === "people" ? (
              (currentResults as User[]).map(u => {
                const state = followStates.get(u.id) ?? "idle";
                return (
                  <div key={u.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0" }}>
                    <Link href={`/profile/${u.username}`} onClick={() => saveRecent(u.username)} style={{ textDecoration: "none", flexShrink: 0 }}>
                      <div style={{ position: "relative" }}>
                        <Avatar user={{ display_name: u.display_name, username: u.username, avatar_url: u.avatar_url, is_online: u.is_online }} size={48} />
                        {u.is_online && (
                          <div style={{ position: "absolute", bottom: 1, right: 1, width: 12, height: 12, borderRadius: "50%", background: "#22c55e", border: "2px solid #000" }} />
                        )}
                      </div>
                    </Link>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Link href={`/profile/${u.username}`} onClick={() => saveRecent(u.username)} style={{ textDecoration: "none" }}>
                        <p style={{ fontWeight: 700, fontSize: 15, color: "#fff", marginBottom: 2 }}>{u.username}</p>
                        <p style={{ fontSize: 14, color: "rgba(255,255,255,0.45)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {u.display_name ?? u.username}
                        </p>
                      </Link>
                    </div>
                    <FollowBtn state={state} onToggle={() => toggleFollow(u.id)} />
                  </div>
                );
              })
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 2, padding: "8px 0" }}>
                {(currentResults as Post[]).map(p => (
                  <Link key={p.id} href={`/reels?id=${p.id}`} style={{ display: "block", aspectRatio: "1/1", position: "relative", overflow: "hidden", background: "rgba(255,255,255,0.05)" }}>
                    <img src={p.media_urls[0]} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    {p.media_type === "video" && (
                      <div style={{ position: "absolute", top: 8, right: 8 }}><Search size={16} color="#fff" /></div>
                    )}
                  </Link>
                ))}
              </div>
            )
          )}
        </div>
      )}

      {/* Empty prompt */}
      {!loading && !query.trim() && !showRecents && (
        <div style={{ padding: "60px 0", textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
          <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 15 }}>Search for people to follow</p>
          <p style={{ color: "rgba(255,255,255,0.2)", fontSize: 13, marginTop: 8 }}>
            Find friends, creators, and accounts you love
          </p>
        </div>
      )}
    </div>
  );
}

function FollowBtn({ state, onToggle }: { state: "following" | "loading" | "idle"; onToggle: () => void }) {
  const isFollowing = state === "following";
  const isLoading = state === "loading";
  return (
    <button onClick={onToggle} disabled={isLoading} style={{
      display: "flex", alignItems: "center", gap: 5, flexShrink: 0,
      padding: "7px 16px", borderRadius: 20,
      border: isFollowing ? "1px solid rgba(255,255,255,0.2)" : "none",
      cursor: isLoading ? "default" : "pointer",
      background: isFollowing ? "transparent" : "rgba(255,255,255,0.95)",
      color: isFollowing ? "rgba(255,255,255,0.7)" : "#000",
      fontWeight: 700, fontSize: 13, fontFamily: "inherit",
      transition: "all 0.15s", opacity: isLoading ? 0.5 : 1,
    }}>
      {isFollowing ? <><UserCheck size={14} /> Following</> : isLoading ? "..." : <><UserPlus size={14} /> Follow</>}
    </button>
  );
}
