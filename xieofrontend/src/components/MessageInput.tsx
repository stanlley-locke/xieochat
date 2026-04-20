"use client";
import { useState, useRef, KeyboardEvent } from "react";
import { Send, Paperclip, X } from "lucide-react";
import { api } from "@/src/lib/api";
import type { WsClientMessage } from "@/src/lib/types";

interface MessageInputProps {
  conversationId: string;
  isTyping: boolean;
  onSendWs: (msg: WsClientMessage) => void;
  onTyping: (t: boolean) => void;
}

export default function MessageInput({ conversationId, isTyping, onSendWs, onTyping }: MessageInputProps) {
  const [text, setText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const typingRef = useRef(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleInput(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setText(e.target.value);
    if (!typingRef.current) { typingRef.current = true; onTyping(true); }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => { typingRef.current = false; onTyping(false); }, 2000);
  }

  function handleKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  }

  async function send() {
    const content = text.trim();
    if (!content && !pendingUrl) return;
    if (pendingFile) {
      setUploading(true);
      try {
        const { url } = await api.upload(pendingFile);
        onSendWs({ type: "send_message", conversation_id: conversationId, content: content || undefined, media_url: url, media_type: pendingFile.type });
      } finally { setUploading(false); }
    } else {
      onSendWs({ type: "send_message", conversation_id: conversationId, content: content || undefined, media_url: pendingUrl ?? undefined });
    }
    setText(""); setPendingFile(null); setPendingUrl(null);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingRef.current = false; onTyping(false);
  }

  return (
    <div style={{ borderTop: "1px solid var(--border)", padding: "12px 16px", background: "var(--bg-surface)" }}>
      {isTyping && (
        <p style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 6 }}>
          <span style={{ display: "inline-flex", gap: 3 }}>
            {[0,1,2].map(i => (
              <span key={i} style={{ display: "inline-block", width: 4, height: 4, borderRadius: "50%", background: "var(--text-muted)", animation: `blink 1.2s ${i*0.2}s infinite` }} />
            ))}
          </span>
          {" "}Someone is typing
        </p>
      )}

      {pendingUrl && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, padding: "6px 10px", background: "var(--bg-card)", borderRadius: 8, border: "1px solid var(--border)" }}>
          {pendingFile?.type.startsWith("image/") && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pendingUrl} alt="preview" style={{ height: 48, borderRadius: 6, objectFit: "cover" }} />
          )}
          <span style={{ fontSize: 12, color: "var(--text-secondary)", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {pendingFile?.name}
          </span>
          <button onClick={() => { setPendingFile(null); setPendingUrl(null); }}
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex" }}>
            <X size={14} />
          </button>
        </div>
      )}

      <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
        <button onClick={() => fileRef.current?.click()}
          style={{ width: 34, height: 34, flexShrink: 0, background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 8, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", transition: "border-color 0.15s, color 0.15s" }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = "var(--border-hi)"; e.currentTarget.style.color = "var(--text-secondary)"; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--text-muted)"; }}>
          <Paperclip size={15} />
        </button>
        <input ref={fileRef} type="file" hidden onChange={e => { const f = e.target.files?.[0]; if (!f) return; setPendingFile(f); setPendingUrl(URL.createObjectURL(f)); }} />

        <textarea
          className="input input-area"
          style={{ flex: 1, maxHeight: 120 }}
          rows={1}
          placeholder="Message… (Enter to send)"
          value={text}
          onChange={handleInput}
          onKeyDown={handleKey}
        />

        <button onClick={send} disabled={uploading || (!text.trim() && !pendingUrl)}
          className="btn btn-primary"
          style={{ width: 34, height: 34, flexShrink: 0, padding: 0, borderRadius: 8 }}>
          {uploading
            ? <span className="spin" style={{ width: 15, height: 15, border: "2px solid rgba(0,0,0,0.2)", borderTopColor: "var(--bg-base)", borderRadius: "50%", display: "inline-block" }} />
            : <Send size={15} />
          }
        </button>
      </div>
    </div>
  );
}
