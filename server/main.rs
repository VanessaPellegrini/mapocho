//! Local snapshot API. Optional reporting uses an independent PostGIS database.
mod community;
use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, Path, Query, State},
    http::StatusCode,
    routing::{get, post},
};
use mapocho::{
    Link, State as Flow, routing, trace,
    transport::{Balance, Experiment, simulate},
};
use serde::Deserialize;
use serde_json::{Value, json};
use std::sync::Arc;
use tower_http::services::ServeDir;

#[derive(Deserialize)]
struct Reach {
    lines: Vec<Vec<[f64; 2]>>,
    id: String,
    parent: Option<String>,
}

#[derive(Deserialize)]
struct Snapshot {
    release: String,
    generated: String,
    canals: Vec<Reach>,
    rivers: Vec<Reach>,
    west: f64,
    north: f64,
    step: f64,
    reports: Vec<Value>,
}
#[derive(Deserialize)]
struct Options {
    upstream: bool,
}

fn links(snapshot: &Snapshot) -> Vec<Link> {
    let mut links: Vec<_> = [
        ("dolores", "sf"),
        ("sf-upper", "sf"),
        ("sf", "mapocho"),
        ("molina", "mapocho"),
        ("mapocho", "bajo"),
        ("maipo", "bajo"),
    ]
    .into_iter()
    .map(|(a, b)| Link {
        from: a.into(),
        to: b.into(),
        state: Flow::Open,
    })
    .collect();
    links.extend(snapshot.canals.iter().filter_map(|c| {
        Some(Link {
            from: c.parent.clone()?,
            to: c.id.clone(),
            state: Flow::Unknown,
        })
    }));
    links
}

async fn route(
    State(snapshot): State<Arc<Snapshot>>,
    Path(start): Path<String>,
    Query(options): Query<Options>,
) -> Result<Json<Value>, StatusCode> {
    let query = mapocho::Query {
        start,
        upstream: options.upstream,
        links: links(&snapshot),
    };
    let reachable = trace(query).map_err(|_| StatusCode::NOT_FOUND)?;
    Ok(Json(
        json!({"release":snapshot.release,"scope":"structural connectivity only","reachable":reachable}),
    ))
}
async fn experiment(Json(input): Json<Experiment>) -> Result<Json<Balance>, StatusCode> {
    tokio::task::spawn_blocking(move || simulate(&input))
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .map(Json)
        .map_err(|_| StatusCode::UNPROCESSABLE_ENTITY)
}
async fn routing_experiment(
    Json(input): Json<routing::Scenario>,
) -> Result<Json<routing::Run>, StatusCode> {
    tokio::task::spawn_blocking(move || routing::route(&input))
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .map(Json)
        .map_err(|_| StatusCode::UNPROCESSABLE_ENTITY)
}
async fn release(State(s): State<Arc<Snapshot>>) -> Json<Value> {
    Json(
        json!({"release":s.release,"community":std::env::var("MAPOCHO_REVIEW_DB").is_ok(),"catalog_generated":s.generated,"canals":s.canals.len(),"inventory":"/data/basin.json"}),
    )
}
async fn reports(State(s): State<Arc<Snapshot>>) -> Json<Vec<Value>> {
    Json(s.reports.clone())
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let folder = std::env::var("MAPOCHO_DIST").unwrap_or_else(|_| "web/dist".to_string());
    let bytes = tokio::fs::read(format!("{folder}/data/basin.json")).await?;
    let snapshot: Snapshot = serde_json::from_slice(&bytes)?;
    let spec: Value = serde_json::from_str(include_str!("openapi.json"))?;
    let addr = std::env::var("MAPOCHO_LISTEN").unwrap_or_else(|_| "127.0.0.1:4182".into());
    let community = community::router(&snapshot, &addr).await?;
    let app = Router::new()
        .route("/api/release", get(release))
        .route("/api/reports", get(reports))
        .route("/api/trace/{start}", get(route))
        .route("/api/experiment", post(experiment))
        .route(
            "/api/routing",
            post(routing_experiment).layer(DefaultBodyLimit::max(65536)),
        )
        .route("/api/openapi.json", get(|| async move { Json(spec) }))
        .layer(DefaultBodyLimit::max(4096))
        .with_state(Arc::new(snapshot))
        .merge(community)
        .fallback_service(ServeDir::new(folder));
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    println!("Mapocho listening at http://{addr}/");
    axum::serve(listener, app).await?;
    Ok(())
}
