// ─── Core chat types ─────────────────────────────────────────────────────────

export interface User {
  id: string;
  username: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  is_online: boolean;
  last_seen: string | null;
  created_at: string | null;
  // social
  follower_count?: number;
  following_count?: number;
  post_count?: number;
  is_following?: boolean;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  user: {
    id: string;
    username: string;
    email: string;
    display_name: string | null;
    avatar_url: string | null;
  };
}

export interface Participant {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_online?: boolean;
  role: string;
}

export interface Conversation {
  id: string;
  name: string | null;
  is_group: boolean;
  creator_id: string | null;
  created_at: string | null;
  updated_at: string | null;
  last_message: string | null;
  last_message_at: string | null;
  participants: Participant[];
  unread_count: number;
}

export interface Reaction {
  user_id: string;
  emoji: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  media_url: string | null;
  media_type: string | null;
  reply_to: string | null;
  created_at: string | null;
  updated_at: string | null;
  read_by: string[];
  reactions: Reaction[];
  is_deleted?: boolean;
}

// ─── Social / Instagram-like types ───────────────────────────────────────────

export interface PostComment {
  id: string;
  post_id: string;
  author_id: string;
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
  content: string;
  like_count: number;
  liked_by_me: boolean;
  reply_to?: string;
  created_at: string;
  replies?: PostComment[];
}

export interface Post {
  id: string;
  author_id: string;
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
  caption: string | null;
  media_urls: string[];
  media_type: "image" | "video" | "carousel";
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  saved_by_me: boolean;
  location: string | null;
  tags: string[];
  created_at: string;
  comments?: PostComment[];
}

export interface Story {
  id: string;
  author_id: string;
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
  media_url: string;
  media_type: "image" | "video";
  duration_ms: number;
  viewed: boolean;
  created_at: string;
  expires_at: string;
}

export interface StoryGroup {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  all_viewed: boolean;
  stories: Story[];
}

export interface Notification {
  id: string;
  type: "like" | "comment" | "follow" | "mention" | "message";
  actor_id: string;
  actor_username: string;
  actor_display_name: string | null;
  actor_avatar_url: string | null;
  post_id: string | null;
  post_thumbnail: string | null;
  message: string | null;
  read: boolean;
  created_at: string;
}

// ─── WebSocket message types ──────────────────────────────────────────────────

export type WsClientMessage =
  | { type: "ping" }
  | { type: "subscribe"; conversation_id: string }
  | { type: "unsubscribe"; conversation_id: string }
  | { type: "send_message"; conversation_id: string; content?: string; media_url?: string; media_type?: string; reply_to?: string }
  | { type: "mark_read"; message_id: string }
  | { type: "typing"; conversation_id: string; is_typing: boolean }
  | { type: "react"; message_id: string; emoji: string }
  | { type: "remove_reaction"; message_id: string; emoji: string };

export type WsServerMessage =
  | { type: "authenticated"; user_id: string }
  | { type: "error"; code: number; message: string }
  | { type: "pong" }
  | { type: "new_message"; id: string; conversation_id: string; sender_id: string; content?: string; media_url?: string; media_type?: string; reply_to?: string; created_at: string }
  | { type: "user_typing"; conversation_id: string; user_id: string; is_typing: boolean }
  | { type: "message_read"; message_id: string; user_id: string; read_at: string }
  | { type: "reaction_added"; message_id: string; user_id: string; emoji: string }
  | { type: "reaction_removed"; message_id: string; user_id: string; emoji: string }
  | { type: "user_online"; user_id: string; is_online: boolean; last_seen?: string }
  | { type: "message_deleted"; id: string; conversation_id: string };
