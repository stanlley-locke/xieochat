use axum::{
    extract::{Multipart, State},
    Json,
};
use serde_json::json;

use crate::error::AppError;
use crate::AppState;

pub async fn upload_media(
    State(state): State<AppState>,
    mut multipart: Multipart,
) -> Result<Json<serde_json::Value>, AppError> {
    while let Some(field) = multipart.next_field().await? {
        let name = field.name().unwrap_or("").to_string();
        if name == "file" {
            let filename = field.file_name().unwrap_or("file").to_string();
            let content_type = field.content_type().unwrap_or("application/octet-stream").to_string();
            let data = field.bytes().await?;

            if data.len() > state.config.media_max_size {
                return Err(AppError::Media("File too large".into()));
            }

            let url = state
                .media_service
                .upload(data, &filename, &content_type)
                .await?;

            return Ok(Json(json!({ "url": url })));
        }
    }
    Err(AppError::BadRequest("No file provided".into()))
}