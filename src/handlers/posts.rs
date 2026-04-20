use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::auth::AuthUser;
use crate::error::AppError;
use crate::AppState;

// ── Response types ─────────────────────────────────────────────────────────────

#[derive(Debug, Serialize)]
pub struct PostResponse {
    pub id: Uuid,
    pub author_id: Uuid,
    pub author_username: String,
    pub author_display_name: Option<String>,
    pub author_avatar_url: Option<String>,
    pub caption: Option<String>,
    pub media_urls: Vec<String>,
    pub media_type: String,
    pub location: Option<String>,
    pub tags: Vec<String>,
    pub like_count: i64,
    pub comment_count: i64,
    pub liked_by_me: bool,
    pub saved_by_me: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct CommentResponse {
    pub id: Uuid,
    pub post_id: Uuid,
    pub author_id: Uuid,
    pub author_username: String,
    pub author_display_name: Option<String>,
    pub author_avatar_url: Option<String>,
    pub content: String,
    pub reply_to: Option<Uuid>,
    pub like_count: i64,
    pub liked_by_me: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct FeedResponse {
    pub posts: Vec<PostResponse>,
    pub next_cursor: Option<String>,
}

// ── Request types ──────────────────────────────────────────────────────────────

#[derive(Debug, Deserialize)]
pub struct CreatePostRequest {
    pub caption: Option<String>,
    pub media_urls: Vec<String>,
    pub media_type: Option<String>,
    pub location: Option<String>,
    pub tags: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
pub struct CursorQuery {
    pub cursor: Option<String>,
    #[serde(default = "default_limit")]
    pub limit: i64,
}

fn default_limit() -> i64 { 12 }

#[derive(Debug, Deserialize)]
pub struct AddCommentRequest {
    pub content: String,
    pub reply_to: Option<Uuid>,
}

// ── Internal row type ──────────────────────────────────────────────────────────
// Use Vec<String> (not Option) — paired with the `!` override in SQL queries
// so sqlx treats NOT NULL DEFAULT '{}' columns as non-null.
#[derive(Clone, Serialize, Deserialize)]
pub struct PostRow {
    pub id: Uuid,
    pub author_id: Uuid,
    pub author_username: String,
    pub author_display_name: Option<String>,
    pub author_avatar_url: Option<String>,
    pub caption: Option<String>,
    pub media_urls: Vec<String>,
    pub media_type: String,
    pub location: Option<String>,
    pub tags: Option<Vec<String>>,  // DEFAULT '{}' => sqlx returns Option
    pub created_at: DateTime<Utc>,
}

// ── Helper: enrich a PostRow with counts ───────────────────────────────────────

pub async fn enrich_post(state: &AppState, r: PostRow, viewer_id: Uuid) -> Result<PostResponse, AppError> {
    let like_count: i64 = sqlx::query_scalar!(
        "SELECT COUNT(*) FROM post_likes WHERE post_id = $1", r.id
    ).fetch_one(&state.db_pool).await?.unwrap_or(0);

    let comment_count: i64 = sqlx::query_scalar!(
        "SELECT COUNT(*) FROM post_comments WHERE post_id = $1", r.id
    ).fetch_one(&state.db_pool).await?.unwrap_or(0);

    let liked_by_me: bool = sqlx::query_scalar!(
        "SELECT EXISTS(SELECT 1 FROM post_likes WHERE post_id=$1 AND user_id=$2)",
        r.id, viewer_id
    ).fetch_one(&state.db_pool).await?.unwrap_or(false);

    let saved_by_me: bool = sqlx::query_scalar!(
        "SELECT EXISTS(SELECT 1 FROM post_saves WHERE post_id=$1 AND user_id=$2)",
        r.id, viewer_id
    ).fetch_one(&state.db_pool).await?.unwrap_or(false);

    Ok(PostResponse {
        id: r.id, author_id: r.author_id,
        author_username: r.author_username, author_display_name: r.author_display_name,
        author_avatar_url: r.author_avatar_url, caption: r.caption,
        media_urls: r.media_urls, media_type: r.media_type,
        location: r.location, tags: r.tags.unwrap_or_default(),
        like_count, comment_count, liked_by_me, saved_by_me, created_at: r.created_at,
    })
}

// ── Macro to re-use the identical SELECT projection ───────────────────────────
// The `!` suffix on the type overrides tells sqlx "trust me, this is non-null".
macro_rules! post_select {
    ($state:expr, $sql:literal $(, $arg:expr)*) => {
        sqlx::query!(
            $sql,
            $($arg),*
        )
        .fetch_all(&$state.db_pool)
        .await?
        .into_iter()
        .map(|r| PostRow {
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
            created_at: r.created_at.expect("created_at not null"),
        })
        .collect::<Vec<PostRow>>()
    };
}

// ── Feed ───────────────────────────────────────────────────────────────────────

pub async fn get_feed(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Query(q): Query<CursorQuery>,
) -> Result<Json<FeedResponse>, AppError> {
    let cursor_ts: Option<DateTime<Utc>> = q.cursor.as_deref().and_then(|c| c.parse().ok());

    let rows = post_select!(
        state,
        r#"
        SELECT p.id, p.author_id,
               u.username   AS author_username,
               u.display_name AS author_display_name,
               u.avatar_url   AS author_avatar_url,
               p.caption, p.media_urls, p.media_type, p.location, p.tags, p.created_at
        FROM posts p
        JOIN users u ON u.id = p.author_id
        WHERE (p.author_id = $1 OR p.author_id IN (
            SELECT following_id FROM follows WHERE follower_id = $1
        ))
        AND p.archived_at IS NULL
        AND ($2::timestamptz IS NULL OR p.created_at < $2)
        ORDER BY p.created_at DESC
        LIMIT $3
        "#,
        auth_user.user_id, cursor_ts, q.limit + 1
    );

    let has_more = rows.len() as i64 > q.limit;
    let rows: Vec<PostRow> = if has_more { rows.into_iter().take(q.limit as usize).collect() } else { rows };
    let next_cursor = if has_more { rows.last().map(|r| r.created_at.to_rfc3339()) } else { None };

    let mut posts = Vec::new();
    for r in rows { posts.push(enrich_post(&state, r, auth_user.user_id).await?); }
    Ok(Json(FeedResponse { posts, next_cursor }))
}

// ── Explore ────────────────────────────────────────────────────────────────────

pub async fn get_explore(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Query(q): Query<CursorQuery>,
) -> Result<Json<FeedResponse>, AppError> {
    let rows = post_select!(
        state,
        r#"
        SELECT p.id, p.author_id,
               u.username   AS author_username,
               u.display_name AS author_display_name,
               u.avatar_url   AS author_avatar_url,
               p.caption, p.media_urls, p.media_type, p.location, p.tags, p.created_at
        FROM posts p
        JOIN users u ON u.id = p.author_id
        WHERE p.author_id NOT IN (
            SELECT following_id FROM follows WHERE follower_id = $1
        )
        AND p.author_id != $1
        AND p.archived_at IS NULL
        ORDER BY RANDOM()
        LIMIT $2
        "#,
        auth_user.user_id, q.limit
    );

    let mut posts = Vec::new();
    for r in rows { posts.push(enrich_post(&state, r, auth_user.user_id).await?); }
    Ok(Json(FeedResponse { posts, next_cursor: None }))
}

// ── Reels ──────────────────────────────────────────────────────────────────────

pub async fn get_reels(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Query(q): Query<CursorQuery>,
) -> Result<Json<FeedResponse>, AppError> {
    let rows = post_select!(
        state,
        r#"
        SELECT p.id, p.author_id,
               u.username   AS author_username,
               u.display_name AS author_display_name,
               u.avatar_url   AS author_avatar_url,
               p.caption, p.media_urls, p.media_type, p.location, p.tags, p.created_at
        FROM posts p
        JOIN users u ON u.id = p.author_id
        WHERE p.media_type = 'video' AND p.archived_at IS NULL
        ORDER BY RANDOM()
        LIMIT $1
        "#,
        q.limit
    );

    let mut posts = Vec::new();
    for r in rows { posts.push(enrich_post(&state, r, auth_user.user_id).await?); }
    Ok(Json(FeedResponse { posts, next_cursor: None }))
}

// ── User Posts ─────────────────────────────────────────────────────────────────

pub async fn get_user_posts(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(user_id): Path<Uuid>,
    Query(q): Query<CursorQuery>,
) -> Result<Json<FeedResponse>, AppError> {
    let rows = post_select!(
        state,
        r#"
        SELECT p.id, p.author_id,
               u.username   AS author_username,
               u.display_name AS author_display_name,
               u.avatar_url   AS author_avatar_url,
               p.caption, p.media_urls, p.media_type, p.location, p.tags, p.created_at
        FROM posts p
        JOIN users u ON u.id = p.author_id
        WHERE p.author_id = $1 AND p.archived_at IS NULL
        ORDER BY p.created_at DESC
        LIMIT $2
        "#,
        user_id, q.limit
    );

    let mut posts = Vec::new();
    for r in rows { posts.push(enrich_post(&state, r, auth_user.user_id).await?); }
    Ok(Json(FeedResponse { posts, next_cursor: None }))
}

// ── Create Post ────────────────────────────────────────────────────────────────

pub async fn create_post(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Json(body): Json<CreatePostRequest>,
) -> Result<(StatusCode, Json<PostResponse>), AppError> {
    let media_type = body.media_type.unwrap_or_else(|| "image".to_string());
    let tags = body.tags.unwrap_or_default();
    let id = Uuid::new_v4();
    let now = Utc::now();

    sqlx::query!(
        r#"INSERT INTO posts (id, author_id, caption, media_urls, media_type, location, tags, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)"#,
        id, auth_user.user_id, body.caption, &body.media_urls, media_type, body.location, &tags, now
    ).execute(&state.db_pool).await?;

    let user = sqlx::query!(
        "SELECT username, display_name, avatar_url FROM users WHERE id=$1", auth_user.user_id
    ).fetch_one(&state.db_pool).await?;

    let row = PostRow {
        id, author_id: auth_user.user_id,
        author_username: user.username, author_display_name: user.display_name,
        author_avatar_url: user.avatar_url, caption: body.caption,
        media_urls: body.media_urls, media_type, location: body.location,
        tags: Some(tags), created_at: now,
    };
    let post = enrich_post(&state, row, auth_user.user_id).await?;
    Ok((StatusCode::CREATED, Json(post)))
}

#[derive(Debug, Deserialize)]
pub struct DeletePostQuery {
    pub permanent: Option<bool>,
}

// ── Delete Post ────────────────────────────────────────────────────────────────

pub async fn delete_post(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(post_id): Path<Uuid>,
    Query(q): Query<DeletePostQuery>,
) -> Result<StatusCode, AppError> {
    if q.permanent.unwrap_or(false) {
        // Hard delete
        let res = sqlx::query!(
            "DELETE FROM posts WHERE id = $1 AND author_id = $2",
            post_id,
            auth_user.user_id
        )
        .execute(&state.db_pool)
        .await?;
        if res.rows_affected() == 0 {
            return Err(AppError::NotFound("Post not found".into()));
        }
    } else {
        // Set archived_at to now() instead of hard deleting
        let res = sqlx::query!(
            "UPDATE posts SET archived_at = NOW() WHERE id=$1 AND author_id=$2 AND archived_at IS NULL", 
            post_id, auth_user.user_id
        ).execute(&state.db_pool).await?;
        if res.rows_affected() == 0 { return Err(AppError::NotFound("Post not found or already archived".into())); }
    }
    Ok(StatusCode::NO_CONTENT)
}

pub async fn restore_post(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(post_id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    let res = sqlx::query!(
        "UPDATE posts SET archived_at = NULL WHERE id = $1 AND author_id = $2 AND archived_at IS NOT NULL",
        post_id,
        auth_user.user_id
    )
    .execute(&state.db_pool)
    .await?;

    if res.rows_affected() == 0 {
        return Err(AppError::NotFound("Post not found or not archived".into()));
    }

    Ok(StatusCode::NO_CONTENT)
}

// ── Likes ──────────────────────────────────────────────────────────────────────

pub async fn like_post(
    State(state): State<AppState>, auth_user: AuthUser, Path(post_id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    sqlx::query!(
        "INSERT INTO post_likes (post_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING",
        post_id, auth_user.user_id
    ).execute(&state.db_pool).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn unlike_post(
    State(state): State<AppState>, auth_user: AuthUser, Path(post_id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    sqlx::query!("DELETE FROM post_likes WHERE post_id=$1 AND user_id=$2", post_id, auth_user.user_id)
        .execute(&state.db_pool).await?;
    Ok(StatusCode::NO_CONTENT)
}

// ── Saves ──────────────────────────────────────────────────────────────────────

pub async fn save_post(
    State(state): State<AppState>, auth_user: AuthUser, Path(post_id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    sqlx::query!(
        "INSERT INTO post_saves (post_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING",
        post_id, auth_user.user_id
    ).execute(&state.db_pool).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn unsave_post(
    State(state): State<AppState>, auth_user: AuthUser, Path(post_id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    sqlx::query!("DELETE FROM post_saves WHERE post_id=$1 AND user_id=$2", post_id, auth_user.user_id)
        .execute(&state.db_pool).await?;
    Ok(StatusCode::NO_CONTENT)
}

// ── Comments ───────────────────────────────────────────────────────────────────

pub async fn get_comments(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(post_id): Path<Uuid>,
) -> Result<Json<Vec<CommentResponse>>, AppError> {
    let viewer_id = auth_user.user_id;
    let rows = sqlx::query!(
        r#"SELECT c.id, c.post_id, c.author_id, u.username, u.display_name, u.avatar_url,
                  c.content, c.reply_to, c.created_at
           FROM post_comments c JOIN users u ON u.id = c.author_id
           WHERE c.post_id=$1 ORDER BY c.created_at ASC"#,
        post_id
    ).fetch_all(&state.db_pool).await?;

    let mut comments = Vec::new();
    for r in rows {
        let cid = r.id;
        let like_count: i64 = sqlx::query_scalar!(
            "SELECT COUNT(*) FROM comment_likes WHERE comment_id=$1", cid
        ).fetch_one(&state.db_pool).await?.unwrap_or(0);
        let liked_by_me: bool = sqlx::query_scalar!(
            "SELECT EXISTS(SELECT 1 FROM comment_likes WHERE comment_id=$1 AND user_id=$2)", cid, viewer_id
        ).fetch_one(&state.db_pool).await?.unwrap_or(false);

        comments.push(CommentResponse {
            id: cid,
            post_id: r.post_id.unwrap_or(post_id),
            author_id: r.author_id.unwrap_or(Uuid::nil()),
            author_username: r.username,
            author_display_name: r.display_name,
            author_avatar_url: r.avatar_url,
            content: r.content,
            reply_to: r.reply_to,
            like_count, liked_by_me,
            created_at: r.created_at.unwrap_or_else(Utc::now),
        });
    }
    Ok(Json(comments))
}

pub async fn add_comment(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(post_id): Path<Uuid>,
    Json(body): Json<AddCommentRequest>,
) -> Result<(StatusCode, Json<CommentResponse>), AppError> {
    let id = Uuid::new_v4();
    let now = Utc::now();
    sqlx::query!(
        "INSERT INTO post_comments (id, post_id, author_id, content, reply_to, created_at) VALUES ($1,$2,$3,$4,$5,$6)",
        id, post_id, auth_user.user_id, body.content, body.reply_to, now
    ).execute(&state.db_pool).await?;

    let user = sqlx::query!(
        "SELECT username, display_name, avatar_url FROM users WHERE id=$1", auth_user.user_id
    ).fetch_one(&state.db_pool).await?;

    Ok((StatusCode::CREATED, Json(CommentResponse {
        id, post_id, author_id: auth_user.user_id,
        author_username: user.username,
        author_display_name: user.display_name,
        author_avatar_url: user.avatar_url,
        content: body.content, reply_to: body.reply_to,
        like_count: 0, liked_by_me: false, created_at: now,
    })))
}

pub async fn delete_comment(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path((_post_id, comment_id)): Path<(Uuid, Uuid)>,
) -> Result<StatusCode, AppError> {
    sqlx::query!(
        "DELETE FROM post_comments WHERE id=$1 AND author_id=$2", comment_id, auth_user.user_id
    ).execute(&state.db_pool).await?;
    Ok(StatusCode::NO_CONTENT)
}

// ── Saved Posts ────────────────────────────────────────────────────────────────

pub async fn get_saved_posts(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Query(q): Query<CursorQuery>,
) -> Result<Json<FeedResponse>, AppError> {
    let rows = post_select!(
        state,
        r#"
        SELECT p.id, p.author_id,
               u.username   AS author_username,
               u.display_name AS author_display_name,
               u.avatar_url   AS author_avatar_url,
               p.caption, p.media_urls, p.media_type, p.location, p.tags, p.created_at
        FROM posts p
        JOIN users u ON u.id = p.author_id
        JOIN post_saves s ON s.post_id = p.id
        WHERE s.user_id = $1
        ORDER BY p.created_at DESC
        LIMIT $2
        "#,
        auth_user.user_id, q.limit
    );

    let mut posts = Vec::new();
    for r in rows { posts.push(enrich_post(&state, r, auth_user.user_id).await?); }
    Ok(Json(FeedResponse { posts, next_cursor: None }))
}
pub async fn get_archived_posts(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Query(q): Query<CursorQuery>,
) -> Result<Json<FeedResponse>, AppError> {
    let rows = post_select!(
        state,
        r#"
        SELECT p.id, p.author_id,
               u.username   AS author_username,
               u.display_name AS author_display_name,
               u.avatar_url   AS author_avatar_url,
               p.caption, p.media_urls, p.media_type, p.location, p.tags, p.created_at
        FROM posts p
        JOIN users u ON u.id = p.author_id
        WHERE p.author_id = $1 AND p.archived_at IS NOT NULL
        ORDER BY p.archived_at DESC
        LIMIT $2
        "#,
        auth_user.user_id, q.limit
    );

    let mut posts = Vec::new();
    for r in rows { posts.push(enrich_post(&state, r, auth_user.user_id).await?); }
    Ok(Json(FeedResponse { posts, next_cursor: None }))
}
