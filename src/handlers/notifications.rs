use axum::{extract::{Path, State}, http::StatusCode, Json};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::auth::AuthUser;
use crate::error::AppError;
use crate::AppState;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotificationResponse {
    pub id: Uuid,
    pub r#type: String,
    pub actor_id: Uuid,
    pub actor_username: String,
    pub actor_display_name: Option<String>,
    pub actor_avatar_url: Option<String>,
    pub post_id: Option<Uuid>,
    pub post_thumbnail: Option<String>,
    pub message: Option<String>,
    pub read: bool,
    pub created_at: DateTime<Utc>,
}

pub async fn list_notifications(
    State(state): State<AppState>,
    auth_user: AuthUser,
) -> Result<Json<Vec<NotificationResponse>>, AppError> {
    let rows = sqlx::query!(
        r#"
        SELECT n.id, n.type, n.actor_id, u.username, u.display_name, u.avatar_url,
               n.post_id, n.message, n.read, n.created_at
        FROM notifications n
        JOIN users u ON u.id = n.actor_id
        WHERE n.recipient_id = $1
        ORDER BY n.created_at DESC
        LIMIT 50
        "#,
        auth_user.user_id
    ).fetch_all(&state.db_pool).await?;

    let mut notifs = Vec::new();
    for r in rows {
        // Fetch thumbnail if post_id present
        let post_thumbnail = if let Some(pid) = r.post_id {
            sqlx::query_scalar!("SELECT media_urls[1] FROM posts WHERE id=$1", pid)
                .fetch_optional(&state.db_pool).await.ok().flatten().flatten()
        } else { None };

        notifs.push(NotificationResponse {
            id: r.id,
            r#type: r.r#type,
            actor_id: r.actor_id.unwrap_or(Uuid::nil()),
            actor_username: r.username,
            actor_display_name: r.display_name,
            actor_avatar_url: r.avatar_url,
            post_id: r.post_id,
            post_thumbnail,
            message: r.message,
            read: r.read.unwrap_or(false),
            created_at: r.created_at.unwrap_or_else(Utc::now),
        });
    }
    Ok(Json(notifs))
}

pub async fn mark_read(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(notif_id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    sqlx::query!(
        "UPDATE notifications SET read=true WHERE id=$1 AND recipient_id=$2",
        notif_id, auth_user.user_id
    ).execute(&state.db_pool).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn create_and_broadcast_notification(
    state: &AppState,
    r#type: &str,
    actor_id: Uuid,
    recipient_id: Uuid,
    post_id: Option<Uuid>,
    comment_id: Option<Uuid>,
    message: Option<String>,
) -> Result<(), AppError> {
    if actor_id == recipient_id {
        return Ok(());
    }

    let actor = sqlx::query!("SELECT username, display_name, avatar_url FROM users WHERE id = $1", actor_id)
        .fetch_one(&state.db_pool)
        .await?;

    let post_thumbnail = if let Some(pid) = post_id {
        sqlx::query_scalar!("SELECT media_urls[1] FROM posts WHERE id=$1", pid)
            .fetch_optional(&state.db_pool).await.ok().flatten().flatten()
    } else { None };

    let n = sqlx::query!(
        r#"
        INSERT INTO notifications (recipient_id, type, actor_id, post_id, comment_id, message)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, created_at, read
        "#,
        recipient_id,
        r#type,
        actor_id,
        post_id,
        comment_id,
        message
    ).fetch_one(&state.db_pool).await?;

    let resp = NotificationResponse {
        id: n.id,
        r#type: r#type.to_string(),
        actor_id,
        actor_username: actor.username,
        actor_display_name: actor.display_name,
        actor_avatar_url: actor.avatar_url,
        post_id,
        post_thumbnail,
        message,
        read: n.read.unwrap_or(false),
        created_at: n.created_at.unwrap_or_else(Utc::now),
    };

    state.chat_server.send_to_user(&recipient_id, crate::websocket::message::ServerMessage::NewNotification { notification: resp });

    Ok(())
}

pub async fn mark_all_read(
    State(state): State<AppState>,
    auth_user: AuthUser,
) -> Result<StatusCode, AppError> {
    sqlx::query!(
        "UPDATE notifications SET read=true WHERE recipient_id=$1 AND read=false",
        auth_user.user_id
    ).execute(&state.db_pool).await?;
    Ok(StatusCode::NO_CONTENT)
}
