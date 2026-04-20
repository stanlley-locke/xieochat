use std::sync::Arc;

use axum::extract::ws::Message;
use futures_util::{SinkExt, StreamExt};
use sqlx::PgPool;
use tokio::sync::mpsc;
use uuid::Uuid;
use chrono::Utc;

use super::message::{ClientMessage, ServerMessage};
use super::server::ChatServer;

use crate::error::AppError;
use crate::AppState;

pub struct WebSocketActor {
    user_id: Uuid,
    ws_sink: futures_util::stream::SplitSink<axum::extract::ws::WebSocket, Message>,
    server: Arc<ChatServer>,
    db_pool: PgPool,

    direct_tx: mpsc::UnboundedSender<ServerMessage>,
}

impl WebSocketActor {
    pub fn new(
        user_id: Uuid,
        ws_sink: futures_util::stream::SplitSink<axum::extract::ws::WebSocket, Message>,
        state: AppState,
        direct_tx: mpsc::UnboundedSender<ServerMessage>,
    ) -> Self {
        Self {
            user_id,
            ws_sink,
            server: state.chat_server,
            db_pool: state.db_pool,

            direct_tx,
        }
    }

    pub async fn run(
        mut self,
        mut ws_stream: futures_util::stream::SplitStream<axum::extract::ws::WebSocket>,
        mut direct_rx: mpsc::UnboundedReceiver<ServerMessage>,
    ) {
        let _ = self.set_online_status(true).await;

        let _ = self
            .ws_sink
            .send(Message::Text(
                serde_json::to_string(&ServerMessage::Authenticated { user_id: self.user_id }).unwrap(),
            ))
            .await;

        loop {
            tokio::select! {
                maybe_msg = ws_stream.next() => {
                    match maybe_msg {
                        Some(Ok(msg)) => {
                            if let Err(e) = self.handle_client_message(msg).await {
                                tracing::error!("Error handling client message: {}", e);
                                let _ = self.ws_sink.send(Message::Text(
                                    serde_json::to_string(&ServerMessage::Error {
                                        code: 400,
                                        message: e.to_string(),
                                    }).unwrap()
                                )).await;
                            }
                        }
                        Some(Err(e)) => {
                            tracing::error!("WebSocket error: {}", e);
                            break;
                        }
                        None => break,
                    }
                }
                Some(direct_msg) = direct_rx.recv() => {
                    if let Err(e) = self.ws_sink.send(Message::Text(serde_json::to_string(&direct_msg).unwrap())).await {
                        tracing::error!("Failed to send direct message: {}", e);
                        break;
                    }
                }
            }
        }

        self.set_online_status(false).await.ok();
    }

    async fn handle_client_message(&mut self, msg: Message) -> Result<(), AppError> {
        let text = msg.to_text().map_err(|_| AppError::BadRequest("Invalid text".into()))?;
        let client_msg: ClientMessage = serde_json::from_str(text)?;

        match client_msg {
            ClientMessage::Subscribe { conversation_id } => {
                self.subscribe_to_conversation(conversation_id).await?;
            }
            ClientMessage::Unsubscribe { .. } => {
                // Handle unsubscribe if needed (e.g., stop broadcast forwarding)
            }
            ClientMessage::SendMessage {
                conversation_id,
                content,
                media_url,
                media_type,
                reply_to,
            } => {
                self.send_message(conversation_id, content, media_url, media_type, reply_to).await?;
            }
            ClientMessage::Typing { conversation_id, is_typing } => {
                self.handle_typing(conversation_id, is_typing).await?;
            }
            ClientMessage::MarkRead { message_id } => {
                self.mark_message_read(message_id).await?;
            }
            ClientMessage::React { message_id, emoji } => {
                self.add_reaction(message_id, emoji).await?;
            }
            ClientMessage::RemoveReaction { message_id, emoji } => {
                self.remove_reaction(message_id, emoji).await?;
            }
            ClientMessage::Ping => {
                self.send_direct(ServerMessage::Pong)?;
            }
            ClientMessage::Authenticate { .. } => {}
        }
        Ok(())
    }

    async fn subscribe_to_conversation(&self, conversation_id: Uuid) -> Result<(), AppError> {
        let exists: bool = sqlx::query_scalar!(
            "SELECT EXISTS(SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2)",
            conversation_id,
            self.user_id
        )
        .fetch_one(&self.db_pool)
        .await?
        .unwrap_or(false);

        if !exists {
            return Err(AppError::Forbidden("Not a member".into()));
        }

        // Subscribe to broadcast channel and forward messages to direct_tx
        let mut broadcast_rx = self.server.subscribe(conversation_id);
        let direct_tx = self.direct_tx.clone();
        tokio::spawn(async move {
            loop {
                match broadcast_rx.recv().await {
                    Ok(msg) => {
                        if direct_tx.send(msg).is_err() {
                            break;
                        }
                    }
                    Err(_) => break,
                }
            }
        });

        Ok(())
    }

    async fn send_message(
        &self,
        conversation_id: Uuid,
        content: Option<String>,
        media_url: Option<String>,
        media_type: Option<String>,
        reply_to: Option<Uuid>,
    ) -> Result<(), AppError> {
        let message = sqlx::query!(
            r#"
            INSERT INTO messages (conversation_id, sender_id, content, media_url, media_type, reply_to)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id, created_at
            "#,
            conversation_id,
            self.user_id,
            content,
            media_url,
            media_type,
            reply_to,
        )
        .fetch_one(&self.db_pool)
        .await?;

        let server_msg = ServerMessage::NewMessage {
            id: message.id,
            conversation_id,
            sender_id: self.user_id,
            content,
            media_url,
            media_type,
            reply_to,
            created_at: message.created_at.unwrap_or_else(Utc::now),
        };

        self.server.broadcast(conversation_id, server_msg.clone());
        self.direct_tx.send(server_msg).map_err(|_| AppError::Internal(anyhow::anyhow!("direct channel closed")))?;

        Ok(())
    }

    async fn handle_typing(&self, conversation_id: Uuid, is_typing: bool) -> Result<(), AppError> {
        let msg = ServerMessage::UserTyping {
            conversation_id,
            user_id: self.user_id,
            is_typing,
        };
        self.server.broadcast(conversation_id, msg);
        Ok(())
    }

    async fn mark_message_read(&self, message_id: Uuid) -> Result<(), AppError> {
        let read_at = Utc::now();
        sqlx::query!(
            "INSERT INTO message_reads (message_id, user_id, read_at) VALUES ($1, $2, $3)
             ON CONFLICT (message_id, user_id) DO UPDATE SET read_at = EXCLUDED.read_at",
            message_id,
            self.user_id,
            read_at,
        )
        .execute(&self.db_pool)
        .await?;

        let conv_id: Option<Uuid> = sqlx::query_scalar!(
            "SELECT conversation_id FROM messages WHERE id = $1",
            message_id
        )
        .fetch_optional(&self.db_pool)
        .await?
        .flatten();

        if let Some(conv_id) = conv_id {
            let msg = ServerMessage::MessageRead {
                message_id,
                user_id: self.user_id,
                read_at,
            };
            self.server.broadcast(conv_id, msg);
        }
        Ok(())
    }

    async fn add_reaction(&self, message_id: Uuid, emoji: String) -> Result<(), AppError> {
        sqlx::query!(
            "INSERT INTO reactions (message_id, user_id, emoji) VALUES ($1, $2, $3)
             ON CONFLICT (message_id, user_id, emoji) DO NOTHING",
            message_id,
            self.user_id,
            emoji,
        )
        .execute(&self.db_pool)
        .await?;

        let conv_id: Option<Uuid> = sqlx::query_scalar!(
            "SELECT conversation_id FROM messages WHERE id = $1",
            message_id
        )
        .fetch_optional(&self.db_pool)
        .await?
        .flatten();

        if let Some(conv_id) = conv_id {
            let msg = ServerMessage::ReactionAdded {
                message_id,
                user_id: self.user_id,
                emoji,
            };
            self.server.broadcast(conv_id, msg);
        }
        Ok(())
    }

    async fn remove_reaction(&self, message_id: Uuid, emoji: String) -> Result<(), AppError> {
        sqlx::query!(
            "DELETE FROM reactions WHERE message_id = $1 AND user_id = $2 AND emoji = $3",
            message_id,
            self.user_id,
            emoji,
        )
        .execute(&self.db_pool)
        .await?;

        let conv_id: Option<Uuid> = sqlx::query_scalar!(
            "SELECT conversation_id FROM messages WHERE id = $1",
            message_id
        )
        .fetch_optional(&self.db_pool)
        .await?
        .flatten();

        if let Some(conv_id) = conv_id {
            let msg = ServerMessage::ReactionRemoved {
                message_id,
                user_id: self.user_id,
                emoji,
            };
            self.server.broadcast(conv_id, msg);
        }
        Ok(())
    }

    async fn set_online_status(&self, online: bool) -> Result<(), AppError> {
        let last_seen = if !online { Some(Utc::now()) } else { None };
        sqlx::query!(
            "UPDATE users SET is_online = $1, last_seen = $2 WHERE id = $3",
            online,
            last_seen,
            self.user_id
        )
        .execute(&self.db_pool)
        .await?;

        let msg = ServerMessage::UserOnline {
            user_id: self.user_id,
            is_online: online,
            last_seen,
        };
        let convs = sqlx::query!(
            "SELECT conversation_id FROM conversation_participants WHERE user_id = $1",
            self.user_id
        )
        .fetch_all(&self.db_pool)
        .await?;
        for conv in convs {
            self.server.broadcast(conv.conversation_id, msg.clone());
        }
        Ok(())
    }

    fn send_direct(&self, msg: ServerMessage) -> Result<(), AppError> {
        self.direct_tx.send(msg).map_err(|_| AppError::Internal(anyhow::anyhow!("direct channel closed")))?;
        Ok(())
    }
}