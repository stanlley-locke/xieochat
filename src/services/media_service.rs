use aws_config::BehaviorVersion;
use aws_sdk_s3::{
    config::{Builder as S3Builder, Credentials, Region},
    primitives::ByteStream,
    Client,
};
use bytes::Bytes;
use uuid::Uuid;

use crate::config::Config;
use crate::error::AppError;

pub struct MediaService {
    client: Client,
    bucket: String,
    public_url: String,
}

impl MediaService {
    pub async fn new(config: &Config) -> Result<Self, AppError> {
        let credentials = Credentials::new(
            &config.s3_access_key,
            &config.s3_secret_key,
            None,
            None,
            "static",
        );

        // Load base config then override with a custom S3 config that enables
        // path-style addressing (required by MinIO).
        let base = aws_config::defaults(BehaviorVersion::latest())
            .region(Region::new(config.s3_region.clone()))
            .credentials_provider(credentials)
            .load()
            .await;

        let s3_config = S3Builder::from(&base)
            .endpoint_url(&config.s3_endpoint)
            .force_path_style(config.s3_force_path_style)
            .build();

        let client = Client::from_conf(s3_config);

        Ok(Self {
            client,
            bucket: config.s3_bucket.clone(),
            // Public URL for returning to clients: <endpoint>/<bucket>/<key>
            public_url: format!("{}/{}", config.s3_endpoint.trim_end_matches('/'), config.s3_bucket),
        })
    }

    pub async fn upload(
        &self,
        data: Bytes,
        filename: &str,
        mime_type: &str,
    ) -> Result<String, AppError> {
        let ext = std::path::Path::new(filename)
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("bin");
        let key = format!("{}.{}", Uuid::new_v4(), ext);

        self.client
            .put_object()
            .bucket(&self.bucket)
            .key(&key)
            .body(ByteStream::from(data))
            .content_type(mime_type)
            .send()
            .await
            .map_err(|e| AppError::Media(format!("Upload failed: {}", e)))?;

        Ok(format!("{}/{}", self.public_url, key))
    }

    pub async fn delete(&self, key: &str) -> Result<(), AppError> {
        self.client
            .delete_object()
            .bucket(&self.bucket)
            .key(key)
            .send()
            .await
            .map_err(|e| AppError::Media(format!("Delete failed: {}", e)))?;
        Ok(())
    }
}
