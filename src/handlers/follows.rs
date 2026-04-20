use axum::{extract::{Path, State}, http::StatusCode, Json};
use serde::Serialize;
use uuid::Uuid;

use crate::auth::AuthUser;
use crate::error::AppError;
use crate::AppState;

#[derive(Debug, Serialize)]
pub struct UserSummary {
    pub id: Uuid,
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub bio: Option<String>,
    pub is_online: bool,
    pub follower_count: i64,
    pub following_count: i64,
    pub post_count: i64,
    pub is_following: bool,
}

async fn user_summary(state: &AppState, uid: Uuid, viewer_id: Uuid) -> Result<UserSummary, AppError> {
    let u = sqlx::query!("SELECT id,username,display_name,avatar_url,bio,is_online FROM users WHERE id=$1", uid)
        .fetch_optional(&state.db_pool).await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))?;

    let follower_count: i64 = sqlx::query_scalar!(
        "SELECT COUNT(*) FROM follows WHERE following_id=$1", uid
    ).fetch_one(&state.db_pool).await?.unwrap_or(0);

    let following_count: i64 = sqlx::query_scalar!(
        "SELECT COUNT(*) FROM follows WHERE follower_id=$1", uid
    ).fetch_one(&state.db_pool).await?.unwrap_or(0);

    let post_count: i64 = sqlx::query_scalar!(
        "SELECT COUNT(*) FROM posts WHERE author_id=$1", uid
    ).fetch_one(&state.db_pool).await?.unwrap_or(0);

    let is_following: bool = sqlx::query_scalar!(
        "SELECT EXISTS(SELECT 1 FROM follows WHERE follower_id=$1 AND following_id=$2)",
        viewer_id, uid
    ).fetch_one(&state.db_pool).await?.unwrap_or(false);

    Ok(UserSummary {
        id: u.id,
        username: u.username,
        display_name: u.display_name,
        avatar_url: u.avatar_url,
        bio: u.bio,
        is_online: u.is_online.unwrap_or(false),
        follower_count,
        following_count,
        post_count,
        is_following,
    })
}

pub async fn follow(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(target_id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    if auth_user.user_id == target_id {
        return Err(AppError::BadRequest("Cannot follow yourself".into()));
    }
    sqlx::query!(
        "INSERT INTO follows (follower_id, following_id) VALUES ($1,$2) ON CONFLICT DO NOTHING",
        auth_user.user_id, target_id
    ).execute(&state.db_pool).await?;

    // Create notification
    sqlx::query!(
        "INSERT INTO notifications (recipient_id, actor_id, type) VALUES ($1,$2,'follow')",
        target_id, auth_user.user_id
    ).execute(&state.db_pool).await.ok();

    Ok(StatusCode::NO_CONTENT)
}

pub async fn unfollow(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(target_id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    sqlx::query!("DELETE FROM follows WHERE follower_id=$1 AND following_id=$2",
        auth_user.user_id, target_id
    ).execute(&state.db_pool).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn get_followers(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(user_id): Path<Uuid>,
) -> Result<Json<Vec<UserSummary>>, AppError> {
    let ids = sqlx::query_scalar!(
        "SELECT follower_id FROM follows WHERE following_id=$1", user_id
    ).fetch_all(&state.db_pool).await?;

    let mut result = Vec::new();
    for id in ids {
        result.push(user_summary(&state, id, auth_user.user_id).await?);
    }
    Ok(Json(result))
}

pub async fn get_following(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(user_id): Path<Uuid>,
) -> Result<Json<Vec<UserSummary>>, AppError> {
    let ids = sqlx::query_scalar!(
        "SELECT following_id FROM follows WHERE follower_id=$1", user_id
    ).fetch_all(&state.db_pool).await?;

    let mut result = Vec::new();
    for id in ids {
        result.push(user_summary(&state, id, auth_user.user_id).await?);
    }
    Ok(Json(result))
}

pub async fn get_suggestions(
    State(state): State<AppState>,
    auth_user: AuthUser,
) -> Result<Json<Vec<UserSummary>>, AppError> {
    let ids = sqlx::query_scalar!(
        r#"
        SELECT id FROM users
        WHERE id != $1
        AND id NOT IN (SELECT following_id FROM follows WHERE follower_id=$1)
        ORDER BY RANDOM() LIMIT 5
        "#,
        auth_user.user_id
    ).fetch_all(&state.db_pool).await?;

    let mut result = Vec::new();
    for id in ids {
        result.push(user_summary(&state, id, auth_user.user_id).await?);
    }
    Ok(Json(result))
}
