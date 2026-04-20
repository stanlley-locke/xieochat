"use client";
import { useState, useEffect } from "react";
import { Plus } from "lucide-react";
import { api } from "@/src/lib/api";
import Avatar from "@/src/components/Avatar";
import { useAuth } from "@/src/context/AuthContext";
import type { StoryGroup } from "@/src/lib/types";

export default function StoryRail() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [viewing, setViewing] = useState<StoryGroup | null>(null);
  const [storyIdx, setStoryIdx] = useState(0);

  useEffect(() => {
    api.getStories().then(setGroups).catch(() => {
      // Mock data
      setGroups(Array.from({ length: 6 }, (_, i) => ({
        user_id: `u-${i}`, username: `user_${i}`,
        display_name: `User ${i}`, avatar_url: null,
        all_viewed: i > 2,
        stories: [{
          id: `s-${i}`, author_id: `u-${i}`, author_username: `user_${i}`,
          author_display_name: `User ${i}`, author_avatar_url: null,
          media_url: `https://picsum.photos/seed/st${i}/400/700`,
          media_type: "image" as const, duration_ms: 5000,
          viewed: i > 2, created_at: new Date().toISOString(), expires_at: new Date().toISOString(),
        }],
      })));
    });
  }, []);

  function open(group: StoryGroup, idx: number) {
    setViewing(group);
    setStoryIdx(idx);
    api.viewStory(group.stories[idx]?.id).catch(() => {});
  }

  function advance() {
    if (!viewing) return;
    if (storyIdx < viewing.stories.length - 1) {
      const next = storyIdx + 1;
      setStoryIdx(next);
      api.viewStory(viewing.stories[next].id).catch(() => {});
    } else {
      setViewing(null);
    }
  }

  return (
    <>
      {/* Rail */}
      <div style={{
        display: "flex", gap: 16, overflowX: "auto", padding: "0 4px 20px",
        scrollbarWidth: "none", marginBottom: 8,
      }}>
        {/* Add story */}
        <StoryItem
          label="Your story"
          avatarUrl={user?.avatar_url ?? null}
          username={user?.username ?? ""}
          displayName={null}
          allViewed={false}
          isOwn
          onClick={() => {}}
        />
        {/* Others */}
        {groups.map((g, i) => (
          <StoryItem
            key={g.user_id}
            label={g.username}
            avatarUrl={g.avatar_url}
            username={g.username}
            displayName={g.display_name}
            allViewed={g.all_viewed}
            onClick={() => open(g, 0)}
          />
        ))}
      </div>

      {/* Story viewer overlay */}
      {viewing && (
        <div style={{
          position: "fixed", inset: 0, background: "#000", zIndex: 400,
          display: "flex", alignItems: "center", justifyContent: "center",
        }} onClick={advance}>
          {viewing.stories[storyIdx] && (
            <>
              <img
                src={viewing.stories[storyIdx].media_url}
                alt=""
                style={{ height: "100%", maxWidth: "100%", objectFit: "contain" }}
              />
              {/* Progress bars */}
              <div style={{ position: "absolute", top: 16, left: 16, right: 16, display: "flex", gap: 4 }}>
                {viewing.stories.map((_, i) => (
                  <div key={i} style={{
                    flex: 1, height: 2, borderRadius: 1,
                    background: i < storyIdx ? "#fff" : i === storyIdx ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.3)",
                  }} />
                ))}
              </div>
              {/* Author */}
              <div style={{ position: "absolute", top: 32, left: 16, display: "flex", alignItems: "center", gap: 8 }}>
                <Avatar user={{ username: viewing.username, display_name: viewing.display_name, avatar_url: viewing.avatar_url, is_online: true }} size={34} />
                <p style={{ fontWeight: 600, fontSize: 13, color: "#fff" }}>{viewing.username}</p>
              </div>
              {/* Close */}
              <button onClick={e => { e.stopPropagation(); setViewing(null); }} style={{
                position: "absolute", top: 28, right: 16, background: "none", border: "none",
                color: "#fff", fontSize: 24, cursor: "pointer", lineHeight: 1,
              }}>×</button>
            </>
          )}
        </div>
      )}
    </>
  );
}

function StoryItem({
  label, avatarUrl, username, displayName, allViewed, isOwn, onClick
}: {
  label: string; avatarUrl: string | null; username: string;
  displayName: string | null; allViewed: boolean; isOwn?: boolean; onClick: () => void;
}) {
  return (
    <button onClick={onClick} style={{
      display: "flex", flexDirection: "column", alignItems: "center", gap: 5,
      background: "none", border: "none", cursor: "pointer", flexShrink: 0, width: 66,
    }}>
      <div style={{
        borderRadius: "50%", padding: 2,
        background: allViewed
          ? "rgba(255,255,255,0.15)"
          : "linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)",
        position: "relative",
      }}>
        <div style={{ borderRadius: "50%", border: "2.5px solid #000" }}>
          <Avatar user={{ username, display_name: displayName, avatar_url: avatarUrl, is_online: false }} size={54} />
        </div>
        {isOwn && (
          <div style={{
            position: "absolute", bottom: 0, right: -2,
            width: 20, height: 20, borderRadius: "50%",
            background: "#0095f6", border: "2px solid #000",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Plus size={12} color="#fff" />
          </div>
        )}
      </div>
      <span style={{ fontSize: 11, color: "rgba(255,255,255,0.7)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 66, textAlign: "center" }}>
        {label}
      </span>
    </button>
  );
}
