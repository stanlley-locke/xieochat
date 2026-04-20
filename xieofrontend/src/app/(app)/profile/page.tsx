"use client";
import { useState, useEffect } from "react";
import { Grid, Bookmark, Settings, UserPlus, UserMinus, MessageSquare, MoreHorizontal, Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import Avatar from "@/src/components/Avatar";
import { api } from "@/src/lib/api";
import { useAuth } from "@/src/context/AuthContext";
import type { Post, User } from "@/src/lib/types";

interface ProfileData extends User {
  follower_count?: number;
  following_count?: number;
  post_count?: number;
  is_following?: boolean;
}

export default function ProfilePage() {
  const { user: me } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [tab, setTab] = useState<"posts" | "saved">("posts");
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const u = await api.getMe();
        setProfile({ ...u, follower_count: 0, following_count: 0, post_count: 0 });
        const fp = await api.getUserPosts(u.id);
        setPosts(fp.posts);
      } catch {}
      setLoading(false);
    })();
  }, []);

  const isOwn = profile?.id === me?.id;

  async function toggleFollow() {
    if (!profile) return;
    try {
      if (isFollowing) { await api.unfollow(profile.id); setIsFollowing(false); }
      else { await api.follow(profile.id); setIsFollowing(true); }
    } catch {}
  }

  // Pad posts with placeholders to have something to show
  const displayPosts = posts.length > 0 ? posts : Array.from({ length: 9 }, (_, i) => ({
    id: `ph-${i}`, author_id: "", author_username: profile?.username || "",
    author_display_name: null, author_avatar_url: null, caption: "",
    media_urls: [`https://picsum.photos/seed/prof${i}/300/300`],
    media_type: "image", location: null, tags: [],
    like_count: Math.floor(Math.random() * 5000),
    comment_count: Math.floor(Math.random() * 200),
    liked_by_me: false, saved_by_me: false, created_at: new Date().toISOString(),
  } as Post));

  if (loading) return <div style={{ display: "flex", justifyContent: "center", padding: 80 }}><Spinner /></div>;

  return (
    <div style={{ maxWidth: 935, margin: "0 auto", padding: "24px 0", background: "#000", minHeight: "100vh" }}>
      {/* Profile header */}
      <div style={{ display: "flex", alignItems: "flex-start", padding: "0 16px 32px", gap: 48 }}>
        {/* Avatar */}
        <div style={{
          borderRadius: "50%", padding: 3,
          background: "linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)",
          flexShrink: 0,
        }}>
          <div style={{ borderRadius: "50%", border: "4px solid #000" }}>
            <Avatar user={profile ? { username: profile.username, display_name: profile.display_name, avatar_url: profile.avatar_url, is_online: profile.is_online } : null} size={86} />
          </div>
        </div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16, flexWrap: "wrap" }}>
            <h1 style={{ fontSize: 20, fontWeight: 300, color: "#fff", letterSpacing: "-0.3px" }}>{profile?.username}</h1>

            {isOwn ? (
              <>
                <button onClick={() => router.push("/settings?s=edit-profile")} style={outlineBtn}>Edit profile</button>
                <button onClick={() => router.push("/settings")} style={{ background: "none", border: "none", cursor: "pointer", color: "#fff" }}>
                  <Settings size={22} />
                </button>
              </>
            ) : (
              <>
                <button onClick={toggleFollow} style={isFollowing ? outlineBtn : filledBtn}>
                  {isFollowing ? "Following" : "Follow"}
                </button>
                <button onClick={() => router.push("/chat")} style={outlineBtn}>Message</button>
                <button style={{ background: "none", border: "none", cursor: "pointer", color: "#fff" }}>
                  <MoreHorizontal size={22} />
                </button>
              </>
            )}
          </div>

          {/* Stats */}
          <div style={{ display: "flex", gap: 32, marginBottom: 16 }}>
            {[
              { label: "posts", value: displayPosts.length },
              { label: "followers", value: profile?.follower_count ?? 0 },
              { label: "following", value: profile?.following_count ?? 0 },
            ].map(({ label, value }) => (
              <div key={label} style={{ textAlign: "center" }}>
                <span style={{ fontWeight: 700, fontSize: 16, color: "#fff" }}>{value.toLocaleString()}</span>
                <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 14, marginLeft: 4 }}>{label}</span>
              </div>
            ))}
          </div>

          {/* Bio */}
          <div>
            {profile?.display_name && <p style={{ fontWeight: 700, fontSize: 14, color: "#fff" }}>{profile.display_name}</p>}
            {profile?.bio && <p style={{ fontSize: 14, color: "#fff", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{profile.bio}</p>}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", borderTop: "1px solid rgba(255,255,255,0.12)", marginBottom: 4 }}>
        {[
          { key: "posts" as const,  Icon: Grid,     label: "POSTS" },
          { key: "saved" as const,  Icon: Bookmark, label: "SAVED" },
        ].map(({ key, Icon, label }) => (
          <button key={key} onClick={() => setTab(key)} style={{
            flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            padding: "14px 0", background: "none", border: "none", cursor: "pointer",
            borderTop: tab === key ? "2px solid #fff" : "2px solid transparent",
            color: tab === key ? "#fff" : "rgba(255,255,255,0.4)",
            fontWeight: 600, fontSize: 11, letterSpacing: "1px", fontFamily: "inherit",
            transition: "all 0.15s",
          }}>
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 3 }}>
        {displayPosts.map(post => (
          <div key={post.id}
            style={{ aspectRatio: "1", overflow: "hidden", position: "relative", cursor: "pointer" }}
            onClick={() => setSelectedPost(post)}
            onMouseEnter={e => { e.currentTarget.querySelector(".ov")?.setAttribute("style", "opacity:1"); }}
            onMouseLeave={e => { e.currentTarget.querySelector(".ov")?.setAttribute("style", "opacity:0"); }}
          >
            <img src={post.media_urls[0]} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <div className="ov" style={{
            position: "absolute", inset: 0, background: "rgba(0,0,0,0.35)",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 24,
            opacity: 0, transition: "opacity 0.15s",
            }}>
            <span style={{ color: "#fff", fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", gap: 5 }}>
            <Heart size={16} fill="#fff" color="#fff" /> {post.like_count.toLocaleString()}
            </span>
            <span style={{ color: "#fff", fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", gap: 5 }}>
            <MessageSquare size={16} fill="#fff" color="#fff" /> {post.comment_count.toLocaleString()}
            </span>
            </div>
          </div>
        ))}
      </div>

      {/* Post detail modal */}
      {selectedPost && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200,
        }} onClick={() => setSelectedPost(null)}>
          <div style={{ background: "#1a1a1a", borderRadius: 8, maxWidth: 900, width: "90%", maxHeight: "90vh", overflow: "hidden", display: "flex" }} onClick={e => e.stopPropagation()}>
            <img src={selectedPost.media_urls[0]} alt="" style={{ width: "50%", objectFit: "cover" }} />
            <div style={{ flex: 1, padding: 24, overflowY: "auto" }}>
              <p style={{ fontWeight: 700, fontSize: 14, color: "#fff", marginBottom: 8 }}>{selectedPost.author_username}</p>
              <p style={{ fontSize: 14, color: "rgba(255,255,255,0.7)", lineHeight: 1.6 }}>{selectedPost.caption}</p>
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
  cursor: "pointer", fontFamily: "inherit",
};
const filledBtn: React.CSSProperties = {
  background: "#0095f6", border: "none", borderRadius: 8,
  padding: "7px 20px", color: "#fff", fontWeight: 600, fontSize: 14,
  cursor: "pointer", fontFamily: "inherit",
};

function Spinner() {
  return <div style={{ width: 28, height: 28, border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />;
}
