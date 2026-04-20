use chrono::{Duration, Utc};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, TokenData, Validation};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::config::Config;
use crate::error::{AppError, AuthError};

#[derive(Debug, Serialize, Deserialize)]
pub struct Claims {
    pub sub: Uuid,      // user id
    pub exp: i64,       // expiration
    pub iat: i64,       // issued at
    pub token_type: TokenType,
}

#[derive(Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum TokenType {
    Access,
    Refresh,
}

pub fn create_access_token(user_id: Uuid, config: &Config) -> Result<String, AppError> {
    let now = Utc::now();
    let exp = (now + Duration::seconds(config.jwt_expiration_seconds)).timestamp();
    let claims = Claims {
        sub: user_id,
        exp,
        iat: now.timestamp(),
        token_type: TokenType::Access,
    };
    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(config.jwt_secret.as_bytes()),
    )
    .map_err(|_| AppError::Internal(anyhow::anyhow!("JWT encoding failed")))
}

pub fn create_refresh_token(user_id: Uuid, config: &Config) -> Result<String, AppError> {
    let now = Utc::now();
    let exp = (now + Duration::seconds(config.jwt_refresh_expiration_seconds)).timestamp();
    let claims = Claims {
        sub: user_id,
        exp,
        iat: now.timestamp(),
        token_type: TokenType::Refresh,
    };
    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(config.jwt_secret.as_bytes()),
    )
    .map_err(|_| AppError::Internal(anyhow::anyhow!("JWT encoding failed")))
}

pub fn validate_token(token: &str, secret: &str, expected_type: TokenType) -> Result<Claims, AppError> {
    let validation = Validation::default();
    let token_data: TokenData<Claims> = decode(
        token,
        &DecodingKey::from_secret(secret.as_bytes()),
        &validation,
    )
    .map_err(|e| match e.kind() {
        jsonwebtoken::errors::ErrorKind::ExpiredSignature => AppError::Auth(AuthError::Expired),
        _ => AppError::Auth(AuthError::InvalidToken),
    })?;

    if token_data.claims.token_type != expected_type {
        return Err(AppError::Auth(AuthError::InvalidToken));
    }

    Ok(token_data.claims)
}