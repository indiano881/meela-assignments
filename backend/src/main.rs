// =============================================================================
// ⚠️  PLEASE KEEP THE COMMENTS IN THIS FILE.
//
// They are written for people who don't know Rust, so anyone on the team
// (frontend developers included) can read and change this backend quickly.
// When you edit the code, update the comment next to it. Don't delete it.
// Comparisons to TypeScript / Node (Express) are used throughout.
// =============================================================================
//
// WHAT THIS FILE IS
// The whole backend: a small web server that
//   1. serves the built frontend (the files in www/), and
//   2. offers a JSON API to create, load and save intake forms.
// Data lives in a SQLite database file (data.db). The tables are created by
// migrations/20250623080801_initial.sql:
//   intakes  one row per person filling in the form (id = the UUID in the URL)
//   answers  one row per answered question, linked to an intake
//
// API AT A GLANCE
//   POST /api/intakes       start a new intake  -> { "id": "<uuid>" }
//   GET  /api/intakes/:id   load it to resume    -> { id, step, completed, answers }, or 404
//   PUT  /api/intakes/:id   save progress        <- { step, completed?, answers }, replies 204
//
// QUICK RUST GLOSSARY
//   use x::y;          like `import { y } from "x"`
//   struct             like a TypeScript `interface` (a named shape of data)
//   #[derive(...)]     asks the compiler to generate code for that struct,
//                      e.g. Serialize = "can be turned into JSON"
//   fn / async fn      a function / an async function (same idea as in JS)
//   let x = ...;       a constant; `let mut x` is a variable you can change
//   &x                 "borrow" x: pass it without copying or giving it away
//   String / i64 / bool       string / integer / boolean
//   Option<T>          T or nothing (like `T | null`)
//   Result<T, E>       either a success value T or an error E
//   x?                 "if x is an error, return that error right now";
//                      a built-in early return instead of try/catch
//   .await             same as `await` in JS, but written after the call
//   HashMap<K, V>      like `Record<K, V>` / a JS object used as a dictionary
// =============================================================================

use std::{collections::HashMap, env};

use log::info;
use poem::{
    EndpointExt, Route, Server,
    endpoint::{StaticFileEndpoint, StaticFilesEndpoint},
    error::ResponseError,
    get, handler,
    http::StatusCode,
    listener::TcpListener,
    post,
    web::{Data, Json, Path},
};
use serde::{Deserialize, Serialize}; // serde = the JSON (de)serialization library
use sqlx::SqlitePool; // sqlx = the database library; a "pool" = shared DB connections
use uuid::Uuid;

// ---------- Errors ----------

// Every way a request can fail, as one list (an `enum` = one of several variants).
// `#[from]` lets `?` convert a library's error into ours automatically.
// `#[error("...")]` is the text sent back in the response body.
#[derive(Debug, thiserror::Error)]
enum Error {
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error(transparent)]
    Sqlx(#[from] sqlx::Error), // any database error
    #[error(transparent)]
    Var(#[from] std::env::VarError), // DATABASE_URL missing
    #[error(transparent)]
    Dotenv(#[from] dotenv::Error), // .env file missing
    #[error("Query failed")]
    QueryFailed,
    #[error("Intake not found")]
    NotFound, // unknown intake id -> 404
}

// Tells the web framework (poem) which HTTP status each error becomes.
// `match` is like a `switch` that must cover every case; `_` means "anything else".
impl ResponseError for Error {
    fn status(&self) -> StatusCode {
        match self {
            Error::NotFound => StatusCode::NOT_FOUND, // 404
            _ => StatusCode::INTERNAL_SERVER_ERROR,   // 500
        }
    }
}

// Opens the connection pool to the database named in .env (DATABASE_URL).
async fn init_pool() -> Result<SqlitePool, Error> {
    let pool = SqlitePool::connect(&env::var("DATABASE_URL")?).await?;
    Ok(pool) // `Ok(...)` = "success, here is the value" (the opposite of an error)
}

// ---------- Example endpoint from the template: GET /api/hello/:name ----------

#[derive(Serialize)]
struct HelloResponse {
    hello: String,
}

#[handler]
async fn hello(
    Data(pool): Data<&SqlitePool>,
    Path(name): Path<String>,
) -> Result<Json<HelloResponse>, Error> {
    let r = sqlx::query!("select concat('Hello ', $1) as hello", name)
        .fetch_one(pool)
        .await?;
    let Some(hello) = r.hello else {
        Err(Error::QueryFailed)?
    };

    Ok(Json(HelloResponse { hello }))
}

// ---------- Intakes: the data shapes (like TypeScript interfaces) ----------

/// What POST /api/intakes sends back: `{ "id": "..." }`.
/// `Serialize` = this struct can be turned INTO JSON (for responses).
#[derive(Serialize)]
struct CreatedIntake {
    id: String,
}

/// What GET /api/intakes/:id sends back. Everything the form needs to resume:
/// `{ "id": "...", "step": 1, "completed": false, "answers": { "reason": "anxiety" } }`
#[derive(Serialize)]
struct Intake {
    id: String,
    step: i64,       // which step of the form to reopen (0 = first)
    completed: bool, // true once the last step was submitted
    /// question_key -> value. Every value is a string; multi-choice answers are
    /// JSON text, e.g. "[\"sleep\",\"work\"]" (the frontend stringifies/parses them).
    answers: HashMap<String, String>,
}

/// What the frontend sends to PUT /api/intakes/:id. It is the full current
/// state of the form, sent on every save.
/// `Deserialize` = this struct can be built FROM JSON (for request bodies);
/// a request with the wrong shape is rejected automatically with 400.
#[derive(Deserialize)]
struct SaveIntake {
    step: i64,
    #[serde(default)] // optional in the JSON; false when missing
    completed: bool,
    answers: HashMap<String, String>,
}

// ---------- Intakes: the endpoints (request handlers) ----------
//
// `#[handler]` turns a function into an HTTP endpoint. Its parameters say what to
// read from the request, like `req.params` / `req.body` in Express:
//   Data(pool): Data<&SqlitePool>   the shared database pool (registered in main)
//   Path(id): Path<String>          the `:id` part of the URL
//   Json(body): Json<SaveIntake>    the JSON request body, checked against SaveIntake
//
// `sqlx::query!("SQL", values...)` runs SQL. `$1, $2...` are placeholders filled
// with the values, in order (never glue strings into SQL by hand).
// It is checked at COMPILE time against data.db: a typo in a table or column
// name is a build error, not a runtime crash. (So data.db must exist, with
// migrations applied, before `cargo build`.)

/// POST /api/intakes: start a new intake and return its id.
#[handler]
async fn create_intake(Data(pool): Data<&SqlitePool>) -> Result<Json<CreatedIntake>, Error> {
    // Random v4 UUID, e.g. "f61c33b6-52eb-480c-89a0-8926b6fa09dc".
    let id = Uuid::new_v4().to_string();

    // Insert the row. current_step, created_at and updated_at get their
    // DEFAULT values from the table definition.
    sqlx::query!("INSERT INTO intakes (id) VALUES ($1)", id)
        .execute(pool) // run it; we don't need any rows back
        .await?;

    Ok(Json(CreatedIntake { id })) // reply 200 with { "id": "..." }
}

/// GET /api/intakes/:id: load an intake with all its answers, or reply 404.
#[handler]
async fn get_intake(
    Data(pool): Data<&SqlitePool>,
    Path(id): Path<String>,
) -> Result<Json<Intake>, Error> {
    // 1. Find the intake row.
    //    fetch_optional = "zero or one row" -> Option (a row, or None).
    //    .ok_or(Error::NotFound)? = "if there was no row, stop and reply 404".
    let intake = sqlx::query!(
        "SELECT current_step, completed_at FROM intakes WHERE id = $1",
        id
    )
    .fetch_optional(pool)
    .await?
    .ok_or(Error::NotFound)?;

    // 2. Load all of its answers (fetch_all = a list of rows, maybe empty).
    let rows = sqlx::query!(
        "SELECT question_key, value FROM answers WHERE intake_id = $1",
        id
    )
    .fetch_all(pool)
    .await?;

    // 3. Turn the rows into { question_key: value }.
    //    Same as JS: Object.fromEntries(rows.map(r => [r.question_key, r.value]))
    let answers = rows
        .into_iter()
        .map(|row| (row.question_key, row.value)) // |row| ... is an arrow function
        .collect();

    // 4. Reply 200 with the JSON shape defined by `Intake` above.
    Ok(Json(Intake {
        id,
        step: intake.current_step,
        completed: intake.completed_at.is_some(), // a date is set = completed
        answers,
    }))
}

/// PUT /api/intakes/:id: save progress (current step + answers).
/// Replies 204 (success, no body), or 404 for an unknown id.
#[handler]
async fn save_intake(
    Data(pool): Data<&SqlitePool>,
    Path(id): Path<String>,
    Json(body): Json<SaveIntake>,
) -> Result<StatusCode, Error> {
    // A transaction groups several SQL statements into one all-or-nothing save:
    // either every change below is stored, or none is (no half-saved forms).
    // `tx` is the transaction; queries run on `&mut *tx` instead of on the pool.
    let mut tx = pool.begin().await?;

    // 1. Update the intake row: current step, last-updated time, and completion.
    //    completed_at is filled the FIRST time `completed` is true (COALESCE keeps
    //    an existing date) and is never cleared afterwards.
    let updated = sqlx::query!(
        "UPDATE intakes
         SET current_step = $1,
             updated_at = CURRENT_TIMESTAMP,
             completed_at = CASE WHEN $2 THEN COALESCE(completed_at, CURRENT_TIMESTAMP)
                                 ELSE completed_at END
         WHERE id = $3",
        body.step,
        body.completed,
        id
    )
    .execute(&mut *tx)
    .await?;

    // No row was updated = there is no intake with this id.
    if updated.rows_affected() == 0 {
        // Returning here also throws `tx` away, which cancels (rolls back) it.
        return Err(Error::NotFound);
    }

    // 2. Save every answer with an "upsert": insert the row, or, if this question
    //    already has an answer for this intake (same primary key), overwrite it.
    //    `excluded.value` means "the value we just tried to insert".
    //    `for (key, value) in &body.answers` is like
    //    `for (const [key, value] of Object.entries(body.answers))` in JS.
    for (key, value) in &body.answers {
        sqlx::query!(
            "INSERT INTO answers (intake_id, question_key, value) VALUES ($1, $2, $3)
             ON CONFLICT (intake_id, question_key)
             DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP",
            id,
            key,
            value
        )
        .execute(&mut *tx)
        .await?; // any error here returns early, so the transaction is rolled back
    }

    // 3. Everything went fine: make all the changes permanent.
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT) // 204
}

// ---------- Startup ----------

// `main` is where the program starts. `#[tokio::main]` sets up the async runtime
// (Node has one built in; in Rust you choose one, and tokio is the standard).
#[tokio::main]
async fn main() -> Result<(), Error> {
    dotenv::dotenv()?; // load backend/.env (DATABASE_URL)
    env_logger::init_from_env(env_logger::Env::new().default_filter_or("info"));

    info!("Initialize db pool");
    let pool = init_pool().await?;

    // The routing table, like `app.get(...)` / `app.post(...)` in Express.
    // Order matters only for the catch-all "*" at the end.
    let app = Route::new()
        .at("/api/hello/:name", get(hello))
        .at("/api/intakes", post(create_intake))
        .at("/api/intakes/:id", get(get_intake).put(save_intake))
        // Built frontend (npm run build in ../frontend writes into www/):
        .at("/favicon.ico", StaticFileEndpoint::new("www/favicon.ico"))
        .nest("/static/", StaticFilesEndpoint::new("www"))
        // Any other URL (e.g. /form/<uuid>) gets index.html, so the frontend's
        // router can handle it (single-page app).
        .at("*", StaticFileEndpoint::new("www/index.html"))
        // Share the DB pool with every handler (read back with `Data(pool)`).
        .data(pool);

    // Start listening on port 3005, on all network interfaces.
    Server::new(TcpListener::bind("0.0.0.0:3005"))
        .run(app)
        .await?;

    Ok(())
}
