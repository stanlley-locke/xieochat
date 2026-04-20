use axum::{
    extract::{
        ws::{WebSocket, WebSocketUpgrade},
        Query, State,
    },
    response::IntoResponse,
    http::StatusCode,
};
use serde::Deserialize;
use tokio::sync::mpsc;
use futures_util::StreamExt;

use crate::auth::{validate_token, TokenType};
use crate::websocket::actor::WebSocketActor;
use crate::AppState;

#[derive(Deserialize)]
pub struct WsParams {
    token: String,
}

pub async fn ws_handler(
    ws: WebSocketUpgrade,
    Query(params): Query<WsParams>,
    State(state): State<AppState>,
) -> impl IntoResponse {
    let user_id = match validate_token(&params.token, &state.config.jwt_secret, TokenType::Access) {
        Ok(claims) => claims.sub,
        Err(e) => {
            tracing::warn!("WebSocket auth failed: {}", e);
            return Err(StatusCode::UNAUTHORIZED);
        }
    };

    Ok(ws.on_upgrade(move |socket| handle_socket(socket, user_id, state)))
}

async fn handle_socket(stream: WebSocket, user_id: uuid::Uuid, state: AppState) {
    let (ws_sink, ws_stream) = stream.split();
    let (direct_tx, direct_rx) = mpsc::unbounded_channel();

    // Register user with chat server
    state.chat_server.register_user(user_id, direct_tx.clone());

    let actor = WebSocketActor::new(user_id, ws_sink, state.clone(), direct_tx);
    actor.run(ws_stream, direct_rx).await;

    // Unregister on disconnect
    state.chat_server.unregister_user(&user_id);
}