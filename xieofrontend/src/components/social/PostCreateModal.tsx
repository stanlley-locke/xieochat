"use client";
import { useState, useRef } from "react";
import { X, Image, Film, MapPin, Tag, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "@/src/lib/api";
import toast from "react-hot-toast";

interface Props {
  onClose: () => void;
  onCreated: () => void;
}

type Step = "choose" | "edit" | "caption";

export default function PostCreateModal({ onClose, onCreated }: Props) {
  const [step, setStep] = useState<Step>("choose");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [tags, setTags] = useState("");
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFiles(chosen: FileList | null) {
    if (!chosen) return;
    const arr = Array.from(chosen);
    setFiles(arr);
    setPreviews(arr.map(f => URL.createObjectURL(f)));
    setStep("edit");
  }

  async function handlePost() {
    setUploading(true);
    try {
      const urls = await Promise.all(files.map(f => api.upload(f).then(r => r.url)));
      const mediaType = files[0]?.type.startsWith("video") ? "video" : "image";
      await api.createPost({
        caption: caption || undefined,
        media_urls: urls,
        media_type: mediaType,
        location: location || undefined,
        tags: tags ? tags.split(",").map(t => t.trim()).filter(Boolean) : undefined,
      });
      onCreated();
      toast.success("Post created successfully");
    } catch (err) {
      toast.error("Failed to create post. Please try again.");
    } finally { setUploading(false); }
  }

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 300,
    }}>
      <div style={{
        background: "#262626", borderRadius: 12, width: step === "caption" ? 680 : 400,
        maxWidth: "95vw", maxHeight: "92vh", overflow: "hidden",
        display: "flex", flexDirection: "column",
        boxShadow: "0 20px 60px rgba(0,0,0,0.7)",
        transition: "width 0.3s",
      }}>
        {/* Header */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "14px 16px", borderBottom: "1px solid rgba(255,255,255,0.12)",
        }}>
          <button onClick={step !== "choose" ? () => setStep(s => s === "caption" ? "edit" : "choose") : onClose}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#fff", padding: 4 }}>
            {step !== "choose" ? <ChevronLeft size={24} /> : <X size={22} />}
          </button>
          <h2 style={{ color: "#fff", fontWeight: 700, fontSize: 15 }}>
            {step === "choose" ? "Create new post" : step === "edit" ? "Edit" : "New post"}
          </h2>
          {step === "edit" && (
            <button onClick={() => setStep("caption")} style={{ background: "none", border: "none", cursor: "pointer", color: "#0095f6", fontWeight: 600, fontSize: 14, fontFamily: "inherit" }}>Next</button>
          )}
          {step === "caption" && (
            <button onClick={handlePost} disabled={uploading} style={{
              background: "none", border: "none", cursor: "pointer",
              color: uploading ? "rgba(0,149,246,0.5)" : "#0095f6",
              fontWeight: 700, fontSize: 14, fontFamily: "inherit",
            }}>{uploading ? "Posting..." : "Share"}</button>
          )}
          {step === "choose" && <div style={{ width: 30 }} />}
        </div>

        {/* Body */}
        {step === "choose" && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 60, gap: 20 }}>
            <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: "50%", width: 80, height: 80, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Image size={36} color="rgba(255,255,255,0.7)" />
            </div>
            <p style={{ color: "#fff", fontSize: 16, fontWeight: 300 }}>Drag photos and videos here</p>
            <input ref={inputRef} type="file" accept="image/*,video/*" multiple hidden onChange={e => handleFiles(e.target.files)} />
            <button onClick={() => inputRef.current?.click()} style={{
              background: "#0095f6", color: "#fff", border: "none", borderRadius: 8,
              padding: "9px 24px", fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: "inherit",
            }}>Select from computer</button>
          </div>
        )}

        {step === "edit" && previews.length > 0 && (
          <div style={{ position: "relative" }}>
            <img src={previews[previewIdx]} alt="" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", display: "block" }} />
            {previews.length > 1 && (
              <>
                <button onClick={() => setPreviewIdx(i => Math.max(i - 1, 0))} style={arrowBtn("left")}>
                  <ChevronLeft size={20} />
                </button>
                <button onClick={() => setPreviewIdx(i => Math.min(i + 1, previews.length - 1))} style={arrowBtn("right")}>
                  <ChevronRight size={20} />
                </button>
                <div style={{ position: "absolute", bottom: 12, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 6 }}>
                  {previews.map((_, i) => (
                    <div key={i} style={{ width: i === previewIdx ? 6 : 5, height: i === previewIdx ? 6 : 5, borderRadius: "50%", background: i === previewIdx ? "#fff" : "rgba(255,255,255,0.45)" }} />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {step === "caption" && (
          <div style={{ display: "flex", overflowY: "auto" }}>
            {/* Preview */}
            {previews[0] && (
              <img src={previews[previewIdx]} alt="" style={{ width: 300, aspectRatio: "1", objectFit: "cover", flexShrink: 0 }} />
            )}
            {/* Form */}
            <div style={{ flex: 1, padding: "16px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
              <textarea
                value={caption}
                onChange={e => setCaption(e.target.value)}
                placeholder="Write a caption..."
                rows={5}
                maxLength={2200}
                style={{
                  resize: "none", background: "transparent", border: "none", outline: "none",
                  color: "#fff", fontSize: 14, fontFamily: "inherit", lineHeight: 1.5,
                  width: "100%", boxSizing: "border-box",
                }}
              />
              <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 12 }}>
                <p style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", textAlign: "right" }}>{caption.length} / 2200</p>
              </div>
              {/* Location */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 12 }}>
                <MapPin size={16} color="rgba(255,255,255,0.5)" />
                <input
                  value={location}
                  onChange={e => setLocation(e.target.value)}
                  placeholder="Add location"
                  style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#fff", fontSize: 14, fontFamily: "inherit" }}
                />
              </div>
              {/* Tags */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 12 }}>
                <Tag size={16} color="rgba(255,255,255,0.5)" />
                <input
                  value={tags}
                  onChange={e => setTags(e.target.value)}
                  placeholder="Add tags (comma separated)"
                  style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#fff", fontSize: 14, fontFamily: "inherit" }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function arrowBtn(side: "left" | "right"): React.CSSProperties {
  return {
    position: "absolute", top: "50%", transform: "translateY(-50%)",
    [side]: 12, background: "rgba(0,0,0,0.6)", border: "none", borderRadius: "50%",
    width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center",
    cursor: "pointer", color: "#fff",
  };
}
