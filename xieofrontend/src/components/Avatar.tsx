import type { Participant, User } from "@/src/lib/types";

interface AvatarProps {
  user?: Pick<User, "display_name" | "username" | "avatar_url" | "is_online"> | null;
  participant?: Pick<Participant, "display_name" | "username" | "avatar_url"> | null;
  size?: number;
  showOnline?: boolean;
  isOnline?: boolean;
}

function initials(name: string) {
  return name.split(/[\s_]+/).slice(0, 2).map(p => p[0]?.toUpperCase() ?? "").join("");
}

// Deterministic gray shade from name
function avatarShade(name: string): string {
  let h = 5381;
  for (let i = 0; i < name.length; i++) h = (h * 33 + name.charCodeAt(i)) >>> 0;
  const shades = ["#27272a", "#3f3f46", "#52525b", "#71717a", "#a1a1aa"];
  return shades[h % shades.length];
}

export default function Avatar({ user, participant, size = 36, showOnline = false, isOnline }: AvatarProps) {
  const name = (user ? user.display_name || user.username : participant?.display_name || participant?.username) ?? "?";
  const avatarUrl = user?.avatar_url ?? participant?.avatar_url;
  const online = isOnline ?? user?.is_online ?? false;

  return (
    <div style={{ position: "relative", flexShrink: 0, width: size, height: size }}>
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt={name}
          style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", border: "1px solid var(--border)" }} />
      ) : (
        <div style={{
          width: size, height: size, borderRadius: "50%",
          background: avatarShade(name),
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: Math.round(size * 0.36), fontWeight: 600,
          color: "#fafafa", userSelect: "none",
          border: "1px solid var(--border)",
        }}>
          {initials(name)}
        </div>
      )}
      {showOnline && (
        <span style={{
          position: "absolute", bottom: 0, right: 0,
          width: Math.max(9, size * 0.27), height: Math.max(9, size * 0.27),
          borderRadius: "50%",
          background: online ? "var(--success)" : "var(--text-muted)",
          border: "2px solid var(--bg-surface)",
        }} />
      )}
    </div>
  );
}
