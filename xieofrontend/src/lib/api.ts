import type {
  AuthResponse, Conversation, Message, User,
  Post, PostComment, Story, StoryGroup, Notification,
} from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3000";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(text || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

async function uploadFile(file: File): Promise<{ url: string }> {
  const token = getToken();
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${BASE}/api/upload`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ─── Flat API surface used by components ─────────────────────────────────────
export const api = {
  // ── Auth ─────────────────────────────────────────────────────────────────
  register: (body: { username: string; email: string; password: string; display_name?: string }) =>
    request<AuthResponse>("/auth/register", { method: "POST", body: JSON.stringify(body) }),

  login: (body: { username_or_email: string; password: string }) =>
    request<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify(body) }),

  refresh: (refresh_token: string) =>
    request<AuthResponse>("/auth/refresh", { method: "POST", body: JSON.stringify({ refresh_token }) }),

  // ── Users ─────────────────────────────────────────────────────────────────
  getMe: () => request<User>("/api/users/me"),

  updateProfile: (body: { display_name?: string; bio?: string; avatar_url?: string; website?: string }) =>
    request<User>("/api/users/me", { method: "PATCH", body: JSON.stringify(body) }),

  searchUsers: (q: string, limit = 20) =>
    request<User[]>(`/api/users/search?q=${encodeURIComponent(q)}&limit=${limit}`),

  unifiedSearch: (q: string, limit = 20) =>
    request<{ users: User[]; posts: Post[] }>(`/api/search?q=${encodeURIComponent(q)}&limit=${limit}`),

  getUser: (id: string) => request<User>(`/api/users/${id}`),

  getUserByUsername: (username: string) => request<User>(`/api/users/by-username/${username}`),

  follow: (userId: string) =>
    request<void>(`/api/users/${userId}/follow`, { method: "POST" }),

  unfollow: (userId: string) =>
    request<void>(`/api/users/${userId}/follow`, { method: "DELETE" }),

  getFollowers: (userId: string) => request<User[]>(`/api/users/${userId}/followers`),
  getFollowing: (userId: string) => request<User[]>(`/api/users/${userId}/following`),

  getSavedPosts: (cursor?: string) => {
    const q = cursor ? `?cursor=${cursor}` : "";
    return request<{ posts: Post[]; next_cursor: string | null }>(`/api/posts/saved${q}`);
  },

  // ── Chats ─────────────────────────────────────────────────────────────────
  getConversations: () => request<Conversation[]>("/api/chats"),

  getConversation: (id: string) => request<Conversation>(`/api/chats/${id}`),

  createConversation: (userIds: string[], name?: string, avatar_url?: string) =>
    request<Conversation>("/api/chats", {
      method: "POST",
      body: JSON.stringify({ user_ids: userIds, is_group: userIds.length > 1, name, avatar_url }),
    }),

  getMessages: (convId: string, params?: { before?: string; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.before) q.set("before", params.before);
    if (params?.limit) q.set("limit", String(params.limit));
    return request<Message[]>(`/api/chats/${convId}/messages?${q}`);
  },

  markRead: (convId: string, messageId: string) =>
    request<void>(`/api/chats/${convId}/read`, { method: "POST", body: JSON.stringify({ message_id: messageId }) }),

  deleteMessage: (msgId: string) =>
    request<void>(`/api/chats/0/messages/${msgId}`, { method: "DELETE" }),

  uploadFile,

  bulkDeleteMessages: (convId: string, messageIds: string[]) =>
    request<void>(`/api/chats/${convId}/messages/bulk-delete`, { method: "POST", body: JSON.stringify({ message_ids: messageIds }) }),

  reactMessage: (msgId: string, emoji: string) =>
    request<void>(`/api/messages/${msgId}/react`, { method: "POST", body: JSON.stringify({ emoji }) }),

  removeReaction: (msgId: string, emoji: string) =>
    request<void>(`/api/messages/${msgId}/react`, { method: "DELETE", body: JSON.stringify({ emoji }) }),

  // ── Upload ────────────────────────────────────────────────────────────────
  upload: uploadFile,

  // ── Posts (social feed) ───────────────────────────────────────────────────
  getFeed: (cursor?: string) => {
    const q = cursor ? `?cursor=${cursor}` : "";
    return request<{ posts: Post[]; next_cursor: string | null }>(`/api/feed${q}`);
  },

  getReels: (cursor?: string) => {
    const q = cursor ? `?cursor=${cursor}` : "";
    return request<{ posts: Post[]; next_cursor: string | null }>(`/api/reels${q}`);
  },

  getExplorePosts: (cursor?: string) => {
    const q = cursor ? `?cursor=${cursor}` : "";
    return request<{ posts: Post[]; next_cursor: string | null }>(`/api/explore${q}`);
  },

  getUserPosts: (userId: string, cursor?: string) => {
    const q = cursor ? `?cursor=${cursor}` : "";
    return request<{ posts: Post[]; next_cursor: string | null }>(`/api/users/${userId}/posts${q}`);
  },

  createPost: (body: { caption?: string; media_urls: string[]; media_type: string; location?: string; tags?: string[] }) =>
    request<Post>("/api/posts", { method: "POST", body: JSON.stringify(body) }),

  deletePost: (postId: string, permanent?: boolean) => {
    const q = permanent ? "?permanent=true" : "";
    return request<void>(`/api/posts/${postId}${q}`, { method: "DELETE" });
  },

  getArchivedPosts: (cursor?: string) => {
    const q = cursor ? `?cursor=${cursor}` : "";
    return request<{ posts: Post[]; next_cursor: string | null }>(`/api/posts/archived${q}`);
  },

  restorePost: (postId: string) => request<void>(`/api/posts/${postId}`, { method: "POST" }),

  likePost: (postId: string) => request<void>(`/api/posts/${postId}/like`, { method: "POST" }),

  unlikePost: (postId: string) => request<void>(`/api/posts/${postId}/like`, { method: "DELETE" }),

  savePost: (postId: string) => request<void>(`/api/posts/${postId}/save`, { method: "POST" }),

  unsavePost: (postId: string) => request<void>(`/api/posts/${postId}/save`, { method: "DELETE" }),

  getPostComments: (postId: string) => request<PostComment[]>(`/api/posts/${postId}/comments`),

  addComment: (postId: string, content: string, replyTo?: string) =>
    request<PostComment>(`/api/posts/${postId}/comments`, { method: "POST", body: JSON.stringify({ content, reply_to: replyTo }) }),

  deleteComment: (postId: string, commentId: string) =>
    request<void>(`/api/posts/${postId}/comments/${commentId}`, { method: "DELETE" }),

  // ── Stories ────────────────────────────────────────────────────────────────
  getStories: () => request<StoryGroup[]>("/api/stories"),

  viewStory: (storyId: string) => request<void>(`/api/stories/${storyId}/view`, { method: "POST" }),

  createStory: (mediaUrl: string, mediaType: "image" | "video") =>
    request<Story>("/api/stories", { method: "POST", body: JSON.stringify({ media_url: mediaUrl, media_type: mediaType }) }),

  // ── Notifications ──────────────────────────────────────────────────────────
  getNotifications: () => request<Notification[]>("/api/notifications"),

  markNotificationRead: (id: string) =>
    request<void>(`/api/notifications/${id}/read`, { method: "POST" }),

  markAllNotificationsRead: () =>
    request<void>("/api/notifications/read-all", { method: "POST" }),
};

// Keep namespaced version for backward compat
export const apiNs = {
  auth: {
    register: api.register,
    login: api.login,
    refresh: api.refresh,
  },
  users: { me: api.getMe, search: api.searchUsers, get: api.getUser },
  chats: {
    list: api.getConversations,
    get: api.getConversation,
    create: api.createConversation,
    messages: api.getMessages,
    markRead: api.markRead,
  },
  upload: api.upload,
};
