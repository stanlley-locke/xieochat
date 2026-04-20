# XieoChat - Full Documentation

XieoChat is a high-performance, real-time messaging platform built with **Rust (Axum)** on the backend and **Next.js (React)** on the frontend. It features client-side encrypted voice messaging, real-time WebSocket communication, and a social feed for photos and videos.

## Architecture

- **Backend:** Rust, Axum, SQLx (PostgreSQL), Tokio (Async runtime), Tower (Middleware).
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Lucide icons.
- **Real-time:** WebSockets (Axum WS) with a singleton actor-based message broker.
- **Storage:** S3-compatible storage (MinIO) for media files.
- **Security:** AES-GCM (256-bit) client-side encryption for voice notes, JWT (Access/Refresh) for authentication.

## API Endpoints

### Authentication
- `POST /auth/register`: Create a new account.
- `POST /auth/login`: Authenticate and receive JWT tokens.
- `POST /auth/refresh`: Refresh expired access tokens.

### Users & Social
- `GET /api/users/me`: Get current authenticated user profile.
- `PATCH /api/users/me`: Update profile (avatar, bio, display name).
- `GET /api/users/search?q=...`: Search users by username or name.
- `POST /api/users/:id/follow`: Follow/unfollow a user.
- `GET /api/feed`: Get social feed of posts from followed users.

### Messaging
- `GET /api/chats`: List all user conversations.
- `POST /api/chats`: Create a new DM or group chat.
- `GET /api/chats/:id/messages`: Paginated message history.
- `POST /api/chats/:id/read`: Mark a message as read.
- `POST /api/upload`: Authenticated media upload (returns S3 URL).

## Security & Encryption

### Voice Message Encryption
Voice messages are encrypted **before** they leave the user's browser:
1. **Key Derivation:** A 256-bit AES key is derived from the `conversation_id` using SHA-256.
2. **IV Generation:** A random 12-byte Initialization Vector (IV) is generated for every message.
3. **Encryption:** `crypto.subtle.encrypt` (AES-GCM) is used to encrypt the audio blob.
4. **Metadata:** The IV and audio duration are sent as message metadata, separated by `|`.
5. **Decryption:** Receivers derive the same key (based on the shared `conversation_id`) and decrypt the stream using the provided IV.

### Token Security
- **Access Tokens:** Short-lived (default 1 hour) JWTs sent in the `Authorization` header.
- **Refresh Tokens:** Long-lived (default 30 days) used to securely rotate access tokens.
- **WebSocket Auth:** Handled via a query parameter `token` during the initial handshake, then validated against the backend JWT secret.

## Database Schema (Models)

- **Users:** `id`, `username`, `email`, `password_hash`, `is_online`, `last_seen`.
- **Conversations:** `id`, `is_group`, `name`.
- **Messages:** `id`, `conversation_id`, `sender_id`, `content` (iv), `media_url`, `media_type`.
- **Follows:** `follower_id`, `following_id`.
- **Posts:** `id`, `author_id`, `media_urls`, `caption`, `location`.

## Getting Started

### Backend Setup
1. Copy `.env.example` to `.env` and fill in your PostgreSQL and S3 credentials.
2. Run `cargo run` to start the server (auto-applies migrations).

### Frontend Setup
1. Navigate to `/xieofrontend`.
2. Run `npm install` and `npm run dev`.
3. Ensure `NEXT_PUBLIC_API_URL` points to your backend.
