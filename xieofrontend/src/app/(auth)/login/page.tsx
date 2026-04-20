"use client";
import { useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/src/context/AuthContext";
import { MessageSquare, ArrowRight, Eye, EyeOff, AlertCircle, Loader } from "lucide-react";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(form.identifier, form.password);
      router.replace("/chat");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid credentials");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="surface" style={{ padding: "36px 32px 40px" }}>
      {/* Logo */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 32 }}>
        <div style={{
          width: 34, height: 34, borderRadius: 9,
          background: "var(--text-primary)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <MessageSquare size={17} color="var(--bg-base)" strokeWidth={2.2} />
        </div>
        <span style={{ fontWeight: 700, fontSize: 16, letterSpacing: "-0.3px", color: "var(--text-primary)" }}>
          XieoChat
        </span>
      </div>

      <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.5px", marginBottom: 4, color: "var(--text-primary)" }}>
        Welcome back
      </h1>
      <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 28 }}>
        Sign in to your account
      </p>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {/* Username / Email */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label style={{ fontSize: 12, fontWeight: 500, color: "var(--text-secondary)" }}>
            Username or email
          </label>
          <input
            className="input"
            placeholder="alice or alice@email.com"
            value={form.identifier}
            onChange={e => setForm({ ...form, identifier: e.target.value })}
            required autoComplete="username"
          />
        </div>

        {/* Password */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label style={{ fontSize: 12, fontWeight: 500, color: "var(--text-secondary)" }}>
            Password
          </label>
          <div style={{ position: "relative" }}>
            <input
              className="input"
              style={{ paddingRight: 42 }}
              type={showPw ? "text" : "password"}
              placeholder="••••••••"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              required autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPw(v => !v)}
              style={{
                position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex",
              }}
            >
              {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "10px 12px", borderRadius: 8,
            background: "rgba(239,68,68,0.08)",
            border: "1px solid rgba(239,68,68,0.2)",
            color: "#f87171", fontSize: 13,
          }}>
            <AlertCircle size={14} strokeWidth={2} />
            {error}
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary"
          style={{ marginTop: 4, height: 40, fontSize: 14 }}
          disabled={loading}
        >
          {loading ? (
            <Loader size={15} className="spin" />
          ) : (
            <>Sign in <ArrowRight size={15} /></>
          )}
        </button>
      </form>

      <p style={{ marginTop: 24, textAlign: "center", fontSize: 13, color: "var(--text-muted)" }}>
        No account?{" "}
        <Link href="/register" style={{ color: "var(--text-primary)", fontWeight: 500, textDecoration: "none" }}>
          Create one →
        </Link>
      </p>
    </div>
  );
}
