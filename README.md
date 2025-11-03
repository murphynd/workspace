# SoundCloud BPM Playlist Builder (TypeScript)

A minimal web app to:

- Sign in with your SoundCloud account (OAuth 2.1 + PKCE)
- Search tracks by BPM range (and optional keyword)
- Select tracks and create a playlist on your account

## Prerequisites

- Node.js 18+ (for built-in fetch/crypto APIs and modern TLS)
- A SoundCloud developer app with client_id and client_secret
  - Create/manage at: https://soundcloud.com/you/apps
  - Add an OAuth redirect URL: `http://localhost:3000/oauth/callback`

## Setup

1. Copy env file and fill in values:

```powershell
Copy-Item .env.example .env
# Edit .env to set SOUNDCLOUD_* values
```

2. Install dependencies:

```powershell
npm install
```

3. Run in dev mode (backend + Next.js frontend):

```powershell
npm run dev
```

Then open http://localhost:3001 in your browser.

To build and run:

```powershell
npm run build
npm start
```

## How it works

- Server: `src/index.ts` (Express + cookie-session)
  - `/login` starts OAuth: generates PKCE verifier/challenge, stores them in a session cookie, and redirects to SoundCloud authorize.
  - `/oauth/callback` exchanges the `code` for tokens at `https://secure.soundcloud.com/oauth/token`.
  - Uses the access token for API calls with `Authorization: OAuth <token>`.
  - `/api/me` returns the authenticated user profile.
  - `/api/search` queries `/tracks` with bpm[from]/bpm[to], `access=playable`, pagination enabled.
  - `/api/playlists` creates a playlist with selected track IDs.
- Frontend: Next.js app in `web/` on port 3001.
  - Uses rewrites (see `web/next.config.mjs`) to proxy `/api/*`, `/login`, `/logout`, and `/oauth/callback` to the Express backend.
  - This keeps cookies on the same origin so the session works in the browser.

## Notes

- OAuth now requires PKCE (S256). We generate the code_challenge server-side and keep the code_verifier in the session for the callback exchange.
- If you deploy behind HTTPS, set `secure: true` for the session cookie.
- Search results include only the first page (default limit 50). You can follow `next_href` for more pages if desired.
- To restrict results to streamable tracks, we default to `access=playable`.

## Environment variables

- `SOUNDCLOUD_CLIENT_ID` – from your app
- `SOUNDCLOUD_CLIENT_SECRET` – from your app
- `BASE_URL` – e.g., `http://localhost:3000` (must match redirect URL)
- `PORT` – local port (defaults to 3000)
- `SESSION_SECRET` – random string used to sign the session cookie

## Troubleshooting

- 401 errors: ensure the `Authorization` header is sent and tokens haven’t expired.
- Invalid redirect_uri: the value in `.env` must exactly match your SoundCloud app’s redirect URL.
- PKCE errors: ensure the same `code_verifier` used to generate the challenge is stored and provided during token exchange.

## License

MIT
