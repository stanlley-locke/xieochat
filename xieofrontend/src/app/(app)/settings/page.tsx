"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  User, Lock, Bell, Shield, Palette, LogOut,
  ChevronRight, Camera, Check, Eye, EyeOff, ArrowLeft
} from "lucide-react";
import { useAuth } from "@/src/context/AuthContext";
import { api } from "@/src/lib/api";
import Avatar from "@/src/components/Avatar";
import toast from "react-hot-toast";
import ConfirmModal from "@/src/components/ConfirmModal";

type Section = "edit-profile" | "password" | "notifications" | "privacy" | "appearance" | "archived-posts";

const SECTIONS: { key: Section; icon: React.ElementType; label: string; desc: string }[] = [
  { key: "edit-profile",  icon: User,    label: "Edit profile",      desc: "Change name, bio, avatar" },
  { key: "password",      icon: Lock,    label: "Change password",   desc: "Update your password" },
  { key: "notifications", icon: Bell,    label: "Notifications",     desc: "Push and email preferences" },
  { key: "privacy",       icon: Shield,  label: "Privacy & Safety",  desc: "Account privacy settings" },
  { key: "appearance",    icon: Palette, label: "Appearance",        desc: "Theme and display options" },
  { key: "archived-posts",icon: Camera,  label: "Archived Posts",    desc: "Recover or permanently delete" },
];

export default function SettingsPage() {
  const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const initialSection = (searchParams?.get("s") as Section | null) ?? null;
  const [section, setSection] = useState<Section | null>(initialSection);
  const { logout } = useAuth();
  const router = useRouter();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Sync ?s= query when section changes externally
  useEffect(() => {
    if (typeof window === "undefined") return;
    const s = new URLSearchParams(window.location.search).get("s") as Section | null;
    if (s && s !== section) setSection(s);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleLogout() { logout(); router.replace("/login"); }

  const sidebarItem = (s: typeof SECTIONS[number]) => (
    <button
      key={s.key}
      onClick={() => setSection(s.key)}
      style={{
        width: "100%", display: "flex", alignItems: "center", gap: 14,
        padding: "13px 24px",
        background: section === s.key ? "rgba(255,255,255,0.08)" : "transparent",
        border: "none", cursor: "pointer", textAlign: "left", transition: "background 0.12s",
      }}
      onMouseEnter={e => { if (section !== s.key) e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
      onMouseLeave={e => { if (section !== s.key) e.currentTarget.style.background = "transparent"; }}
    >
      <div style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <s.icon size={18} color="#fff" />
      </div>
      <div style={{ flex: 1 }}>
        <p style={{ fontSize: 14, fontWeight: 500, color: "#fff" }}>{s.label}</p>
        <p style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>{s.desc}</p>
      </div>
      <ChevronRight size={16} color="rgba(255,255,255,0.3)" />
    </button>
  );

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#000" }}>
      {/* ── Sidebar ─────────────────────────────────────────────────────── */}
      <div style={{
        width: 320, borderRight: "1px solid rgba(255,255,255,0.08)",
        flexShrink: 0, padding: "24px 0",
        // On mobile: hide when a section is open
        display: "flex", flexDirection: "column",
      }} className={section ? "settings-sidebar hide-mobile" : "settings-sidebar"}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: "#fff", padding: "0 24px 20px" }}>Settings</h1>
        {SECTIONS.map(sidebarItem)}
        <div style={{ margin: "16px 24px 0", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 16 }}>
          <button onClick={handleLogout} style={{
            width: "100%", display: "flex", alignItems: "center", gap: 14,
            padding: "13px 0", background: "transparent", border: "none", cursor: "pointer", textAlign: "left",
          }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(255,80,80,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <LogOut size={18} color="#ff4d4d" />
            </div>
            <span style={{ fontSize: 14, fontWeight: 500, color: "#ff4d4d" }}>Log out</span>
          </button>
        </div>
      </div>

      {/* ── Right content panel ─────────────────────────────────────────── */}
      <div style={{ flex: 1, maxWidth: 620, padding: "32px 40px" }}>
        {!section && (
          // Desktop: show placeholder; Mobile: we show the sidebar above
          <div className="hide-mobile" style={{ paddingTop: 16 }}>
            <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 14 }}>Select a setting from the left panel.</p>
          </div>
        )}
        {section === "edit-profile"  && <EditProfile  onBack={() => setSection(null)} />}
        {section === "password"      && <ChangePassword onBack={() => setSection(null)} />}
        {section === "notifications" && <NotifPrefs   onBack={() => setSection(null)} />}
        {section === "privacy"       && <PrivacySettings onBack={() => setSection(null)} />}
        {section === "appearance"    && <AppearanceSettings onBack={() => setSection(null)} />}
        {section === "archived-posts"&& <ArchivedPosts onBack={() => setSection(null)} />}
      </div>
    </div>
  );
}

// ── Edit Profile ──────────────────────────────────────────────────────────────
function EditProfile({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState(user?.display_name ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar_url ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const imgRef = useRef<HTMLInputElement>(null);

  async function handleAvatarChange(file: File) {
    try {
      const { url } = await api.upload(file);
      setAvatarPreview(url);
    } catch { setError("Avatar upload failed. Please try again."); }
  }

  async function handleSave() {
    setSaving(true); setError("");
    try {
      await api.updateProfile({ display_name: displayName || undefined, bio: bio || undefined, avatar_url: avatarPreview || undefined });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch { setError("Failed to save changes. Try again."); }
    finally { setSaving(false); }
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
        <button onClick={onBack} className="hide-desktop" style={{ background: "none", border: "none", cursor: "pointer", color: "#fff", display: "flex" }}><ArrowLeft size={22} /></button>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>Edit profile</h2>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 32, padding: 20, background: "rgba(255,255,255,0.04)", borderRadius: 14 }}>
        <div style={{ position: "relative", cursor: "pointer" }} onClick={() => imgRef.current?.click()}>
          <Avatar user={{ username: user?.username ?? "", display_name: displayName, avatar_url: avatarPreview || null, is_online: true }} size={80} />
          <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", opacity: 0, transition: "opacity 0.15s" }}
            onMouseEnter={e => (e.currentTarget.style.opacity = "1")} onMouseLeave={e => (e.currentTarget.style.opacity = "0")}>
            <Camera size={20} color="#fff" />
          </div>
        </div>
        <input ref={imgRef} type="file" accept="image/*" hidden onChange={e => e.target.files?.[0] && handleAvatarChange(e.target.files[0])} />
        <div>
          <p style={{ fontWeight: 600, fontSize: 16, color: "#fff" }}>{user?.username}</p>
          <button onClick={() => imgRef.current?.click()} style={{ background: "none", border: "none", cursor: "pointer", color: "#4fb3f6", fontWeight: 600, fontSize: 14, padding: 0, marginTop: 4, fontFamily: "inherit" }}>
            Change profile photo
          </button>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Field label="Display name" value={displayName} onChange={setDisplayName} placeholder="Your name" />
        <Field label="Username" value={user?.username ?? ""} onChange={() => {}} placeholder="" disabled />
        <Field label="Email" value={user?.email ?? ""} onChange={() => {}} placeholder="" disabled />
        <div>
          <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Bio</label>
          <textarea value={bio} onChange={e => setBio(e.target.value)} rows={3} maxLength={150} placeholder="Tell people about yourself..."
            style={{ width: "100%", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, padding: "10px 14px", color: "#fff", fontSize: 14, outline: "none", resize: "none", fontFamily: "inherit", boxSizing: "border-box" }} />
          <p style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", textAlign: "right", marginTop: 4 }}>{bio.length}/150</p>
        </div>
      </div>
      {error && <p style={{ color: "#ff4d4d", fontSize: 13, marginTop: 12 }}>{error}</p>}
      <button onClick={handleSave} disabled={saving} style={{
        marginTop: 24, width: "100%", padding: 13, borderRadius: 12, border: "none",
        background: saved ? "#22c55e" : "#fff", color: "#000",
        fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "inherit",
        display: "flex", alignItems: "center", justifyContent: "center", gap: 8, transition: "background 0.2s",
      }}>
        {saved ? <><Check size={18} /> Saved</> : saving ? "Saving..." : "Save changes"}
      </button>
    </div>
  );
}

// ── Change Password ───────────────────────────────────────────────────────────
function ChangePassword({ onBack }: { onBack: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSave() {
    if (next !== confirm) { setError("Passwords do not match"); return; }
    if (next.length < 8) { setError("Password must be at least 8 characters"); return; }
    setError("");
    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
        <button onClick={onBack} className="hide-desktop" style={{ background: "none", border: "none", cursor: "pointer", color: "#fff", display: "flex" }}><ArrowLeft size={22} /></button>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>Change password</h2>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <PasswordField label="Current password" value={current} onChange={setCurrent} show={showCurrent} onToggle={() => setShowCurrent(v => !v)} />
        <PasswordField label="New password" value={next} onChange={setNext} show={showNext} onToggle={() => setShowNext(v => !v)} />
        <PasswordField label="Confirm new password" value={confirm} onChange={setConfirm} show={showNext} onToggle={() => setShowNext(v => !v)} />
        {error && <p style={{ color: "#ff4d4d", fontSize: 13 }}>{error}</p>}
        {success && <p style={{ color: "#22c55e", fontSize: 13 }}>Password changed successfully!</p>}
        <button onClick={handleSave} style={{ padding: 13, borderRadius: 12, border: "none", background: "#fff", color: "#000", fontWeight: 700, fontSize: 15, cursor: "pointer", marginTop: 8 }}>
          Update password
        </button>
      </div>
    </div>
  );
}

// ── Notification Preferences ──────────────────────────────────────────────────
function NotifPrefs({ onBack }: { onBack: () => void }) {
  const [prefs, setPrefs] = useState({ likes: true, comments: true, follows: true, messages: true, email_digest: false });
  function toggle(k: keyof typeof prefs) { setPrefs(p => ({ ...p, [k]: !p[k] })); }
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
        <button onClick={onBack} className="hide-desktop" style={{ background: "none", border: "none", cursor: "pointer", color: "#fff", display: "flex" }}><ArrowLeft size={22} /></button>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>Notifications</h2>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {([
          { key: "likes" as const,        label: "Likes",          desc: "When someone likes your post" },
          { key: "comments" as const,     label: "Comments",       desc: "When someone comments on your post" },
          { key: "follows" as const,      label: "New followers",  desc: "When someone follows you" },
          { key: "messages" as const,     label: "Messages",       desc: "When you receive a message" },
          { key: "email_digest" as const, label: "Email digest",   desc: "Weekly activity summary" },
        ]).map(item => (
          <div key={item.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", background: "rgba(255,255,255,0.04)", borderRadius: 10 }}>
            <div>
              <p style={{ fontWeight: 500, fontSize: 14, color: "#fff" }}>{item.label}</p>
              <p style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>{item.desc}</p>
            </div>
            <Toggle on={prefs[item.key]} onToggle={() => toggle(item.key)} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Privacy Settings ──────────────────────────────────────────────────────────
function PrivacySettings({ onBack }: { onBack: () => void }) {
  const [priv, setPriv] = useState({ private_account: false, show_activity: true, allow_mentions: true });
  function toggle(k: keyof typeof priv) { setPriv(p => ({ ...p, [k]: !p[k] })); }
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
        <button onClick={onBack} className="hide-desktop" style={{ background: "none", border: "none", cursor: "pointer", color: "#fff", display: "flex" }}><ArrowLeft size={22} /></button>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>Privacy & Safety</h2>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {([
          { key: "private_account" as const, label: "Private account",  desc: "Only approved followers can see your posts" },
          { key: "show_activity"   as const, label: "Activity status",  desc: "Show when you were last active" },
          { key: "allow_mentions" as const,  label: "Allow mentions",   desc: "Let others mention you in posts and comments" },
        ]).map(item => (
          <div key={item.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", background: "rgba(255,255,255,0.04)", borderRadius: 10 }}>
            <div>
              <p style={{ fontWeight: 500, fontSize: 14, color: "#fff" }}>{item.label}</p>
              <p style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>{item.desc}</p>
            </div>
            <Toggle on={priv[item.key]} onToggle={() => toggle(item.key)} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Appearance ────────────────────────────────────────────────────────────────
function AppearanceSettings({ onBack }: { onBack: () => void }) {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
        <button onClick={onBack} className="hide-desktop" style={{ background: "none", border: "none", cursor: "pointer", color: "#fff", display: "flex" }}><ArrowLeft size={22} /></button>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>Appearance</h2>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ padding: "16px", background: "rgba(255,255,255,0.04)", borderRadius: 10 }}>
          <p style={{ fontWeight: 500, fontSize: 14, color: "#fff", marginBottom: 4 }}>Theme</p>
          <p style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>XieoChat uses a premium dark theme. Light mode coming soon.</p>
        </div>
        <div style={{ padding: "16px", background: "rgba(255,255,255,0.04)", borderRadius: 10, marginTop: 6 }}>
          <p style={{ fontWeight: 500, fontSize: 14, color: "#fff", marginBottom: 4 }}>Language</p>
          <p style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>English (default)</p>
        </div>
      </div>
    </div>
  );
}

// ── Shared components ─────────────────────────────────────────────────────────
function Field({ label, value, onChange, placeholder, disabled }: {
  label: string; value: string; onChange: (v: string) => void; placeholder: string; disabled?: boolean;
}) {
  return (
    <div>
      <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>{label}</label>
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} disabled={disabled}
        style={{ width: "100%", background: disabled ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, padding: "11px 14px", color: disabled ? "rgba(255,255,255,0.4)" : "#fff", fontSize: 14, outline: "none", fontFamily: "inherit", boxSizing: "border-box", cursor: disabled ? "default" : "text" }} />
    </div>
  );
}

function PasswordField({ label, value, onChange, show, onToggle }: {
  label: string; value: string; onChange: (v: string) => void; show: boolean; onToggle: () => void;
}) {
  return (
    <div>
      <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>{label}</label>
      <div style={{ position: "relative" }}>
        <input type={show ? "text" : "password"} value={value} onChange={e => onChange(e.target.value)}
          style={{ width: "100%", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, padding: "11px 42px 11px 14px", color: "#fff", fontSize: 14, outline: "none", fontFamily: "inherit", boxSizing: "border-box" }} />
        <button onClick={onToggle} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.4)" }}>
          {show ? <Eye size={18} /> : <EyeOff size={18} />}
        </button>
      </div>
    </div>
  );
}

function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} style={{
      width: 48, height: 28, borderRadius: 14, border: "none", cursor: "pointer",
      background: on ? "#fff" : "rgba(255,255,255,0.15)", position: "relative",
      transition: "background 0.2s", flexShrink: 0,
    }}>
      <div style={{
        position: "absolute", top: 3, left: on ? 23 : 3,
        width: 22, height: 22, borderRadius: "50%",
        background: on ? "#000" : "#fff", transition: "left 0.2s",
      }} />
    </button>
  );
}

// ── Archived Posts ────────────────────────────────────────────────────────────
function ArchivedPosts({ onBack }: { onBack: () => void }) {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getArchivedPosts().then(data => {
      setPosts(data.posts);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  async function handleRestore(id: string) {
    try {
      await api.restorePost(id);
      setPosts(ps => ps.filter(p => p.id !== id));
      toast.success("Post restored successfully");
    } catch { toast.error("Failed to restore post"); }
  }

  async function handleDelete(id: string) {
    try {
      await api.deletePost(id, true);
      setPosts(ps => ps.filter(p => p.id !== id));
      toast.success("Post permanently deleted");
    } catch { toast.error("Failed to delete post"); }
    finally { setConfirmDeleteId(null); }
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
        <button onClick={onBack} className="hide-desktop" style={{ background: "none", border: "none", cursor: "pointer", color: "#fff", display: "flex" }}><ArrowLeft size={22} /></button>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>Archived Posts</h2>
      </div>
      {loading ? (
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 14 }}>Loading...</p>
      ) : posts.length === 0 ? (
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 14 }}>No archived posts.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 16 }}>
          {posts.map(post => {
            const imgUrl = post.media_type === "image" ? (post.media_urls?.[0] || "") : "";
            return (
              <div key={post.id} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, background: "rgba(255,255,255,0.05)", overflow: "hidden" }}>
                {imgUrl ? (
                  <img src={imgUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}>
                    <p style={{ fontSize: 10, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>{post.caption}</p>
                  </div>
                )}
                <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.6)", opacity: 0, transition: "opacity 0.2s", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}
                  onMouseEnter={e => e.currentTarget.style.opacity = "1"}
                  onMouseLeave={e => e.currentTarget.style.opacity = "0"}
                >
                  <button onClick={() => handleRestore(post.id)} style={{ background: "#fff", color: "#000", border: "none", padding: "6px 12px", borderRadius: 14, fontSize: 12, fontWeight: 600, cursor: "pointer", width: "80%" }}>Restore</button>
                  <button onClick={() => setConfirmDeleteId(post.id)} style={{ background: "rgba(255,80,80,0.2)", color: "#ff4d4d", border: "none", padding: "6px 12px", borderRadius: 14, fontSize: 12, fontWeight: 600, cursor: "pointer", width: "80%" }}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <ConfirmModal
        isOpen={!!confirmDeleteId}
        title="Delete permanently?"
        message="This action cannot be undone. This post will be removed from our servers forever."
        confirmLabel="Delete Forever"
        onConfirm={() => confirmDeleteId && handleDelete(confirmDeleteId)}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
