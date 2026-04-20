"use client";
import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';

interface AudioBubbleProps {
  mediaUrl: string;
  conversationId: string;
  iv: string;
  isMe: boolean;
}

export default function AudioBubble({ mediaUrl, conversationId, iv, isMe }: AudioBubbleProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [progress, setProgress] = useState(0);
  const [decryptedUrl, setDecryptedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const decryptAudio = async () => {
      try {
        const [ivHex, metaDuration, mimeType] = iv.split('|');
        if (metaDuration) setDuration(parseFloat(metaDuration));

        // 1. Fetch encrypted data with authentication
        const token = localStorage.getItem("access_token");
        const res = await fetch(mediaUrl, {
          headers: token ? { "Authorization": `Bearer ${token}` } : {}
        });

        if (!res.ok) {
          if (res.status === 401) {
            setError("Session expired. Please log in again.");
          } else {
            setError(`Failed to load audio: ${res.statusText}`);
          }
          return;
        }

        const encryptedData = await res.arrayBuffer();

        // 2. Derive key from conversationId
        const encoder = new TextEncoder();
        const hash = await crypto.subtle.digest('SHA-256', encoder.encode(conversationId));
        const key = await crypto.subtle.importKey(
          'raw',
          hash,
          { name: 'AES-GCM' },
          false,
          ['decrypt']
        );

        // 3. Prepare IV
        const ivBytes = new Uint8Array(ivHex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));

        // 4. Decrypt
        const decryptedData = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: ivBytes },
          key,
          encryptedData
        );

        // 5. Create Object URL
        if (decryptedData.byteLength < 100) {
          throw new Error("Decrypted data is too small to be a valid audio file");
        }
        const blob = new Blob([decryptedData], { type: mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setDecryptedUrl(url);
      } catch (err) {
        console.error("Decryption failed", err);
        setError("Failed to decrypt audio");
      }
    };

    if (mediaUrl && iv) decryptAudio();
    return () => {
      if (decryptedUrl) URL.revokeObjectURL(decryptedUrl);
    };
  }, [mediaUrl, conversationId, iv]);

  const togglePlayback = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(e => {
        console.error("Playback failed", e);
        setError("Playback failed: Unsupported format");
      });
    }
  };

  const onTimeUpdate = () => {
    if (audioRef.current) {
      setProgress((audioRef.current.currentTime / audioRef.current.duration) * 100);
    }
  };

  const onLoadedMetadata = () => {
    if (audioRef.current && isFinite(audioRef.current.duration)) {
      setDuration(audioRef.current.duration);
    }
  };

  const formatTime = (s: number) => {
    if (!isFinite(s) || isNaN(s)) return "0:00";
    const mins = Math.floor(s / 60);
    const secs = Math.floor(s % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (error) return <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>{error}</div>;

  return (
    <div style={{ 
      display: 'flex', alignItems: 'center', gap: 12, minWidth: 200, maxWidth: 300,
      padding: '8px 4px'
    }}>
      <button 
        onClick={togglePlayback}
        disabled={!decryptedUrl}
        style={{ 
          width: 36, height: 36, borderRadius: '50%', 
          background: isMe ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.1)',
          border: 'none', cursor: 'pointer', color: isMe ? '#000' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}
      >
        {isPlaying ? <Pause size={18} fill={isMe ? "#000" : "#fff"} /> : <Play size={18} fill={isMe ? "#000" : "#fff"} />}
      </button>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ 
          height: 4, background: isMe ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)', borderRadius: 2, position: 'relative', overflow: 'hidden' 
        }}>
          <div style={{ 
            width: `${progress}%`,
            height: '100%',
            background: isMe ? '#000' : '#4dabf7', 
            transition: 'width 0.1s linear' 
          }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: isMe ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.5)' }}>
          <span>{formatTime(audioRef.current?.currentTime || 0)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <Volume2 size={16} color={isMe ? "rgba(0,0,0,0.3)" : "rgba(255,255,255,0.3)"} />

      {decryptedUrl ? (
        <audio 
          ref={audioRef}
          src={decryptedUrl}
          onTimeUpdate={onTimeUpdate}
          onLoadedMetadata={onLoadedMetadata}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setProgress(0);
          }}
          style={{ display: 'none' }}
        />
      ) : !error && (
        <div style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', opacity: 0.5 }}>
          <div className="animate-pulse" style={{ fontSize: 10 }}>Decrypting...</div>
        </div>
      )}
    </div>
  );
}
