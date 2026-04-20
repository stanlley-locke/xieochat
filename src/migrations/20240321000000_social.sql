-- ── Social graph ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS follows (
    follower_id  UUID REFERENCES users(id) ON DELETE CASCADE,
    following_id UUID REFERENCES users(id) ON DELETE CASCADE,
    created_at   TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (follower_id, following_id)
);

-- ── Posts ──────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS posts (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    caption     TEXT,
    media_urls  TEXT[] NOT NULL DEFAULT '{}',
    media_type  TEXT NOT NULL DEFAULT 'image',   -- image | video | carousel
    location    TEXT,
    tags        TEXT[] DEFAULT '{}',
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS post_likes (
    post_id    UUID REFERENCES posts(id) ON DELETE CASCADE,
    user_id    UUID REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS post_saves (
    post_id UUID REFERENCES posts(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS post_comments (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id    UUID REFERENCES posts(id) ON DELETE CASCADE,
    author_id  UUID REFERENCES users(id) ON DELETE CASCADE,
    content    TEXT NOT NULL,
    reply_to   UUID REFERENCES post_comments(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS comment_likes (
    comment_id UUID REFERENCES post_comments(id) ON DELETE CASCADE,
    user_id    UUID REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (comment_id, user_id)
);

-- ── Stories ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS stories (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id  UUID REFERENCES users(id) ON DELETE CASCADE,
    media_url  TEXT NOT NULL,
    media_type TEXT NOT NULL DEFAULT 'image',
    duration_ms INT DEFAULT 5000,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '24 hours')
);

CREATE TABLE IF NOT EXISTS story_views (
    story_id  UUID REFERENCES stories(id) ON DELETE CASCADE,
    user_id   UUID REFERENCES users(id) ON DELETE CASCADE,
    viewed_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (story_id, user_id)
);

-- ── Notifications ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID REFERENCES users(id) ON DELETE CASCADE,
    actor_id     UUID REFERENCES users(id) ON DELETE CASCADE,
    type         TEXT NOT NULL,  -- like | comment | follow | mention | message
    post_id      UUID REFERENCES posts(id) ON DELETE CASCADE,
    comment_id   UUID REFERENCES post_comments(id) ON DELETE CASCADE,
    message      TEXT,
    read         BOOLEAN DEFAULT FALSE,
    created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── User settings ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_settings (
    user_id                UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    theme                  TEXT DEFAULT 'dark',
    language               TEXT DEFAULT 'en',
    private_account        BOOLEAN DEFAULT FALSE,
    show_activity_status   BOOLEAN DEFAULT TRUE,
    allow_tagging          BOOLEAN DEFAULT TRUE,
    notification_likes     BOOLEAN DEFAULT TRUE,
    notification_comments  BOOLEAN DEFAULT TRUE,
    notification_follows   BOOLEAN DEFAULT TRUE,
    notification_messages  BOOLEAN DEFAULT TRUE,
    updated_at             TIMESTAMPTZ DEFAULT NOW()
);

-- ── Indexes ────────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_posts_author_id    ON posts(author_id);
CREATE INDEX IF NOT EXISTS idx_posts_created_at   ON posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_follows_follower   ON follows(follower_id);
CREATE INDEX IF NOT EXISTS idx_follows_following  ON follows(following_id);
CREATE INDEX IF NOT EXISTS idx_notifs_recipient   ON notifications(recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stories_author     ON stories(author_id, expires_at);
