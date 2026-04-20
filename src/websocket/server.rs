use dashmap::DashMap;
use tokio::sync::{broadcast, mpsc};
use uuid::Uuid;

use super::message::ServerMessage;

pub struct ChatServer {
    conversations: DashMap<Uuid, broadcast::Sender<ServerMessage>>,
    users: DashMap<Uuid, mpsc::UnboundedSender<ServerMessage>>,
}

impl ChatServer {
    pub fn new() -> Self {
        Self {
            conversations: DashMap::new(),
            users: DashMap::new(),
        }
    }

    pub fn subscribe(&self, conversation_id: Uuid) -> broadcast::Receiver<ServerMessage> {
        let entry = self
            .conversations
            .entry(conversation_id)
            .or_insert_with(|| broadcast::channel(1024).0);
        entry.subscribe()
    }

    pub fn broadcast(&self, conversation_id: Uuid, msg: ServerMessage) {
        if let Some(tx) = self.conversations.get(&conversation_id) {
            let _ = tx.send(msg);
        }
    }

    pub fn register_user(&self, user_id: Uuid, tx: mpsc::UnboundedSender<ServerMessage>) {
        self.users.insert(user_id, tx);
    }

    pub fn unregister_user(&self, user_id: &Uuid) {
        self.users.remove(user_id);
    }

    pub fn send_to_user(&self, user_id: &Uuid, msg: ServerMessage) {
        if let Some(tx) = self.users.get(user_id) {
            let _ = tx.send(msg);
        }
    }
}