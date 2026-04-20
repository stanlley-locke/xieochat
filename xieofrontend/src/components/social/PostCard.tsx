"use client";
import { useState } from "react";
import { Heart, MessageCircle, Bookmark, Share2, MoreHorizontal, MapPin } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { Post } from "@/src/lib/types";
import { api } from "@/src/lib/api";
import Avatar from "../Avatar";

interface PostCardProps {
  post: Post;
  onCommentsClick?: (post: Post) => void;
}

export default function PostCard({ post: initial, onCommentsClick }: PostCardProps) {
  const [post, setPost] = useState(initial);
  const [imgIndex, setImgIndex] = useState(0);
  const [liking, setLiking] = useState(false);

  async function toggleLike() {
    if (liking) return;
    setLiking(true);
    const wasLiked = post.liked_by_me;
    // Optimistic update
    setPost(p => ({ ...p, liked_by_me: !wasLiked, like_count: wasLiked ? p.like_count - 1 : p.like_count + 1 }));
    try { wasLiked ? await api.unlikePost(post.id) : await api.likePost(post.id); }
    catch { setPost(p => ({ ...p, liked_by_me: wasLiked, like_count: wasLiked ? p.like_count + 1 : p.like_count - 1 })); }
    finally { setLiking(false); }
  }

  async function toggleSave() {
    const wasSaved = post.saved_by_me;
    setPost(p => ({ ...p, saved_by_me: !wasSaved }));
    try { wasSaved ? await api.unsavePost(post.id) : await api.savePost(post.id); }
    catch { setPost(p => ({ ...p, saved_by_me: wasSaved })); }
  }

  const timeAgo = formatDistanceToNow(new Date(post.created_at), { addSuffix: true });

  return (
    <article style={{
      background: "var(--bg-surface)",
      border: "1px solid var(--border)",
      borderRadius: 14,
      overflow: "hidden",
    }}>
      {/* Post header */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px" }}>
        <Avatar
          user={{ 
            display_name: post.author_display_name, 
            username: post.author_username, 
            avatar_url: post.author_avatar_url,
            is_online: false
          }}
          size={36}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>
            {post.author_display_name || post.author_username}
          </p>
          {post.location && (
            <p style={{ fontSize: 11, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 2 }}>
              <MapPin size={10} /> {post.location}
            </p>
          )}
        </div>
        <button style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex" }}>
          <MoreHorizontal size={18} />
        </button>
      </div>

      {/* Media */}
      {post.media_urls.length > 0 && (
        <div style={{ position: "relative", background: "#000", aspectRatio: "1 / 1", overflow: "hidden" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.media_urls[imgIndex]}
            alt={post.caption ?? "Post image"}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
          {post.media_urls.length > 1 && (
            <>
              {/* Dots */}
              <div style={{ position: "absolute", bottom: 10, left: "50%", transform: "translateX(-50%)", display: "flex", gap: 5 }}>
                {post.media_urls.map((_, i) => (
                  <button key={i} onClick={() => setImgIndex(i)}
                    style={{ width: 6, height: 6, borderRadius: "50%", border: "none", cursor: "pointer", padding: 0,
                      background: i === imgIndex ? "#fff" : "rgba(255,255,255,0.4)" }} />
                ))}
              </div>
              {/* Nav arrows */}
              {imgIndex > 0 && (
                <button onClick={() => setImgIndex(i => i - 1)}
                  style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", background: "rgba(0,0,0,0.5)", border: "none", borderRadius: "50%", width: 30, height: 30, cursor: "pointer", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  ‹
                </button>
              )}
              {imgIndex < post.media_urls.length - 1 && (
                <button onClick={() => setImgIndex(i => i + 1)}
                  style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "rgba(0,0,0,0.5)", border: "none", borderRadius: "50%", width: 30, height: 30, cursor: "pointer", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  ›
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Actions */}
      <div style={{ padding: "10px 14px 4px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 8 }}>
          <button onClick={toggleLike} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 5, color: post.liked_by_me ? "#ef4444" : "var(--text-secondary)", padding: 0, transition: "transform 0.1s" }}
            onMouseEnter={e => (e.currentTarget.style.transform = "scale(1.12)")}
            onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}>
            <Heart size={22} fill={post.liked_by_me ? "#ef4444" : "none"} strokeWidth={1.8} />
          </button>
          <button onClick={() => onCommentsClick?.(post)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", color: "var(--text-secondary)", padding: 0, transition: "transform 0.1s" }}
            onMouseEnter={e => (e.currentTarget.style.transform = "scale(1.12)")}
            onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}>
            <MessageCircle size={22} strokeWidth={1.8} />
          </button>
          <button style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", color: "var(--text-secondary)", padding: 0, transition: "transform 0.1s" }}
            onMouseEnter={e => (e.currentTarget.style.transform = "scale(1.12)")}
            onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}>
            <Share2 size={20} strokeWidth={1.8} />
          </button>
          <div style={{ flex: 1 }} />
          <button onClick={toggleSave} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", color: "var(--text-secondary)", padding: 0 }}>
            <Bookmark size={22} fill={post.saved_by_me ? "var(--text-primary)" : "none"} strokeWidth={1.8} color={post.saved_by_me ? "var(--text-primary)" : undefined} />
          </button>
        </div>

        {/* Like count */}
        {post.like_count > 0 && (
          <p style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", marginBottom: 4 }}>
            {post.like_count.toLocaleString()} like{post.like_count !== 1 ? "s" : ""}
          </p>
        )}

        {/* Caption */}
        {post.caption && (
          <p style={{ fontSize: 13, color: "var(--text-primary)", lineHeight: 1.5, marginBottom: 4 }}>
            <span style={{ fontWeight: 600 }}>{post.author_username}</span>{" "}
            {post.caption}
          </p>
        )}

        {/* Tags */}
        {post.tags.length > 0 && (
          <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 4 }}>
            {post.tags.map(t => `#${t}`).join(" ")}
          </p>
        )}

        {/* Comments link */}
        {post.comment_count > 0 && (
          <button onClick={() => onCommentsClick?.(post)}
            style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "var(--text-muted)", padding: 0 }}>
            View all {post.comment_count} comment{post.comment_count !== 1 ? "s" : ""}
          </button>
        )}

        {/* Time */}
        <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>{timeAgo}</p>
      </div>
    </article>
  );
}
