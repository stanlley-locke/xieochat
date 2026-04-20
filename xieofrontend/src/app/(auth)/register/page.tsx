"use client";
import { useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/src/context/AuthContext";
import { MessageSquare, ArrowRight, Eye, EyeOff, AlertCircle, Loader } from "lucide-react";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ username: "", email: "", display_name: "", password: "", confirm: "" });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) { setError("Passwords do not match"); return; }
    if (form.password.length < 8) { setError("Password must be at least 8 characters"); return; }
    setLoading(true);
    try {
      await register({ username: form.username, email: form.email, password: form.password, display_name: form.display_name || undefined });
      router.replace("/chat");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  const field = (label: string, key: keyof typeof form, props?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={{ fontSize: 12, fontWeight: 500, color: "var(--text-secondary)" }}>{label}</label>
      <input className="input" value={form[key]}
        onChange={e => setForm({ ...form, [key]: e.target.value })} {...props} />
    </div>
  );

  return (
    <div className="surface" style={{ padding: "36px 32px 40px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 32 }}>
        <div style={{
          width: 34, height: 34, borderRadius: 9, background: "var(--text-primary)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <MessageSquare size={17} color="var(--bg-base)" strokeWidth={2.2} />
        </div>
        <span style={{ fontWeight: 700, fontSize: 16, letterSpacing: "-0.3px", color: "var(--text-primary)" }}>
          XieoChat
        </span>
      </div>

      <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.5px", marginBottom: 4, color: "var(--text-primary)" }}>
        Create account
      </h1>
      <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 28 }}>
        Join the conversation
      </p>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {field("Username *", "username", { placeholder: "alice_w", minLength: 3, maxLength: 30, required: true })}
          {field("Display name", "display_name", { placeholder: "Alice Wonder" })}
        </div>
        {field("Email *", "email", { type: "email", placeholder: "alice@email.com", required: true })}

        {/* Password */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label style={{ fontSize: 12, fontWeight: 500, color: "var(--text-secondary)" }}>Password *</label>
          <div style={{ position: "relative" }}>
            <input className="input" style={{ paddingRight: 42 }}
              type={showPw ? "text" : "password"} placeholder="min 8 characters"
              value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
            <button type="button" onClick={() => setShowPw(v => !v)}
              style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex" }}>
              {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>
        {field("Confirm password *", "confirm", { type: "password", placeholder: "••••••••", required: true })}

        {error && (
          <div style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "10px 12px", borderRadius: 8,
            background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)",
            color: "#f87171", fontSize: 13,
          }}>
            <AlertCircle size={14} strokeWidth={2} />{error}
          </div>
        )}

        <button type="submit" className="btn btn-primary"
          style={{ marginTop: 4, height: 40, fontSize: 14 }} disabled={loading}>
          {loading ? <Loader size={15} className="spin" /> : <>Create account <ArrowRight size={15} /></>}
        </button>
      </form>

      <p style={{ marginTop: 24, textAlign: "center", fontSize: 13, color: "var(--text-muted)" }}>
        Already have an account?{" "}
        <Link href="/login" style={{ color: "var(--text-primary)", fontWeight: 500, textDecoration: "none" }}>
          Sign in →
        </Link>
      </p>
    </div>
  );
}
