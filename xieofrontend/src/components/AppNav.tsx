"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home, Clapperboard, MessageSquare, Search, Compass,
  Bell, PlusSquare, User, Settings, LogOut, ChevronUp,
  Moon, Sun, Monitor,
} from "lucide-react";
import { useAuth } from "@/src/context/AuthContext";
import Avatar from "./Avatar";

const NAV = [
  { href: "/feed",          icon: Home,         label: "Home" },
  { href: "/reels",         icon: Clapperboard, label: "Reels" },
  { href: "/chat",          icon: MessageSquare,label: "Messages" },
  { href: "/search",        icon: Search,       label: "Search" },
  { href: "/explore",       icon: Compass,      label: "Explore" },
  { href: "/notifications", icon: Bell,         label: "Notifications" },
];

interface AppNavProps {
  onNewPost?: () => void;
  unreadMessages?: number;
  unreadNotifs?: number;
}

export default function AppNav({ onNewPost, unreadMessages = 0, unreadNotifs = 0 }: AppNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  // Close "more" menu on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  function handleLogout() { logout(); router.replace("/login"); }

  const linkStyle = (active: boolean): React.CSSProperties => ({
    display: "flex", alignItems: "center", gap: 14,
    padding: "11px 12px", borderRadius: 12, border: "none", cursor: "pointer",
    background: active ? "rgba(255,255,255,0.08)" : "transparent",
    color: active ? "#fff" : "rgba(255,255,255,0.55)",
    fontWeight: active ? 600 : 400, fontSize: 15,
    textDecoration: "none", transition: "all 0.12s", width: "100%",
    fontFamily: "inherit",
  });

  function NavLink({ href, icon: Icon, label, badge = 0 }: {
    href: string; icon: React.ElementType; label: string; badge?: number;
  }) {
    const active = pathname === href || (pathname.startsWith(href) && href !== "/explore" && href !== "/search");
    return (
      <Link href={href} style={linkStyle(active)}
        onMouseEnter={e => { if (!active) { e.currentTarget.style.background = "rgba(255,255,255,0.06)"; e.currentTarget.style.color = "#fff"; } }}
        onMouseLeave={e => { if (!active) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "rgba(255,255,255,0.55)"; } }}
      >
        <span style={{ position: "relative", flexShrink: 0 }}>
          <Icon size={22} strokeWidth={active ? 2.3 : 1.8} />
          {badge > 0 && (
            <span style={{
              position: "absolute", top: -5, right: -6,
              background: "#fff", color: "#000",
              borderRadius: "50%", fontSize: 9, fontWeight: 700,
              minWidth: 16, height: 16, display: "flex", alignItems: "center",
              justifyContent: "center", lineHeight: 1,
            }}>{badge > 99 ? "99+" : badge}</span>
          )}
        </span>
        <span>{label}</span>
      </Link>
    );
  }

  return (
    <>
      {/* ── Desktop sidebar ─────────────────────────────────────────────── */}
      <nav style={{
        display: "flex", flexDirection: "column",
        width: 245, minWidth: 245, height: "100vh",
        background: "#000", borderRight: "1px solid rgba(255,255,255,0.08)",
        padding: "16px 12px 12px", gap: 4,
        position: "sticky", top: 0, flexShrink: 0,
        zIndex: 40,
      }}>
        {/* Logo */}
        <div style={{ padding: "8px 12px 24px", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 10,
            background: "linear-gradient(135deg,#fff 0%,#bbb 100%)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2.5">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <span style={{ fontWeight: 800, fontSize: 16, color: "#fff", letterSpacing: "-0.5px" }}>XieoChat</span>
        </div>

        {/* Nav */}
        <NavLink href="/feed"          icon={Home}         label="Home" />
        <NavLink href="/reels"         icon={Clapperboard} label="Reels" />
        <NavLink href="/chat"          icon={MessageSquare} label="Messages" badge={unreadMessages} />
        <NavLink href="/search"        icon={Search}       label="Search" />
        <NavLink href="/explore"       icon={Compass}      label="Explore" />
        <NavLink href="/notifications" icon={Bell}         label="Notifications" badge={unreadNotifs} />

        {/* Create */}
        <button onClick={onNewPost} style={linkStyle(false)}
          onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.06)"; e.currentTarget.style.color = "#fff"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "rgba(255,255,255,0.55)"; }}
        >
          <PlusSquare size={22} strokeWidth={1.8} />
          <span>Create</span>
        </button>

        {/* Profile */}
        <NavLink href="/profile" icon={User} label="Profile" />

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* More menu */}
        <div ref={moreRef} style={{ position: "relative" }}>
          {moreOpen && (
            <div style={{
              position: "absolute", bottom: "calc(100% + 8px)", left: 0,
              background: "#1a1a1a", border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: 14, padding: 8, minWidth: 220,
              boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
              zIndex: 100,
            }}>
              <PopItem icon={Settings} label="Settings" onClick={() => { router.push("/settings"); setMoreOpen(false); }} />
              <PopItem icon={User} label="Edit profile" onClick={() => { router.push("/settings/edit-profile"); setMoreOpen(false); }} />
              <hr style={{ border: "none", borderTop: "1px solid rgba(255,255,255,0.08)", margin: "6px 0" }} />
              <PopItem icon={LogOut} label="Log out" onClick={handleLogout} danger />
            </div>
          )}
          <button
            onClick={() => setMoreOpen(v => !v)}
            style={{ ...linkStyle(false), justifyContent: "space-between" }}
            onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.06)"; e.currentTarget.style.color = "#fff"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "rgba(255,255,255,0.55)"; }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Avatar user={user ? { display_name: user.display_name, username: user.username, avatar_url: user.avatar_url, is_online: true } : null} size={28} />
              <div style={{ textAlign: "left", minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#fff", lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 120 }}>
                  {user?.display_name || user?.username}
                </div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>@{user?.username}</div>
              </div>
            </div>
            <ChevronUp size={14} style={{ transform: moreOpen ? "rotate(0deg)" : "rotate(180deg)", transition: "transform 0.2s", color: "rgba(255,255,255,0.4)", flexShrink: 0 }} />
          </button>
        </div>
      </nav>

      {/* ── Mobile bottom bar ──────────────────────────────────────────────── */}
      <nav className="mobile-nav" style={{
        display: "none", position: "fixed", bottom: 0, left: 0, right: 0,
        background: "#000", borderTop: "1px solid rgba(255,255,255,0.08)",
        zIndex: 50, padding: "8px 0 env(safe-area-inset-bottom)",
        justifyContent: "space-around",
      }}>
        {[
          { href: "/feed",          icon: Home },
          { href: "/reels",         icon: Clapperboard },
          { href: "/chat",          icon: MessageSquare, badge: unreadMessages },
          { href: "/notifications", icon: Bell, badge: unreadNotifs },
          { href: "/profile",       icon: User },
        ].map(({ href, icon: Icon, badge = 0 }) => (
          <Link key={href} href={href} style={{
            display: "flex", flexDirection: "column", alignItems: "center",
            color: pathname.startsWith(href) ? "#fff" : "rgba(255,255,255,0.45)",
            textDecoration: "none", position: "relative", padding: "4px 12px",
          }}>
            <Icon size={24} strokeWidth={pathname.startsWith(href) ? 2.3 : 1.7} />
            {badge > 0 && (
              <span style={{
                position: "absolute", top: 0, right: 6,
                background: "#fff", color: "#000",
                borderRadius: "50%", fontSize: 9, fontWeight: 700,
                minWidth: 14, height: 14, display: "flex", alignItems: "center", justifyContent: "center",
              }}>{badge > 99 ? "99+" : badge}</span>
            )}
          </Link>
        ))}
      </nav>
    </>
  );
}

function PopItem({ icon: Icon, label, onClick, danger = false }: {
  icon: React.ElementType; label: string; onClick: () => void; danger?: boolean;
}) {
  return (
    <button onClick={onClick} style={{
      display: "flex", alignItems: "center", gap: 12,
      width: "100%", padding: "9px 12px", borderRadius: 8,
      background: "transparent", border: "none", cursor: "pointer",
      color: danger ? "#ff4d4d" : "#fff", fontSize: 14, fontWeight: 400,
      fontFamily: "inherit", transition: "background 0.1s",
    }}
      onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")}
      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
    >
      <Icon size={18} />
      {label}
    </button>
  );
}
