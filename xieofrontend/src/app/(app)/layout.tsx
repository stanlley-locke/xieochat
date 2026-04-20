"use client";
import { useEffect, useState, createContext, useContext } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/src/context/AuthContext";
import AppNav from "@/src/components/AppNav";
import PostCreateModal from "@/src/components/social/PostCreateModal";

// Shared context so feed page knows when a post is created from the nav "Create" button
export const PostCreatedContext = createContext<{ tick: number }>({ tick: 0 });
export function usePostCreated() { return useContext(PostCreatedContext); }

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!isLoading && !user) router.replace("/login");
  }, [user, isLoading, router]);

  if (isLoading || !user) return (
    <div style={{ height: "100vh", background: "#000", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 24, height: 24, border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
    </div>
  );

  return (
    <PostCreatedContext.Provider value={{ tick }}>
      <div style={{ display: "flex", minHeight: "100vh", background: "#000" }}>
        <AppNav onNewPost={() => setShowCreate(true)} />
        <main style={{ flex: 1, minWidth: 0, overflowY: "auto", background: "#000" }}>
          {children}
        </main>
        {showCreate && (
          <PostCreateModal
            onClose={() => setShowCreate(false)}
            onCreated={() => { setShowCreate(false); setTick(v => v + 1); }}
          />
        )}
      </div>
    </PostCreatedContext.Provider>
  );
}
