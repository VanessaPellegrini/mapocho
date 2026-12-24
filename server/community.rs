//! Optional, loopback-only reporting. No submissions go into the static release.
use super::Snapshot;
use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, Path, Query, State},
    http::{HeaderMap, StatusCode, header},
    middleware,
    response::Response,
    routing::{get, post},
};
use deadpool_postgres::{Client, Manager, Pool};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::net::{IpAddr, SocketAddr};
use tokio_postgres::{NoTls, config::Host, types::ToSql};

type Failure = StatusCode;
type Reply = Result<Json<Value>, Failure>;
type Setup = Box<dyn std::error::Error>;
const UNAVAILABLE: Failure = StatusCode::SERVICE_UNAVAILABLE;
const BAD: Failure = StatusCode::BAD_REQUEST;
const DENIED: Failure = StatusCode::FORBIDDEN;
const LOGIN: Failure = StatusCode::UNAUTHORIZED;

#[derive(Clone)]
struct Store {
    pool: Pool,
    release: String,
}
#[derive(Serialize)]
struct Actor {
    id: String,
    role: String,
    origin: String,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Draft {
    request: String,
    release: String,
    reach: String,
    date: String,
    category: String,
    note: String,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Decision {
    id: String,
    revision: i32,
    action: String,
    reason: String,
    category: String,
}
#[derive(Deserialize, Default)]
struct Page {
    after: Option<String>,
}
#[derive(Deserialize)]
struct Filter {
    release: String,
    reach: String,
    date: String,
    after: Option<String>,
}

fn local(host: &Host) -> bool {
    match host {
        Host::Tcp(name) => name.parse::<IpAddr>().is_ok_and(|ip| ip.is_loopback()),
        _ => false,
    }
}
async fn connect(url: &str, snapshot: &Snapshot) -> Result<Store, Setup> {
    let config = url
        .parse::<tokio_postgres::Config>()
        .map_err(|_| "Invalid review database config")?;
    if config.get_hosts().is_empty() || !config.get_hosts().iter().all(local) {
        return Err("Review database must use a loopback IP".into());
    }
    let pool = Pool::builder(Manager::new(config, NoTls))
        .max_size(8)
        .build()?;
    let db = pool.get().await?;
    register(&db, snapshot).await?;
    Ok(Store {
        pool,
        release: snapshot.release.clone(),
    })
}
async fn register(db: &Client, s: &Snapshot) -> Result<(), Setup> {
    let mut shapes = Vec::new();
    for reach in s.rivers.iter().chain(&s.canals) {
        let lines: Vec<Vec<_>> = reach
            .lines
            .iter()
            .map(|line| {
                line.iter()
                    .map(|[x, y]| [s.west + x * s.step, s.north - y * s.step])
                    .collect()
            })
            .collect();
        shapes.push(json!({"id":reach.id,"shape":{"type":"MultiLineString","coordinates":lines}}));
    }
    db.execute(
        "INSERT INTO review.reach(release,id,shape)
        SELECT $1,id,ST_SetSRID(ST_GeomFromGeoJSON(shape),32719)
        FROM jsonb_to_recordset($2) AS rows(id text,shape jsonb)
        ON CONFLICT DO NOTHING",
        &[&s.release, &Value::Array(shapes)],
    )
    .await?;
    Ok(())
}
pub async fn router(snapshot: &Snapshot, listen: &str) -> Result<Router, Setup> {
    let Ok(url) = std::env::var("MAPOCHO_REVIEW_DB") else {
        return Ok(Router::new());
    };
    if !listen.parse::<SocketAddr>()?.ip().is_loopback() {
        return Err("Review requires loopback".into());
    }
    let store = connect(&url, snapshot).await?;
    let service = Router::new()
        .route("/me", get(me))
        .route("/published", get(published))
        .route("/changes", get(changes))
        .route("/mine", get(mine))
        .route("/history/{id}", get(history))
        .route("/submissions", post(submit))
        .route("/review", get(pending))
        .route("/decisions", post(decide))
        .layer(DefaultBodyLimit::max(8192))
        .layer(middleware::map_response(no_store))
        .with_state(store);
    Ok(Router::new().nest("/api/community", service))
}
async fn no_store(mut response: Response) -> Response {
    response.headers_mut().insert(
        header::CACHE_CONTROL,
        header::HeaderValue::from_static("private, no-store"),
    );
    response
}
fn db_error(e: tokio_postgres::Error) -> Failure {
    match e.code().map(|s| s.code()) {
        Some("23503" | "23514" | "22P02" | "22007" | "22008" | "22021") => BAD,
        _ => UNAVAILABLE,
    }
}
async fn actor(db: &Client, headers: &HeaderMap) -> Result<Actor, Failure> {
    let token = headers
        .get(header::AUTHORIZATION)
        .and_then(|h| h.to_str().ok())
        .and_then(|h| h.strip_prefix("Bearer "))
        .filter(|s| s.len() == 64)
        .ok_or(LOGIN)?;
    let hash = Sha256::digest(token.as_bytes()).to_vec();
    let row = db
        .query_opt(
            "SELECT id::text,role,origin FROM review.account WHERE digest=$1 AND NOT revoked",
            &[&hash],
        )
        .await
        .map_err(db_error)?
        .ok_or(LOGIN)?;
    Ok(Actor {
        id: row.get(0),
        role: row.get(1),
        origin: row.get(2),
    })
}
async fn reviewer(db: &Client, h: &HeaderMap) -> Result<Actor, Failure> {
    let user = actor(db, h).await?;
    if !matches!(user.role.as_str(), "moderator" | "administrator") {
        return Err(DENIED);
    }
    Ok(user)
}
async fn me(State(store): State<Store>, h: HeaderMap) -> Reply {
    let db = store.pool.get().await.map_err(|_| UNAVAILABLE)?;
    Ok(Json(json!(actor(&db, &h).await?)))
}
fn pin(store: &Store, release: &str) -> Result<(), Failure> {
    if store.release != release {
        return Err(StatusCode::CONFLICT);
    }
    Ok(())
}
fn check_day(value: &str) -> Result<(), Failure> {
    let shape: String = value
        .chars()
        .map(|c| if c.is_ascii_digit() { '0' } else { c })
        .collect();
    if shape != "0000-00-00" {
        return Err(BAD);
    }
    Ok(())
}
async fn submit(State(store): State<Store>, h: HeaderMap, Json(d): Json<Draft>) -> Reply {
    let db = store.pool.get().await.map_err(|_| UNAVAILABLE)?;
    let user = actor(&db, &h).await?;
    pin(&store, &d.release)?;
    check_day(&d.date)?;
    if d.note.trim().is_empty() {
        return Err(BAD);
    }
    let fingerprint = Sha256::digest(serde_json::to_vec(&d).map_err(|_| BAD)?).to_vec();
    let params: &[&(dyn ToSql + Sync)] = &[
        &user.id,
        &d.request,
        &fingerprint,
        &d.release,
        &d.reach,
        &d.date,
        &d.category,
        &d.note,
    ];
    let mut db = db;
    let tx = db.transaction().await.map_err(db_error)?;
    tx.execute("SELECT pg_advisory_xact_lock(hashtext($1))", &[&user.id])
        .await
        .map_err(db_error)?;
    let row = tx
        .query_one(
            "SELECT count(*)>=50 AND NOT bool_or(request=$2::text::uuid)
        FROM review.submission WHERE author=$1::text::uuid AND created>now()-interval '24 hours'",
            &[&user.id, &d.request],
        )
        .await
        .map_err(db_error)?;
    if row.get::<_, bool>(0) {
        return Err(StatusCode::TOO_MANY_REQUESTS);
    }
    let saved = tx
        .query_opt(include_str!("submit.sql"), params)
        .await
        .map_err(db_error)?
        .ok_or(StatusCode::CONFLICT)?;
    tx.commit().await.map_err(db_error)?;
    Ok(Json(saved.get(0)))
}
async fn change(db: &Client, sql: &str, params: &[&(dyn ToSql + Sync)]) -> Reply {
    let row = db
        .query_opt(sql, params)
        .await
        .map_err(db_error)?
        .ok_or(StatusCode::CONFLICT)?;
    Ok(Json(row.get(0)))
}
async fn list(db: &Client, sql: &str, params: &[&(dyn ToSql + Sync)]) -> Reply {
    let rows = db.query(sql, params).await.map_err(db_error)?;
    Ok(Json(Value::Array(rows.iter().map(|r| r.get(0)).collect())))
}
async fn mine(State(store): State<Store>, h: HeaderMap, Query(p): Query<Page>) -> Reply {
    let db = store.pool.get().await.map_err(|_| UNAVAILABLE)?;
    let user = actor(&db, &h).await?;
    list(
        &db,
        "SELECT row_to_json(item) FROM (
        SELECT id,reach,observed AS date,category,status,revision FROM review.submission
        WHERE release=$1 AND author=$2::text::uuid AND ($3::text IS NULL OR id>$3::text::uuid)
        ORDER BY id LIMIT 50) item",
        &[&store.release, &user.id, &p.after],
    )
    .await
}
async fn pending(State(store): State<Store>, h: HeaderMap, Query(p): Query<Page>) -> Reply {
    let db = store.pool.get().await.map_err(|_| UNAVAILABLE)?;
    let user = reviewer(&db, &h).await?;
    list(
        &db,
        "SELECT row_to_json(item) FROM (
      SELECT s.id,s.release,s.reach,s.observed AS date,s.category,s.note,s.revision,a.origin
      FROM review.submission s JOIN review.account a ON s.author=a.id
      WHERE s.status='pending' AND s.release=$1 AND s.author <> $2::text::uuid
      AND ($3::text IS NULL OR s.id > $3::text::uuid)
      ORDER BY s.id LIMIT 50) item",
        &[&store.release, &user.id, &p.after],
    )
    .await
}
fn target(action: &str) -> Result<&'static str, Failure> {
    match action {
        "approve" | "correct" => Ok("published"),
        "withdraw" => Ok("withdrawn"),
        "reject" => Ok("rejected"),
        _ => Err(BAD),
    }
}
async fn decide(State(store): State<Store>, h: HeaderMap, Json(d): Json<Decision>) -> Reply {
    let db = store.pool.get().await.map_err(|_| UNAVAILABLE)?;
    let user = reviewer(&db, &h).await?;
    if db
        .query_opt(
            "SELECT 1 FROM review.submission WHERE id=$1::text::uuid AND author=$2::text::uuid",
            &[&d.id, &user.id],
        )
        .await
        .map_err(db_error)?
        .is_some()
    {
        return Err(DENIED);
    }
    let status = target(&d.action)?;
    change(
        &db,
        include_str!("decide.sql"),
        &[
            &d.id,
            &store.release,
            &d.revision,
            &status,
            &user.id,
            &d.action,
            &d.reason,
            &d.category,
        ],
    )
    .await
}
async fn changes(State(store): State<Store>, Query(f): Query<Filter>) -> Reply {
    feed(store, f, true).await
}
async fn published(State(store): State<Store>, Query(f): Query<Filter>) -> Reply {
    feed(store, f, false).await
}
async fn feed(store: Store, f: Filter, withdrawals: bool) -> Reply {
    pin(&store, &f.release)?;
    check_day(&f.date)?;
    let db = store.pool.get().await.map_err(|_| UNAVAILABLE)?;
    list(
        &db,
        "SELECT row_to_json(e) FROM review.public_event e
      JOIN review.submission s ON e.id=s.id AND e.revision=s.revision
      WHERE (s.status='published' OR $5) AND e.release=$1 AND e.reach=$2 AND e.date=$3::text::date
      AND ($4::text IS NULL OR e.id > $4::text::uuid)
      ORDER BY e.id LIMIT 50",
        &[&f.release, &f.reach, &f.date, &f.after, &withdrawals],
    )
    .await
}
async fn history(State(store): State<Store>, Path(id): Path<String>) -> Reply {
    let db = store.pool.get().await.map_err(|_| UNAVAILABLE)?;
    let rows = list(
        &db,
        "SELECT row_to_json(e) FROM review.public_event e
        WHERE id=$1::text::uuid ORDER BY revision",
        &[&id],
    )
    .await?;
    if rows.0 == json!([]) {
        return Err(StatusCode::NOT_FOUND);
    }
    Ok(rows)
}
