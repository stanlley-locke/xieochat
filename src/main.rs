mod auth;
mod config;
mod db;
mod error;
mod handlers;
mod services;
mod utils;
mod websocket;

use std::net::SocketAddr;
use std::sync::Arc;

use axum::{
    extract::DefaultBodyLimit,
    middleware,
    routing::{delete, get, patch, post},
    Router,
};
use axum::http::{HeaderValue, Method, header};
use dotenvy::dotenv;
use tower_http::{
    cors::CorsLayer,
    limit::RequestBodyLimitLayer,
    trace::TraceLayer,
};
use tracing::info;

use crate::auth::auth_middleware;
use crate::config::Config;
use crate::db::create_pool;
use crate::handlers::{
    auth as auth_handlers, chats, users, ws, upload_media,
    posts, follows, stories, notifications, settings, search,
};
use crate::services::media_service::MediaService;
use crate::websocket::server::ChatServer;

#[derive(Clone)]
pub struct AppState {
    pub db_pool: sqlx::PgPool,
    pub config: Config,
    pub chat_server: Arc<ChatServer>,
    pub media_service: Arc<MediaService>,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(
            std::env::var("RUST_LOG")
                .unwrap_or_else(|_| "xieochat=info,tower_http=debug".into()),
        )
        .init();

    let config = Config::from_env()?;
    info!("Configuration loaded");

    let db_pool = create_pool(&config.database_url).await?;
    info!("Database pool created");

    // Run all migrations automatically
    sqlx::migrate!("src/migrations").run(&db_pool).await?;
    info!("Migrations applied");

    let chat_server = Arc::new(ChatServer::new());
    let media_service = MediaService::new(&config).await?;

    let app_state = AppState {
        db_pool,
        config: config.clone(),
        chat_server,
        media_service: Arc::new(media_service),
    };

    let api = Router::new()
        //  Users 
        .route("/users/me",           get(users::me).patch(settings::update_profile))
        .route("/users/by-username/:username", get(users::get_user_by_username))
        .route("/users/search",     get(users::search))
        .route("/search",           get(search::search_all))
        .route("/users/:id",        get(users::get_user))
        .route("/users/:id/followers", get(follows::get_followers))
        .route("/users/:id/following", get(follows::get_following))
        .route("/users/:id/follow", post(follows::follow).delete(follows::unfollow))
        .route("/users/suggestions", get(follows::get_suggestions))

        //  Profile & settings 
        .route("/profile",            patch(settings::update_profile))
        .route("/settings",           get(settings::get_settings).patch(settings::update_settings))

        //  Chats 
        .route("/chats",            get(chats::list_conversations).post(chats::create_conversation))
        .route("/chats/:id",        get(chats::get_conversation))
        .route("/chats/:id/messages", get(chats::get_messages))
        .route("/chats/:id/messages/:msg_id", delete(chats::delete_message))
        .route("/chats/:id/messages/bulk-delete", post(chats::bulk_delete_messages))
        .route("/chats/:id/read",   post(chats::mark_read))
        .route("/messages/:id/react", post(chats::react_message).delete(chats::remove_reaction))

        //  Social feed 
        .route("/feed",             get(posts::get_feed))
        .route("/explore",          get(posts::get_explore))
        .route("/reels",            get(posts::get_reels))

        //  Posts 
        .route("/posts",            post(posts::create_post))
        .route("/posts/:id",        delete(posts::delete_post).post(posts::restore_post))
        .route("/posts/:id/like",   post(posts::like_post).delete(posts::unlike_post))
        .route("/posts/:id/save",   post(posts::save_post).delete(posts::unsave_post))
        .route("/posts/:id/comments", get(posts::get_comments).post(posts::add_comment))
        .route("/posts/:id/comments/:cid", delete(posts::delete_comment))
        .route("/posts/saved",      get(posts::get_saved_posts))
        .route("/posts/archived",   get(posts::get_archived_posts))
        .route("/users/:id/posts",  get(posts::get_user_posts))

        //  Stories 
        .route("/stories",          get(stories::get_stories).post(stories::create_story))
        .route("/stories/:id/view", post(stories::view_story))

        //  Notifications 
        .route("/notifications",           get(notifications::list_notifications))
        .route("/notifications/:id/read",  post(notifications::mark_read))
        .route("/notifications/read-all",  post(notifications::mark_all_read))
        
        //  Upload 
        .route("/upload",           post(upload_media))
        .route_layer(middleware::from_fn_with_state(
            app_state.clone(),
            auth_middleware,
        ));

    let app = Router::new()
        .route("/health", get(|| async { "OK" }))
        .route("/auth/register", post(auth_handlers::register))
        .route("/auth/login",    post(auth_handlers::login))
        .route("/auth/refresh",  post(auth_handlers::refresh))
        .nest("/api", api)
        .route("/ws", get(ws::ws_handler))
        .layer(TraceLayer::new_for_http())
        .layer(
            CorsLayer::new()
                .allow_origin([
                    "http://localhost:3001".parse::<HeaderValue>().unwrap(),
                    "http://127.0.0.1:3001".parse::<HeaderValue>().unwrap(),
                ])
                .allow_methods([Method::GET, Method::POST, Method::PUT, Method::PATCH, Method::DELETE, Method::OPTIONS])
                .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE, header::ACCEPT])
                .allow_credentials(true),
        )
        .layer(DefaultBodyLimit::disable())
        .layer(RequestBodyLimitLayer::new(config.media_max_size))
        .with_state(app_state);

    let addr = SocketAddr::from(([127, 0, 0, 1], config.port));
    info!("Listening on http://{}", addr);
    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;

    Ok(())
}
