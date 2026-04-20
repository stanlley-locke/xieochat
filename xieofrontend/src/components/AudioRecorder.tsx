"use client";
import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, X, Send, Play, Pause } from 'lucide-react';

interface AudioRecorderProps {
  conversationId: string;
  onSend: (file: File, iv: string) => void;
  onCancel: () => void;
}

export default function AudioRecorder({ conversationId, onSend, onCancel }: AudioRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const startRecording = async () => {
    try {
      const options = { mimeType: '' };
      const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/aac'];
      for (const t of types) {
        if (MediaRecorder.isTypeSupported(t)) {
          options.mimeType = t;
          break;
        }
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, options.mimeType ? options : {});
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const fullBlob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (fullBlob.size < 100) {
          console.warn("Audio blob too small, likely empty:", fullBlob.size);
          return;
        }
        setAudioBlob(fullBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start(100); 
      setIsRecording(true);
      setDuration(0);
      timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
    } catch (err) {
      console.error("Failed to start recording", err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const formatTime = (s: number) => {
    if (!isFinite(s) || isNaN(s)) return "0:00";
    const mins = Math.floor(s / 60);
    const secs = Math.floor(s % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const encryptAndSend = async () => {
    if (!audioBlob) return;

    try {
      // 1. Derive key from conversationId
      const encoder = new TextEncoder();
      const hash = await crypto.subtle.digest('SHA-256', encoder.encode(conversationId));
      const key = await crypto.subtle.importKey(
        'raw',
        hash,
        { name: 'AES-GCM' },
        false,
        ['encrypt']
      );

      // 2. Generate IV
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ivHex = Array.from(iv).map(b => b.toString(16).padStart(2, '0')).join('');

      // 3. Encrypt
      const audioData = await audioBlob.arrayBuffer();
      const encryptedData = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        audioData
      );

      // 4. Create File from encrypted data
      const encryptedBlob = new Blob([encryptedData], { type: 'application/octet-stream' });
      const file = new File([encryptedBlob], `voice_${Date.now()}.enc`, { type: 'application/octet-stream' });

      onSend(file, `${ivHex}|${duration}|${audioBlob.type}`);
    } catch (err) {
      console.error("Encryption failed", err);
    }
  };

  const togglePlayback = () => {
    if (!audioBlob) return;
    if (!audioRef.current) {
      audioRef.current = new Audio(URL.createObjectURL(audioBlob));
      audioRef.current.onended = () => setIsPlaying(false);
    }
    
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  useEffect(() => {
    startRecording();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  return (
    <div style={{ 
      display: 'flex', alignItems: 'center', gap: 12, padding: '8px 16px', 
      background: 'rgba(255,255,255,0.05)', borderRadius: 24, flex: 1,
      animation: 'slideIn 0.2s ease-out'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff4d4d', animation: isRecording ? 'pulse 1s infinite' : 'none' }} />
        <span style={{ fontSize: 14, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>
          {formatTime(duration)}
        </span>
        
        {/* Waveform visualizer placeholder */}
        <div style={{ display: 'flex', gap: 2, alignItems: 'center', height: 20, flex: 1, marginLeft: 12 }}>
          {Array.from({ length: 24 }).map((_, i) => (
            <div key={i} style={{ 
              width: 3, 
              height: isRecording ? 4 + Math.random() * 16 : 4, 
              background: 'rgba(255,255,255,0.2)', 
              borderRadius: 2,
              transition: 'height 0.1s'
            }} />
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {!isRecording && audioBlob && (
          <button onClick={togglePlayback} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#fff' }}>
            {isPlaying ? <Pause size={20} /> : <Play size={20} />}
          </button>
        )}
        
        <button onClick={onCancel} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.4)' }}>
          <X size={20} />
        </button>

        {isRecording ? (
          <button onClick={stopRecording} style={{ background: '#ff4d4d', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <Square size={16} fill="#fff" color="#fff" />
          </button>
        ) : (
          <button onClick={encryptAndSend} style={{ background: '#fff', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <Send size={18} color="#000" />
          </button>
        )}
      </div>

      <style jsx>{`
        @keyframes pulse {
          0% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.2); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes slideIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
