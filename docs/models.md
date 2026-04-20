# Data Models

XieoChat uses PostgreSQL as the primary data store. Below are the key entity relationships.

## User
| Field | Type | Description |
|---|---|---|
| `id` | UUID | Primary Key |
| `username` | String | Unique username |
| `email` | String | Unique email |
| `password_hash` | String | Argon2id hash |
| `display_name` | String | Optional public name |
| `is_online` | Boolean | Real-time status |

## Conversation
| Field | Type | Description |
|---|---|---|
| `id` | UUID | Primary Key |
| `is_group` | Boolean | DM vs Group |
| `name` | String | Group name (null for DMs) |
| `avatar_url` | String | Conversation icon |

## Message
| Field | Type | Description |
|---|---|---|
| `id` | UUID | Primary Key |
| `conversation_id` | UUID | Foreign Key |
| `sender_id` | UUID | Foreign Key |
| `content` | Text | Text or Audio IV |
| `media_url` | Text | S3 storage pointer |
| `media_type` | String | `text`, `image`, `video`, `audio` |

## Social Models
- **Post:** Core social object with media and captions.
- **Comment:** Threaded replies on posts.
- **Like:** M2M relation for users liking posts/comments.
- **Follow:** Directed graph relationship for social connections.
