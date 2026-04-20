"use client";

import { useEffect, useRef, useCallback } from "react";
import type { WsClientMessage, WsServerMessage } from "@/src/lib/types";

const WS_BASE = process.env.NEXT_PUBLIC_WS_URL ?? "ws://127.0.0.1:3000";

let _sharedWs: WebSocket | null = null;
let _listeners: Array<(msg: WsServerMessage) => void> = [];
let _token: string | null = null;
let _msgQueue: string[] = [];

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}

function ensureWs() {
  const token = getToken();
  if (!token) return;
  if (_sharedWs && (_sharedWs.readyState === WebSocket.OPEN || _sharedWs.readyState === WebSocket.CONNECTING)) {
    if (_token === token) return; // Already connected with same token
    _sharedWs.close();
  }
  _token = token;
  const ws = new WebSocket(`${WS_BASE}/ws?token=${token}`);
  _sharedWs = ws;

  ws.onopen = () => {
    // Send queued messages
    while (_msgQueue.length > 0) {
      const msg = _msgQueue.shift();
      if (msg) ws.send(msg);
    }
  };

  ws.onmessage = (e) => {
    try {
      const msg: WsServerMessage = JSON.parse(e.data);
      _listeners.forEach(fn => fn(msg));
    } catch {}
  };

  ws.onerror = () => {};
  ws.onclose = () => {
    _sharedWs = null;
    // Reconnect after 3s
    setTimeout(() => {
      if (getToken()) ensureWs();
    }, 3000);
  };

  // Keepalive
  const ping = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "ping" }));
    }
  }, 25_000);

  ws.addEventListener("close", () => clearInterval(ping));
}

/**
 * Shared singleton WebSocket. All components share one connection.
 * Usage: const { send } = useWebSocket((msg) => { ... });
 */
export function useWebSocket(onMessage?: (msg: WsServerMessage) => void) {
  const onMsgRef = useRef(onMessage);
  onMsgRef.current = onMessage;

  useEffect(() => {
    ensureWs();
    const listener = (msg: WsServerMessage) => { onMsgRef.current?.(msg); };
    _listeners.push(listener);
    return () => { _listeners = _listeners.filter(l => l !== listener); };
  }, []);

  const send = useCallback((msg: WsClientMessage) => {
    const json = JSON.stringify(msg);
    if (_sharedWs?.readyState === WebSocket.OPEN) {
      _sharedWs.send(json);
    } else {
      _msgQueue.push(json);
      // Try to connect if closed
      ensureWs();
    }
  }, []);

  // Legacy support: also export sendMessage
  return { send, sendMessage: send };
}
