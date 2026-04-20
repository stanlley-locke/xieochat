use axum::{extract::{Path, State}, http::StatusCode, Json};
use chrono::{DateTime, Utc};
use serde::Serialize;
use uuid::Uuid;

use crate::auth::AuthUser;
use crate::error::AppError;
use crate::AppState;

#[derive(Debug, Serialize)]
pub struct StoryResponse {
    pub id: Uuid,
    pub author_id: Uuid,
    pub author_username: String,
    pub author_display_name: Option<String>,
    pub author_avatar_url: Option<String>,
    pub media_url: String,
    pub media_type: String,
    pub duration_ms: i32,
    pub viewed: bool,
    pub created_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct StoryGroup {
    pub user_id: Uuid,
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub all_viewed: bool,
    pub stories: Vec<StoryResponse>,
}

#[derive(Debug, serde::Deserialize)]
pub struct CreateStoryRequest {
    pub media_url: String,
    pub media_type: Option<String>,
    pub duration_ms: Option<i32>,
}

pub async fn get_stories(
    State(state): State<AppState>,
    auth_user: AuthUser,
) -> Result<Json<Vec<StoryGroup>>, AppError> {
    // Get stories from followed users + own stories
    let rows = sqlx::query!(
        r#"
        SELECT s.id, s.author_id, u.username, u.display_name, u.avatar_url,
               s.media_url, s.media_type, s.duration_ms, s.created_at, s.expires_at,
               EXISTS(SELECT 1 FROM story_views sv WHERE sv.story_id=s.id AND sv.user_id=$1) AS viewed
        FROM stories s
        JOIN users u ON u.id = s.author_id
        WHERE s.expires_at > NOW()
        AND (s.author_id = $1 OR s.author_id IN (SELECT following_id FROM follows WHERE follower_id=$1))
        ORDER BY s.author_id, s.created_at ASC
        "#,
        auth_user.user_id
    ).fetch_all(&state.db_pool).await?;

    // Group by user
    let mut groups: std::collections::BTreeMap<Uuid, StoryGroup> = Default::default();
    for r in rows {
        let viewed = r.viewed.unwrap_or(false);
        let author_id = r.author_id.unwrap_or(Uuid::nil());
        let story = StoryResponse {
            id: r.id,
            author_id,
            author_username: r.username.clone(),
            author_display_name: r.display_name.clone(),
            author_avatar_url: r.avatar_url.clone(),
            media_url: r.media_url,
            media_type: r.media_type,
            duration_ms: r.duration_ms.unwrap_or(5000),
            viewed,
            created_at: r.created_at.unwrap_or_else(Utc::now),
            expires_at: r.expires_at.unwrap_or_else(Utc::now),
        };
        let group = groups.entry(author_id).or_insert_with(|| StoryGroup {
            user_id: author_id,
            username: r.username.clone(),
            display_name: r.display_name.clone(),
            avatar_url: r.avatar_url.clone(),
            all_viewed: true,
            stories: vec![],
        });
        if !viewed { group.all_viewed = false; }
        group.stories.push(story);
    }
    Ok(Json(groups.into_values().collect()))
}

pub async fn create_story(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Json(body): Json<CreateStoryRequest>,
) -> Result<(StatusCode, Json<StoryResponse>), AppError> {
    let now = Utc::now();
    let expires = now + chrono::Duration::hours(24);
    let id = Uuid::new_v4();
    let media_type = body.media_type.unwrap_or_else(|| "image".to_string());
    let duration_ms = body.duration_ms.unwrap_or(5000);

    sqlx::query!(
        "INSERT INTO stories (id, author_id, media_url, media_type, duration_ms, created_at, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7)",
        id, auth_user.user_id, body.media_url, media_type, duration_ms, now, expires
    ).execute(&state.db_pool).await?;

    let user = sqlx::query!("SELECT username, display_name, avatar_url FROM users WHERE id=$1", auth_user.user_id)
        .fetch_one(&state.db_pool).await?;

    Ok((StatusCode::CREATED, Json(StoryResponse {
        id, author_id: auth_user.user_id,
        author_username: user.username,
        author_display_name: user.display_name,
        author_avatar_url: user.avatar_url,
        media_url: body.media_url,
        media_type, duration_ms, viewed: false, created_at: now, expires_at: expires,
    })))
}

pub async fn view_story(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Path(story_id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    sqlx::query!(
        "INSERT INTO story_views (story_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING",
        story_id, auth_user.user_id
    ).execute(&state.db_pool).await?;
    Ok(StatusCode::NO_CONTENT)
}
