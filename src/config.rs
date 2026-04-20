use serde::Deserialize;
use std::env;

#[derive(Debug, Clone, Deserialize)]
pub struct Config {
    pub host: String,
    pub port: u16,
    pub database_url: String,
    pub jwt_secret: String,
    pub jwt_expiration_seconds: i64,
    pub jwt_refresh_expiration_seconds: i64,
    pub s3_endpoint: String,
    pub s3_region: String,
    pub s3_bucket: String,
    pub s3_access_key: String,
    pub s3_secret_key: String,
    pub s3_force_path_style: bool,
    pub media_max_size: usize,
    pub rate_limit_requests: u64,
    pub rate_limit_per_seconds: u64,
    pub cors_allowed_origin: String,
}

impl Config {
    pub fn from_env() -> anyhow::Result<Self> {
        Ok(Config {
            host: env::var("HOST").unwrap_or_else(|_| "127.0.0.1".to_string()),
            port: env::var("PORT")
                .unwrap_or_else(|_| "3000".to_string())
                .parse()?,
            database_url: env::var("DATABASE_URL")?,
            jwt_secret: env::var("JWT_SECRET")?,
            jwt_expiration_seconds: env::var("JWT_EXPIRATION_SECONDS")
                .unwrap_or_else(|_| "3600".to_string())
                .parse()?,
            jwt_refresh_expiration_seconds: env::var("JWT_REFRESH_EXPIRATION_SECONDS")
                .unwrap_or_else(|_| "2592000".to_string())
                .parse()?,
            s3_endpoint: env::var("S3_ENDPOINT")?,
            s3_region: env::var("S3_REGION")?,
            s3_bucket: env::var("S3_BUCKET")?,
            s3_access_key: env::var("S3_ACCESS_KEY")?,
            s3_secret_key: env::var("S3_SECRET_KEY")?,
            s3_force_path_style: env::var("S3_FORCE_PATH_STYLE")
                .unwrap_or_else(|_| "false".to_string())
                .parse()
                .unwrap_or(false),
            media_max_size: env::var("MEDIA_MAX_SIZE")
                .unwrap_or_else(|_| "10485760".to_string())
                .parse()?,
            rate_limit_requests: env::var("RATE_LIMIT_REQUESTS")
                .unwrap_or_else(|_| "100".to_string())
                .parse()?,
            rate_limit_per_seconds: env::var("RATE_LIMIT_PER_SECONDS")
                .unwrap_or_else(|_| "60".to_string())
                .parse()?,
            cors_allowed_origin: env::var("CORS_ALLOWED_ORIGIN")
                .unwrap_or_else(|_| "*".to_string()),
        })
    }
}