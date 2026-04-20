use axum::{
    extract::{Path, Query, State},
    Json,
};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::auth::AuthUser;
use crate::db::models::User;
use crate::error::AppError;
use crate::AppState;

#[derive(Debug, Serialize)]
pub struct UserProfileResponse {
    pub id: Uuid,
    pub username: String,
    pub email: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub bio: Option<String>,
    pub is_online: bool,
    pub last_seen: Option<chrono::DateTime<chrono::Utc>>,
    pub created_at: Option<chrono::DateTime<chrono::Utc>>,
}

pub async fn me(
    State(state): State<AppState>,
    auth_user: AuthUser,
) -> Result<Json<UserProfileResponse>, AppError> {
    let user = sqlx::query_as!(
        User,
        "SELECT * FROM users WHERE id = $1",
        auth_user.user_id
    )
    .fetch_one(&state.db_pool)
    .await?;

    Ok(Json(UserProfileResponse {
        id: user.id,
        username: user.username,
        email: user.email,
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        bio: user.bio,
        is_online: user.is_online.unwrap_or(false),
        last_seen: user.last_seen,
        created_at: user.created_at,
    }))
}

#[derive(Debug, Deserialize)]
pub struct SearchQuery {
    pub q: String,
    #[serde(default = "default_limit")]
    pub limit: i64,
}

fn default_limit() -> i64 {
    20
}

pub async fn search(
    State(state): State<AppState>,
    _auth_user: AuthUser,
    Query(query): Query<SearchQuery>,
) -> Result<Json<Vec<UserProfileResponse>>, AppError> {
    let users = sqlx::query_as!(
        User,
        r#"
        SELECT * FROM users
        WHERE username ILIKE $1 OR display_name ILIKE $1
        LIMIT $2
        "#,
        format!("%{}%", query.q),
        query.limit
    )
    .fetch_all(&state.db_pool)
    .await?;

    Ok(Json(
        users
            .into_iter()
            .map(|u| UserProfileResponse {
                id: u.id,
                username: u.username,
                email: u.email,
                display_name: u.display_name,
                avatar_url: u.avatar_url,
                bio: u.bio,
                is_online: u.is_online.unwrap_or(false),
                last_seen: u.last_seen,
                created_at: u.created_at,
            })
            .collect(),
    ))
}

pub async fn get_user(
    State(state): State<AppState>,
    _auth_user: AuthUser,
    Path(user_id): Path<Uuid>,
) -> Result<Json<UserProfileResponse>, AppError> {
    let user = sqlx::query_as!(
        User,
        "SELECT * FROM users WHERE id = $1",
        user_id
    )
    .fetch_optional(&state.db_pool)
    .await?
    .ok_or_else(|| AppError::NotFound("User not found".into()))?;

    Ok(Json(UserProfileResponse {
        id: user.id,
        username: user.username,
        email: user.email,
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        bio: user.bio,
        is_online: user.is_online.unwrap_or(false),
        last_seen: user.last_seen,
        created_at: user.created_at,
    }))
}

pub async fn get_user_by_username(
    State(state): State<AppState>,
    _auth_user: AuthUser,
    Path(username): Path<String>,
) -> Result<Json<UserProfileResponse>, AppError> {
    let user = sqlx::query_as!(
        User,
        "SELECT * FROM users WHERE username = $1",
        username
    )
    .fetch_optional(&state.db_pool)
    .await?
    .ok_or_else(|| AppError::NotFound("User not found".into()))?;

    Ok(Json(UserProfileResponse {
        id: user.id,
        username: user.username,
        email: user.email,
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        bio: user.bio,
        is_online: user.is_online.unwrap_or(false),
        last_seen: user.last_seen,
        created_at: user.created_at,
    }))
}