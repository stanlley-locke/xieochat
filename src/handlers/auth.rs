use axum::{extract::State, Json};
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use validator::Validate;

use crate::auth::{
    create_access_token, create_refresh_token, hash_password, validate_token,
    verify_password, TokenType,
};
use crate::db::models::User;
use crate::error::{AppError, AuthError};
use crate::utils::validation::ValidatedJson;
use crate::AppState;

#[derive(Debug, Deserialize, Validate)]
pub struct RegisterRequest {
    #[validate(length(min = 3, max = 30))]
    pub username: String,
    #[validate(email)]
    pub email: String,
    #[validate(length(min = 8))]
    pub password: String,
    pub display_name: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct AuthResponse {
    pub access_token: String,
    pub refresh_token: String,
    pub user: UserResponse,
}

#[derive(Debug, Serialize)]
pub struct UserResponse {
    pub id: Uuid,
    pub username: String,
    pub email: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
}

pub async fn register(
    State(state): State<AppState>,
    ValidatedJson(payload): ValidatedJson<RegisterRequest>,
) -> Result<Json<AuthResponse>, AppError> {
    let existing = sqlx::query!(
        "SELECT id FROM users WHERE username = $1 OR email = $2",
        payload.username,
        payload.email
    )
    .fetch_optional(&state.db_pool)
    .await?;
    if existing.is_some() {
        return Err(AppError::Auth(AuthError::UserExists));
    }

    let password_hash = hash_password(&payload.password)?;
    let user = sqlx::query_as!(
        User,
        r#"
        INSERT INTO users (username, email, password_hash, display_name)
        VALUES ($1, $2, $3, $4)
        RETURNING *
        "#,
        payload.username,
        payload.email,
        password_hash,
        payload.display_name,
    )
    .fetch_one(&state.db_pool)
    .await?;

    let access_token = create_access_token(user.id, &state.config)?;
    let refresh_token = create_refresh_token(user.id, &state.config)?;

    Ok(Json(AuthResponse {
        access_token,
        refresh_token,
        user: UserResponse {
            id: user.id,
            username: user.username,
            email: user.email,
            display_name: user.display_name,
            avatar_url: user.avatar_url,
        },
    }))
}

#[derive(Debug, Deserialize)]
pub struct LoginRequest {
    pub username_or_email: String,
    pub password: String,
}

pub async fn login(
    State(state): State<AppState>,
    Json(payload): Json<LoginRequest>,
) -> Result<Json<AuthResponse>, AppError> {
    let user = sqlx::query_as!(
        User,
        r#"
        SELECT * FROM users
        WHERE username = $1 OR email = $1
        "#,
        payload.username_or_email
    )
    .fetch_optional(&state.db_pool)
    .await?
    .ok_or_else(|| AppError::Auth(AuthError::InvalidCredentials))?;

    if !verify_password(&payload.password, &user.password_hash)? {
        return Err(AppError::Auth(AuthError::InvalidCredentials));
    }

    let access_token = create_access_token(user.id, &state.config)?;
    let refresh_token = create_refresh_token(user.id, &state.config)?;

    Ok(Json(AuthResponse {
        access_token,
        refresh_token,
        user: UserResponse {
            id: user.id,
            username: user.username,
            email: user.email,
            display_name: user.display_name,
            avatar_url: user.avatar_url,
        },
    }))
}

#[derive(Debug, Deserialize)]
pub struct RefreshRequest {
    pub refresh_token: String,
}

pub async fn refresh(
    State(state): State<AppState>,
    Json(payload): Json<RefreshRequest>,
) -> Result<Json<AuthResponse>, AppError> {
    let claims = validate_token(
        &payload.refresh_token,
        &state.config.jwt_secret,
        TokenType::Refresh,
    )?;

    let user = sqlx::query_as!(
        User,
        "SELECT * FROM users WHERE id = $1",
        claims.sub
    )
    .fetch_one(&state.db_pool)
    .await?;

    let access_token = create_access_token(user.id, &state.config)?;
    let refresh_token = create_refresh_token(user.id, &state.config)?;

    Ok(Json(AuthResponse {
        access_token,
        refresh_token,
        user: UserResponse {
            id: user.id,
            username: user.username,
            email: user.email,
            display_name: user.display_name,
            avatar_url: user.avatar_url,
        },
    }))
}