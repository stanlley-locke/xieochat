"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import {
  Search, Edit, Phone, Video, Info, Smile, Image, Paperclip,
  Send, ArrowLeft, CheckCheck, Mic,
  X, Check, Users, Camera, Trash2
} from "lucide-react";
import { useAuth } from "@/src/context/AuthContext";
import { api } from "@/src/lib/api";
import { useWebSocket } from "@/src/hooks/useWebSocket";
import Avatar from "@/src/components/Avatar";
import type { Conversation, Message, WsServerMessage } from "@/src/lib/types";
import toast from "react-hot-toast";
import ConfirmModal from "@/src/components/ConfirmModal";
import AudioRecorder from "@/src/components/AudioRecorder";
import AudioBubble from "@/src/components/AudioBubble";
import EmojiPicker from "@/src/components/EmojiPicker";

// ── Helpers ───────────────────────────────────────────────────────────────────
function relTime(ts: string | null): string {
  if (!ts) return "";
  const d = Date.now() - new Date(ts).getTime();
  const m = Math.floor(d / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
function fmtTime(ts: string | null): string {
  if (!ts) return "";
  return new Date(ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
function getConvName(conv: Conversation, myId: string): string {
  if (conv.name) return conv.name;
  const other = conv.participants?.find(p => p.user_id !== myId);
  return other?.display_name || other?.username || "Unknown";
}
function getOther(conv: Conversation, myId: string) {
  return conv.participants?.find(p => p.user_id !== myId) ?? null;
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function ChatPage() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<Conversation | null>(null);
  const [search, setSearch] = useState("");
  const [showNewChat, setShowNewChat] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
    const h = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", h);
    return () => window.removeEventListener("resize", h);
  }, []);

  const loadConvs = useCallback(async () => {
    try {
      const data = await api.getConversations();
      setConversations(data);
    } catch {}
  }, []);

  useEffect(() => { if (user) loadConvs(); }, [user, loadConvs]);

  const { send } = useWebSocket((msg: WsServerMessage) => {
    if (msg.type === "new_message") {
      setConversations(cs => cs.map(c =>
        c.id === msg.conversation_id
          ? { ...c, last_message: msg.content ?? null, last_message_at: msg.created_at, unread_count: c.id === active?.id ? 0 : (c.unread_count ?? 0) + 1 }
          : c
      ));
    }
  });

  const filtered = conversations.filter(c =>
    getConvName(c, user?.id ?? "").toLowerCase().includes(search.toLowerCase())
  );
  const sorted = [...filtered].sort((a, b) => {
    const ta = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
    const tb = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
    return tb - ta;
  });

  function selectConv(c: Conversation) {
    setActive(c);
    setConversations(cs => cs.map(x => x.id === c.id ? { ...x, unread_count: 0 } : x));
  }

  const myId = user?.id ?? "";

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", background: "#000" }}>

      {/* ── Conversation List ─────────────────────────────────────────────── */}
      {(!isMobile || !active) && (
        <div style={{ width: isMobile ? "100%" : 360, flexShrink: 0, borderRight: "1px solid rgba(255,255,255,0.08)", display: "flex", flexDirection: "column" }}>
          <div style={{ padding: "20px 16px 8px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h1 style={{ fontWeight: 700, fontSize: 20, color: "#fff" }}>{user?.username ?? "Messages"}</h1>
            <IconBtn icon={<Edit size={20} />} onClick={() => setShowNewChat(true)} />
          </div>

          <div style={{ padding: "0 16px 12px" }}>
            <div style={{ position: "relative" }}>
              <Search size={14} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.35)" }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search"
                style={{ width: "100%", padding: "9px 12px 9px 34px", borderRadius: 10, background: "rgba(255,255,255,0.08)", border: "none", color: "#fff", fontSize: 14, outline: "none", fontFamily: "inherit", boxSizing: "border-box" }} />
            </div>
          </div>

          <div style={{ overflowY: "auto", flex: 1 }}>
            {sorted.length === 0 && (
              <div style={{ padding: "48px 24px", textAlign: "center" }}>
                <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 14, marginBottom: 16 }}>{search ? "No matches" : "No conversations yet"}</p>
                <button onClick={() => setShowNewChat(true)} style={btnFilled}>Start a chat</button>
              </div>
            )}
            {sorted.map(conv => {
              const name = getConvName(conv, myId);
              const other = getOther(conv, myId);
              const isActive = active?.id === conv.id;
              const unread = conv.unread_count ?? 0;
              return (
                <button key={conv.id} onClick={() => selectConv(conv)} style={{
                  width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "10px 16px",
                  background: isActive ? "rgba(255,255,255,0.07)" : "transparent", border: "none", cursor: "pointer", textAlign: "left",
                }}
                  onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
                  onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = isActive ? "rgba(255,255,255,0.07)" : "transparent"; }}
                >
                  <div style={{ position: "relative", flexShrink: 0 }}>
                    {conv.is_group
                      ? <div style={{ width: 48, height: 48, borderRadius: "50%", background: "rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}><Users size={20} color="rgba(255,255,255,0.6)" /></div>
                      : <Avatar user={other ? { username: other.username, display_name: other.display_name, avatar_url: other.avatar_url, is_online: other.is_online ?? false } : null} size={48} />
                    }
                    {!conv.is_group && other?.is_online && <div style={{ position: "absolute", bottom: 1, right: 1, width: 13, height: 13, borderRadius: "50%", background: "#22c55e", border: "2px solid #000" }} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                      <span style={{ fontWeight: unread > 0 ? 700 : 500, fontSize: 14, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180 }}>{name}</span>
                      <span style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", flexShrink: 0, marginLeft: 6 }}>{relTime(conv.last_message_at)}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 13, color: unread > 0 ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.4)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 200, fontWeight: unread > 0 ? 500 : 400 }}>
                        {conv.last_message ?? "Tap to start chatting"}
                      </span>
                      {unread > 0 && <span style={{ background: "#fff", color: "#000", borderRadius: "50%", minWidth: 18, height: 18, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginLeft: 6 }}>{unread > 99 ? "99+" : unread}</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Chat Window ───────────────────────────────────────────────────── */}
      {(!isMobile || active) && (
        active ? (
          <ChatWindow
            key={active.id}
            conversation={active}
            myId={myId}
            onBack={() => setActive(null)}
            showInfo={showInfo}
            onToggleInfo={() => setShowInfo(v => !v)}
          />
        ) : (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
            <div style={{ width: 80, height: 80, borderRadius: "50%", border: "2px solid rgba(255,255,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Camera size={36} strokeWidth={1.5} color="rgba(255,255,255,0.4)" />
            </div>
            <div style={{ textAlign: "center" }}>
              <p style={{ color: "#fff", fontWeight: 600, fontSize: 20, marginBottom: 6 }}>Your messages</p>
              <p style={{ fontSize: 14, color: "rgba(255,255,255,0.45)", marginBottom: 20 }}>Send a photo or start a conversation.</p>
              <button onClick={() => setShowNewChat(true)} style={btnFilled}>Send message</button>
            </div>
          </div>
        )
      )}

      {showNewChat && (
        <NewChatModal
          onClose={() => setShowNewChat(false)}
          myId={myId}
          onCreated={conv => { setConversations(cs => [conv, ...cs.filter(c => c.id !== conv.id)]); setActive(conv); setShowNewChat(false); }}
        />
      )}
    </div>
  );
}

// ── ChatWindow ────────────────────────────────────────────────────────────────
function ChatWindow({ conversation, myId, onBack, showInfo, onToggleInfo }: {
  conversation: Conversation; myId: string;
  onBack: () => void; showInfo: boolean; onToggleInfo: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [otherTyping, setOtherTyping] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [emojiFor, setEmojiFor] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isRecording, setIsRecording] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const other = getOther(conversation, myId);
  const convName = getConvName(conversation, myId);

  const { send } = useWebSocket((msg: WsServerMessage) => {
    if (msg.type === "new_message" && msg.conversation_id === conversation.id) {
      const m: Message = {
        id: msg.id, conversation_id: msg.conversation_id, sender_id: msg.sender_id,
        content: msg.content ?? null, media_url: msg.media_url ?? null, media_type: msg.media_type ?? null,
        reply_to: msg.reply_to ?? null, created_at: msg.created_at, updated_at: null, read_by: [], reactions: [],
      };
      // Deduplicate — the initial HTTP fetch may already contain this message
      setMessages(ms => ms.some(x => x.id === m.id) ? ms : [...ms, m]);
      if (msg.sender_id !== myId) api.markRead(conversation.id, msg.id).catch(() => {});
    }
    if (msg.type === "user_typing" && msg.conversation_id === conversation.id && msg.user_id !== myId) {
      setOtherTyping(msg.is_typing);
    }
    if (msg.type === "reaction_added") {
      setMessages(ms => ms.map(m => m.id === msg.message_id
        ? { ...m, reactions: [...m.reactions.filter(r => !(r.user_id === msg.user_id && r.emoji === msg.emoji)), { user_id: msg.user_id, emoji: msg.emoji }] }
        : m));
    }
    if (msg.type === "message_deleted" && msg.conversation_id === conversation.id) {
      setMessages(ms => ms.map(m => m.id === msg.id ? { ...m, is_deleted: true } : m));
      // Keep placeholder for 10s then remove
      setTimeout(() => setMessages(ms => ms.filter(m => m.id !== msg.id)), 10000);
    }
  });

  useEffect(() => {
    send({ type: "subscribe", conversation_id: conversation.id });
    api.getMessages(conversation.id, { limit: 60 }).then(data => {
      setMessages(data);
      if (data.length > 0) api.markRead(conversation.id, data[data.length - 1].id).catch(() => {});
    }).catch(() => {});
    return () => { send({ type: "unsubscribe", conversation_id: conversation.id }); };
  }, [conversation.id]);

  async function handleDeleteMessage(msgId: string) {
    try {
      await api.deleteMessage(conversation.id, msgId);
      setMessages(ms => ms.map(m => m.id === msgId ? { ...m, is_deleted: true } : m));
      toast.success("Message unsent");
      // Keep placeholder for 10s then remove
      setTimeout(() => setMessages(ms => ms.filter(m => m.id !== msgId)), 10000);
    } catch {
      toast.error("Failed to unsend message");
    } finally {
      setConfirmDelete(null);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    try {
      const ids = Array.from(selectedIds);
      await api.bulkDeleteMessages(conversation.id, ids);
      setMessages(ms => ms.map(m => ids.includes(m.id) ? { ...m, is_deleted: true } : m));
      toast.success(`Unsending ${ids.length} messages`);
      setTimeout(() => setMessages(ms => ms.filter(m => !ids.includes(m.id))), 10000);
      setIsSelecting(false);
      setSelectedIds(new Set());
    } catch {
      toast.error("Failed to unsend messages");
    }
  }

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  function handleTyping() {
    send({ type: "typing", conversation_id: conversation.id, is_typing: true });
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => send({ type: "typing", conversation_id: conversation.id, is_typing: false }), 2000);
  }

  function sendMsg() {
    const text = input.trim();
    if (!text) return;
    setInput("");
    send({ type: "send_message", conversation_id: conversation.id, content: text, reply_to: replyTo?.id });
    setReplyTo(null);
  }

  async function uploadAndSend(file: File) {
    try {
      const { url } = await api.uploadFile(file);
      const mt = file.type.startsWith("video") ? "video" : file.type.startsWith("image") ? "image" : "file";
      send({ type: "send_message", conversation_id: conversation.id, media_url: url, media_type: mt });
    } catch { toast.error("Upload failed. Is the backend running?"); }
  }

  async function handleVoiceSend(file: File, iv: string) {
    try {
      const { url } = await api.uploadFile(file);
      send({ 
        type: "send_message", 
        conversation_id: conversation.id, 
        media_url: url, 
        media_type: "audio",
        content: iv
      });
      setIsRecording(false);
    } catch {
      toast.error("Failed to send voice message");
    }
  }

  function addReaction(msgId: string, emoji: string) {
    send({ type: "react", message_id: msgId, emoji });
    setEmojiFor(null);
  }

  const QUICK = ["❤️", "😂", "😮", "😢", "👍", "🔥"];

  // Group by date
  const groups: { date: string; msgs: Message[] }[] = [];
  messages.forEach(m => {
    const d = m.created_at ? new Date(m.created_at).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }) : "";
    const last = groups[groups.length - 1];
    if (last && last.date === d) last.msgs.push(m);
    else groups.push({ date: d, msgs: [m] });
  });

  return (
    <div style={{ flex: 1, display: "flex", minWidth: 0 }}>
      {/* Main column */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.08)", flexShrink: 0 }}>
          <button onClick={onBack} style={{ background: "none", border: "none", cursor: "pointer", color: "#fff", padding: 4 }}>
            <ArrowLeft size={22} />
          </button>
          <div style={{ position: "relative" }}>
            {conversation.is_group
              ? <div style={{ width: 40, height: 40, borderRadius: "50%", background: "rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}><Users size={18} color="rgba(255,255,255,0.6)" /></div>
              : <Avatar user={other ? { username: other.username, display_name: other.display_name, avatar_url: other.avatar_url, is_online: other.is_online ?? false } : null} size={40} />
            }
            {other?.is_online && !conversation.is_group && <div style={{ position: "absolute", bottom: 0, right: 0, width: 11, height: 11, borderRadius: "50%", background: "#22c55e", border: "2px solid #000" }} />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontWeight: 700, fontSize: 15, color: "#fff" }}>{convName}</p>
            <p style={{ fontSize: 12, color: "rgba(255,255,255,0.45)" }}>
              {otherTyping ? "typing..." : other?.is_online ? "Active now" : "Last seen recently"}
            </p>
          </div>
          <IconBtn icon={isSelecting ? <X size={20} /> : <Check size={20} />} onClick={() => { setIsSelecting(!isSelecting); setSelectedIds(new Set()); }} active={isSelecting} />
          <IconBtn icon={<Phone size={20} />} onClick={() => {}} />
          <IconBtn icon={<Video size={20} />} onClick={() => {}} />
          <IconBtn icon={<Info size={20} />} onClick={onToggleInfo} active={showInfo} />
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflowY: "auto", padding: "12px 16px 0", display: "flex", flexDirection: "column", gap: 1 }}>
          {groups.map((group, gi) => (
            <div key={`${group.date}-${gi}`}>
              <div style={{ textAlign: "center", margin: "12px 0 6px" }}>
                <span style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", background: "rgba(255,255,255,0.04)", padding: "3px 10px", borderRadius: 10 }}>{group.date}</span>
              </div>
              {group.msgs.map((msg, i) => {
                const isMe = msg.sender_id === myId;
                const isSameAuthor = group.msgs[i - 1]?.sender_id === msg.sender_id;
                return (
                  <MsgBubble key={`${msg.id}-${gi}-${i}`} msg={msg} isMe={isMe} showAvatar={!isMe && !isSameAuthor} other={other}
                    replyToMsg={messages.find(m => m.id === msg.reply_to) ?? null}
                    onReply={() => setReplyTo(msg)}
                    onEmoji={() => setEmojiFor(emojiFor === msg.id ? null : msg.id)}
                    showPicker={emojiFor === msg.id}
                    quickEmojis={QUICK}
                    onQuickEmoji={emoji => addReaction(msg.id, emoji)}
                    onDeleteMsg={(id) => setConfirmDelete(id)}
                    isSelecting={isSelecting}
                    isSelected={selectedIds.has(msg.id)}
                    onToggleSelect={() => {
                      const next = new Set(selectedIds);
                      if (next.has(msg.id)) next.delete(msg.id);
                      else next.add(msg.id);
                      setSelectedIds(next);
                    }}
                    participants={conversation.participants ?? []}
                    myId={myId}
                  />
                );
              })}
            </div>
          ))}
          {otherTyping && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0 12px" }}>
              <Avatar user={other ? { username: other.username, display_name: other.display_name, avatar_url: other.avatar_url, is_online: true } : null} size={28} />
              <div style={{ background: "rgba(255,255,255,0.1)", borderRadius: "18px 18px 18px 4px", padding: "10px 14px", display: "flex", gap: 4 }}>
                {[0, 1, 2].map(i => <div key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: "rgba(255,255,255,0.5)", animation: `blink 1.2s ${i * 0.2}s ease-in-out infinite` }} />)}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Reply preview */}
        {replyTo && (
          <div style={{ padding: "8px 16px", borderTop: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", gap: 10, background: "rgba(255,255,255,0.03)" }}>
            <div style={{ width: 3, height: 36, background: "#fff", borderRadius: 2 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.6)", marginBottom: 1 }}>{replyTo.sender_id === myId ? "You" : other?.username}</p>
              <p style={{ fontSize: 13, color: "rgba(255,255,255,0.45)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{replyTo.content ?? "📎 Media"}</p>
            </div>
            <button onClick={() => setReplyTo(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.5)" }}><X size={16} /></button>
          </div>
        )}

        {/* Footer (Input or Bulk Actions) */}
        {isSelecting ? (
          <div style={{ padding: "16px 20px", borderTop: "1px solid rgba(255,255,255,0.08)", background: "rgba(10,10,12,0.95)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 13 }}>{selectedIds.size} selected</p>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => { setIsSelecting(false); setSelectedIds(new Set()); }} style={{ ...btnGhost, height: 36 }}>Cancel</button>
              <button 
                onClick={() => setConfirmDelete("bulk")} 
                disabled={selectedIds.size === 0} 
                style={{ ...btnFilled, backgroundColor: "#ff4d4d", height: 36, opacity: selectedIds.size === 0 ? 0.3 : 1 }}
              >
                Unsend for all
              </button>
            </div>
          </div>
        ) : (
          <div style={{ padding: "12px 16px", borderTop: "1px solid rgba(255,255,255,0.08)", display: "flex", flexDirection: "column", gap: 8, flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
              <IconBtn icon={<Image size={22} />} onClick={() => fileRef.current?.click()} />
              <input ref={fileRef} type="file" accept="image/*,video/*,audio/*,.pdf,.docx" hidden onChange={e => e.target.files?.[0] && uploadAndSend(e.target.files[0])} />
              <div style={{ flex: 1, background: "rgba(255,255,255,0.08)", borderRadius: 22, padding: "8px 14px", display: "flex", alignItems: "center", gap: 8, minHeight: 40 }}>
                {isRecording ? (
                  <AudioRecorder 
                    conversationId={conversation.id} 
                    onSend={handleVoiceSend} 
                    onCancel={() => setIsRecording(false)} 
                  />
                ) : (
                  <>
                    <textarea
                      value={input}
                      onChange={e => { setInput(e.target.value); handleTyping(); }}
                      onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMsg(); } }}
                      placeholder="Message..."
                      rows={1}
                      style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#fff", fontSize: 14, resize: "none", fontFamily: "inherit", maxHeight: 120, lineHeight: 1.5 }}
                    />
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <Smile 
                        size={18} 
                        color={showEmoji ? "#fff" : "rgba(255,255,255,0.4)"} 
                        style={{ cursor: "pointer", flexShrink: 0 }} 
                        onClick={() => setShowEmoji(!showEmoji)}
                      />
                      {showEmoji && (
                        <EmojiPicker 
                          onSelect={emoji => { 
                            setInput(prev => prev + emoji);
                            setShowEmoji(false);
                          }} 
                          onClose={() => setShowEmoji(false)} 
                        />
                      )}
                    </div>
                  </>
                )}
              </div>
              {!isRecording && (
                <button onClick={input.trim() ? sendMsg : () => setIsRecording(true)} style={{
                  width: 38, height: 38, borderRadius: "50%", border: "none", cursor: "pointer",
                  background: input.trim() ? "#fff" : "rgba(255,255,255,0.1)",
                  display: "flex", alignItems: "center", justifyContent: "center", transition: "background 0.15s",
                }}>
                  {input.trim() ? <Send size={16} color="#000" /> : <Mic size={16} color="rgba(255,255,255,0.5)" />}
                </button>
              )}
            </div>
          </div>
        )}

      </div>

      {/* Info panel */}
      {showInfo && <InfoPanel conversation={conversation} other={other} myId={myId} />}

      <ConfirmModal
        isOpen={!!confirmDelete}
        title={confirmDelete === "bulk" ? `Unsend ${selectedIds.size} messages?` : "Unsend message?"}
        message="This will be removed for everyone in the chat."
        confirmLabel="Unsend"
        onConfirm={() => {
          if (confirmDelete === "bulk") handleBulkDelete();
          else if (confirmDelete) handleDeleteMessage(confirmDelete);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

// ── Message Bubble ────────────────────────────────────────────────────────────
function MsgBubble({ msg, isMe, showAvatar, other, replyToMsg, onReply, onEmoji, showPicker, quickEmojis, onQuickEmoji, onDeleteMsg, isSelecting, isSelected, onToggleSelect, participants, myId }: {
  msg: Message & { is_deleted?: boolean }; isMe: boolean; showAvatar: boolean;
  other: ReturnType<typeof getOther>;
  replyToMsg: Message | null;
  onReply: () => void; onEmoji: () => void;
  showPicker: boolean; quickEmojis: string[];
  onQuickEmoji: (e: string) => void;
  onDeleteMsg: (id: string) => void;
  isSelecting: boolean; isSelected: boolean; onToggleSelect: () => void;
  participants: any[]; myId: string;
}) {
  const [hover, setHover] = useState(false);

  if (msg.is_deleted) {
    return (
      <div style={{ display: "flex", justifyContent: isMe ? "flex-end" : "flex-start", marginBottom: 2 }}>
        <div style={{
          padding: "8px 14px", borderRadius: 18, border: "1px solid rgba(255,255,255,0.05)",
          color: "rgba(255,255,255,0.3)", fontSize: 13, fontStyle: "italic"
        }}>
          This message was deleted
        </div>
      </div>
    );
  }

  const reactorsByEmoji = msg.reactions?.reduce((acc, r) => {
    if (!acc[r.emoji]) acc[r.emoji] = [];
    acc[r.emoji].push(r.user_id);
    return acc;
  }, {} as Record<string, string[]>) ?? {};

  const getReactionTooltip = (emoji: string, userIds: string[]) => {
    const names = userIds.map(uid => participants.find(p => p.user_id === uid)?.username || "Someone");
    if (names.length <= 2) return names.join(" and ");
    return `${names[0]}, ${names[1]} and ${names.length - 2} others`;
  };

  return (
    <div 
      onMouseEnter={() => setHover(true)} 
      onMouseLeave={() => { setHover(false); }}
      onClick={isSelecting ? onToggleSelect : undefined}
      style={{ 
        display: "flex", gap: 8, marginBottom: 2, position: "relative",
        flexDirection: isMe ? "row-reverse" : "row",
        alignItems: "flex-end",
        cursor: isSelecting ? "pointer" : "default",
        padding: "2px 0",
        transition: "background 0.2s"
      }}
    >
      {isSelecting && (
        <div style={{ 
          width: 22, height: 22, borderRadius: "50%", 
          border: `2px solid ${isSelected ? "#fff" : "rgba(255,255,255,0.2)"}`,
          background: isSelected ? "#fff" : "transparent",
          display: "flex", alignItems: "center", justifyContent: "center",
          marginLeft: isMe ? 8 : 0, marginRight: isMe ? 0 : 8,
          flexShrink: 0
        }}>
          {isSelected && <Check size={14} color="#000" />}
        </div>
      )}

      <div style={{ width: 28, flexShrink: 0 }}>
        {showAvatar && <Avatar user={other ? { username: other.username, display_name: other.display_name, avatar_url: other.avatar_url, is_online: true } : null} size={28} />}
      </div>

      <div style={{ maxWidth: "70%", position: "relative" }}>
        {/* Reply Preview */}
        {replyToMsg && (
          <div style={{ marginBottom: 4, padding: "6px 10px", borderRadius: 10, background: "rgba(255,255,255,0.05)", borderLeft: "2px solid rgba(255,255,255,0.3)", fontSize: 12, color: "rgba(255,255,255,0.5)", opacity: 0.8 }}>
            {replyToMsg.content}
          </div>
        )}

        <div style={{
          padding: msg.media_url ? 4 : "8px 14px",
          borderRadius: 18,
          background: isSelecting && isSelected ? "rgba(255,255,255,0.15)" : isMe ? "#fff" : "rgba(255,255,255,0.1)",
          color: isMe ? "#000" : "#fff",
          fontSize: 14,
          wordBreak: "break-word"
        }}>
          {msg.media_url ? (
            msg.media_type === "audio"
              ? <AudioBubble mediaUrl={msg.media_url} conversationId={msg.conversation_id} iv={msg.content || ""} isMe={isMe} />
              : msg.media_type === "video" 
                ? <video src={msg.media_url} controls style={{ maxWidth: 320, maxHeight: 400, borderRadius: 14 }} />
                : <img src={msg.media_url} style={{ maxWidth: 320, maxHeight: 400, objectFit: "contain", borderRadius: 14, display: "block" }} />
          ) : msg.content}
        </div>

        {/* Reactions */}
        {Object.keys(reactorsByEmoji).length > 0 && (
          <div style={{ position: "absolute", bottom: -14, [isMe ? "right" : "left"]: 0, display: "flex", gap: 4, zIndex: 2 }}>
            {Object.entries(reactorsByEmoji).map(([emoji, userIds]) => {
              const hasIMe = userIds.includes(myId);
              return (
                <button 
                  key={emoji}
                  title={getReactionTooltip(emoji, userIds)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (hasIMe) api.removeReaction(msg.id, emoji).catch(() => {});
                    else api.reactMessage(msg.id, emoji).catch(() => {});
                  }}
                  style={{ 
                    background: hasIMe ? "rgba(255,255,255,0.2)" : "rgba(30,30,30,0.9)", 
                    border: hasIMe ? "1px solid #fff" : "1px solid rgba(255,255,255,0.1)", 
                    borderRadius: 12, padding: "2px 6px", fontSize: 11, color: "#fff", display: "flex", alignItems: "center", gap: 3,
                    cursor: "pointer", transition: "all 0.2s"
                  }}
                >
                  {emoji} <span style={{ opacity: 0.8 }}>{userIds.length}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Reactions Picker */}
        {showPicker && (
          <div style={{
            position: "absolute", bottom: "100%", [isMe ? "right" : "left"]: 0,
            marginBottom: 8, background: "rgba(20,20,22,0.95)", backdropFilter: "blur(12px)",
            border: "1px solid rgba(255,255,255,0.12)", borderRadius: 30, padding: "4px 8px",
            display: "flex", gap: 6, zIndex: 50, boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
            animation: "reactionPop 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)"
          }}>
            {quickEmojis.map(e => (
              <button 
                key={e} 
                onClick={(ev) => { ev.stopPropagation(); onQuickEmoji(e); }}
                style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", padding: "4px 6px", transition: "transform 0.15s" }}
                onMouseEnter={ev => ev.currentTarget.style.transform = "scale(1.2)"}
                onMouseLeave={ev => ev.currentTarget.style.transform = "scale(1)"}
              >
                {e}
              </button>
            ))}
          </div>
        )}

        {/* Improved Hover actions */}
        {!isSelecting && (hover || showPicker) && (
          <div style={{
            position: "absolute", top: "50%", transform: "translateY(-50%)",
            [isMe ? "right" : "left"]: "calc(100% + 12px)",
            display: "flex", alignItems: "center", gap: 6,
            zIndex: 10
          }}>
            <button onClick={(e) => { e.stopPropagation(); onReply(); }} style={{ background: "rgba(255,255,255,0.05)", border: "none", borderRadius: "50%", width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "rgba(255,255,255,0.6)", transition: "all 0.15s" }} title="Reply" onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.1)"} onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.05)"}>
              <ArrowLeft size={16} />
            </button>
            <button onClick={(e) => { e.stopPropagation(); onEmoji(); }} style={{ background: "rgba(255,255,255,0.05)", border: "none", borderRadius: "50%", width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: showPicker ? "#fff" : "rgba(255,255,255,0.6)", transition: "all 0.15s" }} title="React" onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.1)"} onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.05)"}>
              <Smile size={16} fill={showPicker ? "rgba(255,255,255,0.2)" : "none"} />
            </button>
            {isMe && (
              <button onClick={(e) => { e.stopPropagation(); onDeleteMsg(msg.id); }} style={{ background: "rgba(255,255,255,0.05)", border: "none", borderRadius: "50%", width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#ff4d4d", transition: "all 0.15s" }} title="Unsend" onMouseEnter={e => e.currentTarget.style.background = "rgba(255,77,77,0.1)"} onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.05)"}>
                <Trash2 size={16} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Info Panel ────────────────────────────────────────────────────────────────
function InfoPanel({ conversation, other, myId }: { conversation: Conversation; other: ReturnType<typeof getOther>; myId: string }) {
  const name = getConvName(conversation, myId);
  return (
    <div style={{ width: 280, flexShrink: 0, borderLeft: "1px solid rgba(255,255,255,0.08)", display: "flex", flexDirection: "column", overflowY: "auto" }}>
      <div style={{ padding: "28px 16px", textAlign: "center", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
        {conversation.is_group
          ? <div style={{ width: 80, height: 80, borderRadius: "50%", background: "rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}><Users size={36} color="rgba(255,255,255,0.6)" /></div>
          : <div style={{ margin: "0 auto 12px", display: "inline-block" }}><Avatar user={other ? { username: other.username, display_name: other.display_name, avatar_url: other.avatar_url, is_online: other.is_online ?? false } : null} size={80} /></div>
        }
        <p style={{ fontWeight: 700, fontSize: 18, color: "#fff", marginBottom: 4 }}>{name}</p>
        <p style={{ fontSize: 13, color: "rgba(255,255,255,0.45)" }}>{!conversation.is_group && other ? (other.is_online ? "Active now" : "Last seen recently") : `${conversation.participants?.length ?? 0} members`}</p>
      </div>

      <div style={{ display: "flex", justifyContent: "center", gap: 20, padding: "18px 16px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
        {([{ icon: <Phone size={20} />, label: "Audio" }, { icon: <Video size={20} />, label: "Video" }, { icon: <Search size={20} />, label: "Search" }] as {icon: React.ReactNode; label: string}[]).map(a => (
          <button key={a.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, background: "rgba(255,255,255,0.07)", border: "none", borderRadius: 12, padding: "10px 16px", cursor: "pointer", color: "#fff", fontFamily: "inherit" }}>
            {a.icon}<span style={{ fontSize: 11 }}>{a.label}</span>
          </button>
        ))}
      </div>

      {conversation.is_group && conversation.participants && (
        <div style={{ padding: 16 }}>
          <p style={{ fontWeight: 600, fontSize: 11, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12 }}>Members</p>
          {conversation.participants.map(p => (
            <div key={p.user_id} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <Avatar user={{ username: p.username, display_name: p.display_name, avatar_url: p.avatar_url, is_online: p.is_online ?? false }} size={36} />
              <div>
                <p style={{ fontSize: 14, fontWeight: 500, color: "#fff" }}>{p.display_name || p.username}</p>
                <p style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>{p.role}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── New Chat Modal ────────────────────────────────────────────────────────────
// ── New Chat Modal ────────────────────────────────────────────────────────────
function NewChatModal({ onClose, myId, onCreated }: { onClose: () => void; myId: string; onCreated: (c: Conversation) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ id: string; username: string; display_name: string | null; avatar_url: string | null; is_online: boolean }[]>([]);
  const [selected, setSelected] = useState<typeof results>([]);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [groupName, setGroupName] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0); // 0: Select, 1: Name (for groups)

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const t = setTimeout(async () => {
      try { const r = await api.searchUsers(query); setResults(r.filter(u => u.id !== myId)); } catch {}
    }, 300);
    return () => clearTimeout(t);
  }, [query, myId]);

  async function create() {
    if (!selected.length) return;
    setLoading(true);
    try { 
      let avatarUrl = "";
      if (avatar) {
        const res = await api.uploadFile(avatar);
        avatarUrl = res.url;
      }
      const name = selected.length > 1 ? groupName || undefined : undefined;
      const c = await api.createConversation(selected.map(u => u.id), name, avatarUrl || undefined); 
      onCreated(c); 
    } catch {
      toast.error("Failed to create chat");
    } finally { 
      setLoading(false); 
    }
  }

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatar(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  function toggle(u: typeof results[0]) {
    setSelected(s => s.find(x => x.id === u.id) ? s.filter(x => x.id !== u.id) : [...s, u]);
  }

  const isGroup = selected.length > 1;

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 300 }}>
      <div style={{ 
        background: "#1a1a1a", borderRadius: 18, width: 440, minHeight: 400, maxHeight: "85vh", 
        overflow: "hidden", display: "flex", flexDirection: "column", border: "1px solid rgba(255,255,255,0.12)",
        boxShadow: "0 24px 48px rgba(0,0,0,0.5)", animation: "scaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)"
      }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {step === 1 && <button onClick={() => setStep(0)} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.6)", padding: 0 }}><ArrowLeft size={20} /></button>}
            <h2 style={{ color: "#fff", fontWeight: 700, fontSize: 17 }}>{isGroup ? (step === 0 ? "New Group" : "Name your group") : "New message"}</h2>
          </div>
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.05)", border: "none", cursor: "pointer", color: "#fff", width: 32, height: 32, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={18} /></button>
        </div>

        {step === 0 ? (
          <>
            {/* Selected Chips */}
            {selected.length > 0 && (
              <div style={{ padding: "12px 16px", display: "flex", flexWrap: "wrap", gap: 8, borderBottom: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.02)" }}>
                {selected.map(u => (
                  <div key={u.id} style={{ 
                    display: "flex", alignItems: "center", gap: 6, background: "rgba(255,255,255,0.1)", 
                    borderRadius: 20, padding: "5px 10px", animation: "popIn 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)"
                  }}>
                    <Avatar user={{ username: u.username, display_name: u.display_name, avatar_url: u.avatar_url, is_online: false }} size={20} />
                    <span style={{ fontSize: 13, color: "#fff", fontWeight: 500 }}>{u.display_name || u.username}</span>
                    <button onClick={() => toggle(u)} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.5)", padding: 0, display: "flex" }}><X size={14} /></button>
                  </div>
                ))}
              </div>
            )}

            {/* Search Input */}
            <div style={{ padding: "12px 20px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search people..." autoFocus
                style={{ width: "100%", background: "transparent", border: "none", outline: "none", color: "#fff", fontSize: 15, fontFamily: "inherit" }} />
            </div>

            {/* Search Results */}
            <div style={{ overflowY: "auto", flex: 1, padding: "8px 0" }}>
              {results.length === 0 && query.trim() ? (
                <div style={{ padding: "40px 20px", textAlign: "center" }}>
                  <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 14 }}>No matches found for "{query}"</p>
                </div>
              ) : results.length > 0 ? (
                results.map(u => {
                  const isSelected = selected.find(x => x.id === u.id);
                  return (
                    <button key={u.id} onClick={() => toggle(u)} style={{ 
                      width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "12px 20px", 
                      background: "transparent", border: "none", cursor: "pointer", textAlign: "left",
                      transition: "background 0.2s"
                    }}
                      onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.04)"}
                      onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                    >
                      <Avatar user={{ username: u.username, display_name: u.display_name, avatar_url: u.avatar_url, is_online: u.is_online }} size={36} />
                      <div style={{ flex: 1 }}>
                        <p style={{ fontWeight: 600, fontSize: 15, color: "#fff" }}>{u.display_name || u.username}</p>
                        <p style={{ fontSize: 13, color: "rgba(255,255,255,0.4)" }}>@{u.username}</p>
                      </div>
                      <div style={{ 
                        width: 22, height: 22, borderRadius: "50%", 
                        border: `2px solid ${isSelected ? "#fff" : "rgba(255,255,255,0.2)"}`,
                        background: isSelected ? "#fff" : "transparent",
                        display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.2s"
                      }}>
                        {isSelected && <Check size={14} color="#000" strokeWidth={3} />}
                      </div>
                    </button>
                  );
                })
              ) : !query.trim() && (
                <div style={{ padding: "40px 20px", textAlign: "center", opacity: 0.5 }}>
                  <Users size={40} strokeWidth={1} style={{ margin: "0 auto 12px" }} />
                  <p style={{ fontSize: 14 }}>Search users to start a chat</p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div style={{ padding: "16px 20px", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
              {isGroup ? (
                <button onClick={() => setStep(1)} style={{ ...btnFilled, width: "100%", padding: 12, borderRadius: 12 }}>
                  Next
                </button>
              ) : (
                <button onClick={create} disabled={!selected.length || loading} style={{ 
                  ...btnFilled, width: "100%", padding: 12, borderRadius: 12,
                  background: selected.length ? "#fff" : "rgba(255,255,255,0.1)",
                  color: selected.length ? "#000" : "rgba(255,255,255,0.3)",
                  cursor: selected.length ? "pointer" : "default"
                }}>
                  {loading ? "Creating..." : "Chat"}
                </button>
              )}
            </div>
          </>
        ) : (
          /* Step 1: Group Details */
          <div style={{ padding: "24px 20px", display: "flex", flexDirection: "column", gap: 24, flex: 1 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
              <input type="file" ref={fileInputRef} onChange={onFileChange} accept="image/*" style={{ display: "none" }} />
              <div 
                onClick={() => fileInputRef.current?.click()}
                style={{ 
                  width: 80, height: 80, borderRadius: "50%", background: "rgba(255,255,255,0.05)", 
                  border: "2px dashed rgba(255,255,255,0.1)", display: "flex", alignItems: "center", 
                  justifyContent: "center", cursor: "pointer", overflow: "hidden", position: "relative"
                }}
              >
                {avatarPreview ? (
                  <img src={avatarPreview} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <Camera size={32} color="rgba(255,255,255,0.3)" />
                )}
              </div>
              <p style={{ fontSize: 13, color: "rgba(255,255,255,0.4)" }}>{avatar ? "Change group photo" : "Set group photo"}</p>
            </div>
            
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Group Name</label>
              <input 
                value={groupName} 
                onChange={e => setGroupName(e.target.value)} 
                placeholder="Enter a name for your group..." autoFocus
                style={{ 
                  width: "100%", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", 
                  borderRadius: 12, padding: "12px 16px", color: "#fff", fontSize: 15, fontFamily: "inherit", outline: "none"
                }} 
              />
            </div>

            <div style={{ marginTop: "auto" }}>
              <button onClick={create} disabled={loading} style={{ ...btnFilled, width: "100%", padding: 12, borderRadius: 12 }}>
                {loading ? "Creating Group..." : "Create Group"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Micro-helpers ─────────────────────────────────────────────────────────────
function IconBtn({ icon, onClick, active = false }: { icon: React.ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button onClick={onClick} style={{ background: active ? "rgba(255,255,255,0.1)" : "none", border: "none", cursor: "pointer", color: "#fff", padding: 8, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", transition: "background 0.12s" }}
      onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.08)")}
      onMouseLeave={e => (e.currentTarget.style.background = active ? "rgba(255,255,255,0.1)" : "transparent")}
    >{icon}</button>
  );
}

const btnFilled: React.CSSProperties = { background: "#fff", color: "#000", border: "none", borderRadius: 8, padding: "9px 20px", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit", transition: "opacity 0.15s" };
const btnGhost: React.CSSProperties = { background: "rgba(255,255,255,0.08)", color: "#fff", border: "none", borderRadius: 8, padding: "9px 20px", fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: "inherit", transition: "background 0.15s" };
