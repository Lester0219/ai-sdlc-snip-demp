# Snip — Tiny URL Shortener

A **one-backend → two-clients** mono-repo. The Bun backend exposes a single REST API
used simultaneously by an Angular 19 browser app and a zero-dependency Node.js CLI.

## Architecture

```
┌──────────────────────────────────────────┐
│              Snip Backend                │
│  Bun · server.js · in-memory Map store  │
│  POST /api/links  ·  GET /api/links     │
│  GET /:code → 302 redirect              │
└──────────────────────────────────────────┘
              ↑                ↑
    ┌─────────────────┐  ┌──────────────┐
    │   Angular 19 UI  │  │  Node CLI    │
    │   (browser SPA)  │  │  (terminal)  │
    └─────────────────┘  └──────────────┘
```

## API contract

| Method | Path | Body | Success | Error |
|--------|------|------|---------|-------|
| `POST` | `/api/links` | `{ "url": "https://…" }` | `201 { code, url, shortUrl, hits, createdAt }` | `400 { error }` |
| `GET`  | `/api/links` | — | `200` array of link objects | — |
| `GET`  | `/:code` | — | `302` → original URL | `404` |

All responses carry `Access-Control-Allow-Origin: *`.

## Repo layout — branch-per-layer + submodules

Each layer lives on its own **orphan branch** and is mounted here as a git submodule.

```
main (this branch)
├── backend/    → branch: backend   (Bun server, zero npm deps)
├── frontend/   → branch: frontend  (Angular 19 SPA)
├── cli/        → branch: cli       (Node 18+ CLI, zero npm deps)
└── README.md
```

## Cloning

A plain `git clone` leaves every submodule folder **empty**. Always use:

```bash
git clone --recurse-submodules https://github.com/Lester0219/ai-sdlc-snip-demp.git
```

Already cloned without the flag?

```bash
git submodule update --init --recursive
```

## Running all three pieces

### 1 · Backend (requires [Bun](https://bun.sh))

```bash
cd backend
bun run server.js   # → http://localhost:3000
```

### 2 · Frontend (requires Node 20)

```bash
cd frontend
npm install
npx ng serve        # → http://localhost:4200
```

### 3 · CLI (requires Node 18+)

```bash
cd cli
node cli.js add https://example.com   # shorten a URL
node cli.js ls                        # list all links
node cli.js open <code>               # open in browser
```

Set `SNIP_API=http://localhost:3000` to point at a non-default backend.

## Updating a submodule

```bash
# 1. commit inside the submodule
cd backend
git add . && git commit -m "feat: ..." && git push origin backend

# 2. bump the pointer in the superproject
cd ..
git submodule update --remote backend
git add backend
git commit -m "chore: bump backend submodule"
git push origin main
```

## Bundle branch

The `bundle/` submodule (branch: **bundle**) is **generated output** — do not
hand-edit it. Run `scripts/build-bundle.mjs` from the superproject root to
regenerate:

```bash
# Assemble only (no remote push)
node scripts/build-bundle.mjs

# Assemble + push bundle branch + push main
node scripts/build-bundle.mjs --push
```

The script:
1. Updates `backend/`, `frontend/`, `cli/` to their remote branch tips.
2. Runs `npm install && ng build` inside `frontend/`.
3. Copies `server.js`, `cli.js`, and the Angular SPA build into `bundle/`.
4. Writes `.env` (`PUBLIC_DIR=./public`), `package.json`, `Dockerfile`, `.dockerignore`, and `railway.json`.
5. Commits the result inside `bundle/` and bumps the superproject pointer — both guarded as **no-ops** when nothing changed.

