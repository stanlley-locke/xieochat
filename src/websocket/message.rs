use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ClientMessage {
    Authenticate { token: String },
    Subscribe { conversation_id: Uuid },
    Unsubscribe { conversation_id: Uuid },
    SendMessage {
        conversation_id: Uuid,
        content: Option<String>,
        media_url: Option<String>,
        media_type: Option<String>,
        reply_to: Option<Uuid>,
    },
    MarkRead { message_id: Uuid },
    Typing { conversation_id: Uuid, is_typing: bool },
    React { message_id: Uuid, emoji: String },
    RemoveReaction { message_id: Uuid, emoji: String },
    Ping,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ServerMessage {
    Authenticated { user_id: Uuid },
    Error { code: u16, message: String },
    NewMessage {
        id: Uuid,
        conversation_id: Uuid,
        sender_id: Uuid,
        content: Option<String>,
        media_url: Option<String>,
        media_type: Option<String>,
        reply_to: Option<Uuid>,
        created_at: DateTime<Utc>,
    },
    MessageUpdated {
        id: Uuid,
        conversation_id: Uuid,
        content: Option<String>,
        updated_at: DateTime<Utc>,
    },
    MessageDeleted {
        id: Uuid,
        conversation_id: Uuid,
    },
    UserTyping {
        conversation_id: Uuid,
        user_id: Uuid,
        is_typing: bool,
    },
    MessageRead {
        message_id: Uuid,
        user_id: Uuid,
        read_at: DateTime<Utc>,
    },
    ReactionAdded {
        message_id: Uuid,
        user_id: Uuid,
        emoji: String,
    },
    ReactionRemoved {
        message_id: Uuid,
        user_id: Uuid,
        emoji: String,
    },
    UserOnline {
        user_id: Uuid,
        is_online: bool,
        last_seen: Option<DateTime<Utc>>,
    },
    NewNotification {
        notification: crate::handlers::notifications::NotificationResponse,
    },
    Pong,
}