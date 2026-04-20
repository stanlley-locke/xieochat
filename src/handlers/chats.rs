use axum::{
    extract::{Path, Query, State},
    Json,
};
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use chrono::{DateTime, Utc};

use crate::auth::AuthUser;
use crate::error::AppError;
use crate::AppState;

#[derive(Debug, Serialize)]
pub struct ConversationResponse {
    pub id: Uuid,
    pub name: Option<String>,
    pub avatar_url: Option<String>,
    pub is_group: bool,
    pub creator_id: Option<Uuid>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
    pub last_message: Option<String>,
    pub last_message_at: Option<DateTime<Utc>>,
    pub participants: Vec<ParticipantInfo>,
    pub unread_count: i64,
}

#[derive(Debug, Serialize)]
pub struct ParticipantInfo {
    pub user_id: Uuid,
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub role: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateConversationRequest {
    pub user_ids: Vec<Uuid>,
    pub name: Option<String>,
    pub avatar_url: Option<String>,
    pub is_group: bool,
}

#[derive(Debug, Deserialize)]
pub struct GetMessagesQuery {
    pub before: Option<DateTime<Utc>>,
    pub limit: Option<i64>,
}

pub async fn list_conversations(
    State(state): State<AppState>,
    auth_user: AuthUser,
) -> Result<Json<Vec<ConversationResponse>>, AppError> {
    let convs = sqlx::query!(
        r#"
        SELECT 
            c.id, c.name, c.avatar_url, c.is_group, c.creator_id, c.created_at, c.updated_at,
            (SELECT content FROM messages WHERE conversation_id = c.id AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1) as last_message,
            (SELECT created_at FROM messages WHERE conversation_id = c.id AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1) as last_message_at,
            (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM message_reads mr WHERE mr.message_id = m.id AND mr.user_id = $1)) as unread_count
        FROM conversations c
        JOIN conversation_participants cp ON cp.conversation_id = c.id
        WHERE cp.user_id = $1
        ORDER BY last_message_at DESC NULLS LAST
        "#,
        auth_user.user_id
    )
    .fetch_all(&state.db_pool)
    .await?;

    let mut responses = Vec::new();
    for conv in convs {
        let participants = sqlx::query!(
            r#"
            SELECT u.id, u.username, u.display_name, u.avatar_url, cp.role
            FROM conversation_participants cp
            JOIN users u ON u.id = cp.user_id
            WHERE cp.conversation_id = $1
            "#,
            conv.id
        )
        .fetch_all(&state.db_pool)
        .await?;

        responses.push(ConversationResponse {
            id: conv.id,
            name: conv.name,
            avatar_url: conv.avatar_url,
            is_group: conv.is_group.unwrap_or(false),
            creator_id: conv.creator_id,
            created_at: conv.created_at,
            updated_at: conv.updated_at,
            last_message: conv.last_message,
            last_message_at: conv.last_message_at,
            unread_count: conv.unread_count.unwrap_or(0),
            participants: participants
                .into_iter()
                .map(|p| ParticipantInfo {
                    user_id: p.id,
                    username: p.username,
                    display_name: p.display_name,
                    avatar_url: p.avatar_url,
                    role: p.role.unwrap_or_else(|| "member".to_string()),
                })
                .collect(),
        });
    }

    Ok(Json(responses))
}

pub async fn create_conversation(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Json(payload): Json<CreateConversationRequest>,
) -> Result<Json<ConversationResponse>, AppError> {
    let conversation = sqlx::query!(
        "INSERT INTO conversations (name, is_group, creator_id, avatar_url) VALUES ($1, $2, $3, $4) RETURNING id",
        payload.name,
        payload.is_group,
        auth_user.user_id,
        payload.avatar_url
    )
    .fetch_one(&state.db_pool)
    .await?;

    let mut user_ids = payload.user_ids;
    if !user_ids.contains(&auth_user.user_id) {
        user_ids.push(auth_user.user_id);
    }
    for uid in &user_ids {
        let role = if *uid == auth_user.user_id { "admin" } else { "member" };
        sqlx::query!(
            "INSERT INTO conversation_participants (conversation_id, user_id, role) VALUES ($1, $2, $3)",
            conversation.id,
            uid,
            role
        )
        .execute(&state.db_pool)
        .await?;
    }

    Ok(Json(ConversationResponse {
        id: conversation.id,
        name: payload.name,
        avatar_url: payload.avatar_url,
        is_group: payload.is_group,
        creator_id: Some(auth_user.user_id),
        created_at: None,
        updated_at: None,
        last_message: None,
        last_message_at: None,
        unread_count: 0,
        participants: vec![],
    }))
}

pub async fn get_conversation(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(conv_id): Path<Uuid>,
) -> Result<Json<ConversationResponse>, AppError> {
    // Verify participant
    let exists: bool = sqlx::query_scalar!(
        "SELECT EXISTS(SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2)",
        conv_id,
        auth_user.user_id
    )
    .fetch_one(&state.db_pool)
    .await?
    .unwrap_or(false);

    if !exists {
        return Err(AppError::Forbidden("Not a participant".into()));
    }

    let conv = sqlx::query!(
        "SELECT id, name, avatar_url, is_group, creator_id, created_at, updated_at FROM conversations WHERE id = $1",
        conv_id
    )
    .fetch_one(&state.db_pool)
    .await?;

    Ok(Json(ConversationResponse {
        id: conv.id,
        name: conv.name,
        avatar_url: conv.avatar_url,
        is_group: conv.is_group.unwrap_or(false),
        creator_id: conv.creator_id,
        created_at: conv.created_at,
        updated_at: conv.updated_at,
        last_message: None,
        last_message_at: None,
        unread_count: 0,
        participants: vec![],
    }))
}

#[derive(Debug, Serialize)]
pub struct MessageResponse {
    pub id: Uuid,
    pub conversation_id: Uuid,
    pub sender_id: Uuid,
    pub content: Option<String>,
    pub media_url: Option<String>,
    pub media_type: Option<String>,
    pub reply_to: Option<Uuid>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
    pub read_by: Vec<Uuid>,
    pub reactions: Vec<ReactionResponse>,
}

#[derive(Debug, Serialize)]
pub struct ReactionResponse {
    pub user_id: Uuid,
    pub emoji: String,
}

// ... imports and other functions ...

pub async fn get_messages(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(conv_id): Path<Uuid>,
    Query(query): Query<GetMessagesQuery>,
) -> Result<Json<Vec<MessageResponse>>, AppError> {
    let exists: bool = sqlx::query_scalar!(
        "SELECT EXISTS(SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2)",
        conv_id,
        auth_user.user_id
    )
    .fetch_one(&state.db_pool)
    .await?
    .unwrap_or(false);
    if !exists {
        return Err(AppError::Forbidden("Not a participant".into()));
    }

    let limit = query.limit.unwrap_or(50).min(100);
    let before = query.before.unwrap_or_else(Utc::now);

    let messages = sqlx::query!(
        r#"
        SELECT id, conversation_id, sender_id, content, media_url, media_type, reply_to,
               created_at, updated_at, deleted_at
        FROM messages
        WHERE conversation_id = $1 AND created_at < $2 AND deleted_at IS NULL
        ORDER BY created_at DESC
        LIMIT $3
        "#,
        conv_id,
        before,
        limit
    )
    .fetch_all(&state.db_pool)
    .await?;

    let mut responses = Vec::new();
    for msg in messages {
        let read_by = sqlx::query_scalar!(
            "SELECT user_id FROM message_reads WHERE message_id = $1",
            msg.id
        )
        .fetch_all(&state.db_pool)
        .await?;

        let reactions = sqlx::query!(
            "SELECT user_id, emoji FROM reactions WHERE message_id = $1",
            msg.id
        )
        .fetch_all(&state.db_pool)
        .await?;

        responses.push(MessageResponse {
            id: msg.id,
            conversation_id: msg.conversation_id.expect("conversation_id not null"),
            sender_id: msg.sender_id.expect("sender_id not null"),
            content: msg.content,
            media_url: msg.media_url,
            media_type: msg.media_type,
            reply_to: msg.reply_to,
            created_at: msg.created_at,
            updated_at: msg.updated_at,
            read_by,
            reactions: reactions
                .into_iter()
                .map(|r| ReactionResponse {
                    user_id: r.user_id.expect("reaction user_id is not null"),
                    emoji: r.emoji,
                })
                .collect(),
        });
    }

    Ok(Json(responses))
}

#[derive(Debug, Deserialize)]
pub struct MarkReadRequest {
    pub message_id: Uuid,
}

pub async fn mark_read(
    State(state): State<AppState>,
    auth_user: AuthUser,
    _path: Path<Uuid>,
    Json(payload): Json<MarkReadRequest>,
) -> Result<Json<serde_json::Value>, AppError> {
    sqlx::query!(
        "INSERT INTO message_reads (message_id, user_id) VALUES ($1, $2)
         ON CONFLICT (message_id, user_id) DO NOTHING",
        payload.message_id,
        auth_user.user_id
    )
    .execute(&state.db_pool)
    .await?;

    Ok(Json(serde_json::json!({ "success": true })))
}

pub async fn delete_message(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path((conv_id, msg_id)): Path<(Uuid, Uuid)>,
) -> Result<Json<serde_json::Value>, AppError> {
    let res = sqlx::query!(
        "UPDATE messages SET deleted_at = NOW() WHERE id = $1 AND conversation_id = $2 AND sender_id = $3 AND deleted_at IS NULL",
        msg_id,
        conv_id,
        auth_user.user_id
    )
    .execute(&state.db_pool)
    .await?;

    if res.rows_affected() == 0 {
        return Err(AppError::NotFound("Message not found or not authorized to delete".into()));
    }

    state.chat_server.broadcast(
        conv_id,
        crate::websocket::message::ServerMessage::MessageDeleted {
            id: msg_id,
            conversation_id: conv_id,
        },
    );

    Ok(Json(serde_json::json!({ "success": true })))
}

#[derive(Debug, Deserialize)]
pub struct BulkDeleteRequest {
    pub message_ids: Vec<Uuid>,
}

pub async fn bulk_delete_messages(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(conv_id): Path<Uuid>,
    Json(payload): Json<BulkDeleteRequest>,
) -> Result<Json<serde_json::Value>, AppError> {
    // 1. Get user's role in this conversation
    let role: Option<String> = sqlx::query_scalar!(
        "SELECT role FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2",
        conv_id,
        auth_user.user_id
    )
    .fetch_optional(&state.db_pool)
    .await?
    .flatten();

    let is_admin = role.map(|r| r == "admin" || r == "owner").unwrap_or(false);

    let mut deleted_ids = Vec::new();

    for msg_id in payload.message_ids {
        // 2. Perform deletion with permission check
        let res = if is_admin {
            // Admin can delete anything in this conversation
            sqlx::query!(
                "UPDATE messages SET deleted_at = NOW() WHERE id = $1 AND conversation_id = $2 AND deleted_at IS NULL",
                msg_id,
                conv_id
            )
            .execute(&state.db_pool)
            .await?
        } else {
            // Regular user can only delete their own messages (unsend)
            sqlx::query!(
                "UPDATE messages SET deleted_at = NOW() WHERE id = $1 AND conversation_id = $2 AND sender_id = $3 AND deleted_at IS NULL",
                msg_id,
                conv_id,
                auth_user.user_id
            )
            .execute(&state.db_pool)
            .await?
        };

        if res.rows_affected() > 0 {
            deleted_ids.push(msg_id);
            state.chat_server.broadcast(
                conv_id,
                crate::websocket::message::ServerMessage::MessageDeleted {
                    id: msg_id,
                    conversation_id: conv_id,
                },
            );
        }
    }

    Ok(Json(serde_json::json!({ "success": true, "deleted_count": deleted_ids.len() })))
}

#[derive(Debug, Deserialize)]
pub struct ReactionRequest {
    pub emoji: String,
}

pub async fn react_message(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(msg_id): Path<Uuid>,
    Json(payload): Json<ReactionRequest>,
) -> Result<Json<serde_json::Value>, AppError> {
    // 1. Get conversation_id and verify user is a participant
    let msg_info = sqlx::query!(
        "SELECT conversation_id FROM messages WHERE id = $1 AND deleted_at IS NULL",
        msg_id
    )
    .fetch_optional(&state.db_pool)
    .await?;

    let conversation_id = match msg_info {
        Some(info) => info.conversation_id.expect("conversation_id is not null"),
        None => return Err(AppError::NotFound("Message not found".into())),
    };

    let is_participant: bool = sqlx::query_scalar!(
        "SELECT EXISTS(SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2)",
        conversation_id,
        auth_user.user_id
    )
    .fetch_one(&state.db_pool)
    .await?
    .unwrap_or(false);

    if !is_participant {
        return Err(AppError::Forbidden("Not a participant in this conversation".into()));
    }

    // 2. Upsert reaction
    sqlx::query!(
        "INSERT INTO reactions (message_id, user_id, emoji)
         VALUES ($1, $2, $3)
         ON CONFLICT (message_id, user_id, emoji) DO NOTHING",
        msg_id,
        auth_user.user_id,
        payload.emoji
    )
    .execute(&state.db_pool)
    .await?;

    // 3. Broadcast
    state.chat_server.broadcast(
        conversation_id,
        crate::websocket::message::ServerMessage::ReactionAdded {
            message_id: msg_id,
            user_id: auth_user.user_id,
            emoji: payload.emoji,
        },
    );

    Ok(Json(serde_json::json!({ "success": true })))
}

pub async fn remove_reaction(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(msg_id): Path<Uuid>,
    Json(payload): Json<ReactionRequest>,
) -> Result<Json<serde_json::Value>, AppError> {
    // 1. Get conversation_id
    let msg_info = sqlx::query!(
        "SELECT conversation_id FROM messages WHERE id = $1",
        msg_id
    )
    .fetch_optional(&state.db_pool)
    .await?;

    let conversation_id = match msg_info {
        Some(info) => info.conversation_id.expect("conversation_id is not null"),
        None => return Err(AppError::NotFound("Message not found".into())),
    };

    // 2. Delete reaction
    let res = sqlx::query!(
        "DELETE FROM reactions WHERE message_id = $1 AND user_id = $2 AND emoji = $3",
        msg_id,
        auth_user.user_id,
        payload.emoji
    )
    .execute(&state.db_pool)
    .await?;

    if res.rows_affected() > 0 {
        // 3. Broadcast
        state.chat_server.broadcast(
            conversation_id,
            crate::websocket::message::ServerMessage::ReactionRemoved {
                message_id: msg_id,
                user_id: auth_user.user_id,
                emoji: payload.emoji,
            },
        );
    }

    Ok(Json(serde_json::json!({ "success": true })))
}