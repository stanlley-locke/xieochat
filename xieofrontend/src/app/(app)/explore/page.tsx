"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { Hash, Flame, TrendingUp, Grid, List, Heart, MessageCircle, Bookmark } from "lucide-react";
import { api } from "@/src/lib/api";
import { useAuth } from "@/src/context/AuthContext";
import type { Post } from "@/src/lib/types";

const TABS = [
  { key: "trending", label: "Trending", icon: Flame },
  { key: "recent",   label: "Recent",   icon: TrendingUp },
  { key: "tags",     label: "Tags",     icon: Hash },
] as const;
type Tab = typeof TABS[number]["key"];

export default function ExplorePage() {
  const { user: me } = useAuth();
  const [tab, setTab] = useState<Tab>("trending");
  const [posts, setPosts] = useState<Post[]>([]);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const loaderRef = useRef<HTMLDivElement>(null);

  const loadPosts = useCallback(async (c?: string | null) => {
    setLoading(true);
    try {
      const data = await api.getExplorePosts(c ?? undefined);
      setPosts(p => c ? [...p, ...data.posts] : data.posts);
      setCursor(data.next_cursor ?? null);
      // Initialise liked/saved from data
      setLikedIds(prev => {
        const s = new Set(prev);
        data.posts.filter(p => p.liked_by_me).forEach(p => s.add(p.id));
        return s;
      });
      setSavedIds(prev => {
        const s = new Set(prev);
        data.posts.filter(p => p.saved_by_me).forEach(p => s.add(p.id));
        return s;
      });
    } catch {
      // Fallback: no-op – show empty
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    setPosts([]); setCursor(null);
    loadPosts();
  }, [tab, loadPosts]);

  // Infinite scroll
  useEffect(() => {
    const obs = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && cursor && !loading) loadPosts(cursor);
    }, { rootMargin: "200px" });
    if (loaderRef.current) obs.observe(loaderRef.current);
    return () => obs.disconnect();
  }, [cursor, loading, loadPosts]);

  async function toggleLike(post: Post) {
    const liked = likedIds.has(post.id);
    setLikedIds(s => { const n = new Set(s); liked ? n.delete(post.id) : n.add(post.id); return n; });
    try {
      if (liked) await api.unlikePost(post.id);
      else await api.likePost(post.id);
    } catch {
      setLikedIds(s => { const n = new Set(s); liked ? n.add(post.id) : n.delete(post.id); return n; });
    }
  }

  async function toggleSave(post: Post) {
    const saved = savedIds.has(post.id);
    setSavedIds(s => { const n = new Set(s); saved ? n.delete(post.id) : n.add(post.id); return n; });
    try {
      if (saved) await api.unsavePost(post.id);
      else await api.savePost(post.id);
    } catch {
      setSavedIds(s => { const n = new Set(s); saved ? n.add(post.id) : n.delete(post.id); return n; });
    }
  }

  // Pad with placeholder images when no real posts
  const display = posts.length > 0
    ? posts
    : loading
    ? []
    : Array.from({ length: 18 }, (_, i) => ({
        id: `ph-${i}`, author_id: "", author_username: `creator_${i}`,
        author_display_name: null, author_avatar_url: null,
        caption: `Discover #${i + 1}`,
        media_urls: [`https://picsum.photos/seed/explore${i + 20}/400/400`],
        media_type: "image" as const, location: null, tags: [],
        like_count: Math.floor(Math.random() * 50000),
        comment_count: Math.floor(Math.random() * 2000),
        liked_by_me: false, saved_by_me: false,
        created_at: new Date().toISOString(),
      } as Post));

  return (
    <div style={{ maxWidth: 936, margin: "0 auto", padding: "0 0 80px", minHeight: "100vh", background: "#000" }}>
      {/* Header with tabs */}
      <div style={{ position: "sticky", top: 0, background: "#000", zIndex: 10, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px 0" }}>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: "#fff", letterSpacing: "-0.5px" }}>Explore</h1>
          <div style={{ display: "flex", gap: 6 }}>
            {([{ v: "grid" as const, I: Grid }, { v: "list" as const, I: List }]).map(({ v, I }) => (
              <button key={v} onClick={() => setView(v)} style={{
                background: view === v ? "rgba(255,255,255,0.12)" : "transparent",
                border: "none", borderRadius: 8, padding: "6px 10px", cursor: "pointer",
                color: view === v ? "#fff" : "rgba(255,255,255,0.35)",
              }}>
                <I size={18} />
              </button>
            ))}
          </div>
        </div>
        {/* Tabs */}
        <div style={{ display: "flex", gap: 0, padding: "0 12px" }}>
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)} style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "12px 16px", background: "none", border: "none", cursor: "pointer",
              color: tab === t.key ? "#fff" : "rgba(255,255,255,0.4)",
              fontWeight: tab === t.key ? 700 : 400, fontSize: 14, fontFamily: "inherit",
              borderBottom: tab === t.key ? "2px solid #fff" : "2px solid transparent",
              transition: "all 0.15s",
            }}>
              <t.icon size={15} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Loading */}
      {loading && display.length === 0 && (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <div style={{ width: 28, height: 28, border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
        </div>
      )}

      {/* Grid view */}
      {!loading || display.length > 0 ? (
        view === "grid" ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 2, padding: "2px" }}>
            {display.map((post, i) => (
              <div key={post.id} style={{
                position: "relative", aspectRatio: "1", overflow: "hidden", cursor: "pointer",
                gridColumn: i % 7 === 0 ? "span 2" : "span 1",
                gridRow: i % 7 === 0 ? "span 2" : "span 1",
              }}>
                <img
                  src={post.media_urls[0]}
                  alt={post.caption ?? ""}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
                {/* Hover overlay */}
                <div style={{
                  position: "absolute", inset: 0, background: "rgba(0,0,0,0)",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 20,
                  transition: "background 0.15s",
                }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = "rgba(0,0,0,0.45)";
                    e.currentTarget.querySelectorAll(".stat").forEach(el => ((el as HTMLElement).style.opacity = "1"));
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = "rgba(0,0,0,0)";
                    e.currentTarget.querySelectorAll(".stat").forEach(el => ((el as HTMLElement).style.opacity = "0"));
                  }}
                >
                  <div className="stat" style={{ display: "flex", alignItems: "center", gap: 5, color: "#fff", fontWeight: 700, fontSize: 14, opacity: 0 }}>
                    <Heart size={18} fill="#fff" color="#fff" /> {fmtNum(post.like_count)}
                  </div>
                  <div className="stat" style={{ display: "flex", alignItems: "center", gap: 5, color: "#fff", fontWeight: 700, fontSize: 14, opacity: 0 }}>
                    <MessageCircle size={18} fill="#fff" color="#fff" /> {fmtNum(post.comment_count)}
                  </div>
                </div>
                {/* Save button */}
                <button
                  onClick={e => { e.stopPropagation(); toggleSave(post); }}
                  style={{ position: "absolute", top: 8, right: 8, background: "rgba(0,0,0,0.5)", border: "none", borderRadius: "50%", width: 30, height: 30, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}
                >
                  <Bookmark size={14} fill={savedIds.has(post.id) ? "#fff" : "none"} color="#fff" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {display.map(post => (
              <div key={post.id} style={{ display: "flex", gap: 12, padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", cursor: "pointer" }}>
                <img src={post.media_urls[0]} alt="" style={{ width: 80, height: 80, objectFit: "cover", borderRadius: 10, flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontWeight: 700, fontSize: 13, color: "#fff", marginBottom: 2 }}>{post.author_username}</p>
                  <p style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", lineHeight: 1.4, marginBottom: 8, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" as "vertical" }}>{post.caption}</p>
                  <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                    <button onClick={() => toggleLike(post)} style={{ display: "flex", alignItems: "center", gap: 5, background: "none", border: "none", cursor: "pointer", color: likedIds.has(post.id) ? "#ff3b5c" : "rgba(255,255,255,0.5)", fontSize: 12, padding: 0 }}>
                      <Heart size={14} fill={likedIds.has(post.id) ? "#ff3b5c" : "none"} /> {fmtNum(post.like_count)}
                    </button>
                    <span style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", display: "flex", alignItems: "center", gap: 4 }}>
                      <MessageCircle size={14} /> {fmtNum(post.comment_count)}
                    </span>
                    <button onClick={() => toggleSave(post)} style={{ marginLeft: "auto", display: "flex", background: "none", border: "none", cursor: "pointer", color: savedIds.has(post.id) ? "#fff" : "rgba(255,255,255,0.4)", padding: 0 }}>
                      <Bookmark size={16} fill={savedIds.has(post.id) ? "#fff" : "none"} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : null}

      <div ref={loaderRef} style={{ padding: 20, display: "flex", justifyContent: "center" }}>
        {loading && display.length > 0 && <div style={{ width: 24, height: 24, border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />}
      </div>
    </div>
  );
}

function fmtNum(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return String(n);
}
