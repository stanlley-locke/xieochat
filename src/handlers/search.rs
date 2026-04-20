use axum::{
    extract::{Query, State},
    Json,
};
use serde::{Deserialize, Serialize};
use crate::auth::AuthUser;
use crate::error::AppError;
use crate::AppState;
use crate::handlers::users::UserProfileResponse;
use crate::handlers::posts::PostResponse;

#[derive(Debug, Deserialize)]
pub struct UnifiedSearchQuery {
    pub q: String,
    #[serde(default = "default_limit")]
    pub limit: i64,
}

fn default_limit() -> i64 { 20 }

#[derive(Debug, Serialize)]
pub struct UnifiedSearchResponse {
    pub users: Vec<UserProfileResponse>,
    pub posts: Vec<PostResponse>,
}

pub async fn search_all(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Query(query): Query<UnifiedSearchQuery>,
) -> Result<Json<UnifiedSearchResponse>, AppError> {
    let q = query.q.trim();
    if q.is_empty() {
        return Ok(Json(UnifiedSearchResponse { users: vec![], posts: vec![] }));
    }

    // 1. Search Users
    let users = sqlx::query!(
        r#"
        SELECT id, username, email, display_name, avatar_url, bio, is_online, last_seen, created_at
        FROM users
        WHERE 
            to_tsvector('simple', username || ' ' || COALESCE(display_name, '')) @@ plainto_tsquery('simple', $1)
            OR username ILIKE $2 OR display_name ILIKE $2
        ORDER BY ts_rank(to_tsvector('simple', username || ' ' || COALESCE(display_name, '')), plainto_tsquery('simple', $1)) DESC
        LIMIT $3
        "#,
        q,
        format!("%{}%", q),
        query.limit
    )
    .fetch_all(&state.db_pool)
    .await?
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
    .collect();

    // 2. Search Posts
    let post_rows = sqlx::query!(
        r#"
        SELECT p.id, p.author_id,
               u.username     AS author_username,
               u.display_name AS author_display_name,
               u.avatar_url   AS author_avatar_url,
               p.caption, p.media_urls, p.media_type, p.location, p.tags, p.created_at
        FROM posts p
        JOIN users u ON u.id = p.author_id
        WHERE p.archived_at IS NULL
          AND (
            to_tsvector('simple', COALESCE(p.caption, '') || ' ' || COALESCE(p.location, '')) @@ plainto_tsquery('simple', $1)
            OR p.caption ILIKE $2 OR p.location ILIKE $2
          )
        ORDER BY ts_rank(to_tsvector('simple', COALESCE(p.caption, '') || ' ' || COALESCE(p.location, '')), plainto_tsquery('simple', $1)) DESC
        LIMIT $3
        "#,
        q,
        format!("%{}%", q),
        query.limit
    )
    .fetch_all(&state.db_pool)
    .await?
    .into_iter()
    .map(|r| {
        use crate::handlers::posts::PostRow;
        PostRow {
            id: r.id,
            author_id: r.author_id,
            author_username: r.author_username,
            author_display_name: r.author_display_name,
            author_avatar_url: r.author_avatar_url,
            caption: r.caption,
            media_urls: r.media_urls,
            media_type: r.media_type,
            location: r.location,
            tags: r.tags,
            created_at: r.created_at.unwrap_or_else(|| chrono::Utc::now()),
        }
    })
    .collect::<Vec<_>>();

    let mut posts = Vec::new();
    for r in post_rows {
        posts.push(crate::handlers::posts::enrich_post(&state, r, auth_user.user_id).await?);
    }

    Ok(Json(UnifiedSearchResponse { users, posts }))
}
