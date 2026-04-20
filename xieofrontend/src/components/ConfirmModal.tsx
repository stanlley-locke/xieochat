"use client";
import React from "react";
import { AlertCircle, X } from "lucide-react";

interface Props {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  variant?: "danger" | "info";
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  variant = "danger",
}: Props) {
  if (!isOpen) return null;

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 500,
      backdropFilter: "blur(4px)",
    }}>
      <div style={{
        background: "#1a1a1a", border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: 16, width: 400, maxWidth: "90vw", padding: 24,
        boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
        display: "flex", flexDirection: "column", gap: 20,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{
            width: 44, height: 44, borderRadius: "50%",
            background: variant === "danger" ? "rgba(239,68,68,0.1)" : "rgba(255,255,255,0.05)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <AlertCircle size={24} color={variant === "danger" ? "#ef4444" : "#fff"} />
          </div>
          <button onClick={onCancel} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.4)" }}>
            <X size={20} />
          </button>
        </div>

        <div>
          <h3 style={{ color: "#fff", fontSize: 18, fontWeight: 600, marginBottom: 8 }}>{title}</h3>
          <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 14, lineHeight: 1.5 }}>{message}</p>
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          <button onClick={onCancel} style={{
            flex: 1, padding: "12px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)",
            background: "transparent", color: "#fff", fontWeight: 600, cursor: "pointer", fontSize: 14,
          }}>
            {cancelLabel}
          </button>
          <button onClick={onConfirm} style={{
            flex: 1, padding: "12px", borderRadius: 10, border: "none",
            background: variant === "danger" ? "#ef4444" : "#fff",
            color: variant === "danger" ? "#fff" : "#000",
            fontWeight: 700, cursor: "pointer", fontSize: 14,
          }}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
