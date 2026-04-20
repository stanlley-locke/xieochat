"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  Heart, MessageCircle, Bookmark, Share2, MoreHorizontal,
  Send, X, ChevronLeft, ChevronRight, Camera,
  CornerDownRight, MinusCircle,
} from "lucide-react";
import Link from "next/link";
import { api } from "@/src/lib/api";
import Avatar from "@/src/components/Avatar";
import StoryRail from "@/src/components/social/StoryRail";
import SuggestionsPanel from "@/src/components/SuggestionsPanel";
import { usePostCreated } from "../layout";
import { useAuth } from "@/src/context/AuthContext";
import type { Post, PostComment } from "@/src/lib/types";
import toast from "react-hot-toast";
import ConfirmModal from "@/src/components/ConfirmModal";

export default function FeedPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmArchive, setConfirmArchive] = useState<Post | null>(null);
  const loaderRef = useRef<HTMLDivElement>(null);
  const { tick } = usePostCreated();

  const loadFeed = useCallback(async (c?: string | null) => {
    try {
      const data = await api.getFeed(c ?? undefined);
      setPosts(p => c ? [...p, ...data.posts] : data.posts);
      setCursor(data.next_cursor ?? null);
    } finally { setLoading(false); }
  }, []);

  // Reload on mount and whenever a post is created
  useEffect(() => {
    setLoading(true);
    setPosts([]);
    loadFeed();
  }, [loadFeed, tick]);

  // Infinite scroll
  useEffect(() => {
    const obs = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && cursor && !loading) {
        setLoading(true);
        loadFeed(cursor);
      }
    }, { rootMargin: "200px" });
    if (loaderRef.current) obs.observe(loaderRef.current);
    return () => obs.disconnect();
  }, [cursor, loading, loadFeed]);

  async function toggleLike(post: Post) {
    setPosts(ps => ps.map(p => p.id === post.id
      ? { ...p, liked_by_me: !p.liked_by_me, like_count: p.liked_by_me ? p.like_count - 1 : p.like_count + 1 }
      : p
    ));
    try {
      if (post.liked_by_me) await api.unlikePost(post.id);
      else await api.likePost(post.id);
    } catch {
      setPosts(ps => ps.map(p => p.id === post.id
        ? { ...p, liked_by_me: post.liked_by_me, like_count: post.like_count }
        : p
      ));
    }
  }

  async function toggleSave(post: Post) {
    setPosts(ps => ps.map(p => p.id === post.id ? { ...p, saved_by_me: !p.saved_by_me } : p));
    try {
      if (post.saved_by_me) await api.unsavePost(post.id);
      else await api.savePost(post.id);
    } catch {}
  }

  async function handleArchive(post: Post) {
    try {
      await api.deletePost(post.id);
      setPosts(ps => ps.filter(p => p.id !== post.id));
      toast.success("Post archived successfully");
    } catch { toast.error("Failed to archive post"); }
    finally { setConfirmArchive(null); }
  }

  return (
    <div style={{ display: "flex", justifyContent: "center", minHeight: "100vh", background: "#000" }}>
      {/* Feed column */}
      <div style={{ width: 470, maxWidth: "100%", paddingTop: 16, paddingBottom: 80 }}>
        <StoryRail />

        {loading && posts.length === 0 ? (
          <div style={{ padding: 48, display: "flex", justifyContent: "center" }}>
            <Spinner />
          </div>
        ) : posts.length === 0 ? (
          <EmptyFeed />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {posts.map(post => (
              <PostCard
                key={post.id}
                post={post}
                onLike={() => toggleLike(post)}
                onSave={() => toggleSave(post)}
                onDelete={() => setConfirmArchive(post)}
              />
            ))}
          </div>
        )}

        <div ref={loaderRef} style={{ padding: 24, display: "flex", justifyContent: "center" }}>
          {loading && posts.length > 0 && <Spinner />}
        </div>
      </div>

      <ConfirmModal
        isOpen={!!confirmArchive}
        title="Archive post?"
        message="This post will be moved to your archived posts in settings."
        confirmLabel="Archive"
        onConfirm={() => confirmArchive && handleArchive(confirmArchive)}
        onCancel={() => setConfirmArchive(null)}
      />

      {/* Right panel — desktop only */}
      <div className="hide-mobile" style={{ paddingTop: 24 }}>
        <SuggestionsPanel />
      </div>
    </div>
  );
}

// ── PostCard ───────────────────────────────────────────────────────────────────
function PostCard({ post, onLike, onSave, onDelete }: { post: Post; onLike: () => void; onSave: () => void; onDelete?: () => void }) {
  const [imgIndex, setImgIndex] = useState(0);
  const [doubleTap, setDoubleTap] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [saved, setSaved] = useState(post.saved_by_me);
  const { user } = useAuth();

  function handleDoubleTap() {
    if (!post.liked_by_me) onLike();
    setDoubleTap(true);
    setTimeout(() => setDoubleTap(false), 700);
  }

  async function openComments() {
    if (showComments) { setShowComments(false); return; }
    setShowComments(true);
    if (comments.length === 0) {
      setCommentsLoading(true);
      try {
        const data = await api.getPostComments(post.id);
        setComments(data);
      } finally { setCommentsLoading(false); }
    }
  }

  async function submitComment() {
    const text = commentText.trim();
    if (!text) return;
    setCommentText("");
    try {
      const c = await api.addComment(post.id, text);
      setComments(cs => [...cs, c]);
    } catch {}
  }

  function handleSave() {
    setSaved(s => !s);
    onSave();
  }

  return (
    <article style={{ marginBottom: 8, borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: 4 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", padding: "12px 4px", gap: 10 }}>
        <div style={{ borderRadius: "50%", padding: 2, background: "linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)" }}>
          <div style={{ borderRadius: "50%", border: "2px solid #000" }}>
            <Avatar user={{ username: post.author_username, display_name: post.author_display_name, avatar_url: post.author_avatar_url, is_online: false }} size={32} />
          </div>
        </div>
        <div style={{ flex: 1 }}>
          <p style={{ fontWeight: 600, fontSize: 13, color: "#fff" }}>{post.author_username}</p>
          {post.location && <p style={{ fontSize: 11, color: "rgba(255,255,255,0.45)" }}>{post.location}</p>}
        </div>
        <div style={{ position: "relative" }}>
          <button onClick={() => setShowMenu(m => !m)} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.6)", padding: 4 }}>
            <MoreHorizontal size={18} />
          </button>
          {showMenu && (
            <div style={{ position: "absolute", right: 0, top: "calc(100% + 4px)", background: "#1a1a1a", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", overflow: "hidden", minWidth: 180, zIndex: 20, boxShadow: "0 8px 24px rgba(0,0,0,0.6)" }}>
              {user?.id === post.author_id && onDelete && (
                <button onClick={() => { setShowMenu(false); onDelete(); }} style={{ display: "block", width: "100%", padding: "12px 16px", background: "transparent", border: "none", color: "#ff4d4d", fontSize: 14, textAlign: "left", cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }}
                  onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,80,80,0.1)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                >Archive Post</button>
              )}
              {[["Report", false], ["Copy link", false], ["Not interested", false]].map(([label]) => (
                <button key={label as string} onClick={() => setShowMenu(false)} style={{ display: "block", width: "100%", padding: "12px 16px", background: "transparent", border: "none", color: "#fff", fontSize: 14, textAlign: "left", cursor: "pointer", fontFamily: "inherit" }}
                  onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                >{label as string}</button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Media */}
      {post.media_urls.length > 0 && (
        <div style={{ position: "relative", background: "#111", userSelect: "none" }} onDoubleClick={handleDoubleTap}>
          {post.media_type === "video"
            ? <video src={post.media_urls[imgIndex]} controls style={{ width: "100%", aspectRatio: "1", objectFit: "cover", display: "block" }} />
            : <img src={post.media_urls[imgIndex]} alt="" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", display: "block" }} />
          }
          {/* Nav arrows */}
          {post.media_urls.length > 1 && (
            <>
              {imgIndex > 0 && (
                <button onClick={() => setImgIndex(i => i - 1)} style={{ position: "absolute", top: "50%", left: 10, transform: "translateY(-50%)", background: "rgba(0,0,0,0.5)", border: "none", borderRadius: "50%", width: 28, height: 28, cursor: "pointer", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}>
                  <ChevronLeft size={16} />
                </button>
              )}
              {imgIndex < post.media_urls.length - 1 && (
                <button onClick={() => setImgIndex(i => i + 1)} style={{ position: "absolute", top: "50%", right: 10, transform: "translateY(-50%)", background: "rgba(0,0,0,0.5)", border: "none", borderRadius: "50%", width: 28, height: 28, cursor: "pointer", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}>
                  <ChevronRight size={16} />
                </button>
              )}
              {/* Dots */}
              <div style={{ position: "absolute", bottom: 10, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 5 }}>
                {post.media_urls.map((_, i) => (
                  <button key={i} onClick={() => setImgIndex(i)} style={{ width: i === imgIndex ? 6 : 5, height: i === imgIndex ? 6 : 5, borderRadius: "50%", background: i === imgIndex ? "#fff" : "rgba(255,255,255,0.4)", border: "none", cursor: "pointer", padding: 0, transition: "all 0.15s" }} />
                ))}
              </div>
            </>
          )}
          {/* Double-tap heart */}
          {doubleTap && (
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
              <Heart size={80} fill="#fff" color="#fff" style={{ opacity: 0.9, animation: "heartPop 0.6s ease-out forwards" }} />
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div style={{ padding: "10px 4px 4px", display: "flex", alignItems: "center", gap: 14 }}>
        <button onClick={onLike} style={{ background: "none", border: "none", cursor: "pointer", padding: 2, display: "flex", color: post.liked_by_me ? "#ff3b5c" : "#fff", transition: "transform 0.15s" }}
          onMouseEnter={e => (e.currentTarget.style.transform = "scale(1.15)")}
          onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
        >
          <Heart size={24} fill={post.liked_by_me ? "#ff3b5c" : "none"} strokeWidth={1.8} />
        </button>
        <button onClick={openComments} style={{ background: "none", border: "none", cursor: "pointer", padding: 2, color: showComments ? "#fff" : "rgba(255,255,255,0.75)" }}>
          <MessageCircle size={24} strokeWidth={1.8} />
        </button>
        <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2, color: "rgba(255,255,255,0.75)" }}>
          <Share2 size={24} strokeWidth={1.8} />
        </button>
        <div style={{ flex: 1 }} />
        <button onClick={handleSave} style={{ background: "none", border: "none", cursor: "pointer", padding: 2, color: "#fff" }}>
          <Bookmark size={24} fill={saved ? "#fff" : "none"} strokeWidth={1.8} />
        </button>
      </div>

      {/* Likes */}
      {post.like_count > 0 && (
        <p style={{ fontSize: 13, fontWeight: 600, color: "#fff", padding: "0 4px 4px" }}>{post.like_count.toLocaleString()} like{post.like_count !== 1 ? "s" : ""}</p>
      )}

      {/* Caption */}
      {post.caption && (
        <p style={{ fontSize: 14, color: "#fff", padding: "0 4px 4px", lineHeight: 1.5 }}>
          <span style={{ fontWeight: 600, marginRight: 6 }}>{post.author_username}</span>{post.caption}
          {post.tags && post.tags.length > 0 && (
            <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 13 }}> {post.tags.map(t => `#${t}`).join(" ")}</span>
          )}
        </p>
      )}

      {/* Comments preview */}
      <div style={{ padding: "2px 4px 8px" }}>
        {post.comment_count > 0 && !showComments && (
          <button onClick={openComments} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, color: "rgba(255,255,255,0.4)", fontSize: 13, fontFamily: "inherit" }}>
            View all {post.comment_count} comment{post.comment_count !== 1 ? "s" : ""}
          </button>
        )}
        {showComments && (
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 8 }}>
            {commentsLoading ? (
              <div style={{ display: "flex", justifyContent: "center", padding: 12 }}><Spinner /></div>
            ) : comments.length === 0 ? (
              <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 13 }}>No comments yet. Be the first!</p>
            ) : (
              <CommentThread postId={post.id} comments={comments} onUpdate={setComments} />
            )}
            {/* Input */}
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8, borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 8 }}>
              <input
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                onKeyDown={e => e.key === "Enter" && submitComment()}
                placeholder="Add a comment..."
                style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#fff", fontSize: 13, fontFamily: "inherit" }}
              />
              {commentText.trim() && (
                <button onClick={submitComment} style={{ background: "none", border: "none", cursor: "pointer", color: "#fff", display: "flex" }}>
                  <Send size={18} />
                </button>
              )}
            </div>
          </div>
        )}
        <p style={{ fontSize: 10, color: "rgba(255,255,255,0.25)", textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 4 }}>
          {new Date(post.created_at).toLocaleDateString("en-US", { month: "long", day: "numeric" })}
        </p>
      </div>
    </article>
  );
}

// ── Threaded Comment System ───────────────────────────────────────────────────
function CommentThread({ postId, comments, onUpdate }: {
  postId: string;
  comments: PostComment[];
  onUpdate: (cs: PostComment[]) => void;
}) {
  if (comments.length === 0) return <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 13 }}>No comments yet. Be the first!</p>;
  const roots = comments.filter(c => !c.reply_to);
  const childMap = (parentId: string) => comments.filter(c => c.reply_to === parentId);
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {roots.map(c => (
        <CommentNode key={c.id} comment={c} replies={childMap(c.id!)} allComments={comments} postId={postId} onUpdate={onUpdate} depth={0} />
      ))}
    </div>
  );
}

function CommentNode({ comment: c, replies, allComments, postId, onUpdate, depth }: {
  comment: PostComment; replies: PostComment[]; allComments: PostComment[];
  postId: string; onUpdate: (cs: PostComment[]) => void; depth: number;
}) {
  const [liked, setLiked] = useState(c.liked_by_me);
  const [likeCount, setLikeCount] = useState(c.like_count);
  const [showReply, setShowReply] = useState(false);
  const [replyText, setReplyText] = useState(`@${c.author_username} `);
  const [collapsed, setCollapsed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleLike() { setLiked(l => !l); setLikeCount(n => n + (liked ? -1 : 1)); }

  async function submitReply() {
    const text = replyText.trim();
    if (!text) return;
    setShowReply(false);
    try { const nc = await api.addComment(postId, text, c.id); onUpdate([...allComments, nc]); } catch {}
  }

  function openReply() {
    setShowReply(r => !r);
    if (!showReply) setTimeout(() => inputRef.current?.focus(), 80);
  }

  const ml = Math.min(depth, 4) * 18;
  const parent = c.reply_to ? allComments.find(x => x.id === c.reply_to) : null;

  return (
    <div style={{ position: "relative" }}>
      {depth > 0 && (
        <div style={{ position: "absolute", left: ml - 11, top: 0, bottom: 0, width: 2, background: "rgba(255,255,255,0.08)", borderRadius: 2 }} />
      )}
      <div style={{ marginLeft: ml, paddingTop: 8 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
          <Link href={`/profile/${c.author_username}`} style={{ textDecoration: "none", flexShrink: 0 }}>
            <Avatar user={{ username: c.author_username, display_name: c.author_display_name, avatar_url: c.author_avatar_url, is_online: false }} size={26} />
          </Link>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: "4px 12px 12px 12px", padding: "7px 10px" }}>
              {parent && (
                <p style={{ fontSize: 11, color: "rgba(255,255,255,0.28)", marginBottom: 2, display: "flex", alignItems: "center", gap: 3 }}>
                  <CornerDownRight size={11} /> Replying to <strong style={{ color: "rgba(255,255,255,0.45)" }}>@{parent.author_username}</strong>
                </p>
              )}
              <span style={{ fontWeight: 700, fontSize: 12, color: "#fff", marginRight: 6 }}>{c.author_username}</span>
              <span style={{ fontSize: 13, color: "rgba(255,255,255,0.85)", lineHeight: 1.5, wordBreak: "break-word" }}>{c.content}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 4, paddingLeft: 4 }}>
              <span style={{ fontSize: 11, color: "rgba(255,255,255,0.25)" }}>{relTime(c.created_at)}</span>
              <button onClick={handleLike} style={{ display: "flex", alignItems: "center", gap: 3, background: "none", border: "none", cursor: "pointer", padding: 0, color: liked ? "#ff3b5c" : "rgba(255,255,255,0.35)", fontSize: 11, fontFamily: "inherit", fontWeight: 600 }}>
                <Heart size={11} fill={liked ? "#ff3b5c" : "none"} />{likeCount > 0 && <span>{likeCount}</span>}
              </button>
              <button onClick={openReply} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, color: showReply ? "#fff" : "rgba(255,255,255,0.35)", fontSize: 11, fontWeight: 700, fontFamily: "inherit", display: "flex", alignItems: "center", gap: 3 }}>
                <CornerDownRight size={11} /> Reply
              </button>
              {replies.length > 0 && (
                <button onClick={() => setCollapsed(x => !x)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, color: "rgba(255,255,255,0.3)", fontSize: 11, fontFamily: "inherit", display: "flex", alignItems: "center", gap: 3 }}>
                  <MinusCircle size={11} /> {collapsed ? `Show ${replies.length}` : "Hide"}
                </button>
              )}
            </div>
            {showReply && (
              <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 6, paddingLeft: 4 }}>
                <input ref={inputRef} value={replyText} onChange={e => setReplyText(e.target.value)} onKeyDown={e => e.key === "Enter" && submitReply()}
                  style={{ flex: 1, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16, padding: "5px 12px", color: "#fff", fontSize: 12, outline: "none", fontFamily: "inherit" }} />
                <button onClick={submitReply} disabled={!replyText.trim()} style={{ background: "none", border: "none", cursor: "pointer", color: replyText.trim() ? "#fff" : "rgba(255,255,255,0.2)", display: "flex" }}><Send size={13} /></button>
                <button onClick={() => setShowReply(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.3)", display: "flex" }}><X size={13} /></button>
              </div>
            )}
          </div>
        </div>
      </div>
      {!collapsed && replies.map(r => (
        <CommentNode key={r.id} comment={r} replies={allComments.filter(x => x.reply_to === r.id)} allComments={allComments} postId={postId} onUpdate={onUpdate} depth={depth + 1} />
      ))}
    </div>
  );
}

function relTime(ts: string): string {
  const m = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

function EmptyFeed() {
  return (
    <div style={{ padding: "60px 24px", textAlign: "center" }}>
      <Camera size={48} style={{ opacity: 0.12, marginBottom: 16, display: "block", margin: "0 auto 16px" }} />
      <h2 style={{ color: "#fff", fontWeight: 600, marginBottom: 8, fontSize: 18 }}>Your feed is empty</h2>
      <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 14, maxWidth: 280, margin: "0 auto" }}>
        Follow people to see their posts here. Discover creators in Explore.
      </p>
    </div>
  );
}

function Spinner() {
  return <div style={{ width: 24, height: 24, border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />;
}
