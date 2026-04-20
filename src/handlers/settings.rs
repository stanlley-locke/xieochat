use axum::{extract::State, http::StatusCode, Json};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::auth::AuthUser;
use crate::error::AppError;
use crate::AppState;

#[derive(Debug, Serialize, Deserialize, Default)]
pub struct UserSettings {
    pub user_id: Uuid,
    pub theme: String,
    pub language: String,
    pub private_account: bool,
    pub show_activity_status: bool,
    pub allow_tagging: bool,
    pub notification_likes: bool,
    pub notification_comments: bool,
    pub notification_follows: bool,
    pub notification_messages: bool,
}

#[derive(Debug, Deserialize)]
pub struct UpdateSettingsRequest {
    pub theme: Option<String>,
    pub language: Option<String>,
    pub private_account: Option<bool>,
    pub show_activity_status: Option<bool>,
    pub allow_tagging: Option<bool>,
    pub notification_likes: Option<bool>,
    pub notification_comments: Option<bool>,
    pub notification_follows: Option<bool>,
    pub notification_messages: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateProfileRequest {
    pub display_name: Option<String>,
    pub bio: Option<String>,
    pub avatar_url: Option<String>,
    pub website: Option<String>,
}

pub async fn get_settings(
    State(state): State<AppState>,
    auth_user: AuthUser,
) -> Result<Json<UserSettings>, AppError> {
    // Upsert row so we always get one
    sqlx::query!(
        "INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT DO NOTHING",
        auth_user.user_id
    ).execute(&state.db_pool).await?;

    let row = sqlx::query!(
        "SELECT * FROM user_settings WHERE user_id=$1",
        auth_user.user_id
    ).fetch_one(&state.db_pool).await?;

    Ok(Json(UserSettings {
        user_id: row.user_id,
        theme: row.theme.unwrap_or_else(|| "dark".into()),
        language: row.language.unwrap_or_else(|| "en".into()),
        private_account: row.private_account.unwrap_or(false),
        show_activity_status: row.show_activity_status.unwrap_or(true),
        allow_tagging: row.allow_tagging.unwrap_or(true),
        notification_likes: row.notification_likes.unwrap_or(true),
        notification_comments: row.notification_comments.unwrap_or(true),
        notification_follows: row.notification_follows.unwrap_or(true),
        notification_messages: row.notification_messages.unwrap_or(true),
    }))
}

pub async fn update_settings(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Json(body): Json<UpdateSettingsRequest>,
) -> Result<StatusCode, AppError> {
    sqlx::query!(
        "INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT DO NOTHING",
        auth_user.user_id
    ).execute(&state.db_pool).await?;

    sqlx::query!(
        r#"
        UPDATE user_settings SET
            theme                 = COALESCE($2, theme),
            language              = COALESCE($3, language),
            private_account       = COALESCE($4, private_account),
            show_activity_status  = COALESCE($5, show_activity_status),
            allow_tagging         = COALESCE($6, allow_tagging),
            notification_likes    = COALESCE($7, notification_likes),
            notification_comments = COALESCE($8, notification_comments),
            notification_follows  = COALESCE($9, notification_follows),
            notification_messages = COALESCE($10, notification_messages),
            updated_at            = NOW()
        WHERE user_id = $1
        "#,
        auth_user.user_id,
        body.theme, body.language,
        body.private_account, body.show_activity_status, body.allow_tagging,
        body.notification_likes, body.notification_comments,
        body.notification_follows, body.notification_messages,
    ).execute(&state.db_pool).await?;

    Ok(StatusCode::NO_CONTENT)
}

pub async fn update_profile(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Json(body): Json<UpdateProfileRequest>,
) -> Result<StatusCode, AppError> {
    sqlx::query!(
        r#"
        UPDATE users SET
            display_name = COALESCE($2, display_name),
            bio          = COALESCE($3, bio),
            avatar_url   = COALESCE($4, avatar_url),
            updated_at   = NOW()
        WHERE id = $1
        "#,
        auth_user.user_id,
        body.display_name, body.bio, body.avatar_url,
    ).execute(&state.db_pool).await?;

    Ok(StatusCode::NO_CONTENT)
}
