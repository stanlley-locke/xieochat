"use client";
import {
  useState, useEffect, useRef, useCallback, memo,
} from "react";
import {
  Heart, MessageCircle, Share2, Bookmark, VolumeX, Volume2,
  UserPlus, UserCheck, X, Send, MoreHorizontal, Music2,
  ChevronUp, Play, Pause, Link2, Check, Ban, Flag, Info
} from "lucide-react";
import { api } from "@/src/lib/api";
import { useAuth } from "@/src/context/AuthContext";
import Avatar from "@/src/components/Avatar";
import type { Post, PostComment } from "@/src/lib/types";
import toast from "react-hot-toast";
import ConfirmModal from "@/src/components/ConfirmModal";

// ── Reel data shape (extends Post) ────────────────────────────────────────────
interface Reel extends Post {
  audio_name?: string;   // e.g. "Original Audio – username"
}

// Rich mock data with vertical placeholder images (backend may have no videos yet)
function makeMockReels(): Reel[] {
  const items = [
    { username: "futurentech",   name: "Future & Tech",     caption: "The Dark Energy Spectroscopic Instrument has mapped over 47 million galaxies 🌌 #space #science", audio: "Interstellar OST – Hans Zimmer", tags: ["space","science","cosmos"] },
    { username: "ai_lab",        name: "AI Lab",             caption: "GPT-5 changes everything we thought we knew about artificial intelligence 🤖 #ai #tech", audio: "Electric Pulse – Synthwave", tags: ["ai","tech","future"] },
    { username: "coder_daily",   name: "Coder Daily",        caption: "10 tips that will level you up from junior to senior engineer overnight 🚀 #coding #career", audio: "Focus Mode – LoFi Beats", tags: ["coding","career","dev"] },
    { username: "design_vibes",  name: "Design Vibes",       caption: "Glassmorphism in 2026 looks absolutely incredible ✨ Here's how to do it right #design #ui", audio: "Vibe Check – Lo-Fi Hop", tags: ["design","ui","css"] },
    { username: "space_explorer",name: "Space Explorer",     caption: "James Webb captures the deepest image of the universe ever taken 🔭 #space #nasa #webb", audio: "Cosmos – Ambient Mix", tags: ["space","nasa","webb"] },
    { username: "tech_pulse",    name: "Tech Pulse",         caption: "The stack that will dominate 2026 – Rust, WASM, and edge computing 💻 #rust #wasm #devops", audio: "Binary – Techno Wave", tags: ["rust","wasm","devops"] },
    { username: "psychoscience", name: "Psychology Posts",   caption: "What you watch every day shapes how you think and live 🧠 Choose wisely #psychology #mindset", audio: "Mind Matters – Calm Piano", tags: ["psychology","mindset","growth"] },
    { username: "creative_haus", name: "Creative Haus",      caption: "Turning a blank canvas into a masterpiece in under 60 seconds 🎨 #art #timelapse #creative", audio: "Brushstrokes – Indie Folk", tags: ["art","creative","timelapse"] },
  ];
  return items.map((item, i) => ({
    id: `mock-reel-${i}`,
    author_id: `mock-${i}`,
    author_username: item.username,
    author_display_name: item.name,
    author_avatar_url: null,
    caption: item.caption,
    media_urls: [`https://picsum.photos/seed/${item.username}-reel/400/720`],
    media_type: "video" as const,
    location: null,
    tags: item.tags,
    like_count: Math.floor(Math.random() * 80000) + 1000,
    comment_count: Math.floor(Math.random() * 3000) + 50,
    liked_by_me: false,
    saved_by_me: false,
    created_at: new Date().toISOString(),
    audio_name: item.audio,
  }));
}

export default function ReelsPage() {
  const { user: me } = useAuth();
  const [reels, setReels] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const [muted, setMuted] = useState(true);
  const [confirmArchive, setConfirmArchive] = useState<Reel | null>(null);

  // Per-reel state
  const [likedIds, setLikedIds]   = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds]   = useState<Set<string>>(new Set());
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());

  // UI overlays
  const [commentReel, setCommentReel] = useState<Reel | null>(null);
  const [shareReel, setShareReel]     = useState<Reel | null>(null);
  const [menuReel, setMenuReel]       = useState<Reel | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Load reels
  useEffect(() => {
    api.getReels().then(data => {
      const real = data.posts.map((p): Reel => ({ ...p, audio_name: `Original Audio – ${p.author_username}` }));
      setReels(real.length > 0 ? real : makeMockReels());
      // Seed like/save from data
      const liked = new Set(data.posts.filter(p => p.liked_by_me).map(p => p.id));
      const saved = new Set(data.posts.filter(p => p.saved_by_me).map(p => p.id));
      setLikedIds(liked);
      setSavedIds(saved);
    }).catch(() => {
      setReels(makeMockReels());
    }).finally(() => setLoading(false));

    // Pre-load who we follow
    if (me?.id) {
      api.getFollowing(me.id).then(following => {
        setFollowingIds(new Set(following.map(f => f.id)));
      }).catch(() => {});
    }
  }, [me?.id]);

  // Track active reel via scroll observer
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    function onScroll() {
      const h = container!.clientHeight;
      const idx = Math.round(container!.scrollTop / h);
      setActiveIdx(idx);
    }
    container.addEventListener("scroll", onScroll, { passive: true });
    return () => container.removeEventListener("scroll", onScroll);
  }, []);

  async function toggleLike(reel: Reel) {
    if (reel.id.startsWith("mock-")) return; // mock data – no backend
    const liked = likedIds.has(reel.id);
    setLikedIds(s => { const n = new Set(s); liked ? n.delete(reel.id) : n.add(reel.id); return n; });
    setReels(rs => rs.map(r => r.id === reel.id ? { ...r, like_count: r.like_count + (liked ? -1 : 1) } : r));
    try {
      if (liked) await api.unlikePost(reel.id); else await api.likePost(reel.id);
    } catch {
      toast.error("Failed to like post");
      setLikedIds(s => { const n = new Set(s); liked ? n.add(reel.id) : n.delete(reel.id); return n; });
      setReels(rs => rs.map(r => r.id === reel.id ? { ...r, like_count: r.like_count + (liked ? 1 : -1) } : r));
    }
  }

  async function toggleSave(reel: Reel) {
    if (reel.id.startsWith("mock-")) return; // mock data – no backend
    const saved = savedIds.has(reel.id);
    setSavedIds(s => { const n = new Set(s); saved ? n.delete(reel.id) : n.add(reel.id); return n; });
    try {
      if (saved) await api.unsavePost(reel.id); else await api.savePost(reel.id);
    } catch {
      setSavedIds(s => { const n = new Set(s); saved ? n.add(reel.id) : n.delete(reel.id); return n; });
    }
  }

  async function toggleFollow(authorId: string) {
    if (authorId.startsWith("mock-")) return; // mock data – no backend
    const following = followingIds.has(authorId);
    setFollowingIds(s => { const n = new Set(s); following ? n.delete(authorId) : n.add(authorId); return n; });
    try {
      if (following) {
        await api.unfollow(authorId);
        toast.success("Unfollowed");
      } else {
        await api.follow(authorId);
        toast.success("Following");
      }
    } catch {
      toast.error("Action failed");
      setFollowingIds(s => { const n = new Set(s); following ? n.add(authorId) : n.delete(authorId); return n; });
    }
  }

  if (loading) return (
    <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#000" }}>
      <div style={{ width: 32, height: 32, border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
    </div>
  );

  return (
    <div style={{ position: "relative", height: "100vh", background: "#000", overflow: "hidden" }}>
      {/* Global mute button */}
      <button
        onClick={() => setMuted(m => !m)}
        style={{
          position: "fixed", top: 16, right: 20, zIndex: 100,
          background: "rgba(0,0,0,0.5)", border: "none", borderRadius: "50%",
          width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center",
          cursor: "pointer", color: "#fff", backdropFilter: "blur(8px)",
        }}
      >
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>

      {/* Scroll-snap container */}
      <div
        ref={containerRef}
        style={{
          height: "100%", overflowY: "scroll",
          scrollSnapType: "y mandatory", scrollbarWidth: "none",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {reels.map((reel, idx) => (
          <ReelCard
            key={reel.id}
            reel={reel}
            isActive={idx === activeIdx}
            muted={muted}
            liked={likedIds.has(reel.id)}
            saved={savedIds.has(reel.id)}
            following={followingIds.has(reel.author_id)}
            myId={me?.id}
            onLike={() => toggleLike(reel)}
            onSave={() => toggleSave(reel)}
            onFollow={() => toggleFollow(reel.author_id)}
            onComment={() => setCommentReel(reel)}
            onShare={() => setShareReel(reel)}
            onMenu={() => setMenuReel(reel)}
          />
        ))}
      </div>

      {/* Comment Sheet */}
      {commentReel && (
        <CommentSheet
          reel={commentReel}
          onClose={() => setCommentReel(null)}
        />
      )}

      {/* Share Sheet */}
      {shareReel && (
        <ShareSheet reel={shareReel} onClose={() => setShareReel(null)} />
      )}

      {/* Menu sheet */}
      {menuReel && (
        <MenuSheet 
          reel={menuReel} 
          isOwn={me?.id === menuReel.author_id}
          onArchive={() => setConfirmArchive(menuReel)}
          onClose={() => setMenuReel(null)} 
        />
      )}

      <ConfirmModal
        isOpen={!!confirmArchive}
        title="Archive reel?"
        message="This reel will be moved to your archived posts in settings."
        confirmLabel="Archive"
        onConfirm={async () => {
          if (!confirmArchive) return;
          try {
            await api.deletePost(confirmArchive.id);
            setReels(rs => rs.filter(r => r.id !== confirmArchive.id));
            toast.success("Reel archived");
          } catch {
            toast.error("Failed to archive reel");
          } finally {
            setConfirmArchive(null);
            setMenuReel(null);
          }
        }}
        onCancel={() => setConfirmArchive(null)}
      />
    </div>
  );
}

// ── ReelCard ──────────────────────────────────────────────────────────────────
const ReelCard = memo(function ReelCard({
  reel, isActive, muted, liked, saved, following, myId,
  onLike, onSave, onFollow, onComment, onShare, onMenu,
}: {
  reel: Reel; isActive: boolean; muted: boolean;
  liked: boolean; saved: boolean; following: boolean; myId?: string;
  onLike: () => void; onSave: () => void; onFollow: () => void;
  onComment: () => void; onShare: () => void; onMenu: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showHeart, setShowHeart] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const isOwn = myId === reel.author_id;

  // Play/pause when active changes
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isActive) {
      v.play().then(() => setPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setPlaying(false);
      v.currentTime = 0;
    }
  }, [isActive]);

  // Sync muted
  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  function handleVideoProgress(e: React.SyntheticEvent<HTMLVideoElement>) {
    const v = e.currentTarget;
    if (v.duration) setProgress(v.currentTime / v.duration);
  }

  function handleVideoClick() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play(); setPlaying(true); }
    else { v.pause(); setPlaying(false); }
  }

  function handleDoubleTap() {
    // Always show the heart animation; only call API for real posts
    if (!reel.id.startsWith("mock-") && !liked) onLike();
    setShowHeart(true);
    setTimeout(() => setShowHeart(false), 800);
  }

  function seekTo(e: React.MouseEvent<HTMLDivElement>) {
    const v = videoRef.current;
    if (!v || !v.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    v.currentTime = ((e.clientX - rect.left) / rect.width) * v.duration;
  }

  const isVideo = reel.media_type === "video" && reel.media_urls[0]?.endsWith(".mp4");

  return (
    <div style={{
      scrollSnapAlign: "start",
      height: "100vh", width: "100%",
      position: "relative", background: "#000",
      display: "flex", alignItems: "center", justifyContent: "center",
      overflow: "hidden", flexShrink: 0,
    }}>
      {/* Media */}
      {isVideo ? (
        <video
          ref={videoRef}
          src={reel.media_urls[0]}
          loop playsInline muted={muted}
          onTimeUpdate={handleVideoProgress}
          onEnded={() => setProgress(1)}
          onClick={handleVideoClick}
          onDoubleClick={handleDoubleTap}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", cursor: "pointer" }}
        />
      ) : (
        <div onDoubleClick={handleDoubleTap} onClick={handleVideoClick} style={{ position: "absolute", inset: 0, cursor: "pointer" }}>
          <img src={reel.media_urls[0]} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
      )}

      {/* Play icon overlay */}
      {!playing && !isVideo && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}>
            <Play size={28} fill="#fff" color="#fff" style={{ marginLeft: 4 }} />
          </div>
        </div>
      )}
      {!playing && isVideo && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}>
            <Pause size={28} fill="#fff" color="#fff" />
          </div>
        </div>
      )}

      {/* Gradient overlays */}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.1) 40%, transparent 65%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 120, background: "linear-gradient(to bottom, rgba(0,0,0,0.4) 0%, transparent 100%)", pointerEvents: "none" }} />

      {/* Double-tap heart */}
      {showHeart && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none", zIndex: 60 }}>
          <Heart size={90} fill="rgba(255,255,255,0.9)" color="rgba(255,255,255,0.9)" style={{ filter: "drop-shadow(0 0 20px rgba(255,255,255,0.4))", animation: "heartPop 0.7s ease-out forwards" }} />
        </div>
      )}

      {/* Right action bar */}
      <div style={{ position: "absolute", right: 14, bottom: 110, display: "flex", flexDirection: "column", gap: 20, alignItems: "center", zIndex: 10 }}>
        {/* Author avatar + follow */}
        <div style={{ position: "relative", marginBottom: 4 }}>
          <div style={{ borderRadius: "50%", border: "2px solid #fff", overflow: "hidden", width: 46, height: 46 }}>
            <Avatar user={{ username: reel.author_username, display_name: reel.author_display_name, avatar_url: reel.author_avatar_url, is_online: false }} size={42} />
          </div>
          {!isOwn && (
            <button
              onClick={onFollow}
              style={{
                position: "absolute", bottom: -10, left: "50%", transform: "translateX(-50%)",
                width: 22, height: 22, borderRadius: "50%", border: "none", cursor: "pointer",
                background: following ? "rgba(255,255,255,0.25)" : "#fff",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 2px 8px rgba(0,0,0,0.4)", transition: "all 0.15s",
              }}
            >
              {following ? <UserCheck size={12} color="#fff" /> : <UserPlus size={12} color="#000" strokeWidth={3} />}
            </button>
          )}
        </div>

        {/* Like */}
        <ActionBtn
          icon={<Heart size={28} fill={liked ? "#ff3b5c" : "none"} color={liked ? "#ff3b5c" : "#fff"} strokeWidth={1.8} />}
          label={fmtNum(reel.like_count)}
          onClick={onLike}
          active={liked}
        />

        {/* Comment */}
        <ActionBtn icon={<MessageCircle size={28} color="#fff" strokeWidth={1.8} />} label={fmtNum(reel.comment_count)} onClick={onComment} />

        {/* Share */}
        <ActionBtn icon={<Share2 size={26} color="#fff" strokeWidth={1.8} />} label="Share" onClick={onShare} />

        {/* Save */}
        <ActionBtn icon={<Bookmark size={26} fill={saved ? "#fff" : "none"} color="#fff" strokeWidth={1.8} />} label={saved ? "Saved" : "Save"} onClick={onSave} active={saved} />

        {/* More */}
        <ActionBtn icon={<MoreHorizontal size={26} color="#fff" />} label="" onClick={onMenu} />

        {/* Spinning disc */}
        <div style={{ width: 40, height: 40, borderRadius: "50%", border: "3px solid rgba(255,255,255,0.2)", background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", animation: isActive ? "spin 4s linear infinite" : "none", overflow: "hidden" }}>
          <Music2 size={18} color="#fff" />
        </div>
      </div>

      {/* Bottom info */}
      <div style={{ position: "absolute", bottom: 60, left: 14, right: 80, zIndex: 10 }}>
        <p style={{ fontWeight: 700, fontSize: 15, color: "#fff", marginBottom: 6, textShadow: "0 1px 4px rgba(0,0,0,0.5)" }}>
          @{reel.author_username}
          {!isOwn && (
            <span
              onClick={onFollow}
              style={{ marginLeft: 12, fontSize: 13, fontWeight: 600, color: following ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.9)", cursor: "pointer", background: following ? "transparent" : "rgba(255,255,255,0.15)", padding: "2px 10px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.3)" }}
            >
              {following ? "Following" : "Follow"}
            </span>
          )}
        </p>
        {reel.caption && (
          <div>
            <p
              style={{ fontSize: 13, color: "rgba(255,255,255,0.9)", lineHeight: 1.5, textShadow: "0 1px 3px rgba(0,0,0,0.6)", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: captionExpanded ? 999 : 2, WebkitBoxOrient: "vertical" as "vertical" }}
            >
              {reel.caption}
              {reel.tags && reel.tags.length > 0 && (
                <span style={{ color: "rgba(255,255,255,0.55)", marginLeft: 6 }}>{reel.tags.map(t => `#${t}`).join(" ")}</span>
              )}
            </p>
            {reel.caption.length > 80 && (
              <button onClick={() => setCaptionExpanded(e => !e)} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.5)", fontSize: 12, cursor: "pointer", padding: 0, marginTop: 2, fontFamily: "inherit" }}>
                {captionExpanded ? "Less" : "More"}
              </button>
            )}
          </div>
        )}
        {/* Audio marquee */}
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8 }}>
          <Music2 size={12} color="rgba(255,255,255,0.6)" />
          <p style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {reel.audio_name ?? `Original Audio – ${reel.author_username}`}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      {isVideo && (
        <div
          onClick={seekTo}
          style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 3, background: "rgba(255,255,255,0.2)", cursor: "pointer", zIndex: 10 }}
        >
          <div style={{ height: "100%", width: `${progress * 100}%`, background: "#fff", transition: "width 0.1s linear" }} />
        </div>
      )}
    </div>
  );
});

// ── Action button ─────────────────────────────────────────────────────────────
function ActionBtn({ icon, label, onClick, active }: {
  icon: React.ReactNode; label: string; onClick: () => void; active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        background: "none", border: "none", cursor: "pointer",
        display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
        color: "#fff", padding: 0, transform: "scale(1)", transition: "transform 0.1s",
      }}
      onMouseEnter={e => (e.currentTarget.style.transform = "scale(1.1)")}
      onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
    >
      {icon}
      {label && <span style={{ fontSize: 12, fontWeight: 700, textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}>{label}</span>}
    </button>
  );
}

// ── Comment Sheet ─────────────────────────────────────────────────────────────
function CommentSheet({ reel, onClose }: { reel: Reel; onClose: () => void }) {
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!reel.id.startsWith("mock-")) {
      api.getPostComments(reel.id).then(setComments).catch(() => {});
    }
    setLoading(false);
    inputRef.current?.focus();
  }, [reel.id]);

  async function submit() {
    const t = text.trim();
    if (!t) return;
    // Don’t call API for mock reels
    if (reel.id.startsWith("mock-")) {
      const fakeComment: PostComment = {
        id: `local-${Date.now()}`, post_id: reel.id,
        author_id: "me", author_username: "you", author_display_name: null, author_avatar_url: null,
        content: t, like_count: 0, liked_by_me: false,
        created_at: new Date().toISOString(),
      };
      setText(""); setReplyTo(null);
      setComments(cs => [...cs, fakeComment]);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
      return;
    }
    setText(""); setReplyTo(null);
    try {
      const c = await api.addComment(reel.id, t, replyTo?.id);
      setComments(cs => [...cs, c]);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch {}
  }

  return (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 200, backdropFilter: "blur(4px)" }} />
      {/* Sheet */}
      <div style={{
        position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 201,
        background: "#111", borderRadius: "20px 20px 0 0",
        maxHeight: "70vh", display: "flex", flexDirection: "column",
        animation: "slideUp 0.25s ease-out",
      }}>
        {/* Handle */}
        <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.2)", margin: "12px auto 4px" }} />
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 16px 12px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>{reel.comment_count.toLocaleString()} comments</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.5)", display: "flex" }}><X size={20} /></button>
        </div>

        {/* Comments list */}
        <div style={{ flex: 1, overflowY: "auto", padding: "12px 16px" }}>
          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: 32 }}>
              <div style={{ width: 24, height: 24, border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
            </div>
          ) : comments.length === 0 ? (
            <p style={{ color: "rgba(255,255,255,0.3)", textAlign: "center", padding: 32, fontSize: 14 }}>No comments yet. Be the first!</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {comments.map((c, ci) => (
                <div key={c.id ?? ci} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <Avatar user={{ username: c.author_username, display_name: c.author_display_name, avatar_url: c.author_avatar_url, is_online: false }} size={32} />
                  <div style={{ flex: 1 }}>
                    <div style={{ background: "rgba(255,255,255,0.06)", padding: "8px 12px", borderRadius: "4px 12px 12px 12px" }}>
                      <p style={{ fontWeight: 700, fontSize: 13, color: "#fff", marginBottom: 2 }}>{c.author_username}</p>
                      <p style={{ fontSize: 13, color: "rgba(255,255,255,0.85)", lineHeight: 1.5 }}>{c.content}</p>
                    </div>
                    <div style={{ display: "flex", gap: 14, marginTop: 4, paddingLeft: 4 }}>
                      <span style={{ fontSize: 11, color: "rgba(255,255,255,0.3)" }}>
                        {new Date(c.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </span>
                      {c.like_count > 0 && <span style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>{c.like_count} likes</span>}
                      <button onClick={() => { setReplyTo(c); inputRef.current?.focus(); }} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.4)", fontSize: 11, fontWeight: 600, padding: 0, fontFamily: "inherit" }}>Reply</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input */}
        {replyTo && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 16px", background: "rgba(255,255,255,0.04)", fontSize: 12, color: "rgba(255,255,255,0.5)" }}>
            <ChevronUp size={14} />
            <span>Replying to <strong style={{ color: "#fff" }}>@{replyTo.author_username}</strong></span>
            <button onClick={() => setReplyTo(null)} style={{ marginLeft: "auto", background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.4)" }}><X size={14} /></button>
          </div>
        )}
        <div style={{ display: "flex", gap: 10, padding: "10px 16px", borderTop: "1px solid rgba(255,255,255,0.08)", alignItems: "center" }}>
          <input
            ref={inputRef}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => e.key === "Enter" && submit()}
            placeholder="Add a comment..."
            style={{ flex: 1, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 20, padding: "9px 16px", color: "#fff", fontSize: 14, outline: "none", fontFamily: "inherit" }}
          />
          <button onClick={submit} disabled={!text.trim()} style={{ background: text.trim() ? "#fff" : "rgba(255,255,255,0.1)", border: "none", borderRadius: "50%", width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", cursor: text.trim() ? "pointer" : "default", transition: "background 0.15s" }}>
            <Send size={16} color={text.trim() ? "#000" : "rgba(255,255,255,0.3)"} />
          </button>
        </div>
      </div>
    </>
  );
}

// ── Share Sheet ───────────────────────────────────────────────────────────────
function ShareSheet({ reel, onClose }: { reel: Reel; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = `${typeof window !== "undefined" ? window.location.origin : ""}/reels/${reel.id}`;

  function copyLink() {
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  }

  const shareOptions = [
    { icon: "💬", label: "Send in Message" },
    { icon: "📖", label: "Share to Story" },
    { icon: "📤", label: "Share to Feed" },
    { icon: "🔗", label: "Copy Link",    action: copyLink },
  ];

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 200, backdropFilter: "blur(4px)" }} />
      <div style={{
        position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 201,
        background: "#111", borderRadius: "20px 20px 0 0",
        padding: "12px 0 32px",
        animation: "slideUp 0.25s ease-out",
      }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.2)", margin: "0 auto 16px" }} />
        <h3 style={{ fontSize: 15, fontWeight: 700, color: "#fff", textAlign: "center", marginBottom: 20 }}>Share</h3>
        {/* Copy link bar */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", background: "rgba(255,255,255,0.05)", margin: "0 16px 16px", borderRadius: 12 }}>
          <Link2 size={16} color="rgba(255,255,255,0.4)" />
          <p style={{ flex: 1, fontSize: 13, color: "rgba(255,255,255,0.5)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{link}</p>
          <button onClick={copyLink} style={{ background: copied ? "#22c55e" : "rgba(255,255,255,0.12)", border: "none", borderRadius: 8, padding: "5px 12px", cursor: "pointer", color: "#fff", fontWeight: 600, fontSize: 12, display: "flex", alignItems: "center", gap: 5, transition: "background 0.15s" }}>
            {copied ? <><Check size={12} /> Copied!</> : "Copy"}
          </button>
        </div>
        {/* Share options */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          {shareOptions.map(opt => (
            <button
              key={opt.label}
              onClick={opt.action ?? onClose}
              style={{ display: "flex", alignItems: "center", gap: 14, padding: "13px 20px", background: "none", border: "none", cursor: "pointer", color: "#fff", fontSize: 15, fontFamily: "inherit", textAlign: "left", transition: "background 0.1s" }}
              onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.05)")}
              onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
            >
              <span style={{ fontSize: 20 }}>{opt.icon}</span>
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

// ── Menu Sheet ────────────────────────────────────────────────────────────────
function MenuSheet({ reel, isOwn, onArchive, onClose }: { reel: Reel; isOwn?: boolean; onArchive?: () => void; onClose: () => void }) {
  const options = [
    { label: "Not interested",    icon: <Ban size={18} />, action: onClose },
    { label: "Report",            icon: <Flag size={18} />, action: onClose },
    { label: "Copy link",         icon: <Link2 size={18} />, action: () => { navigator.clipboard.writeText(`${window.location.origin}/reels/${reel.id}`); onClose(); } },
    { label: "About this account",icon: <Info size={18} />, action: onClose },
  ];
  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 200, backdropFilter: "blur(4px)" }} />
      <div style={{
        position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 201,
        background: "#111", borderRadius: "20px 20px 0 0",
        padding: "12px 0 32px", animation: "slideUp 0.25s ease-out",
      }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.2)", margin: "0 auto 16px" }} />
        {isOwn && onArchive && (
          <button
            onClick={onArchive}
            style={{ display: "flex", alignItems: "center", gap: 14, padding: "13px 20px", width: "100%", background: "none", border: "none", cursor: "pointer", color: "#ff4d4d", fontSize: 15, fontFamily: "inherit", textAlign: "left", fontWeight: 600 }}
            onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,80,80,0.1)")}
            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
          >
            <span style={{ fontSize: 20, width: 28, textAlign: "center" }}><X size={18} /></span>
            Archive Post
          </button>
        )}
        {options.map(opt => (
          <button
            key={opt.label} onClick={opt.action}
            style={{ display: "flex", alignItems: "center", gap: 14, padding: "13px 20px", width: "100%", background: "none", border: "none", cursor: "pointer", color: "#fff", fontSize: 15, fontFamily: "inherit", textAlign: "left" }}
            onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.05)")}
            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
          >
            <span style={{ fontSize: 20, width: 28, textAlign: "center" }}>{opt.icon}</span>
            {opt.label}
          </button>
        ))}
        <button onClick={onClose} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "calc(100% - 32px)", margin: "8px 16px 0", padding: "13px", background: "rgba(255,255,255,0.06)", border: "none", borderRadius: 12, cursor: "pointer", color: "#fff", fontSize: 15, fontFamily: "inherit" }}>
          Cancel
        </button>
      </div>
    </>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtNum(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return String(n);
}
