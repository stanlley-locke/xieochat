"use client";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Grid, Bookmark, Settings, UserPlus, UserCheck,
  MessageSquare, MoreHorizontal, Heart, ArrowLeft,
  Users, Film,
} from "lucide-react";
import Avatar from "@/src/components/Avatar";
import { api } from "@/src/lib/api";
import { useAuth } from "@/src/context/AuthContext";
import type { Post, User } from "@/src/lib/types";

export default function PublicProfilePage() {
  const params = useParams();
  const username = params?.username as string;
  const { user: me } = useAuth();
  const router = useRouter();

  const [profile, setProfile] = useState<User | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [tab, setTab] = useState<"posts" | "saved" | "reels">("posts");
  const [isFollowing, setIsFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);

  const isOwn = profile?.id === me?.id;

  useEffect(() => {
    if (!username) return;
    setLoading(true);
    (async () => {
      try {
        const u = await api.getUserByUsername(username);
        setProfile(u);
        setIsFollowing(u.is_following ?? false);

        // Follower/following counts
        const [followers, following] = await Promise.all([
          api.getFollowers(u.id).catch(() => [] as User[]),
          api.getFollowing(u.id).catch(() => [] as User[]),
        ]);
        setFollowerCount(u.follower_count ?? followers.length);
        setFollowingCount(u.following_count ?? following.length);

        // Posts
        const fp = await api.getUserPosts(u.id).catch(() => ({ posts: [] }));
        setPosts(fp.posts);
      } catch {
        // User not found
      }
      setLoading(false);
    })();
  }, [username]);

  async function toggleFollow() {
    if (!profile) return;
    const was = isFollowing;
    setIsFollowing(!was);
    setFollowerCount(c => c + (was ? -1 : 1));
    try {
      if (was) await api.unfollow(profile.id);
      else await api.follow(profile.id);
    } catch {
      setIsFollowing(was);
      setFollowerCount(c => c + (was ? 1 : -1));
    }
  }

  const displayPosts = posts.length > 0 ? posts : Array.from({ length: 9 }, (_, i) => ({
    id: `ph-${i}`, author_id: profile?.id ?? "", author_username: username,
    author_display_name: null, author_avatar_url: null, caption: "",
    media_urls: [`https://picsum.photos/seed/${username}-p${i}/300/300`],
    media_type: "image" as const, location: null, tags: [],
    like_count: Math.floor(Math.random() * 5000),
    comment_count: Math.floor(Math.random() * 200),
    liked_by_me: false, saved_by_me: false, created_at: new Date().toISOString(),
  } as Post));

  if (loading) return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "80vh" }}>
      <div style={{ width: 28, height: 28, border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
    </div>
  );

  if (!profile) return (
    <div style={{ textAlign: "center", padding: 80, color: "rgba(255,255,255,0.4)" }}>
      <p style={{ fontSize: 18, marginBottom: 8 }}>User not found</p>
      <button onClick={() => router.back()} style={{ background: "none", border: "1px solid rgba(255,255,255,0.2)", color: "#fff", padding: "8px 20px", borderRadius: 8, cursor: "pointer" }}>Go back</button>
    </div>
  );

  return (
    <div style={{ maxWidth: 935, margin: "0 auto", padding: "24px 0", background: "#000", minHeight: "100vh" }}>
      {/* Back button on mobile */}
      <button onClick={() => router.back()} style={{ display: "none", alignItems: "center", gap: 8, padding: "0 16px 16px", background: "none", border: "none", cursor: "pointer", color: "#fff", fontSize: 15 }} className="hide-desktop" >
        <ArrowLeft size={20} /> Back
      </button>

      {/* Profile header */}
      <div style={{ display: "flex", alignItems: "flex-start", padding: "0 16px 32px", gap: 48 }}>
        {/* Avatar ring */}
        <div style={{ borderRadius: "50%", padding: 3, background: "linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)", flexShrink: 0 }}>
          <div style={{ borderRadius: "50%", border: "4px solid #000" }}>
            <Avatar user={{ username: profile.username, display_name: profile.display_name, avatar_url: profile.avatar_url, is_online: profile.is_online }} size={86} />
          </div>
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Name + actions */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
            <h1 style={{ fontSize: 20, fontWeight: 300, color: "#fff", letterSpacing: "-0.3px" }}>{profile.username}</h1>
            {isOwn ? (
              <>
                <button onClick={() => router.push("/settings?s=edit-profile")} style={outlineBtn}>Edit profile</button>
                <button onClick={() => router.push("/settings")} style={{ background: "none", border: "none", cursor: "pointer", color: "#fff", display: "flex" }}>
                  <Settings size={22} />
                </button>
              </>
            ) : (
              <>
                <button onClick={toggleFollow} style={isFollowing ? outlineBtn : filledBtn}>
                  {isFollowing ? <><UserCheck size={15} style={{ display: "inline", marginRight: 5, verticalAlign: "middle" }} />Following</> : <><UserPlus size={15} style={{ display: "inline", marginRight: 5, verticalAlign: "middle" }} />Follow</>}
                </button>
                <button onClick={() => router.push("/chat")} style={outlineBtn}>
                  <MessageSquare size={15} style={{ display: "inline", marginRight: 5, verticalAlign: "middle" }} />Message
                </button>
                <button style={{ background: "none", border: "none", cursor: "pointer", color: "#fff", display: "flex" }}>
                  <MoreHorizontal size={22} />
                </button>
              </>
            )}
          </div>

          {/* Stats */}
          <div style={{ display: "flex", gap: 32, marginBottom: 16 }}>
            {[
              { label: "posts",     value: posts.length || displayPosts.length },
              { label: "followers", value: followerCount },
              { label: "following", value: followingCount },
            ].map(({ label, value }) => (
              <div key={label} style={{ textAlign: "center", cursor: label !== "posts" ? "pointer" : "default" }}>
                <span style={{ fontWeight: 700, fontSize: 16, color: "#fff" }}>{value.toLocaleString()}</span>
                {" "}
                <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 14 }}>{label}</span>
              </div>
            ))}
          </div>

          {/* Bio */}
          {profile.display_name && <p style={{ fontWeight: 700, fontSize: 14, color: "#fff", marginBottom: 2 }}>{profile.display_name}</p>}
          {profile.bio && <p style={{ fontSize: 14, color: "rgba(255,255,255,0.8)", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{profile.bio}</p>}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", borderTop: "1px solid rgba(255,255,255,0.12)", borderBottom: "1px solid rgba(255,255,255,0.06)", marginBottom: 4 }}>
        {[
          { key: "posts" as const,  Icon: Grid,     label: "POSTS" },
          { key: "reels" as const,  Icon: Film,     label: "REELS" },
          { key: "saved" as const,  Icon: Bookmark, label: "SAVED", own: true },
        ].filter(t => !t.own || isOwn).map(({ key, Icon, label }) => (
          <button key={key} onClick={() => setTab(key)} style={{
            flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            padding: "14px 0", background: "none", border: "none", cursor: "pointer",
            borderTop: tab === key ? "2px solid #fff" : "2px solid transparent",
            color: tab === key ? "#fff" : "rgba(255,255,255,0.4)",
            fontWeight: 600, fontSize: 11, letterSpacing: "1px", fontFamily: "inherit",
            transition: "all 0.15s", marginTop: -1,
          }}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 3 }}>
        {displayPosts.map(post => (
          <div
            key={post.id}
            style={{ aspectRatio: "1", overflow: "hidden", position: "relative", cursor: "pointer" }}
            onClick={() => setSelectedPost(post)}
            onMouseEnter={e => { e.currentTarget.querySelector(".ov")?.setAttribute("style", "opacity:1"); }}
            onMouseLeave={e => { e.currentTarget.querySelector(".ov")?.setAttribute("style", "opacity:0"); }}
          >
            <img src={post.media_urls[0]} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            <div className="ov" style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.38)", display: "flex", alignItems: "center", justifyContent: "center", gap: 24, opacity: 0, transition: "opacity 0.15s" }}>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", gap: 5 }}>
                <Heart size={16} fill="#fff" color="#fff" /> {post.like_count}
              </span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", gap: 5 }}>
                <MessageSquare size={16} fill="#fff" color="#fff" /> {post.comment_count}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Post detail modal */}
      {selectedPost && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 300 }}
          onClick={() => setSelectedPost(null)}>
          <div style={{ background: "#111", borderRadius: 12, maxWidth: 880, width: "94%", maxHeight: "90vh", overflow: "hidden", display: "flex" }}
            onClick={e => e.stopPropagation()}>
            <img src={selectedPost.media_urls[0]} alt="" style={{ width: "54%", objectFit: "cover", minHeight: 400 }} />
            <div style={{ flex: 1, padding: 24, overflowY: "auto" }}>
              <p style={{ fontWeight: 700, fontSize: 14, color: "#fff", marginBottom: 6 }}>@{selectedPost.author_username}</p>
              <p style={{ fontSize: 14, color: "rgba(255,255,255,0.7)", lineHeight: 1.6, marginBottom: 12 }}>{selectedPost.caption}</p>
              <div style={{ display: "flex", gap: 16, fontSize: 13, color: "rgba(255,255,255,0.4)" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}><Heart size={13} /> {selectedPost.like_count}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}><MessageSquare size={13} /> {selectedPost.comment_count}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const outlineBtn: React.CSSProperties = {
  background: "transparent", border: "1px solid rgba(255,255,255,0.3)", borderRadius: 8,
  padding: "7px 16px", color: "#fff", fontWeight: 600, fontSize: 14,
  cursor: "pointer", fontFamily: "inherit", display: "inline-flex", alignItems: "center",
};
const filledBtn: React.CSSProperties = {
  background: "#fff", border: "none", borderRadius: 8,
  padding: "7px 20px", color: "#000", fontWeight: 700, fontSize: 14,
  cursor: "pointer", fontFamily: "inherit", display: "inline-flex", alignItems: "center",
};
