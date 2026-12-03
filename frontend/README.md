# Frontend

Solid.js + TypeScript + Vite + Tailwind, with `@solidjs/router`.

## Routes

- `/`: start a new intake
- `/form/:id`: the multi-step form for one intake session (resume by reopening this URL)

## Commands

```sh
npm install
npm run dev        # http://localhost:3000, proxies /api to the backend on :3005
npm run typecheck
npm run build      # outputs to ../backend/www, served by the Rust backend
```

In dev, run the backend (`cargo run` in `../backend`) alongside `npm run dev`.
After `npm run build`, the backend alone serves the app at http://localhost:3005.
