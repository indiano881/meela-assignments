# Meela intake: partial submission + resume.
# Requires: Rust (rustup), sqlx-cli, Node.js 20+, and just (`brew install just`).
#
#   just setup   # once: install dependencies, create the database
#   just dev     # run backend + frontend, open http://localhost:3000

# List the available recipes.
default:
    @just --list

# Install frontend dependencies and create the SQLite database with its tables.
setup:
    @command -v sqlx >/dev/null || (echo "sqlx-cli missing: cargo install sqlx-cli --no-default-features --features rustls,sqlite" && exit 1)
    cd frontend && npm install
    cd backend && sqlx database create && sqlx migrate run

# Development: Rust API on :3005 + Vite on :3000 (proxies /api). Ctrl+C stops both.
dev:
    #!/usr/bin/env bash
    set -euo pipefail
    # On Ctrl+C (or any exit), stop both servers: kill 0 = every process this recipe started.
    trap 'trap - INT TERM EXIT; kill 0' INT TERM EXIT
    (cd backend && cargo run) &
    (cd frontend && npm run dev) &
    wait

# Production-like: build the frontend into backend/www, then one server on http://localhost:3005.
serve:
    cd frontend && npm run build
    cd backend && cargo run --release

# Type-check the frontend and lint the backend.
check:
    cd frontend && npm run typecheck
    cd backend && cargo clippy

# Delete all intakes: drop, recreate and migrate the database.
db-reset:
    cd backend && sqlx database reset -y
