# API Reference

The XieoChat API follows RESTful principles and uses JSON for all request and response bodies. Authentication is required for all endpoints under `/api`.

## Base URLs
- **REST:** `http://localhost:3000/api`
- **WS:** `ws://localhost:3000/ws`

## Authentication (`/auth`)

### Register
`POST /auth/register`
```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "securepassword",
  "display_name": "John Doe"
}
```

### Login
`POST /auth/login`
```json
{
  "username_or_email": "johndoe",
  "password": "securepassword"
}
```

## Messaging (`/api/chats`)

### List Conversations
`GET /api/chats`
Returns an array of `Conversation` objects.

### Send Message (WebSocket)
Messages are sent over the WebSocket for real-time delivery.
```json
{
  "type": "send_message",
  "conversation_id": "uuid",
  "content": "iv|duration|mime",
  "media_url": "s3_url",
  "media_type": "audio"
}
```

## Social (`/api/posts`)

### Create Post
`POST /api/posts`
```json
{
  "caption": "Beautiful sunset!",
  "media_urls": ["url1", "url2"],
  "media_type": "image",
  "location": "Nairobi, Kenya"
}
```

### Like/Unlike
`POST /api/posts/:id/like`
`DELETE /api/posts/:id/like`
