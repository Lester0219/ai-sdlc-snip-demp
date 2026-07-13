# Snip Backend

Single-file Bun URL shortener API. Zero npm dependencies.

## Start

```bash
bun run server.js   # default port 3000
```

## API

| Method | Path | Body | Response |
|--------|------|------|----------|
| `POST` | `/api/links` | `{ "url": "https://…" }` | `201 { code, url, shortUrl, hits, createdAt }` |
| `GET`  | `/api/links` | — | `200` array of links |
| `GET`  | `/:code` | — | `302` redirect; `404` if unknown |

## Config

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Listening port |
| `BASE_URL` | `http://localhost:PORT` | Origin used in `shortUrl` values |
| `RAILWAY_PUBLIC_DOMAIN` | — | Auto-sets BASE_URL on Railway (`https://…`) |
| `PUBLIC_DIR` | — | Serve static files from this folder; file wins over short code |
