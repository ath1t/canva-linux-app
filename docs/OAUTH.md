# Canva API / OAuth integration

Status: implemented but **not yet usable end-to-end**. Authorize + PKCE,
system-browser sign-in, the `canva-linux://oauth/callback` deep link, the
token-exchange Worker (`worker/`, `/token` + `/refresh`), and access-token
storage exist in code. It cannot complete a real login until the external
setup below is done, and it has not been verified against a live Canva
Connect app.

## How it works

1. `src/oauth.js:startOAuth()` builds the authorize URL (PKCE S256, scopes
   `design:content:read design:meta:read profile:read`) and opens it in the
   system browser, so the launcher page keeps the verifier/state and the
   callback listener.
2. Canva redirects to `canva-linux://oauth/callback`; single-instance
   (with its `deep-link` feature) forwards it to the running app, which
   emits `oauth-callback`.
3. `exchangeCode()` checks `state` against the pending session, then posts
   the code + verifier to the configured Worker `/token`. The client secret
   lives only in the Worker, never in the app.
4. The access token is stored by the `store_token` Tauri command in a
   `0600` file (`oauth-token`) in the app config directory. This is **not**
   an OS keyring yet.

## External setup still required

- A Canva Connect app with approved scopes and redirect URI
  `canva-linux://oauth/callback` registered.
- Deploy the Worker and set its secrets (never commit them):
  `wrangler secret put CANVA_CLIENT_ID`, `wrangler secret put CANVA_CLIENT_SECRET`,
  then `wrangler deploy` from `worker/`.
- Enter the client ID and the deployed `https://*.workers.dev` Worker URL
  in the app config (CSP only allows `https://*.workers.dev` connect-src).
- Build on Ubuntu and test a real login.

## Known gaps

- Refresh token is returned by the Worker but not persisted or used by the
  app yet; re-auth is required when the access token expires. No
  disconnect/revoke UI, and no Canva API call uses the token yet.
- Worker has no rate limiting or caller authentication: anyone holding a
  valid code+verifier or refresh token can call it. Add Cloudflare rate
  limiting before treating it as public.
- Token storage should move to the OS keyring (Secret Service).
